import { reconcileBookings } from "@/lib/grooming/reconcile";
import { localDay, dayStart, organizeDay } from "@/lib/grooming/workspace";
import { sbSelect } from "@/lib/grooming/supabase-rest";
import { requireStaff } from "@/lib/grooming/auth";
import { fail, ok } from "@/lib/grooming/api-helpers";
import { listDashboardSessions, listDogProfileSummaries } from "@/lib/grooming/repository";
import { isSquareConfigured, listSquareBookingsForDateRange } from "@/lib/grooming/square";

export async function GET(req: Request) {
  try {
    const me = await requireStaff();
    const url = new URL(req.url);
    const date = url.searchParams.get("date") || localDay();
    const startAtMin = dayStart(date);
    const weekly = req.method === "GET" && url.searchParams.get("range") === "week";
    const startAtMax = dayStart(date, weekly ? 7 : 31);

    let squareError: string | null = null;

    const [sessions, dogs, squareBookings] = await Promise.all([
      listDashboardSessions(),
      listDogProfileSummaries(),
      listSquareBookingsForDateRange(startAtMin, startAtMax).catch((error: unknown) => {
        squareError = error instanceof Error ? error.message : "Square API error";
        return [];
      }),
    ]);

    let decisions: Awaited<ReturnType<typeof reconcileBookings>> = [];
    if (req.method === "POST" && !squareError && isSquareConfigured() && me.id === "owner") {
      const body = await req.json().catch(() => ({}));
      try {
        decisions = await reconcileBookings(sessions, dogs, squareBookings, date, body?.confirm);
      } catch {
        squareError = "部分预约核对失败，请刷新重试";
      }
    }
    const alerts =
      me.id === "owner" || me.permissions.includes("reports")
        ? await sbSelect<{ payload: { sessions: string[]; names: string }; kind: string; state: string }>(
            "grooming_messages",
            {
              select: "payload,kind,state",
              state: "in.(manual,failed)",
              created_at: "gte." + new Date(Date.now() - 86400000).toISOString(),
              order: "created_at.desc",
              limit: 10,
            },
          ).catch(() => [])
        : [];
    return ok({
      alerts: alerts.map((a) => ({
        id: a.payload.sessions[0],
        name: a.payload.names,
        reason: a.state === "manual" ? "接回未确认，请人工联系" : "通知发送失败，请核对",
      })),
      decisions,
      startAtMin,
      startAtMax,
      squareConfigured: isSquareConfigured(),
      squareError,
      squareBookings,
      date,
      ...organizeDay(date, sessions, squareBookings),
      sessions: sessions.filter(
        ({ session }, i) =>
          i < 40 ||
          (weekly &&
            session.appointment_at &&
            Date.parse(session.appointment_at) >= Date.parse(startAtMin) &&
            Date.parse(session.appointment_at) < Date.parse(startAtMax)) ||
          (session.square_booking_id && squareBookings.some((b) => b.id === session.square_booking_id)),
      ),
      dogs,
    });
  } catch (error) {
    return fail(error);
  }
}

export const POST = GET;

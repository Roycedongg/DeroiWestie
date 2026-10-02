import { requireStaff } from "@/lib/grooming/auth";
import { fail, ok } from "@/lib/grooming/api-helpers";
import { listDashboardSessions, listDogProfileSummaries } from "@/lib/grooming/repository";
import { isSquareConfigured, listSquareBookingsForDateRange } from "@/lib/grooming/square";

export async function GET(req: Request) {
  try {
    await requireStaff();
    const url = new URL(req.url);
    const startAtMin = startOfDay(url.searchParams.get("date"));
    const startAtMax = new Date(new Date(startAtMin).getTime() + 31 * 24 * 60 * 60 * 1000).toISOString();

    let squareError: string | null = null;

    const [sessions, dogs, squareBookings] = await Promise.all([
      listDashboardSessions(),
      listDogProfileSummaries(),
      listSquareBookingsForDateRange(startAtMin, startAtMax).catch((error: unknown) => {
        squareError = error instanceof Error ? error.message : "Square API error";
        return [];
      }),
    ]);

    return ok({
      startAtMin,
      startAtMax,
      squareConfigured: isSquareConfigured(),
      squareError,
      squareBookings,
      sessions,
      dogs,
    });
  } catch (error) {
    return fail(error);
  }
}

function startOfDay(date: string | null) {
  const source = date ? new Date(`${date}T00:00:00`) : new Date();
  source.setHours(0, 0, 0, 0);
  return source.toISOString();
}

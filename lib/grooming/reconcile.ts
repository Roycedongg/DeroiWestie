import { bookingMatch, bookingDogs, isCancelled, localDay, staffTime, type Visit } from "./workspace";
import type { SquareBookingSummary, GroomingDogProfileSummary } from "./types";
import { sbPatch } from "./supabase-rest";
import { retrieveSquareBooking } from "./square";
export type Decision = { id: string; booking: string; label: string; key: string };
export async function reconcileBookings(
  sessions: Visit[],
  dogs: GroomingDogProfileSummary[],
  bookings: SquareBookingSummary[],
  date: string,
  confirm?: string,
) {
  const decisions: Decision[] = [];
  sessions = sessions.filter(({ session }) => session.status !== "cancelled");
  const missing = new Set(
    sessions
      .filter(
        ({ session: s }) =>
          s.square_booking_id &&
          !bookings.some((b) => b.id === s.square_booking_id) &&
          s.appointment_at &&
          localDay(s.appointment_at) === date &&
          s.status !== "cancelled",
      )
      .map((v) => v.session.square_booking_id!),
  );
  for (const id of missing) {
    const b = await retrieveSquareBooking(id);
    if (b?.start_at)
      bookings.push({
        id,
        startAt: b.start_at,
        customerId: b.customer_id || null,
        customerName: "",
        customerPhone: null,
        customerEmail: null,
        serviceName: b.customer_note || null,
        status: b.status || null,
      });
  }
  const candidates = bookings.flatMap((b) => bookingMatch(b, dogs, sessions).map((v) => ({ b, v })));
  for (const b of bookings) {
    const result = bookingDogs(b, dogs);
    for (const v of sessions) {
      const s = v.session,
        attached = s.square_booking_id === b.id,
        cancel = isCancelled(b);
      if (!b.startAt || s.status === "cancelled") continue;
      if (
        !attached &&
        (s.square_booking_id ||
          cancel ||
          !result.matches.some((x) => x.dog.id === v.dog.id) ||
          localDay(s.appointment_at || s.created_at) !== localDay(b.startAt) ||
          sessions.some((x) => x.dog.id === v.dog.id && x.session.square_booking_id === b.id))
      )
        continue;
      if (attached && !cancel && s.appointment_at && Date.parse(s.appointment_at) === Date.parse(b.startAt))
        continue;
      if (attached && b.customerId && !result.matches.some((x) => x.customer.id === v.customer.id)) continue;
      const exact = candidates.filter((c) => c.v === v);
      const automated = attached
        ? s.status === "scheduled"
        : exact.length === 1 &&
          exact[0].b === b &&
          !sessions.some((x) => x.session.square_booking_id === b.id && x.dog.id === v.dog.id);
      const label =
        v.dog.name +
        " · " +
        staffTime(s.appointment_at || s.created_at) +
        " · " +
        (attached
          ? cancel
            ? "Square 已取消，解除预约关联"
            : "改期至 " + staffTime(b.startAt)
          : "关联 " + staffTime(b.startAt) + " 的预约 · " + (b.serviceName || "请核对"));
      const key = JSON.stringify([b.id, s.id, b.startAt, b.status, s.status, s.appointment_at, b.customerId]);
      if (!automated && key !== confirm) {
        decisions.push({ id: s.id, booking: b.id, label, key });
        continue;
      }
      const patch = cancel
        ? s.status === "scheduled"
          ? { status: "cancelled" as const }
          : { square_booking_id: null }
        : { square_booking_id: b.id, appointment_at: b.startAt, square_customer_id: b.customerId };
      const saved = await sbPatch(
        "grooming_sessions",
        {
          id: "eq." + s.id,
          status: "eq." + s.status,
          square_booking_id: attached ? "eq." + b.id : "is.null",
          appointment_at: s.appointment_at ? "eq." + s.appointment_at : "is.null",
        },
        patch,
      );
      if (saved) Object.assign(s, patch);
    }
  }
  return decisions;
}

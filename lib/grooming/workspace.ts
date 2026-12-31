import type {
  GroomingDogProfileSummary,
  GroomingStatus,
  SquareBookingSummary,
  GroomingSession,
} from "./types";

export const zone = "America/Vancouver";
// B.C. kept UTC−7 after the 2026 spring transition. Some Node and mobile
// runtimes still ship older timezone data that switches back in November.
export function vancouverZone(date: Date) {
  return date.getTime() >= Date.UTC(2026, 2, 8, 10) ? "Etc/GMT+7" : zone;
}
const dateFormat = (timeZone: string) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
const historicCalendar = dateFormat(zone);
const pacificCalendar = dateFormat("Etc/GMT+7");
export function localDay(date: string | Date = new Date()) {
  const at = new Date(date);
  return (vancouverZone(at) === zone ? historicCalendar : pacificCalendar).format(at);
}

export function dayStart(day: string, offset = 0) {
  const midnight = Date.parse(day + "T00:00:00Z");
  if (!Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0, 10) !== day)
    throw new Error("日期无效");
  const utc = midnight + offset * 86400000;
  // At 00:00 UTC it is still the previous afternoon in Vancouver, before any DST change.
  const hour = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    hourCycle: "h23",
    timeZone: vancouverZone(new Date(utc)),
  }).format(utc);
  return new Date(utc + (24 - Number(hour)) * 3600000).toISOString();
}

export function staffTime(value?: string | null, timeOnly = false) {
  if (!value) return "时间待定";
  return new Date(value).toLocaleString("zh-CN", {
    timeZone: vancouverZone(new Date(value)),
    ...(!timeOnly && { year: "numeric", month: "short", day: "numeric" }),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export type Visit = {
  session: Pick<GroomingSession, "id" | "status" | "created_at" | "appointment_at" | "square_booking_id">;
  dog: Pick<GroomingDogProfileSummary["dog"], "id" | "name" | "breed">;
  customer: Pick<GroomingDogProfileSummary["customer"], "name" | "id">;
};
export const activeStatuses: GroomingStatus[] = ["in_progress", "checked_in", "ready"];
export function isCancelled(booking: SquareBookingSummary) {
  return /CANCEL|DECLINED|NO_SHOW/i.test(booking.status || "");
}
export function organizeDay(date: string, sessions: Visit[], bookings: SquareBookingSummary[]) {
  const current = sessions.filter(({ session }) => activeStatuses.includes(session.status));
  const todayBookings = bookings.filter((b) => b.startAt && localDay(b.startAt) === date);
  const linked = new Set(
    sessions
      .filter(({ session }) => session.status !== "cancelled")
      .map(({ session }) => session.square_booking_id),
  );
  const today = sessions.filter(
    ({ session }) => localDay(session.appointment_at || session.created_at) === date,
  );
  const unlinked = todayBookings.filter((b) => !linked.has(b.id) && !isCancelled(b));
  const counts = {
    scheduled: unlinked.length,
    checked_in: 0,
    in_progress: 0,
    ready: 0,
    completed: 0,
    cancelled: 0,
  };
  for (const { session } of today) counts[session.status]++;
  return {
    todayBookings,
    current,
    ready: current.filter(({ session }) => session.status === "ready"),
    counts,
    today,
  };
}

export function normalizeContact(value?: string | null) {
  const raw = value?.trim().toLowerCase() || "";
  return /^[+()\d .-]+$/.test(raw) ? raw.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "") : raw;
}
type Identity = {
  dog: { square_customer_id: string | null };
  historicalSquareIds?: string[];
  customer: GroomingDogProfileSummary["customer"];
};
type Lookup = { squareCustomerId?: string | null; phone?: string | null; email?: string | null };

export function matchProfiles<T extends Identity>(dogs: T[], lookup: Lookup) {
  const id = lookup.squareCustomerId?.trim();
  const phone = normalizeContact(lookup.phone),
    email = lookup.email?.trim().toLowerCase();
  const contacts = dogs.filter(
    ({ customer }) =>
      (phone && phone === normalizeContact(customer.phone)) ||
      (email && email === customer.email?.trim().toLowerCase()),
  );
  if (!id) return { matches: contacts, conflicts: [], exact: false, blocked: false };

  // Inspect siblings together. A missing ID on one dog must not mask the owner's existing link.
  const exact = new Set<string>();
  const other = new Set<string>();
  for (const { customer, dog, historicalSquareIds = [] } of dogs) {
    for (const linked of [customer.square_customer_id, dog.square_customer_id, ...historicalSquareIds]) {
      if (linked) (linked === id ? exact : other).add(customer.id);
    }
  }
  if (exact.size) {
    const linked = dogs.filter(({ customer }) => exact.has(customer.id));
    const blocked = exact.size > 1 || linked.some(({ customer }) => other.has(customer.id));
    return { matches: blocked ? [] : linked, conflicts: blocked ? linked : [], exact: true, blocked };
  }
  return {
    matches: contacts.filter(({ customer }) => !other.has(customer.id)),
    conflicts: contacts.filter(({ customer }) => other.has(customer.id)),
    exact: false,
    blocked: false,
  };
}

export function matchingDogs(dogs: GroomingDogProfileSummary[], lookup: Lookup) {
  return matchProfiles(dogs, lookup).matches;
}

export function squareLinkStatus({ dog, customer }: Identity) {
  if (
    customer.square_customer_id &&
    dog.square_customer_id &&
    customer.square_customer_id !== dog.square_customer_id
  )
    return "Square ID 冲突";
  if (customer.square_customer_id) return "已关联 Square";
  return dog.square_customer_id ? "Square 待核对" : "未关联 Square";
}
export function filterDogs(dogs: GroomingDogProfileSummary[], params: URLSearchParams, today: string) {
  const q = params.get("q")?.trim().toLowerCase() || "";
  const phone = normalizeContact(q),
    status = params.get("status"),
    days = Number(params.get("days")),
    visits = params.get("visits");
  const cutoff = [7, 30, 90].includes(days) ? dayStart(today, 1 - days) : null;
  return dogs
    .filter(({ dog, customer, latestSession, sessionCount }) => {
      const match =
        !q ||
        [dog.name, dog.breed, customer.name, customer.email, customer.phone].some((v) =>
          v?.toLowerCase().includes(q),
        ) ||
        (phone && normalizeContact(customer.phone).includes(phone));
      return (
        match &&
        (!status || latestSession?.status === status) &&
        (!cutoff || (latestSession && Date.parse(latestSession.created_at) >= Date.parse(cutoff))) &&
        (!visits || (visits === "1" ? sessionCount === 1 : sessionCount >= Number(visits)))
      );
    })
    .sort((a, b) => (b.latestSession?.created_at || "").localeCompare(a.latestSession?.created_at || ""));
}

export function bookingDogs(b: SquareBookingSummary, dogs: GroomingDogProfileSummary[]) {
  const result = matchProfiles(dogs, {
    squareCustomerId: b.customerId,
    phone: b.customerPhone,
    email: b.customerEmail,
  });
  const note = b.serviceName?.toLowerCase() || "";
  const named = result.matches.filter(({ dog }) =>
    note.split(/[^\p{L}\p{N}]+/u).includes(dog.name.trim().toLowerCase()),
  );
  const candidates = named.length ? named : result.matches;
  return {
    ...result,
    candidates,
    explicit: named.length > 0,
    title: candidates.map((x) => x.dog.name).join(" / ") || b.customerName?.trim() || "Square 预约",
  };
}
export function bookingMatch(b: SquareBookingSummary, dogs: GroomingDogProfileSummary[], visits: Visit[]) {
  const { explicit, candidates, exact } = bookingDogs(b, dogs);
  if (!exact || !explicit || !b.startAt || isCancelled(b)) return [];
  return candidates.flatMap(({ dog, customer }) => {
    if (candidates.filter((x) => x.dog.name === dog.name).length !== 1) return [];
    const same = visits.filter(
      (v) =>
        v.dog.id === dog.id &&
        v.customer.id === customer.id &&
        v.session.status !== "cancelled" &&
        v.session.appointment_at &&
        Date.parse(v.session.appointment_at) === Date.parse(b.startAt!),
    );
    return same.length === 1 && !same[0].session.square_booking_id ? same : [];
  });
}

// Calendar arithmetic uses civil dates. Vancouver timestamps are converted only at the API boundary.
export function shiftDay(day: string, offset: number) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function weekStart(day: string) {
  const index = new Date(day + "T12:00:00Z").getUTCDay();
  return shiftDay(day, -((index + 6) % 7));
}

export type Appointment = {
  key: string;
  time: string;
  title: string;
  status: GroomingStatus;
  booking?: SquareBookingSummary;
  visits: Visit[];
};

export function weekAgenda(
  monday: string,
  bookings: SquareBookingSummary[],
  sessions: Visit[],
  dogs: GroomingDogProfileSummary[],
) {
  const days = Array.from({ length: 7 }, (_, i) => ({
    date: shiftDay(monday, i),
    entries: [] as Appointment[],
  }));
  const add = (entry: Appointment) => {
    const date = localDay(entry.time);
    days.find((d) => d.date === date)?.entries.push(entry);
  };
  const booked = new Set<string>();
  for (const b of bookings) {
    if (!b.startAt || booked.has(b.id)) continue;
    booked.add(b.id);
    const visits = sessions.filter(
      (v) => v.session.square_booking_id === b.id && v.session.status !== "cancelled",
    );
    const info = bookingDogs(b, dogs);
    const names = visits.map((v) => v.dog.name);
    if (visits.length && info.explicit) {
      for (const d of info.candidates) if (!visits.some((v) => v.dog.id === d.dog.id)) names.push(d.dog.name);
    }
    add({
      key: b.id,
      time: b.startAt,
      title: names.join(" / ") || info.title,
      status: isCancelled(b) ? "cancelled" : visits[0]?.session.status || "scheduled",
      booking: b,
      visits,
    });
  }
  for (const v of sessions) {
    const s = v.session;
    if (!s.appointment_at || (s.square_booking_id && booked.has(s.square_booking_id))) continue;
    add({ key: "local-" + s.id, time: s.appointment_at, title: v.dog.name, status: s.status, visits: [v] });
  }
  for (const d of days) d.entries.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  return days;
}

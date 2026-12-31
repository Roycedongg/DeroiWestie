import test from "node:test";
import assert from "node:assert/strict";
import {
  dayStart,
  localDay,
  organizeDay,
  matchingDogs,
  matchProfiles,
  squareLinkStatus,
  filterDogs,
} from "../lib/grooming/workspace.ts";

test("Vancouver dates use the local midnight offset, including clock changes", () => {
  assert.equal(localDay("2026-12-30T06:59:00Z"), "2026-12-29");
  assert.equal(localDay("2026-12-30T07:00:00Z"), "2026-12-30");
  assert.equal(dayStart("2026-12-30"), "2026-12-30T07:00:00.000Z");
  assert.equal(dayStart("2026-03-08"), "2026-03-08T08:00:00.000Z");
  assert.equal(dayStart("2026-03-09"), "2026-03-09T07:00:00.000Z");
  assert.equal(dayStart("2025-03-09"), "2025-03-09T08:00:00.000Z");
  assert.equal(dayStart("2025-03-09", 1), "2025-03-10T07:00:00.000Z");
  assert.throws(() => dayStart("2026-02-30"));
});

test("count a linked visit once, exclude cancelled and future bookings, retain overnight active work", () => {
  const date = "2026-12-29";
  const now = "2026-12-30T01:00:00Z";
  const visits = [
    { session: { status: "ready", square_booking_id: "a", appointment_at: now } },
    { session: { status: "in_progress", created_at: "2026-12-28T23:00:00Z" } },
    { session: { status: "scheduled", created_at: now } },
  ];
  const bookings = [
    { id: "a", startAt: now },
    { id: "b", startAt: now },
    { id: "c", startAt: "2026-12-30T09:00:00Z" },
    { id: "d", startAt: now, status: "CANCELLED_BY_CUSTOMER" },
  ];
  const day = organizeDay(date, visits, bookings);
  assert.equal(day.current.length, 2);
  assert.equal(day.ready.length, 1);
  assert.equal(day.counts.scheduled, 2);
  assert.equal(day.counts.ready, 1);
  assert.equal(day.counts.in_progress, 0);
});

const customer = {
  id: "lin",
  name: "Lin",
  phone: "+1 (604) 555-0101",
  email: "lin@example.test",
  square_customer_id: "owner",
};
const dogs = ["Mochi", "Coco"].map((name, i) => ({
  dog: { name },
  customer,
  sessionCount: i + 1,
  latestSession: {
    status: i ? "ready" : "completed",
    created_at: i ? "2026-12-29T18:00:00Z" : "2026-11-20T18:00:00Z",
  },
}));

test("return all siblings and reject conflicting Square identities", () => {
  assert.equal(matchingDogs(dogs, { phone: "6045550101" }).length, 2);
  assert.equal(matchingDogs(dogs, { email: "LIN@example.test" }).length, 2);
  assert.equal(matchingDogs(dogs, { squareCustomerId: "other", phone: customer.phone }).length, 0);
});

const manual = dogs.map((d) => ({ ...d, customer: { ...customer, id: "manual", square_customer_id: null } }));
test("prefer the exact Square owner and their dogs over another owner sharing a phone", () => {
  assert.deepEqual(
    matchingDogs([...manual, ...dogs], {
      squareCustomerId: "owner",
      phone: customer.phone,
      email: "new@example.test",
    }),
    dogs,
  );
  assert.equal(squareLinkStatus(dogs[0]), "已关联 Square");
  assert.equal(squareLinkStatus(manual[0]), "未关联 Square");
});

test("a single past visit or sibling binding recovers the family after contact changes", () => {
  for (const source of [{ historicalSquareIds: ["old"] }, { dog: { square_customer_id: "old" } }]) {
    const family = [{ ...manual[0], ...source }, manual[1]];
    const match = matchProfiles(family, { squareCustomerId: "old", phone: "999" });
    assert.equal(match.exact, true);
    assert.deepEqual(match.matches, family);
    const wrong = matchProfiles(family, { squareCustomerId: "new", email: customer.email });
    assert.deepEqual(wrong.matches, []);
    assert.deepEqual(wrong.conflicts, family);
  }
});

test("mismatched and duplicated Square owners block linking even with a matching email", () => {
  const conflicting = { ...dogs[0], dog: { square_customer_id: "other" } };
  assert.equal(squareLinkStatus(conflicting), "Square ID 冲突");
  for (const profiles of [[conflicting], [dogs[0], { ...manual[0], historicalSquareIds: ["owner"] }]]) {
    const result = matchProfiles(profiles, { squareCustomerId: "owner", email: customer.email });
    assert.equal(result.blocked, true);
    assert.deepEqual(result.matches, []);
  }
});

test("contact fallback isolates unlinked profiles and flags other owners for confirmation", () => {
  const lookup = { squareCustomerId: "new", email: " LIN@example.test " };
  const result = matchProfiles([...dogs, ...manual], lookup);
  assert.equal(result.exact, false);
  assert.deepEqual(result.matches, manual);
  assert.deepEqual(result.conflicts, dogs);
});

test("combine archive search with date, latest status and visit count", () => {
  const query = new URLSearchParams("q=5550101&status=ready&visits=2&days=7");
  assert.deepEqual(filterDogs(dogs, query, "2026-12-29"), [dogs[1]]);
  query.set("q", "mochi");
  assert.deepEqual(filterDogs(dogs, query, "2026-12-29"), []);
});

test("weekly schedule crosses years and Vancouver clock changes without skipping days", async () => {
  const { shiftDay, weekStart, weekAgenda } = await import("../lib/grooming/workspace.ts");
  assert.equal(weekStart("2027-01-03"), "2026-12-28");
  assert.equal(shiftDay("2026-12-28", 7), "2027-01-04");
  assert.equal(weekStart("2027-01-04"), "2027-01-04");
  const days = weekAgenda(
    "2025-03-03",
    [
      { id: "early", customerName: "Sunday", startAt: "2025-03-10T06:59:00Z" },
      { id: "late", customerName: "Monday", startAt: "2025-03-10T07:00:00Z" },
    ],
    [],
    [],
  );
  assert.equal(days.length, 7);
  assert.deepEqual(
    days[6].entries.map((x) => x.title),
    ["Sunday"],
  );
});

test("week sorts local and Square appointments, keeps siblings together and marks cancellations", async () => {
  const { weekAgenda } = await import("../lib/grooming/workspace.ts");
  const b = { id: "sq", startAt: "2026-12-31T20:30:00Z", customerName: "Owner" };
  const visits = ["Poppy", "Mocha", "Yoyo"].map((name, i) => ({
    session: {
      id: name,
      square_booking_id: i === 2 ? null : "sq",
      appointment_at: "2026-12-31T18:30:00Z",
      status: "scheduled",
    },
    dog: { name, id: name },
  }));
  const days = weekAgenda("2026-12-28", [b, b, { ...b, id: "cx", status: "CANCELLED" }], visits, []);
  assert.deepEqual(
    days[3].entries.map((x) => x.title),
    ["Yoyo", "Poppy / Mocha", "Owner"],
  );
  assert.equal(days[3].entries[2].status, "cancelled");
});

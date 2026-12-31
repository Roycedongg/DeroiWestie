import { test } from "node:test";
import assert from "node:assert/strict";
import {
  emptyLedger,
  grant,
  revoke,
  balance,
  split,
  charge,
  receive,
  refund,
  earnings,
  lines,
  validSplit,
} from "../lib/grooming/ledger.ts";
import { bookingMatch, bookingDogs } from "../lib/grooming/workspace.ts";
const day = "2026-07-14";
function create(id = "a") {
  return {
    id,
    label: "Mochi",
    day,
    customer: "c",
    people: ["A", "B"],
    rates: { A: 5000, B: 4000 },
    items: [
      { name: "美容", amount: 10000 },
      { name: "清洁", amount: 2000 },
    ],
    discount: 0,
    credit: 0,
    tip: 1200,
    paid: 0,
    refund: 0,
    adjustment: 0,
  };
}
test("single grant per referral, stack, carry forward, reverse only corresponding reward", () => {
  const l = emptyLedger();
  for (let i = 0; i < 5; i++) {
    const r = { from: "c", to: String(i), rewards: [] };
    grant(r, day);
    grant(r, day);
    l.refs.push(r);
  }
  assert.equal(balance(l, "c"), 5000);
  const b = create();
  b.items = [{ name: "美容", amount: 4500 }];
  b.tip = 0;
  b.credit = 4500;
  charge(l, b);
  assert.equal(b.closed, true);
  assert.equal(balance(l, "c"), 500);
  revoke(l.refs[4]);
  assert.equal(l.refs[4].rewards[1].review, 500);
  assert.equal(balance(l, "c"), 0);
});
test("payment splits conserve cents, no cross-customer or excess payments", () => {
  assert.deepEqual(split(101, { a: 1, b: 1 }), { a: 51, b: 50 });
  const l = emptyLedger(),
    a = create(),
    b = create("b");
  charge(l, a);
  charge(l, b);
  b.customer = "x";
  assert.throws(() => receive(l, ["a", "b"], 500, "现金", day, "p"));
  b.customer = "c";
  receive(l, ["a", "b"], 501, "现金", day, "p");
  assert.equal(a.paid, 251);
  assert.equal(b.paid, 250);
  assert.throws(() => receive(l, ["a"], 20000, "现金", day, "q"));
});
test("pending allocation, item override, proportional tips, refund and carry forward", () => {
  const l = emptyLedger(),
    b = create();
  charge(l, b);
  receive(l, ["a"], 13200, "现金", day, "p");
  assert.deepEqual(earnings(b), {});
  assert.throws(() => validSplit({ A: 7000 }, b.people));
  b.items[0].split = { A: 7000, B: 3000 };
  b.items[1].split = { B: 10000 };
  assert.equal(earnings(b).A.tip, 700);
  assert.equal(earnings(b).B.commission, 2000);
  const entries = lines(l, "A", "2026-07-16", "2026-07-31");
  assert.equal(entries[0].commission, 3500);
  l.statements.push({ person: "A", lines: entries, paid: true, id: "t" });
  assert.deepEqual(lines(l, "A", day, day), []);
  refund(l, b, "p", 2000, false, day, "r1");
  assert.deepEqual(lines(l, "A", day, day), []);
  refund(l, b, "p", 6000, true, day, "r2");
  assert.equal(lines(l, "A", day, day)[0].commission, -1750);
  assert.throws(() => refund(l, b, "p", 6000, true, day, "r3"));
});
test("referral discount excluded, optional discount included", () => {
  const l = emptyLedger(),
    b = create();
  const r = { from: "c", to: "d", rewards: [] };
  grant(r, day);
  l.refs.push(r);
  b.people = ["A"];
  b.credit = 1000;
  b.discount = 2000;
  b.affects = true;
  charge(l, b);
  receive(l, ["a"], b.due, "现金", day, "p");
  assert.equal(earnings(b).A.commission, 5000);
});
test("owner names alone do not auto-link unrelated dogs", () => {
  const dogs = ["Mochi", "Coco"].map((name) => ({
    customer: { id: "c", square_customer_id: "sq" },
    dog: { id: name, name },
  }));
  const b = { customerId: "sq", customerName: "Lin (Mochi, Coco)", startAt: day + "T15:00:00Z" };
  const visit = { ...dogs[0], session: { appointment_at: b.startAt, status: "in_progress" } };
  assert.equal(bookingDogs(b, dogs).title, "Mochi / Coco");
  assert.equal(bookingMatch(b, dogs, [visit]).length, 0);
  b.serviceName = "Mochi";
  assert.equal(bookingMatch(b, dogs, [visit]).length, 1);
  assert.equal(bookingMatch(b, dogs, [visit, visit]).length, 0);
});

test("unmatched appointments display the original Square name without creating a dog match", () => {
  for (const name of ["Lin Chen", "Lin (Mochi, Coco)", "小白 / Amy"]) {
    const booking = { customerName: name, customerId: "new", serviceName: "Grooming" };
    const result = bookingDogs(booking, []);
    assert.equal(result.title, name);
    assert.equal(result.candidates.length, 0);
    assert.equal(result.explicit, false);
  }
  assert.equal(bookingDogs({ customerName: " " }, []).title, "Square 预约");
});

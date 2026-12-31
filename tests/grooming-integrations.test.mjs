import { test } from "node:test";
import assert from "node:assert/strict";
import { matchReceipt } from "../lib/grooming/payment-match.ts";
import { contactHours, voiceConfirmed, isOptOut, emailValid } from "../lib/grooming/notify-rules.ts";
const cad = (amount) => ({ amount, currency: "CAD" });
const receipt = {
  customer_id: "owner1",
  status: "COMPLETED",
  created_at: "2026-12-01T22:00:00Z",
  id: "p1",
  total_money: cad(9500),
  tip_money: cad(500),
  refunded_money: cad(1500),
};
test("Square includes tips once and subtracts refunds", () => {
  assert.deepEqual(matchReceipt(receipt, "owner1"), {
    at: receipt.created_at,
    id: "p1",
    total: 9500,
    tip: 500,
    refunded: 1500,
    net: 8000,
  });
});
test("skip pending, malformed, foreign currency or unmatched payments", () => {
  for (const patch of [
    { status: "PENDING" },
    { id: "" },
    { customer_id: "other" },
    { total_money: { currency: "USD", amount: 1 } },
    { refunded_money: cad(9501) },
    { tip_money: cad(-1) },
  ])
    assert.equal(matchReceipt({ ...receipt, ...patch }, "owner1"), null);
});
test("only affirmative voice or keypad response confirms", () => {
  assert(voiceConfirmed("1"));
  assert(voiceConfirmed("", "Yes."));
  assert(!voiceConfirmed("", "not confirmed"));
  assert(!voiceConfirmed("2"));
});
test("respect contact hours and opt-out, reject multiple email recipients", () => {
  assert(isOptOut("STOP"));
  assert(!isOptOut("1"));
  assert(!contactHours(new Date("2026-12-01T16:59Z")));
  assert(contactHours(new Date("2026-12-01T17:00Z")));
  assert(!contactHours(new Date("2026-07-02T03:00Z")));
  assert(emailValid("a@example.org"));
  assert(!emailValid("a@example.org,b@example.org"));
});

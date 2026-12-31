// Monetary amounts are integer cents. Rates and allocations are basis points.
export type Split = Record<string, number>;
export type Item = { name: string; amount: number; split?: Split };
export type Bill = {
  id: string;
  customer: string;
  label: string;
  day: string;
  people: string[];
  items: Item[];
  discount: number;
  affects: boolean;
  credit: number;
  tip: number;
  tipSplit?: Split;
  paid: number;
  refund: number;
  adjustment: number;
  due: number;
  rates: Split;
  closed: boolean;
};
export type Payment = { id: string; day: string; method: string; parts: Split; original?: string };
type Reward = { to: string; used: number; review?: number };
export type Referral = { from: string; to: string; rewards: Reward[]; day?: string; void?: boolean };
export type Earning = {
  id: string;
  label: string;
  day: string;
  performance: number;
  commission: number;
  tip: number;
};
export type Statement = {
  id: string;
  person: string;
  start: string;
  end: string;
  paid: boolean;
  lines: Earning[];
};
export type Ledger = {
  bills: Record<string, Bill>;
  payments: Payment[];
  refs: Referral[];
  statements: Statement[];
  log: { by: string; at: string; action: string; id: string }[];
};
export function emptyLedger(): Ledger {
  return { bills: {}, payments: [], refs: [], statements: [], log: [] };
}
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
export function amount(n: unknown) {
  check(typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= 100000000, "金额无效");
  return n;
}
export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
export const gross = (b: Bill) => sum(b.items.map((i) => i.amount));
export const money = (cents: number) => "$" + (cents / 100).toFixed(2);
export function split(total: number, weights: Split) {
  const entries = Object.entries(weights);
  const denominator = sum(Object.values(weights));
  check(denominator > 0 && entries.every(([, v]) => Number.isInteger(v) && v >= 0), "分配比例无效");
  const result: Split = {};
  const remainder = entries
    .map(([id, weight]) => {
      const product = BigInt(total) * BigInt(weight);
      result[id] = Number(product / BigInt(denominator));
      return { id, rest: Number(product % BigInt(denominator)) };
    })
    .sort((a, b) => b.rest - a.rest);
  for (const { id } of remainder.slice(0, total - sum(Object.values(result)))) result[id]++;
  return result;
}
export function validSplit(weights: Split, people: string[]) {
  check(
    weights &&
      Object.keys(weights).every((id) => people.includes(id)) &&
      Object.values(weights).every((v) => Number.isInteger(v) && v >= 0) &&
      sum(Object.values(weights)) === 10000,
    "参与员工的分配比例合计应为 100%",
  );
  return weights;
}
export function balance(l: Ledger, customer: string) {
  return sum(
    l.refs
      .filter((r) => !r.void)
      .flatMap((r) => r.rewards.filter((a) => a.to === customer).map((a) => 1000 - a.used)),
  );
}
export function grant(r: Referral, day: string) {
  if (r.rewards.length || r.void) return;
  r.day = day;
  r.rewards = [r.to, r.from].map((to) => ({ to, used: 0 }));
}
export function revoke(r: Referral) {
  if (r.void) return;
  r.void = true;
  for (const reward of r.rewards) if (reward.used) reward.review = reward.used;
}
export function charge(l: Ledger, b: Bill) {
  check(!l.bills[b.id] && b.items.length && b.people.length, "请检查重复账单和服务人员");
  b.items.forEach((i) => amount(i.amount));
  check(amount(gross(b)) >= amount(b.discount) + amount(b.credit), "折扣和抵扣超过美容费");
  check(balance(l, b.customer) >= b.credit, "可用推荐余额不足");
  let remaining = b.credit;
  for (const ref of l.refs.filter((r) => !r.void))
    for (const reward of ref.rewards) {
      if (reward.to !== b.customer) continue;
      const used = Math.min(remaining, 1000 - reward.used);
      reward.used += used;
      remaining -= used;
    }
  b.due = gross(b) - b.discount - b.credit + amount(b.tip);
  b.closed = b.due === 0;
  if (b.people.length === 1) b.items[0].split = { [b.people[0]]: 10000 };
  l.bills[b.id] = b;
}
export function receive(l: Ledger, ids: string[], cents: number, method: string, day: string, id: string) {
  const bills = ids.map((x) => l.bills[x]);
  check(
    bills.length &&
      new Set(ids).size === ids.length &&
      bills.every((b) => b && b.customer === bills[0].customer && !b.closed),
    "请选择同一主人未结清的账单",
  );
  const weights = Object.fromEntries(bills.map((b) => [b.id, b.due - b.paid]));
  check(amount(cents) > 0 && cents <= sum(Object.values(weights)) && method.trim(), "核对收款金额及方式");
  const parts = split(cents, weights);
  for (const b of bills) {
    b.paid += parts[b.id];
    b.closed = b.paid === b.due;
  }
  l.payments.push({ id, day, method, parts });
}
export function refund(
  l: Ledger,
  b: Bill,
  original: string,
  cents: number,
  adjust: boolean,
  day: string,
  id: string,
) {
  const previous = l.payments.find((p) => p.id === original && !p.original);
  const available =
    (previous?.parts[b.id] || 0) +
    sum(l.payments.filter((p) => p.original === original).map((p) => p.parts[b.id] || 0));
  check(b.closed && amount(cents) > 0 && cents <= available, "退款不可超过该次实际收款余额");
  b.refund += cents;
  if (adjust) b.adjustment += cents;
  l.payments.push({ id, day, original, method: "退款", parts: { [b.id]: -cents } });
}
export function earnings(b: Bill) {
  if (!b.closed || !b.items[0].split) return {};
  const base = b.items[0].split;
  const performance: Split = Object.fromEntries(b.people.map((id) => [id, 0]));
  for (const item of b.items) {
    const parts = split(item.amount, item.split || base);
    for (const [id, v] of Object.entries(parts)) performance[id] += v;
  }
  const weights = gross(b) ? performance : base;
  const net = Math.max(0, gross(b) - (b.affects ? b.discount : 0) - b.adjustment);
  const eligible = split(net, weights),
    tips = split(b.tip, b.tipSplit || weights);
  return Object.fromEntries(
    b.people.map((person) => [
      person,
      {
        id: b.id,
        label: b.label,
        day: b.day,
        performance: performance[person],
        commission: Math.round((eligible[person] * b.rates[person]) / 10000),
        tip: tips[person] || 0,
      },
    ]),
  );
}
export function lines(l: Ledger, person: string, start: string, end: string, exclude?: string) {
  const prior = l.statements.filter((s) => s.person === person && s.id !== exclude).flatMap((s) => s.lines);
  return Object.values(l.bills).flatMap((b) => {
    const e = earnings(b)[person];
    if (!e || b.day > end || !start) return [];
    const paid = prior.filter((p) => p.id === b.id);
    for (const p of paid) {
      e.performance -= p.performance;
      e.tip -= p.tip;
      e.commission -= p.commission;
    }
    if (paid.length && !(e.performance || e.tip || e.commission)) return [];
    if (b.day < start) e.label = (paid.length ? "差额调整 · " : "上期补计 · ") + e.label;
    return [e];
  });
}

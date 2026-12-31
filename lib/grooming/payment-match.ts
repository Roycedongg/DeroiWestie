type Money = { amount: number; currency: string };
export type SquareReceipt = {
  id: string;
  customer_id?: string;
  created_at: string;
  status: string;
  total_money?: Money;
  tip_money?: Money;
  refunded_money?: Money;
};
export function matchReceipt(p: SquareReceipt, customer: string) {
  const total = p.total_money;
  if (
    !customer ||
    p.customer_id !== customer ||
    p.status !== "COMPLETED" ||
    !p.id ||
    !total ||
    total.currency !== "CAD" ||
    !Number.isSafeInteger(total.amount) ||
    total.amount <= 0 ||
    !Number.isFinite(Date.parse(p.created_at))
  )
    return null;
  const tip = p.tip_money?.amount ?? 0,
    refunded = p.refunded_money?.amount ?? 0;
  if (
    [p.tip_money, p.refunded_money].some(
      (m) =>
        m &&
        (m.currency !== "CAD" || !Number.isSafeInteger(m.amount) || m.amount < 0 || m.amount > total.amount),
    )
  )
    return null;
  return { id: p.id, at: p.created_at, total: total.amount, tip, refunded, net: total.amount - refunded };
}
export type MatchedReceipt = NonNullable<ReturnType<typeof matchReceipt>>;

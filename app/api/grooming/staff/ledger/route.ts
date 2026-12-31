import { requireStaff, checkAssignment } from "@/lib/grooming/auth";
import { owner, type Member } from "@/lib/grooming/team";
import { sbSelect, sbPatch } from "@/lib/grooming/supabase-rest";
import { fail, ok, readJson, stringField } from "@/lib/grooming/api-helpers";
import { verifiedReceipt } from "@/lib/grooming/square";
import { getCustomer, listDashboardSessions } from "@/lib/grooming/repository";
import { localDay, dayStart } from "@/lib/grooming/workspace";
import {
  check,
  charge,
  receive,
  refund,
  grant,
  revoke,
  validSplit,
  lines,
  emptyLedger,
  type Ledger,
  type Split,
  type Item,
} from "@/lib/grooming/ledger";

async function load() {
  const [row] = await sbSelect<{ revision: number; data: Ledger }>("grooming_ledger", { id: "eq.store" });
  check(row, "尚未初始化，请先应用 grooming-operations.sql");
  return { revision: row.revision, l: { ...emptyLedger(), ...row.data } };
}
function reconcile(l: Ledger, visits: Awaited<ReturnType<typeof listDashboardSessions>>) {
  for (const r of l.refs) {
    const completed = visits.filter((v) => v.customer.id === r.to && v.session.status === "completed");
    const date = (x: (typeof completed)[number]) =>
      localDay(x.session.appointment_at || x.session.created_at);
    const first = r.day || completed.map(date).sort()[0];
    if (!first) continue;
    const eligible = completed.filter((v) => date(v) === first);
    if (
      !eligible.length ||
      eligible.every((v) => {
        const b = l.bills[v.session.id];
        return b && b.due > 0 && b.refund === b.due;
      })
    )
      revoke(r);
    else grant(r, first);
  }
}
export async function GET() {
  try {
    const me = await requireStaff();
    const { l, revision } = await load();
    if (me.id !== "owner" && !me.permissions.includes("billing"))
      return ok({
        revision,
        l: { ...emptyLedger(), statements: l.statements.filter((s) => s.person === me.id) },
      });
    const visits = await listDashboardSessions();
    reconcile(l, visits);
    if (me.id !== "owner") {
      const allowed = new Set(
        (
          await sbSelect<{ id: string }>("grooming_sessions", {
            select: "id",
            staff_ids: "cs.{" + me.id + "}",
          })
        ).map((s) => s.id),
      );
      const people = new Set(visits.filter((v) => allowed.has(v.session.id)).map((v) => v.customer.id));
      for (const [id, b] of Object.entries(l.bills)) {
        if (!allowed.has(id)) {
          delete l.bills[id];
          continue;
        }
        b.rates = {};
        b.people = [];
        b.items = b.items.map(({ name, amount }) => ({ name, amount }));
        delete b.tipSplit;
      }
      l.payments = l.payments
        .map((p) => ({
          ...p,
          parts: Object.fromEntries(Object.entries(p.parts).filter(([id]) => allowed.has(id))),
        }))
        .filter((p) => Object.keys(p.parts).length);
      l.refs = l.refs
        .filter((r) => people.has(r.from) || people.has(r.to))
        .map((r) => ({ ...r, rewards: r.rewards.filter((a) => people.has(a.to)) }));
      for (let i = visits.length - 1; i >= 0; i--)
        if (!allowed.has(visits[i].session.id)) visits.splice(i, 1);
      l.log = [];
      l.statements = l.statements.filter((s) => s.person === me.id);
    }
    return ok({ l, revision, visits });
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: Request) {
  try {
    const input = await readJson(req),
      field = (k: string) => stringField(input, k);
    const action = field("action"),
      id = field("id"),
      day = localDay(),
      uid = crypto.randomUUID();
    const me = await requireStaff(["charge", "receive", "refer"].includes(action) ? "billing" : "owner");
    const { l, revision } = await load();
    check(revision === input.revision, "数据已变化，请刷新后核对");
    const visits = await listDashboardSessions();
    reconcile(l, visits);
    const bill = l.bills[id];
    if (action === "refer") {
      const from = field("from");
      if (me.id !== "owner") {
        const assigned = await sbSelect<{ id: string }>("grooming_sessions", {
          select: "id",
          customer_id: "eq." + id,
          staff_ids: "cs.{" + me.id + "}",
          limit: 1,
        });
        check(assigned.length, "请先核对该新客的服务分配");
      }
      check(
        from !== id &&
          visits.some((v) => v.customer.id === id) &&
          visits.some((v) => v.customer.id === from) &&
          !l.refs.some((r) => r.to === id),
        "请核对推荐关系，不能重复登记或推荐自己",
      );
      l.refs.push({ from, to: id, rewards: [] });
    } else if (action === "charge") {
      const visit = visits.find((v) => v.session.id === id);
      check(visit && visit.session.status === "completed", "完成美容后才可结账");
      await checkAssignment(me, id);
      const members = [
        owner,
        ...(await sbSelect<Member>("grooming_staff", { active: "eq.true", select: "id,rate" })),
      ];
      const ids = input.people;
      const people = Array.isArray(ids) ? members.filter((m) => ids.includes(m.id)) : [];
      const items = Array.isArray(input.items)
        ? input.items.map((item: Item) => ({ name: String(item.name).slice(0, 80), amount: item.amount }))
        : [];
      check(me.id === "owner" || !input.discount, "折扣由店主设置");
      charge(l, {
        id,
        customer: visit.customer.id,
        label: visit.dog.name + " · " + visit.customer.name,
        day: localDay(visit.session.appointment_at || visit.session.created_at),
        people: people.map((m) => m.id),
        rates: Object.fromEntries(people.map((m) => [m.id, m.rate])),
        items,
        credit: Number(input.credit),
        discount: Number(input.discount),
        affects: input.affects === true,
        tip: Number(input.tip),
        due: 0,
        paid: 0,
        refund: 0,
        adjustment: 0,
        closed: false,
      });
    } else if (action === "squareReceive") {
      const ids = input.ids;
      check(
        bill &&
          Array.isArray(ids) &&
          ids.includes(id) &&
          ids.every((i) => l.bills[i]?.customer === bill.customer && l.bills[i]?.day === bill.day),
        "请核对同日同一主人的账单",
      );
      const key = (await getCustomer(bill.customer)).square_customer_id;
      check(key, "请先关联 Square 客户");
      const paymentId = field("payment");
      const reference = "sq:" + paymentId;
      check(!l.payments.some((p) => p.id === reference), "该笔 Square 付款已经登记");
      const r = await verifiedReceipt(paymentId, key);
      check(
        r && localDay(r.at) === bill.day && !r.refunded && r.total === input.total && r.tip === input.tip,
        "付款信息已变更或已退款，请重新核对",
      );
      check(
        !r.tip || ids.reduce((n, i) => n + l.bills[i].tip, 0) === r.tip,
        "请先按 Square 实收小费核对账单",
      );
      receive(l, ids, r.total, "Square", bill.day, reference);
    } else if (action === "receive") {
      check(Array.isArray(input.ids), "请选择账单");
      await Promise.all(input.ids.map((i) => checkAssignment(me, i)));
      receive(l, input.ids, Number(input.cents), field("method"), day, uid);
    } else if (action === "refund") {
      check(bill && typeof input.adjust === "boolean", "请确认是否影响提成");
      refund(l, bill, field("original"), Number(input.cents), input.adjust, day, uid);
    } else if (action === "allocate") {
      check(
        bill && Array.isArray(input.splits) && input.splits.length === bill.items.length,
        "请核对分配项目",
      );
      const splits = input.splits;
      bill.items.forEach((item, i) => {
        item.split = i && !splits[i] ? undefined : validSplit(splits[i] as Split, bill.people);
      });
      bill.tipSplit = input.tipSplit ? validSplit(input.tipSplit as Split, bill.people) : undefined;
    } else if (action === "settle" || action === "recalculate") {
      const existing = l.statements.find((s) => s.id === id);
      check((action === "settle" && !existing) || (existing && !existing.paid), "已支付单不可更改");
      const person = existing?.person || field("person"),
        start = existing?.start || field("start"),
        end = existing?.end || field("end");
      check(dayStart(start) <= dayStart(end), "核对起止日期");
      const entries = lines(l, person, start, end, existing?.id);
      check(entries.length, "没有可结算的明细");
      if (existing) existing.lines = entries;
      else l.statements.push({ id: uid, person, start, end, paid: false, lines: entries });
    } else if (action === "paid") {
      const statement = l.statements.find((s) => s.id === id);
      check(statement && !statement.paid, "结算单已支付或不存在");
      statement.paid = true;
    } else throw Error("操作无效");
    reconcile(l, visits);
    l.log.push({ by: me.id, at: new Date().toISOString(), action, id });
    const saved = await sbPatch(
      "grooming_ledger",
      { id: "eq.store", revision: "eq." + revision },
      { data: l, revision: revision + 1 },
    );
    check(saved, "其他人已更新，请刷新后核对");
    return ok();
  } catch (e) {
    return fail(e);
  }
}

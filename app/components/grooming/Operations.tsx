"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { MatchedReceipt } from "@/lib/grooming/payment-match";
import { StaffShell, StaffPanel } from "./StaffShell";
import { permissions, owner, type Member } from "@/lib/grooming/team";
import { balance, earnings, money, sum, type Ledger, type Bill, type Split } from "@/lib/grooming/ledger";
import { localDay, staffTime, type Visit } from "@/lib/grooming/workspace";
import { CircleDollarSign, Users, ChartNoAxesCombined, ClipboardCheck, Gift } from "lucide-react";

type Data = { me: Member; members: Member[]; l: Ledger; revision: number; visits?: Visit[] };
type Send = (action: string, payload: Record<string, unknown>) => void;
const path = "/api/grooming/staff/";
async function request(route: string, body?: object) {
  const r = await fetch(
    path + route,
    body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : { cache: "no-store" },
  );
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "请刷新重试");
  return result;
}
const cents = (n: FormDataEntryValue | null) => Math.round(Number(n) * 100);
function Field({
  label,
  name,
  value = "",
  type = "number",
  required = false,
}: {
  label: string;
  name: string;
  value?: number | string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="staff-field">
      {label}
      <input
        className="staff-input"
        name={name}
        type={type}
        defaultValue={value}
        min={type === "number" ? 0 : undefined}
        step={type === "number" ? "0.01" : undefined}
        required={required}
        autoComplete={type === "password" ? "new-password" : "off"}
      />
    </label>
  );
}
function Form({
  submit,
  children,
  label,
}: {
  submit: (f: FormData) => void;
  children: ReactNode;
  label: string;
}) {
  return (
    <form
      className="staff-form"
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      {children}
      <button className="staff-button">{label}</button>
    </form>
  );
}
function Employee({ m, send }: { m?: Member; send: Send }) {
  return (
    <StaffPanel>
      <details>
        <summary>
          {m ? m.name + " · " + m.rate / 100 + "% · " + (m.active ? "在职" : "已停用") : "添加员工"}
        </summary>
        <Form
          label="保存员工资料"
          submit={(f) =>
            send("team", {
              ...Object.fromEntries(f),
              id: m?.id,
              revision: m?.revision,
              active: f.has("active"),
              rate: cents(f.get("rate")),
              permissions: f.getAll("grants"),
            })
          }
        >
          <div className="staff-form-grid">
            <Field name="name" label="姓名" type="text" required value={m?.name} />
            <Field name="login" label="登录账号 · 英文或数字" required type="text" value={m?.login} />
            <Field
              name="password"
              label={m ? "修改密码 · 留空不变" : "初始密码 · 至少 12 位"}
              type="password"
              required={!m}
            />
            <Field name="rate" label="个人提成率 %" required value={(m?.rate || 0) / 100} />
          </div>
          {Object.entries(permissions).map(([k, v]) => (
            <label key={k}>
              <input
                name="grants"
                value={k}
                type="checkbox"
                defaultChecked={!m || m.permissions.some((p) => p === k)}
              />{" "}
              {v}
            </label>
          ))}
          <label>
            <input type="checkbox" name="active" defaultChecked={m?.active ?? true} /> 启用账号
          </label>
        </Form>
      </details>
    </StaffPanel>
  );
}
function Charge({
  visit: v,
  available,
  team,
  admin,
  send,
}: {
  visit: Visit;
  available: number;
  team: Member[];
  admin: boolean;
  send: Send;
}) {
  const [extras, setExtras] = useState(0);
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const subtotal =
    (amounts.base || 0) + sum(Array.from({ length: extras }, (_, i) => amounts["extra" + i] || 0));
  const total = subtotal + (amounts.tip || 0) - (amounts.discount || 0) - (amounts.credit || 0);

  return (
    <div
      onChange={(e) => {
        const field = e.target;
        if (field instanceof HTMLInputElement && field.type === "number")
          setAmounts({ ...amounts, [field.name]: cents(field.value) });
      }}
    >
      <Form
        label="确认费用并记账"
        submit={(f) =>
          send("charge", {
            id: v.session.id,
            people: f.getAll("people"),
            items: [
              { name: "基础美容", amount: cents(f.get("base")) },
              ...Array.from({ length: extras }, (_, i) => ({
                name: f.get("name" + i),
                amount: cents(f.get("extra" + i)),
              })),
            ],
            tip: cents(f.get("tip")),
            discount: cents(f.get("discount")),
            credit: cents(f.get("credit")),
            affects: f.has("affects"),
          })
        }
      >
        <Field label="基础美容费 $" name="base" required />
        {Array.from({ length: extras }, (_, i) => (
          <div key={i} className="staff-form-grid">
            <Field label="加项名称" name={"name" + i} type="text" required />
            <Field label="金额 $" name={"extra" + i} required />
          </div>
        ))}
        <div className="flex gap-2">
          <button type="button" className="staff-button-secondary" onClick={() => setExtras(extras + 1)}>
            ＋ 加项
          </button>
          {extras > 0 && (
            <button type="button" className="staff-inline" onClick={() => setExtras(extras - 1)}>
              移除末项
            </button>
          )}
        </div>
        <div className="staff-form-grid">
          <Field label="小费 $" name="tip" />
          {admin && <Field label="其他折扣 $" name="discount" />}
          {available > 0 && <Field label={"推荐抵扣 · 可用 " + money(available)} name="credit" />}
        </div>
        {admin && (
          <label>
            <input type="checkbox" name="affects" /> 其他折扣影响员工提成
          </label>
        )}
        <div className="rounded-xl bg-[#eaf4eb] p-4" aria-live="polite">
          <p>服务小计 {money(subtotal)}</p>
          <h2>本次应收 {money(total)}</h2>
        </div>
        <h3>实际服务人员</h3>
        <div className="flex flex-wrap gap-4">
          {team
            .filter((m) => m.active)
            .map((m) => (
              <label key={m.id}>
                <input name="people" type="checkbox" value={m.id} /> {m.name}
              </label>
            ))}
        </div>
      </Form>
    </div>
  );
}
function Allocation({ b, send, name }: { b: Bill; send: Send; name: (id: string) => string }) {
  const row = (key: string, label: string, values?: Split) => (
    <fieldset key={key}>
      <legend>{label}</legend>
      <div className="staff-form-grid">
        {b.people.map((p) => (
          <Field key={p} label={name(p) + " %"} name={key + p} value={values ? (values[p] || 0) / 100 : ""} />
        ))}
      </div>
    </fieldset>
  );
  return (
    <details>
      <summary>
        {b.items[0].split ? "调整分配" : "待分配"} · {b.label} · {b.day}
      </summary>
      <Form
        label="确认分配"
        submit={(f) => {
          const read = (key: string) =>
            b.people.some((p) => f.get(key + p))
              ? Object.fromEntries(b.people.map((p) => [p, cents(f.get(key + p))]))
              : null;
          send("allocate", {
            id: b.id,
            splits: b.items.map((_, i) => read(String(i))),
            tipSplit: read("tip"),
          });
        }}
      >
        <p>各组比例合计 100%。加项留空沿用基础比例，小费留空跟随总业绩。</p>
        {b.items.map((item, i) => row(String(i), item.name + " · " + money(item.amount), item.split))}
        {b.tip > 0 && row("tip", "小费 · " + money(b.tip), b.tipSplit)}
      </Form>
    </details>
  );
}
function SquarePayments({ id, l, send }: { id: string; l: Ledger; send: Send }) {
  const [result, set] = useState<{ day: string; linked: boolean; receipts: MatchedReceipt[] }>();
  const [error, fail] = useState("");
  const [version, reload] = useState(0);
  useEffect(() => {
    let active = true;
    const load = () =>
      request("payments?id=" + encodeURIComponent(id))
        .then((d) => {
          if (active) {
            set(d);
            fail("");
          }
        })
        .catch((e) => {
          if (active) fail(e.message);
        });
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id, version]);
  const bill = l.bills[id];
  return (
    <StaffPanel>
      <h2>Square 实收 {result?.day}</h2>
      <p>按已关联的主人和美容日期查找加元付款。仅登记实收，不会再次扣款。</p>
      {error ? (
        <p role="alert">{error}</p>
      ) : !result ? (
        <p>正在查询…</p>
      ) : !result.linked ? (
        <p>请先在狗狗档案关联 Square 客户。</p>
      ) : !result.receipts.length ? (
        <p>当天暂无匹配的已完成付款。</p>
      ) : (
        result.receipts.map((r) => {
          const recorded = l.payments.find((p) => p.id === "sq:" + r.id);
          const refunded = recorded
            ? -sum(
                l.payments.filter((p) => p.original === recorded.id).flatMap((p) => Object.values(p.parts)),
              )
            : 0;
          return (
            <div key={r.id} className="staff-form py-3">
              <strong>
                {staffTime(r.at, true)} · 净收 {money(r.net)} · 尾号 {r.id.slice(-6)}
              </strong>
              <p>
                原收 {money(r.total)} · 含小费 {money(r.tip)} · 已退 {money(r.refunded)}
              </p>
              {recorded ? (
                <p>
                  {refunded !== r.refunded ? "退款金额有变化，请核对账本" : "已登记"} ·{" "}
                  {Object.keys(recorded.parts)
                    .map((i) => l.bills[i]?.label)
                    .join("、")}
                </p>
              ) : r.refunded ? (
                <p>含退款，请人工核对后登记。</p>
              ) : !bill || bill.closed ? (
                <p>请选择已记账、未结清的服务。</p>
              ) : (
                <Form
                  label="确认登记这笔 Square 实收"
                  submit={(f) =>
                    send("squareReceive", {
                      id,
                      ids: [id, ...f.getAll("extra")],
                      payment: r.id,
                      total: r.total,
                      tip: r.tip,
                    })
                  }
                >
                  <p>
                    {bill.label} · 待收 {money(bill.due - bill.paid)}
                  </p>
                  {Object.values(l.bills)
                    .filter(
                      (b) => b.id !== id && b.customer === bill.customer && b.day === bill.day && !b.closed,
                    )
                    .map((b) => (
                      <label key={b.id}>
                        <input type="checkbox" name="extra" value={b.id} /> 合并 {b.label} ·{" "}
                        {money(b.due - b.paid)}
                      </label>
                    ))}
                </Form>
              )}
            </div>
          );
        })
      )}
      <button type="button" className="staff-inline" onClick={() => reload((x) => x + 1)}>
        刷新 Square 实收
      </button>
    </StaffPanel>
  );
}
export default function Operations({ locale, visit }: { locale: "zh" | "en"; visit?: string }) {
  const [data, setData] = useState<Data>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [tab, setTab] = useState(""),
    [selected, setSelected] = useState(visit || "");
  const [start, setStart] = useState(localDay().slice(0, 8) + "01"),
    [end, setEnd] = useState(localDay());
  async function refresh() {
    const [team, ledger] = await Promise.all([request("team"), request("ledger")]);
    setData({ ...team, ...ledger });
  }
  useEffect(() => {
    void refresh().catch((e) => setError(e.message));
  }, []);
  async function send(action: string, body: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request(action === "team" ? "team" : "ledger", { action, revision: data?.revision, ...body });
      await refresh();
      setNotice("已保存");
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败");
      window.scrollTo(0, 0);
    } finally {
      setBusy(false);
    }
  }
  const admin = data?.me.id === "owner",
    team = [owner, ...(data?.members || [])],
    name = (id: string) => team.find((m) => m.id === id)?.name || "历史员工";
  const mayBill = admin || data?.me.permissions.includes("billing");
  const page = tab || (mayBill ? "收款" : "结算");
  const l = data?.l,
    visits = data?.visits || [],
    v = visits.find((x) => x.session.id === selected),
    bills = Object.values(l?.bills || {}),
    people = new Map(visits.map((x) => [x.customer.id, x.customer.name]));
  const unpaid = bills.filter((b) => !b.closed && (!v || b.customer === v.customer.id));
  const dates = (
    <div className="staff-form-grid">
      <label>
        起始日期
        <input type="date" className="staff-input" value={start} onChange={(e) => setStart(e.target.value)} />
      </label>
      <label>
        截止日期
        <input type="date" className="staff-input" value={end} onChange={(e) => setEnd(e.target.value)} />
      </label>
    </div>
  );
  const pending = bills.filter((b) => !b.items[0].split);
  const filtered = bills.filter((b) => b.day >= start && b.day <= end);
  const payments = l?.payments.filter((p) => p.day >= start && p.day <= end) || [];
  return (
    <StaffShell
      locale={locale}
      active="manage"
      title="经营管理"
      subtitle={data?.me.name}
      onRefresh={() => location.reload()}
    >
      <div className="operations">
        {error && (
          <div role="alert" className="staff-alert staff-error">
            {error.includes("schema cache") ? "请先在测试库应用 grooming-operations.sql。" : error}
          </div>
        )}
        {notice && <p role="status">{notice}</p>}
        {!data && !error && <p>正在读取账务…</p>}
        {l && data && (
          <>
            <nav className="flex flex-wrap gap-2">
              {[
                { label: "收款", icon: CircleDollarSign, show: mayBill },
                { label: "推荐", icon: Gift, show: mayBill },
                { label: "员工", icon: Users, show: admin },
                { label: "结算", icon: ClipboardCheck, show: true },
                { label: "统计", icon: ChartNoAxesCombined, show: admin },
              ]
                .filter((i) => i.show)
                .map(({ label, icon: Icon }) => (
                  <button
                    key={label}
                    className={page === label ? "staff-button" : "staff-button-secondary"}
                    onClick={() => {
                      setTab(label);
                      setNotice("");
                      setError("");
                    }}
                  >
                    <Icon size={16} />
                    {label}
                  </button>
                ))}
            </nav>
            <fieldset
              disabled={busy}
              className="grid min-w-0 gap-4"
              key={data.revision + page + data.members.map((m) => m.revision).join("")}
            >
              {page === "员工" && admin && (
                <>
                  <Employee send={send} />
                  {data.members.map((m) => (
                    <Employee key={m.id} m={m} send={send} />
                  ))}
                </>
              )}
              {page === "收款" && mayBill && (
                <>
                  <StaffPanel>
                    <h2>本次美容</h2>
                    <select
                      className="staff-input"
                      value={selected}
                      onChange={(e) => setSelected(e.target.value)}
                    >
                      <option value="">选择已完成的美容记录</option>
                      {visits
                        .filter((x) => x.session.status === "completed")
                        .map((x) => (
                          <option key={x.session.id} value={x.session.id}>
                            {x.dog.name} · {x.customer.name} ·{" "}
                            {staffTime(x.session.appointment_at || x.session.created_at)}{" "}
                            {l.bills[x.session.id] ? "已记账" : ""}
                          </option>
                        ))}
                    </select>
                    {v && !l.bills[selected] && (
                      <Charge
                        key={selected}
                        visit={v}
                        admin={!!admin}
                        team={team}
                        available={balance(l, v.customer.id)}
                        send={send}
                      />
                    )}
                  </StaffPanel>
                  {admin && v && <SquarePayments key={selected} id={selected} l={l} send={send} />}
                  <StaffPanel>
                    <h2>待收款 · {unpaid.length}</h2>
                    {unpaid.length > 0 ? (
                      <Form
                        label="确认已收到款项"
                        submit={(f) => {
                          const ids = f.getAll("ids");
                          send("receive", {
                            ids,
                            method: f.get("method"),
                            cents: f.get("amount")
                              ? cents(f.get("amount"))
                              : sum(unpaid.filter((b) => ids.includes(b.id)).map((b) => b.due - b.paid)),
                          });
                        }}
                      >
                        {unpaid.map((b) => (
                          <label key={b.id}>
                            <input
                              name="ids"
                              value={b.id}
                              defaultChecked={b.id === selected}
                              type="checkbox"
                            />{" "}
                            {b.label} · 未收 {money(b.due - b.paid)} / {money(b.due)}
                          </label>
                        ))}
                        <p>同一主人的账单可合并。混合付款请按方式逐笔登记。</p>
                        <select name="method" className="staff-input">
                          {["现金", "电子转账", "银行卡", "其他"].map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                        <Field name="amount" label="本次实收 $ · 留空收齐所选余额" />
                      </Form>
                    ) : (
                      <p>当前没有待收款项</p>
                    )}
                  </StaffPanel>
                  {bills
                    .filter((b) => !v || b.customer === v.customer.id)
                    .reverse()
                    .map((b) => (
                      <StaffPanel key={b.id}>
                        <details open={selected === b.id}>
                          <summary>
                            {b.label} · {b.day} · 净收 {money(b.paid - b.refund)}
                          </summary>
                          {b.items.map((i, k) => (
                            <p key={k}>
                              {i.name} {money(i.amount)}
                            </p>
                          ))}
                          <p>
                            折扣 {money(b.discount)} · 推荐 {money(b.credit)} · 小费 {money(b.tip)}
                          </p>
                          {l.payments
                            .filter((p) => p.parts[b.id])
                            .map((p) => (
                              <div key={p.id}>
                                <p>
                                  {p.day} · {p.method} {money(p.parts[b.id])}
                                </p>
                                {admin && b.closed && !p.original && (
                                  <details>
                                    <summary>登记退款</summary>
                                    <Form
                                      label="确认已退款"
                                      submit={(f) => {
                                        const amount = cents(f.get("amount"));
                                        const before = earnings(b);
                                        const after = earnings({
                                          ...b,
                                          adjustment: b.adjustment + (f.has("adjust") ? amount : 0),
                                        });
                                        const preview = b.people
                                          .map(
                                            (id) =>
                                              name(id) +
                                              " · " +
                                              (before[id]
                                                ? money(before[id].commission) +
                                                  " → " +
                                                  money(after[id].commission)
                                                : "待分配"),
                                          )
                                          .join("\n");
                                        if (
                                          !confirm("登记已退款 " + money(amount) + "？\n员工提成\n" + preview)
                                        )
                                          return;
                                        send("refund", {
                                          id: b.id,
                                          original: p.id,
                                          cents: cents(f.get("amount")),
                                          adjust: f.has("adjust"),
                                        });
                                      }}
                                    >
                                      <Field name="amount" label="退款金额 $" required />
                                      <label>
                                        <input name="adjust" type="checkbox" /> 同步调整员工提成
                                      </label>
                                    </Form>
                                  </details>
                                )}
                              </div>
                            ))}
                        </details>
                      </StaffPanel>
                    ))}
                </>
              )}
              {page === "推荐" && mayBill && (
                <>
                  <StaffPanel>
                    <h2>推荐好友 · 双方各减 $10</h2>
                    <Form label="核实并登记推荐" submit={(f) => send("refer", Object.fromEntries(f))}>
                      {["from", "id"].map((k) => (
                        <label key={k}>
                          {k === "from" ? "推荐人" : "首次到店的朋友"}
                          <select className="staff-input" name={k} required>
                            <option value="">选择主人</option>
                            {Array.from(people).map(([id, text]) => (
                              <option key={id} value={id}>
                                {text} · {visits.find((x) => x.customer.id === id)?.dog.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </Form>
                  </StaffPanel>
                  {l.refs.map((r) => (
                    <StaffPanel key={r.to}>
                      <h3>
                        {people.get(r.from)} → {people.get(r.to)}
                      </h3>
                      <p>{r.void ? "已撤销" : r.day || "待完成首次美容"}</p>
                      {r.rewards.map((a) => (
                        <p key={a.to}>
                          {people.get(a.to)} · 可用余额 {money(balance(l, a.to))}{" "}
                          {a.review ? "已用待核对 " + money(a.review) : ""}
                        </p>
                      ))}
                    </StaffPanel>
                  ))}
                </>
              )}
              {page === "结算" && (
                <>
                  {admin && (
                    <>
                      <StaffPanel>
                        <h2>业绩分配 · {pending.length} 笔待处理</h2>
                        {bills
                          .filter((b) => b.people.length > 1)
                          .sort((a, b) => Number(!!a.items[0].split) - Number(!!b.items[0].split))
                          .map((b) => (
                            <Allocation b={b} key={b.id} name={name} send={send} />
                          ))}
                      </StaffPanel>
                      <StaffPanel>
                        <h2>生成结算单</h2>
                        <Form
                          label="结算已确认部分"
                          submit={(f) => send("settle", { person: f.get("person"), start, end })}
                        >
                          <select className="staff-input" name="person">
                            {team.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                          <div className="flex flex-wrap gap-2">
                            {[7, 14, 0].map((days) => (
                              <button
                                type="button"
                                className="staff-button-secondary"
                                key={days}
                                onClick={() => {
                                  const d = new Date((end || localDay()) + "T12:00:00Z");
                                  d.setUTCDate(days ? d.getUTCDate() - days + 1 : 1);
                                  setStart(localDay(d));
                                }}
                              >
                                {days === 7 ? "一周" : days ? "两周" : "本月"}
                              </button>
                            ))}
                          </div>
                          {dates}
                          <p>包含此前尚未结算的已收齐服务。待分配项目确认后补计。</p>
                        </Form>
                      </StaffPanel>
                    </>
                  )}
                  {!l.statements.length && <StaffPanel>还没有结算单</StaffPanel>}
                  {l.statements
                    .slice()
                    .reverse()
                    .map((s) => (
                      <StaffPanel key={s.id}>
                        <h2>
                          {name(s.person)} · {money(sum(s.lines.map((x) => x.commission + x.tip)))}
                        </h2>
                        <p>
                          {s.start} 至 {s.end} · {s.paid ? "已支付" : "未支付"}
                        </p>
                        {s.lines.map((x) => (
                          <p key={x.id}>
                            {x.day} {x.label} · 业绩 {money(x.performance)} · 提成 {money(x.commission)} ·
                            小费 {money(x.tip)}
                          </p>
                        ))}
                        {admin && !s.paid && (
                          <div className="flex gap-2">
                            <button
                              className="staff-button-secondary"
                              onClick={() => send("recalculate", { id: s.id })}
                            >
                              重新核算
                            </button>
                            <button
                              className="staff-button"
                              onClick={() => {
                                if (confirm("确认已支付？更正差额将计入下期。")) send("paid", { id: s.id });
                              }}
                            >
                              标记已支付
                            </button>
                          </div>
                        )}
                      </StaffPanel>
                    ))}
                </>
              )}
              {page === "统计" && admin && (
                <>
                  <StaffPanel>{dates}</StaffPanel>
                  <div className="staff-grid">
                    {Object.entries({
                      服务额: sum(filtered.flatMap((b) => b.items.map((i) => i.amount))),
                      折扣及推荐: sum(filtered.map((b) => b.discount + b.credit)),
                      "净收款（含小费）": sum(payments.flatMap((p) => Object.values(p.parts))),
                      退款: -sum(payments.filter((p) => p.original).flatMap((p) => Object.values(p.parts))),
                      已分配提成: sum(
                        filtered.flatMap((b) => Object.values(earnings(b)).map((e) => e.commission)),
                      ),
                      小费: sum(filtered.map((b) => b.tip)),
                    }).map(([key, value]) => (
                      <StaffPanel key={key}>
                        <p>{key}</p>
                        <h2>{money(value)}</h2>
                      </StaffPanel>
                    ))}
                  </div>
                  <StaffPanel>
                    <p>净收款和退款按收款日期，其余按服务日期。个人业绩仅含结清且已分配的服务。</p>
                    {team.map((m) => (
                      <p key={m.id}>
                        {m.name} · {money(sum(filtered.map((b) => earnings(b)[m.id]?.performance || 0)))}
                      </p>
                    ))}
                  </StaffPanel>
                </>
              )}
            </fieldset>
          </>
        )}
      </div>
    </StaffShell>
  );
}

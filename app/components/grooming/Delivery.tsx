"use client";
import { useEffect, useState } from "react";
import { staffTime } from "@/lib/grooming/workspace";
type Info = {
  collected?: string;
  published?: string;
  ready: boolean;
  choices: { id: string; name: string }[];
  messages: { group: string; state: string; kind: string; time?: string }[];
};
const labels: Record<string, string> = {
  pickup: "接回短信",
  call: "AI 电话",
  follow: "补发短信",
  change: "时间变更",
  reportSMS: "报告短信",
  reportEmail: "报告邮件",
  manual: "需人工跟进",
  sent: "已发送",
  queued: "等待发送",
  sending: "发送中",
  confirmed: "已确认",
  failed: "失败",
  cancelled: "已停止",
};
export default function Delivery({ id, completed = false }: { id: string; completed?: boolean }) {
  const [info, set] = useState<Info>(),
    [busy, wait] = useState(false),
    [message, notify] = useState(""),
    [consent, permit] = useState(false);
  async function post(body: object) {
    const r = await fetch("/api/grooming/staff/delivery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, consent, ...body }),
    });
    const v = await r.json();
    if (!r.ok) throw Error(v.error || "操作失败");
    return v;
  }
  async function run(body?: object) {
    wait(true);
    notify("");
    try {
      if (body) await post(body);
      set(await post({ action: "load" }));
      if (body) notify("已记录，请核对下方状态");
    } catch (e) {
      notify(e instanceof Error ? e.message : "请稍后重试");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!info?.ready) return;
    const timer = setInterval(() => {
      if (!busy)
        void post({ action: "load" })
          .then(set)
          .catch(() => {});
    }, 20000);
    return () => clearInterval(timer);
  });
  const open = info?.messages.find(
    (m) => m.kind === "pickup" && ["queued", "sending", "sent", "manual", "confirmed"].includes(m.state),
  );
  return (
    <details
      className="staff-panel my-3"
      onToggle={(e) => {
        if (e.currentTarget.open && !info && !busy) void run();
      }}
    >
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">
        {completed ? "发布报告与接回通知" : "通知接回"}
      </summary>
      <p role="status" className="text-sm">
        {busy ? "正在处理…" : message}
      </p>
      {info && (
        <fieldset disabled={busy} className="staff-form min-w-0">
          {!info.ready ? (
            <p className="staff-alert">外发未配置，请人工联系。确认发布后可复制客人链接。</p>
          ) : (
            <label>
              <input type="checkbox" checked={consent} onChange={(e) => permit(e.target.checked)} />{" "}
              已核实接收人、联系许可及退订情况
            </label>
          )}
          {completed && (
            <>
              <p>{info.published ? "已发布 · " + staffTime(info.published) : "报告草稿 · 仅员工可预览"}</p>
              <button className="staff-button-secondary" onClick={() => run({ action: "publish" })}>
                {info.published ? "确认更新，不重发" : "确认发布到客人页"}
              </button>
              {info.ready && (
                <button
                  className="staff-button"
                  disabled={!consent}
                  onClick={() => run({ action: "publish", send: true, sms: true, email: true })}
                >
                  确认发布并发送短信和邮件
                </button>
              )}
            </>
          )}
          {completed &&
            (info.collected ? (
              <p>已接走 · {staffTime(info.collected)}</p>
            ) : (
              <button
                className="staff-button-secondary"
                onClick={() => {
                  if (confirm("确认已接走？同组待发通知将停止。")) void run({ action: "collected" });
                }}
              >
                标记已接走
              </button>
            ))}
          {info.ready && !info.collected && (
            <form
              className="staff-form"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run({
                  action: open ? "change" : "pickup",
                  minutes: f.get("minutes"),
                  ids: [id, ...f.getAll("other")],
                  voice: f.has("voice"),
                });
              }}
            >
              <h3>接回通知</h3>
              {info.choices.map((d) => (
                <label key={d.id}>
                  <input type="checkbox" name="other" value={d.id} disabled={d.id === id} defaultChecked />{" "}
                  {d.name}
                </label>
              ))}
              <label>
                预计多少分钟后接回
                <input
                  className="staff-input"
                  type="number"
                  name="minutes"
                  defaultValue={30}
                  min={1}
                  max={480}
                  required
                />
              </label>
              {!open && (
                <label>
                  <input type="checkbox" name="voice" /> 客人同意未确认时接听自动电话
                </label>
              )}
              <button className="staff-button" disabled={!consent}>
                {open ? "只发送改时短信" : "发送接回短信"}
              </button>
            </form>
          )}
          {open && open.state !== "confirmed" && (
            <button
              className="staff-button-secondary"
              onClick={() => run({ action: "stop", group: open.group })}
            >
              停止后续跟进
            </button>
          )}
          {info.messages.map((m) => (
            <div key={m.kind + m.group}>
              {labels[m.kind]} · {labels[m.state]} {m.time && staffTime(m.time, true)}{" "}
              {m.state === "failed" && m.kind.startsWith("report") && (
                <button
                  className="staff-inline"
                  disabled={!consent}
                  onClick={() => run({ action: "retry", kind: m.kind, group: m.group })}
                >
                  重试此渠道
                </button>
              )}
            </div>
          ))}
          <button className="staff-inline" onClick={() => run()}>
            刷新状态
          </button>
        </fieldset>
      )}
    </details>
  );
}

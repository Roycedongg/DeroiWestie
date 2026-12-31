"use client";
import { useState } from "react";
type Result = { id: string; name: string; phone?: string; email?: string };
export default function SquareLink({ customer, linked }: { customer: string; linked: boolean }) {
  const [rows, setRows] = useState<Result[]>([]),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  async function run(payload: Record<string, string>) {
    setBusy(true);
    try {
      async function post(extra: object) {
        const r = await fetch("/api/grooming/staff/square", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ customer, ...extra }),
        });
        const v = await r.json();
        if (!r.ok) throw Error(v.error);
        return v;
      }
      const v = await post(payload);
      if (v.linked) {
        location.reload();
        return;
      }
      if (v.rows) {
        setRows(v.rows);
        setStatus(v.rows.length ? "请核对姓名和联系方式" : "没有匹配结果，请尝试电话或 #ID");
        return;
      }
      if (v.before === v.after) {
        setStatus("姓名已同步");
        return;
      }
      if (confirm("确认更新 Square 客人姓名？\n" + v.before + " → " + v.after)) {
        await post({ confirm: v.after, before: v.before });
        setStatus("已更新 Square 姓名");
      }
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "连接失败");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-2">
      {linked ? (
        <button disabled={busy} className="staff-button-secondary" onClick={() => run({})}>
          预览 Square 姓名
        </button>
      ) : (
        <form
          className="staff-form"
          onSubmit={(e) => {
            e.preventDefault();
            run({ q: String(new FormData(e.currentTarget).get("q")) });
          }}
        >
          <input
            required
            name="q"
            aria-label="搜索 Square 客人"
            placeholder="姓名、电话、邮箱或 #ID"
            className="staff-input"
          />
          <button disabled={busy} className="staff-button-secondary">
            搜索 Square 客人
          </button>
        </form>
      )}
      <p role="status">{busy ? "正在核对…" : status}</p>
      {rows.map((r) => (
        <button
          key={r.id}
          disabled={busy}
          className="staff-button-secondary"
          onClick={() => {
            if (confirm("确认关联 " + r.name + " 及主人名下的狗狗？")) run({ square: r.id });
          }}
        >
          {r.name} · {r.phone} {r.email} · 关联
        </button>
      ))}
    </div>
  );
}

"use client";
import { useState } from "react";
import type { Member } from "@/lib/grooming/team";
export default function Assignment({ id, assigned }: { id: string; assigned: string[] }) {
  const [members, set] = useState<Member[]>(),
    [status, notify] = useState("");
  return (
    <details
      className="staff-panel my-3"
      onToggle={async (e) => {
        if (e.currentTarget.open && !members)
          try {
            const r = await fetch("/api/grooming/staff/team");
            if (!r.ok) throw Error();
            set((await r.json()).members);
          } catch {
            notify("员工资料暂不可用");
          }
      }}
    >
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">安排美容师</summary>
      {members && (
        <form
          className="staff-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const ids = new FormData(e.currentTarget).getAll("staff");
            try {
              const r = await fetch("/api/grooming/staff/team", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "assign", visit: id, ids }),
              });
              if (!r.ok) throw Error();
              notify("已更新，可由指定员工处理");
            } catch {
              notify("保存失败，请刷新重试");
            }
          }}
        >
          <p>勾选可以处理本次美容的员工，留空仅店主可操作。结账时再核对实际服务人员。</p>
          {members
            .filter((m) => m.active)
            .map((m) => (
              <label key={m.id} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name="staff" value={m.id} defaultChecked={assigned.includes(m.id)} />
                {m.name}
              </label>
            ))}
          <button className="staff-button">保存安排</button>
        </form>
      )}
      <p role="status">{status}</p>
    </details>
  );
}

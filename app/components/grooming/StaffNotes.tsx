"use client";

import { Check, LockKeyhole, Plus, Save } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { GroomingSessionBundle } from "@/lib/grooming/types";

const HABITS = ["怕吹风", "不喜欢剪指甲", "怕水", "不喜欢摸脚", "需要安抚"];
type Field = "request" | "habits";
type Draft = Partial<Record<Field, { original: string; value: string }>>;

export default function StaffNotes({
  bundle,
  compact = false,
  busy,
  setSaving,
  onSaved,
}: {
  bundle: GroomingSessionBundle;
  compact?: boolean;
  busy: boolean;
  setSaving: (saving: boolean) => void;
  onSaved: (changes: Partial<Record<Field, string>>) => void;
}) {
  const [draft, setDraft] = useState<Draft>({});
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const saved = { request: bundle.session.internal_notes ?? "", habits: bundle.dog.notes ?? "" };
  const habits = draft.habits?.value ?? saved.habits;
  const lines = habits.split(/\r?\n/);
  const dirty = Boolean(draft.request || draft.habits);

  function change(field: Field, value: string) {
    setFeedback("");
    setError("");
    const original = draft[field]?.original ?? saved[field];
    setDraft({ ...draft, [field]: value === saved[field] ? undefined : { original, value } });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!dirty || busy) return;
    setSaving(true);
    setError("");
    setFeedback("保存中…");
    try {
      const response = await fetch(`/api/grooming/staff/sessions/${bundle.session.id}/notes`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (response.status === 401) throw new Error("登录已过期，请先复制草稿，再重新登录。");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "保存失败，请重试。");
      onSaved({ request: draft.request?.value.trim(), habits: draft.habits?.value.trim() });
      setDraft({});
      setFeedback("已保存");
    } catch (err) {
      setFeedback("");
      setError(err instanceof Error ? err.message : "保存失败，请重试。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="staff-form staff-notes" onSubmit={save} aria-label="美容需求与习惯">
      {!compact && <div className="staff-notes-heading">
        <h2>美容需求与习惯</h2>
        <span><LockKeyhole size={14} />仅美容师可见</span>
      </div>}
      <label className="staff-field">
        本次美容需求
        <textarea
          className="staff-input"
          rows={2}
          placeholder="例如，身体留 1 厘米，脸修圆，尾巴留长"
          value={draft.request?.value ?? saved.request}
          disabled={busy}
          onChange={(event) => change("request", event.target.value)}
        />
      </label>
      <div className="staff-field">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <label htmlFor="staff-habits">狗狗习惯与护理备注</label>
          <span className="text-xs font-normal">保存到狗狗档案，下次自动显示</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {HABITS.map((habit) => {
            const selected = lines.some((line) => line.trim() === habit);
            return (
              <button
                className="staff-habit"
                key={habit}
                type="button"
                aria-pressed={selected}
                disabled={busy}
                onClick={() => change("habits", selected
                  ? lines.filter((line) => line.trim() !== habit).join("\n")
                  : [habits.trimEnd(), habit].filter(Boolean).join("\n"))}
              >
                {selected ? <Check size={15} /> : <Plus size={15} />}
                {habit}
              </button>
            );
          })}
        </div>
        <textarea
          id="staff-habits"
          className="staff-input"
          rows={2}
          placeholder="例如，先用低风速吹身体，最后吹脸"
          value={habits}
          disabled={busy}
          onChange={(event) => change("habits", event.target.value)}
        />
      </div>
      {error && <p role="alert" className="staff-alert staff-error">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button className="staff-button" disabled={busy || !dirty}>
          <Save size={16} />保存需求与习惯
        </button>
        <span role="status" className="text-sm">{feedback || (dirty && "尚未保存")}</span>
      </div>
    </form>
  );
}

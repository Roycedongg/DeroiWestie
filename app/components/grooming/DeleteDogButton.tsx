"use client";

import { useState } from "react";

export default function DeleteDogButton({
  dogId,
  dogName,
  locale,
}: {
  dogId: string;
  dogName: string;
  locale: "zh" | "en";
}) {
  const [open, setOpen] = useState(false);
  const [confirmName, setConfirmName] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function deleteDog() {
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/grooming/staff/dogs/${dogId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmName }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "删除失败");
      window.location.href = `/${locale}/grooming/staff/dogs`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败");
    } finally {
      setDeleting(false);
    }
  }

  if (!open) {
    return (
      <button type="button" className="staff-button-danger" onClick={() => setOpen(true)}>
        归档或删除档案
      </button>
    );
  }

  return (
    <div className="rounded-3xl border border-red-200 bg-red-50 p-5">
      <div className="text-sm font-semibold text-red-900">确认归档或删除 {dogName} 的完整档案？</div>
      <p className="mt-2 text-sm text-red-800">
        有美容历史的狗狗将归档并保留照片和记录。没有历史的空档案将永久删除。
      </p>
      <label className="mt-4 block text-sm font-semibold text-red-900">
        输入狗狗名字确认
        <input
          className="staff-input"
          value={confirmName}
          onChange={(event) => setConfirmName(event.target.value)}
          placeholder={dogName}
        />
      </label>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="staff-button-danger"
          disabled={deleting || confirmName !== dogName}
          onClick={() => void deleteDog()}
        >
          {deleting ? "删除中…" : "确认归档或删除"}
        </button>
        <button
          type="button"
          className="staff-button-secondary"
          disabled={deleting}
          onClick={() => {
            setOpen(false);
            setConfirmName("");
            setError("");
          }}
        >
          取消
        </button>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { buttonClass, outlineButtonClass } from "@/app/components/grooming/ui";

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
      window.location.href = `/${locale}/grooming/dogs`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败");
    } finally {
      setDeleting(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        className="inline-flex items-center justify-center rounded-2xl border border-red-200 bg-white px-5 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-50"
        onClick={() => setOpen(true)}
      >
        删除狗狗档案
      </button>
    );
  }

  return (
    <div className="rounded-3xl border border-red-200 bg-red-50 p-5">
      <div className="text-sm font-semibold text-red-900">确认删除 {dogName} 的完整档案？</div>
      <p className="mt-2 text-sm text-red-800">
        这会删除这只狗的所有美容记录、健康记录、图片记录，并尝试删除已上传照片。此操作不可恢复。
      </p>
      <label className="mt-4 block text-sm font-semibold text-red-900">
        输入狗狗名字确认
        <input
          className="mt-2 w-full rounded-2xl border border-red-200 bg-white px-4 py-3 text-sm text-ink-900 outline-none"
          value={confirmName}
          onChange={(event) => setConfirmName(event.target.value)}
          placeholder={dogName}
        />
      </label>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className={buttonClass}
          disabled={deleting || confirmName !== dogName}
          onClick={() => void deleteDog()}
        >
          {deleting ? "删除中…" : "确认删除"}
        </button>
        <button type="button" className={outlineButtonClass} onClick={() => setOpen(false)}>
          取消
        </button>
      </div>
    </div>
  );
}

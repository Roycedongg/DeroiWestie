"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { GroomingPhoto, GroomingSessionBundle, GroomingStatus } from "@/lib/grooming/types";
import {
  PHOTO_CATEGORIES,
  STATUS_OPTIONS,
  buttonClass,
  categoryLabel,
  formatDateTime,
  inputClass,
  outlineButtonClass,
  statusLabel,
} from "@/app/components/grooming/ui";

type ApiBundle = GroomingSessionBundle & { shareUrl: string };

const EMPTY_HEALTH = {
  ears: "",
  nails: "",
  paw_pads: "",
  skin: "",
  teeth: "",
  matting: "",
  abnormalities: "",
  vet_recommendation: "",
};

export default function StaffSessionClient({ locale, sessionId }: { locale: "zh" | "en"; sessionId: string }) {
  const [bundle, setBundle] = useState<ApiBundle | null>(null);
  const [error, setError] = useState("");
  const [squareSyncMessage, setSquareSyncMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [updateTitle, setUpdateTitle] = useState("");
  const [updateBody, setUpdateBody] = useState("");
  const [photoCategory, setPhotoCategory] = useState("ears");
  const [photoNote, setPhotoNote] = useState("");
  const [photoVisible, setPhotoVisible] = useState(true);
  const [health, setHealth] = useState(EMPTY_HEALTH);

  const load = useCallback(async () => {
    setError("");
    const res = await fetch(`/api/grooming/staff/sessions/${sessionId}`, { cache: "no-store" });
    const json = (await res.json()) as (ApiBundle & { ok?: boolean; error?: string });
    if (!res.ok) {
      setError(json.error || "加载失败");
      return;
    }
    setBundle(json);
    setHealth({
      ears: json.healthCheck?.ears || "",
      nails: json.healthCheck?.nails || "",
      paw_pads: json.healthCheck?.paw_pads || "",
      skin: json.healthCheck?.skin || "",
      teeth: json.healthCheck?.teeth || "",
      matting: json.healthCheck?.matting || "",
      abnormalities: json.healthCheck?.abnormalities || "",
      vet_recommendation: json.healthCheck?.vet_recommendation || "",
    });
  }, [sessionId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function changeStatus(status: GroomingStatus) {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/grooming/staff/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, visibleToClient: true }),
      });
      const json = (await res.json()) as { error?: string; squareSync?: SquareSyncResult };
      if (!res.ok) throw new Error(json.error || "更新失败");
      setSquareSyncMessage(squareSyncText(json.squareSync));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新失败");
    } finally {
      setSaving(false);
    }
  }

  async function addTimelineUpdate(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/grooming/staff/sessions/${sessionId}/updates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: updateTitle, body: updateBody, visibleToClient: true }),
      });
      const json = (await res.json()) as { error?: string; squareSync?: SquareSyncResult };
      if (!res.ok) throw new Error(json.error || "添加失败");
      setSquareSyncMessage(squareSyncText(json.squareSync));
      setUpdateTitle("");
      setUpdateBody("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "添加失败");
    } finally {
      setSaving(false);
    }
  }

  async function uploadPhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const file = new FormData(formElement).get("file");
    if (!(file instanceof File) || !file.name) return;

    setSaving(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("category", photoCategory);
      form.set("note", photoNote);
      form.set("visibleToClient", String(photoVisible));

      const res = await fetch(`/api/grooming/staff/sessions/${sessionId}/photos`, {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as { error?: string; squareSync?: SquareSyncResult };
      if (!res.ok) throw new Error(json.error || "上传失败");
      setSquareSyncMessage(squareSyncText(json.squareSync));
      formElement.reset();
      setPhotoNote("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传失败");
    } finally {
      setSaving(false);
    }
  }

  async function saveHealth(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/grooming/staff/sessions/${sessionId}/health`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...health, visible_to_client: true }),
      });
      const json = (await res.json()) as { error?: string; squareSync?: SquareSyncResult };
      if (!res.ok) throw new Error(json.error || "保存失败");
      setSquareSyncMessage(squareSyncText(json.squareSync));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function copyShareLink() {
    if (!bundle) return;
    await navigator.clipboard.writeText(bundle.shareUrl);
    alert("客人链接已复制");
  }

  if (!bundle) {
    return (
      <Shell>
        <Link className="text-sm font-semibold text-brand-700" href={`/${locale}/grooming/staff`}>← 返回后台</Link>
        <Card>{error || "正在加载美容进程…"}</Card>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link className="text-sm font-semibold text-brand-700" href={`/${locale}/grooming/staff`}>← 返回后台</Link>
        <button className={outlineButtonClass} onClick={() => void load()}>刷新</button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-6">
          <Card>
            <p className="text-xs font-semibold tracking-wide text-brand-700">GROOMING SESSION</p>
            <h1 className="mt-2 text-3xl font-bold">{bundle.dog.name}</h1>
            <p className="mt-2 text-sm text-ink-600">
              主人：{bundle.customer.name} · 犬种：{bundle.dog.breed || "-"} · 年龄：{bundle.dog.age || "-"}
            </p>
            <div className="mt-4 rounded-2xl bg-brand-50 p-4">
              <div className="text-sm font-semibold text-brand-900">客人实时链接</div>
              <div className="mt-2 break-all text-xs text-brand-800">{bundle.shareUrl}</div>
              {bundle.shareUrl.includes("localhost") || bundle.shareUrl.includes("127.0.0.1") ? (
                <p className="mt-2 text-xs text-amber-700">
                  手机不能打开 localhost。手机测试请用电脑的 Network 地址打开后台，例如 http://192.168.x.x:3000，再复制这里的新链接。
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button className={buttonClass} onClick={() => void copyShareLink()}>复制给客人</button>
                <Link className={outlineButtonClass} href={bundle.shareUrl} target="_blank">打开客人页</Link>
                <Link className={outlineButtonClass} href={`/${locale}/grooming/dogs/${bundle.dog.id}`}>狗狗档案</Link>
              </div>
            </div>
            <div className="mt-5">
              <div className="text-sm font-semibold">当前状态：{statusLabel(bundle.session.status)}</div>
              <div className="mt-3 flex flex-wrap gap-2">
                {STATUS_OPTIONS.map((status) => (
                  <button
                    key={status.value}
                    className={status.value === bundle.session.status ? buttonClass : outlineButtonClass}
                    disabled={saving}
                    onClick={() => void changeStatus(status.value)}
                  >
                    {status.label}
                  </button>
                ))}
              </div>
            </div>
            {error ? <p className="mt-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
            {squareSyncMessage ? (
              <p className="mt-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">{squareSyncMessage}</p>
            ) : null}
          </Card>

          <Card>
            <h2 className="font-heading text-xl font-bold">健康检查</h2>
            <form className="mt-4 space-y-4" onSubmit={saveHealth}>
              <div className="grid gap-4 md:grid-cols-2">
                {healthFields.map((field) => (
                  <label className="block text-sm font-semibold text-ink-700" key={field.key}>
                    {field.label}
                    <textarea
                      className={inputClass}
                      rows={2}
                      value={health[field.key]}
                      onChange={(event) => setHealth({ ...health, [field.key]: event.target.value })}
                    />
                  </label>
                ))}
              </div>
              <button className={buttonClass} disabled={saving}>{saving ? "保存中…" : "保存健康记录"}</button>
            </form>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="font-heading text-xl font-bold">添加实时记录</h2>
            <form className="mt-4 space-y-4" onSubmit={addTimelineUpdate}>
              <label className="block text-sm font-semibold text-ink-700">
                标题
                <input className={inputClass} value={updateTitle} onChange={(event) => setUpdateTitle(event.target.value)} placeholder="例如：开始吹干 / 指甲已修剪" required />
              </label>
              <label className="block text-sm font-semibold text-ink-700">
                说明
                <textarea className={inputClass} rows={3} value={updateBody} onChange={(event) => setUpdateBody(event.target.value)} />
              </label>
              <button className={buttonClass} disabled={saving}>{saving ? "添加中…" : "添加记录"}</button>
            </form>
          </Card>

          <Card>
            <h2 className="font-heading text-xl font-bold">上传美容图片</h2>
            <form className="mt-4 space-y-4" onSubmit={uploadPhoto}>
              <label className="block text-sm font-semibold text-ink-700">
                分类
                <select className={inputClass} value={photoCategory} onChange={(event) => setPhotoCategory(event.target.value)}>
                  {PHOTO_CATEGORIES.map((category) => (
                    <option key={category.value} value={category.value}>{category.label}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-ink-700">
                图片
                <input className={inputClass} type="file" name="file" accept="image/*" required />
              </label>
              <label className="block text-sm font-semibold text-ink-700">
                备注
                <input className={inputClass} value={photoNote} onChange={(event) => setPhotoNote(event.target.value)} />
              </label>
              <label className="flex items-center gap-2 text-sm font-semibold text-ink-700">
                <input type="checkbox" checked={photoVisible} onChange={(event) => setPhotoVisible(event.target.checked)} />
                给客人显示
              </label>
              <button className={buttonClass} disabled={saving}>{saving ? "上传中…" : "上传图片"}</button>
            </form>
          </Card>

          <Card>
            <h2 className="font-heading text-xl font-bold">时间线</h2>
            <div className="mt-4 space-y-4">
              {bundle.updates.map((update) => (
                <div key={update.id} className="rounded-2xl bg-stone-50 p-4">
                  <div className="text-sm font-semibold">{update.title}</div>
                  <div className="mt-1 text-xs text-ink-500">{formatDateTime(update.created_at)} {update.visible_to_client ? "· 客人可见" : "· 内部"}</div>
                  {update.body ? <p className="mt-2 text-sm text-ink-600">{update.body}</p> : null}
                </div>
              ))}
            </div>
          </Card>

          <PhotoGrid photos={bundle.photos} />
        </div>
      </div>
    </Shell>
  );
}

const healthFields: Array<{ key: keyof typeof EMPTY_HEALTH; label: string }> = [
  { key: "ears", label: "耳朵" },
  { key: "nails", label: "指甲" },
  { key: "paw_pads", label: "脚底" },
  { key: "skin", label: "皮肤" },
  { key: "teeth", label: "牙齿" },
  { key: "matting", label: "毛结" },
  { key: "abnormalities", label: "异常情况" },
  { key: "vet_recommendation", label: "就医/护理建议" },
];

function PhotoGrid({ photos }: { photos: GroomingPhoto[] }) {
  return (
    <Card>
      <h2 className="font-heading text-xl font-bold">图片档案</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {photos.map((photo) => (
          <div key={photo.id} className="overflow-hidden rounded-2xl bg-stone-50">
            {photo.signed_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.signed_url} alt={photo.note || categoryLabel(photo.category)} className="h-52 w-full object-cover" />
            ) : (
              <div className="flex h-52 items-center justify-center text-sm text-ink-500">图片暂不可用</div>
            )}
            <div className="p-3 text-sm">
              <div className="font-semibold">{categoryLabel(photo.category)} {photo.visible_to_client ? "· 客人可见" : "· 内部"}</div>
              {photo.note ? <div className="mt-1 text-ink-600">{photo.note}</div> : null}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-stone-50 px-4 py-8 text-ink-900"><div className="mx-auto max-w-6xl">{children}</div></div>;
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-3xl bg-white p-6 shadow-soft ring-1 ring-black/5 md:p-8">{children}</div>;
}

type SquareSyncResult =
  | { synced?: boolean; skipped?: boolean; reason?: string; error?: string }
  | null
  | undefined;

function squareSyncText(result: SquareSyncResult) {
  if (!result) return "";
  if (result.synced) return "已自动同步到 Square 预约备注。";
  if (result.error) return `本地已保存，但 Square 备注同步失败：${result.error}`;
  if (result.skipped) return result.reason ? `未同步 Square：${result.reason}` : "";
  return "";
}

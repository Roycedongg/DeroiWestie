"use client";

import { useCallback, useEffect, useState } from "react";
import type { GroomingPhoto, GroomingSessionBundle } from "@/lib/grooming/types";
import { categoryLabel, formatDateTime, statusLabel } from "@/app/components/grooming/ui";
import ReportLinks from "./ReportLinks";

type LivePayload = GroomingSessionBundle & { ok?: boolean; error?: string };

export default function LiveGroomingClient({ token }: { locale: "zh" | "en"; token: string }) {
  const [bundle, setBundle] = useState<(GroomingSessionBundle & {published?:boolean}) | null>(null);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/grooming/live/${token}`, { cache: "no-store" });
      const json = (await res.json()) as LivePayload;
      if (!res.ok) throw new Error(publicErrorMessage(json.error));
      setBundle(json);
      setError("");
      setLastUpdated(new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "暂时无法打开这个美容进程链接");
    }
  }, [token]);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(interval);
  }, [load]);

  if (!bundle) {
    return (
      <div className="min-h-screen bg-brand px-4 py-10 text-white">
        <div className="mx-auto max-w-3xl rounded-3xl bg-white/10 p-8 ring-1 ring-white/15">
          <h1 className="text-2xl font-bold">DeRoi 美容实时进程</h1>
          <p className="mt-3 text-brand-100">{error || "正在加载狗狗的美容进程…"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 text-ink-900">
      <section className="bg-brand px-4 py-10 text-white">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs font-semibold tracking-wide text-brand-100">DEROI LIVE GROOMING</p>
          <h1 className="mt-2 text-3xl font-bold md:text-5xl">{bundle.dog.name} 的美容进程</h1>
          <p className="mt-4 max-w-2xl text-sm text-brand-100">
            当前状态：<span className="font-semibold text-white">{statusLabel(bundle.session.status)}</span>
            {lastUpdated ? ` · ${lastUpdated} 自动刷新` : ""}
          </p>
          {!error && bundle.published && bundle.session.status === "completed" && (
            <div className="mt-5 flex flex-wrap gap-3">
              <ReportLinks token={token} />
            </div>
          )}
        </div>
      </section>

      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-6">
          <Card>
            <h2 className="font-heading text-xl font-bold">今日摘要</h2>
            <div className="mt-4 grid gap-3 text-sm text-ink-700">
              <div>狗狗：{bundle.dog.name}</div>
              <div>犬种：{bundle.dog.breed || "-"}</div>
              <div>状态：{statusLabel(bundle.session.status)}</div>
              <div>开始：{formatDateTime(bundle.session.started_at)}</div>
              <div>完成：{formatDateTime(bundle.session.completed_at)}</div>
            </div>
          </Card>

          <Card>
            <h2 className="font-heading text-xl font-bold">健康检查</h2>
            {bundle.healthCheck ? (
              <dl className="mt-4 grid gap-3 text-sm">
                <Health label="耳朵" value={bundle.healthCheck.ears} />
                <Health label="指甲" value={bundle.healthCheck.nails} />
                <Health label="脚底" value={bundle.healthCheck.paw_pads} />
                <Health label="皮肤" value={bundle.healthCheck.skin} />
                <Health label="牙齿" value={bundle.healthCheck.teeth} />
                <Health label="毛结" value={bundle.healthCheck.matting} />
                <Health label="异常情况" value={bundle.healthCheck.abnormalities} />
                <Health label="护理建议" value={bundle.healthCheck.vet_recommendation} />
              </dl>
            ) : (
              <p className="mt-3 text-sm text-ink-500">美容师还没有填写健康检查。</p>
            )}
          </Card>

          {bundle.session.care_recommendations ? (
            <Card>
              <h2 className="font-heading text-xl font-bold">回家护理建议</h2>
              <p className="mt-3 whitespace-pre-wrap text-sm text-ink-700">{bundle.session.care_recommendations}</p>
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="font-heading text-xl font-bold">实时记录</h2>
            <div className="mt-4 space-y-4">
              {bundle.updates.map((update) => (
                <div key={update.id} className="border-l-4 border-brand-200 pl-4">
                  <div className="text-sm font-semibold">{update.title}</div>
                  <div className="mt-1 text-xs text-ink-500">{formatDateTime(update.created_at)}</div>
                  {update.body ? <p className="mt-2 text-sm text-ink-600">{update.body}</p> : null}
                </div>
              ))}
            </div>
          </Card>

          <PhotoGrid photos={bundle.photos} />
        </div>
      </main>
    </div>
  );
}

function Health({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="rounded-2xl bg-stone-50 p-3">
      <dt className="text-xs font-semibold text-ink-500">{label}</dt>
      <dd className="mt-1 text-ink-800">{value || "-"}</dd>
    </div>
  );
}

function publicErrorMessage(error?: string) {
  if (!error || error.startsWith("Missing env:")) return "暂时无法打开这个美容进程链接，请联系 DeRoi。";
  return error;
}

function PhotoGrid({ photos }: { photos: GroomingPhoto[] }) {
  return (
    <Card>
      <h2 className="font-heading text-xl font-bold">美容图片</h2>
      {photos.length === 0 ? <p className="mt-3 text-sm text-ink-500">美容师还没有上传可展示的图片。</p> : null}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {photos.map((photo) => (
          <div key={photo.id} className="overflow-hidden rounded-2xl bg-stone-50">
            {photo.signed_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.signed_url} alt={photo.note || categoryLabel(photo.category)} className="h-56 w-full object-cover" />
            ) : (
              <div className="flex h-56 items-center justify-center text-sm text-ink-500">图片暂不可用</div>
            )}
            <div className="p-3 text-sm">
              <div className="font-semibold">{categoryLabel(photo.category)}</div>
              {photo.note ? <div className="mt-1 text-ink-600">{photo.note}</div> : null}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <section className="rounded-3xl bg-white p-6 shadow-soft ring-1 ring-black/5">{children}</section>;
}

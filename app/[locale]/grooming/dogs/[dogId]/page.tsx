import Link from "next/link";
import { isStaffAuthenticated } from "@/lib/grooming/auth";
import { getDogProfile } from "@/lib/grooming/repository";
import DeleteDogButton from "@/app/components/grooming/DeleteDogButton";

export default async function GroomingDogProfilePage({
  params,
}: {
  params: Promise<{ locale: string; dogId: string }>;
}) {
  const { locale, dogId } = await params;
  const safeLocale = locale === "en" ? "en" : "zh";
  const authenticated = await isStaffAuthenticated();

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-stone-50 px-4 py-10 text-ink-900">
        <div className="mx-auto max-w-3xl rounded-3xl bg-white p-8 shadow-soft">
          <h1 className="text-2xl font-bold">需要美容师登录</h1>
          <p className="mt-3 text-sm text-ink-600">请先进入美容师后台登录。</p>
          <Link className="mt-6 inline-flex rounded-2xl bg-brand px-5 py-3 text-sm font-semibold text-white" href={`/${safeLocale}/grooming/staff`}>
            打开后台
          </Link>
        </div>
      </div>
    );
  }

  const profile = await getDogProfile(dogId);

  return (
    <div className="min-h-screen bg-stone-50 px-4 py-10 text-ink-900">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap gap-3">
          <Link className="text-sm font-semibold text-brand-700" href={`/${safeLocale}/grooming/staff`}>
            ← 返回美容后台
          </Link>
          <Link className="text-sm font-semibold text-brand-700" href={`/${safeLocale}/grooming/dogs`}>
            查看档案库
          </Link>
        </div>
        <div className="mt-4 rounded-3xl bg-white p-8 shadow-soft">
          <p className="text-xs font-semibold tracking-wide text-brand-700">DOG PROFILE</p>
          <h1 className="mt-2 text-3xl font-bold">{profile.dog.name}</h1>
          <div className="mt-3 grid gap-3 text-sm text-ink-700 md:grid-cols-3">
            <div>主人：{profile.customer.name}</div>
            <div>犬种：{profile.dog.breed || "-"}</div>
            <div>年龄：{profile.dog.age || "-"}</div>
          </div>
          <div className="mt-6">
            <DeleteDogButton dogId={profile.dog.id} dogName={profile.dog.name} locale={safeLocale} />
          </div>
        </div>

        <div className="mt-6 space-y-4">
          {profile.sessions.map((bundle) => (
            <Link
              key={bundle.session.id}
              href={`/${safeLocale}/grooming/staff/sessions/${bundle.session.id}`}
              className="block rounded-3xl bg-white p-6 shadow-soft ring-1 ring-black/5 transition hover:-translate-y-0.5"
            >
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="font-semibold text-ink-900">{statusLabel(bundle.session.status)}</div>
                  <div className="mt-1 text-sm text-ink-500">
                    {new Date(bundle.session.created_at).toLocaleString("zh-CN")}
                  </div>
                </div>
                <div className="text-sm text-ink-600">
                  图片 {bundle.photos.length} · 记录 {bundle.updates.length}
                </div>
              </div>
              {bundle.healthCheck ? (
                <p className="mt-3 line-clamp-2 text-sm text-ink-600">
                  健康摘要：耳朵 {bundle.healthCheck.ears || "-"}；指甲 {bundle.healthCheck.nails || "-"}；脚底 {bundle.healthCheck.paw_pads || "-"}
                </p>
              ) : null}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    scheduled: "已预约",
    checked_in: "已到店",
    in_progress: "美容进行中",
    ready: "可以接回",
    completed: "美容完成",
    cancelled: "已取消",
  };
  return labels[status] || status;
}

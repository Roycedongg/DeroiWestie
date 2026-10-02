import Link from "next/link";
import { isStaffAuthenticated } from "@/lib/grooming/auth";
import { listDogProfileSummaries } from "@/lib/grooming/repository";

export default async function GroomingDogsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const safeLocale = locale === "en" ? "en" : "zh";
  const authenticated = await isStaffAuthenticated();

  if (!authenticated) {
    return (
      <Shell>
        <Card>
          <h1 className="text-2xl font-bold">需要美容师登录</h1>
          <p className="mt-3 text-sm text-ink-600">请先进入美容师后台登录。</p>
          <Link className="mt-6 inline-flex rounded-2xl bg-brand px-5 py-3 text-sm font-semibold text-white" href={`/${safeLocale}/grooming/staff`}>
            打开后台
          </Link>
        </Card>
      </Shell>
    );
  }

  const dogs = await listDogProfileSummaries();

  return (
    <Shell>
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <Link className="text-sm font-semibold text-brand-700" href={`/${safeLocale}/grooming/staff`}>
              ← 返回美容后台
            </Link>
            <p className="mt-5 text-xs font-semibold tracking-wide text-brand-700">DOG ARCHIVE</p>
            <h1 className="mt-2 text-3xl font-bold">狗狗档案库</h1>
            <p className="mt-2 text-sm text-ink-600">查看每只狗的美容历史、健康记录和图片档案。</p>
          </div>
          <div className="rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-ink-700 shadow-soft">
            共 {dogs.length} 只狗狗
          </div>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {dogs.map((item) => (
            <Link
              key={item.dog.id}
              href={`/${safeLocale}/grooming/dogs/${item.dog.id}`}
              className="rounded-3xl bg-white p-6 shadow-soft ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:ring-brand-200"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold">{item.dog.name}</h2>
                  <p className="mt-1 text-sm text-ink-600">
                    {item.dog.breed || "犬种未填"} · {item.dog.age || "年龄未填"}
                  </p>
                </div>
                <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">
                  {item.sessionCount} 次
                </span>
              </div>
              <div className="mt-5 grid gap-2 text-sm text-ink-700">
                <div>主人：{item.customer.name}</div>
                <div>电话/微信：{item.customer.phone || "-"}</div>
                <div>邮箱：{item.customer.email || "-"}</div>
                <div>图片：{item.photoCount} 张</div>
                <div>
                  最近美容：
                  {item.latestSession
                    ? `${new Date(item.latestSession.created_at).toLocaleDateString("zh-CN")} · ${statusLabel(item.latestSession.status)}`
                    : "-"}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-stone-50 px-4 py-10 text-ink-900">{children}</div>;
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-3xl rounded-3xl bg-white p-8 shadow-soft">{children}</div>;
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

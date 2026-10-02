"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GroomingDog, GroomingDogProfileSummary, GroomingSession, SquareBookingSummary } from "@/lib/grooming/types";
import { buttonClass, formatDateTime, inputClass, outlineButtonClass, statusLabel } from "@/app/components/grooming/ui";

type DashboardSession = {
  session: GroomingSession;
  customer: { id: string; name: string; phone: string | null; email: string | null };
  dog: GroomingDog;
};

type DashboardData = {
  authenticated: boolean;
  setup?: { configured: boolean; missing: string[] };
  startAtMin?: string;
  startAtMax?: string;
  squareConfigured?: boolean;
  squareError?: string | null;
  squareBookings?: SquareBookingSummary[];
  sessions?: DashboardSession[];
  dogs?: GroomingDogProfileSummary[];
};

type CreateState = {
  existingDogId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  dogName: string;
  dogBreed: string;
  dogAge: string;
  squareCustomerId: string;
  squareBookingId: string;
  appointmentAt: string;
};

const EMPTY_CREATE: CreateState = {
  existingDogId: "",
  customerName: "",
  customerPhone: "",
  customerEmail: "",
  dogName: "",
  dogBreed: "",
  dogAge: "",
  squareCustomerId: "",
  squareBookingId: "",
  appointmentAt: "",
};

export default function StaffDashboard({ locale }: { locale: "zh" | "en" }) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<DashboardData>({ authenticated: false });
  const [form, setForm] = useState<CreateState>(EMPTY_CREATE);
  const actionPanelRef = useRef<HTMLDivElement | null>(null);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const selectedDog = useMemo(
    () => data.dogs?.find((item) => item.dog.id === form.existingDogId) || null,
    [data.dogs, form.existingDogId]
  );
  const matchedDogs = useMemo(
    () =>
      findMatchingDogs(data.dogs || [], {
        squareCustomerId: form.squareCustomerId,
        email: form.customerEmail,
        phone: form.customerPhone,
      }),
    [data.dogs, form.squareCustomerId, form.customerEmail, form.customerPhone]
  );
  const existingSessionForBooking = useMemo(
    () => data.sessions?.find((item) => item.session.square_booking_id === form.squareBookingId) || null,
    [data.sessions, form.squareBookingId]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const sessionRes = await fetch("/api/grooming/staff/session", { cache: "no-store" });
      const sessionJson = (await sessionRes.json()) as DashboardData & { ok?: boolean };
      if (!sessionJson.authenticated) {
        setData(sessionJson);
        return;
      }

      const dashboardRes = await fetch(`/api/grooming/staff/dashboard?date=${today}`, { cache: "no-store" });
      const dashboardJson = (await dashboardRes.json()) as DashboardData & { ok?: boolean; error?: string };
      if (!dashboardRes.ok) throw new Error(dashboardJson.error || "加载失败");
      setData({ ...sessionJson, ...dashboardJson, authenticated: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [today]);

  useEffect(() => {
    void load();
  }, [load]);

  async function login(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/grooming/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "登录失败");
      setPassword("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "登录失败");
    } finally {
      setSaving(false);
    }
  }

  async function createSession(event: FormEvent) {
    event.preventDefault();
    if (existingSessionForBooking) {
      window.location.href = `/${locale}/grooming/staff/sessions/${existingSessionForBooking.session.id}`;
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/grooming/staff/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, locale }),
      });
      const json = (await res.json()) as { error?: string; session?: GroomingSession };
      if (!res.ok || !json.session) throw new Error(json.error || "创建失败");
      window.location.href = `/${locale}/grooming/staff/sessions/${json.session.id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "创建失败");
    } finally {
      setSaving(false);
    }
  }

  function applySquareBooking(booking: SquareBookingSummary) {
    const matches = findMatchingDogs(data.dogs || [], {
      squareCustomerId: booking.customerId || "",
      email: booking.customerEmail || "",
      phone: booking.customerPhone || "",
    });
    const autoDog = matches.length === 1 ? matches[0] : null;

    setForm((current) => ({
      ...current,
      existingDogId: autoDog?.dog.id || "",
      customerName: booking.customerName || current.customerName,
      customerPhone: booking.customerPhone || current.customerPhone,
      customerEmail: booking.customerEmail || current.customerEmail,
      dogName: autoDog?.dog.name || "",
      dogBreed: autoDog?.dog.breed || "",
      dogAge: autoDog?.dog.age || "",
      squareCustomerId: booking.customerId || "",
      squareBookingId: booking.id,
      appointmentAt: booking.startAt || "",
    }));
    window.setTimeout(() => {
      actionPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  function startManualCreate() {
    setForm(EMPTY_CREATE);
    window.setTimeout(() => {
      actionPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  if (loading) {
    return <Shell><Card>正在加载美容后台…</Card></Shell>;
  }

  if (!data.authenticated) {
    return (
      <Shell>
        <Card>
          <p className="text-xs font-semibold tracking-wide text-brand-700">GROOMING STAFF</p>
          <h1 className="mt-2 text-3xl font-bold">美容师后台</h1>
          <p className="mt-3 text-sm text-ink-600">输入后台密码后，可以创建美容进程、上传照片和健康记录。</p>
          {data.setup && !data.setup.configured ? (
            <div className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
              缺少环境变量：{data.setup.missing.join(", ")}
            </div>
          ) : null}
          <form className="mt-6 space-y-4" onSubmit={login}>
            <label className="block text-sm font-semibold">
              后台密码
              <input
                className={inputClass}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="GROOMING_ADMIN_PASSWORD"
              />
            </label>
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <button className={buttonClass} disabled={saving}>{saving ? "登录中…" : "登录"}</button>
          </form>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wide text-brand-700">LIVE GROOMING</p>
              <h1 className="mt-2 text-3xl font-bold">美容实时进程</h1>
              <p className="mt-2 text-sm text-ink-600">从 Square 预约或手动资料创建，到店后把链接发给客人。</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link className={outlineButtonClass} href={`/${locale}/grooming/dogs`}>
                狗狗档案库
              </Link>
              <button className={outlineButtonClass} onClick={() => void load()}>刷新</button>
            </div>
          </div>
          {error ? <p className="mt-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

          <div className="mt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-heading text-xl font-bold">未来 31 天 Square 预约</h2>
              <button className={outlineButtonClass} onClick={startManualCreate}>
                手动创建新档案
              </button>
            </div>
            {!data.squareConfigured ? (
              <p className="mt-2 text-sm text-ink-500">未配置 SQUARE_ACCESS_TOKEN。你仍然可以手动创建美容进程。</p>
            ) : null}
            {data.squareError ? (
              <p className="mt-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
                Square API 返回错误：{data.squareError}
              </p>
            ) : null}
            <div className="mt-3 space-y-3">
              {(data.squareBookings || []).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 p-4 text-sm text-ink-500">
                  未来 31 天暂无可显示的 Square 预约。
                </div>
              ) : (
                data.squareBookings?.map((booking) => (
                  <button
                    key={booking.id}
                    className={[
                      "w-full rounded-2xl border p-4 text-left transition hover:bg-brand-50",
                      form.squareBookingId === booking.id
                        ? "border-brand-300 bg-brand-50"
                        : "border-stone-200 bg-stone-50",
                    ].join(" ")}
                    onClick={() => applySquareBooking(booking)}
                  >
                    <div className="font-semibold text-ink-900">{booking.customerName}</div>
                    <div className="mt-1 text-xs text-ink-500">
                      {formatDateTime(booking.startAt)} · {booking.status || "-"}
                      {data.sessions?.some((item) => item.session.square_booking_id === booking.id) ? " · 已创建美容进程" : ""}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="mt-8">
            <h2 className="font-heading text-xl font-bold">最近美容进程</h2>
            <div className="mt-3 space-y-3">
              {(data.sessions || []).map((item) => (
                <Link
                  href={`/${locale}/grooming/staff/sessions/${item.session.id}`}
                  key={item.session.id}
                  className="block rounded-2xl border border-stone-200 bg-white p-4 transition hover:border-brand-200 hover:bg-brand-50"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold">{item.dog.name} · {item.customer.name}</div>
                      <div className="mt-1 text-xs text-ink-500">{formatDateTime(item.session.created_at)}</div>
                    </div>
                    <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">
                      {statusLabel(item.session.status)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <div ref={actionPanelRef} className="scroll-mt-24" />
          <h2 className="font-heading text-xl font-bold">
            {form.squareBookingId ? "确认预约档案" : "创建美容进程"}
          </h2>
          {!form.squareBookingId && !hasCustomerLookup(form) ? (
            <div className="mt-5 rounded-2xl border border-dashed border-stone-300 p-5 text-sm text-ink-600">
              手机上建议先点击左侧某个 Square 预约；系统会自动匹配历史狗狗档案。若没有预约，请点“手动创建新档案”。
            </div>
          ) : null}
          <form className="mt-5 space-y-4" onSubmit={createSession}>
            {existingSessionForBooking ? (
              <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
                这个 Square 预约已经创建过美容进程。
                <Link
                  className="ml-2 font-semibold underline"
                  href={`/${locale}/grooming/staff/sessions/${existingSessionForBooking.session.id}`}
                >
                  打开已有记录
                </Link>
              </div>
            ) : null}
            {form.squareBookingId || hasCustomerLookup(form) ? (
              <div className="rounded-2xl bg-brand-50 p-4 text-sm text-brand-900">
                <div className="font-semibold">{form.customerName || "未命名客户"}</div>
                <div className="mt-1 text-brand-800">
                  {formatDateTime(form.appointmentAt)} · {form.customerPhone || "-"} · {form.customerEmail || "-"}
                </div>
              </div>
            ) : null}
            {hasCustomerLookup(form) ? (
              <div className="rounded-2xl bg-stone-50 p-4 text-sm text-ink-700">
                {matchedDogs.length === 0 ? (
                  "未找到同电话/邮箱/Square 客户 ID 的历史狗狗档案，请在下面创建新狗狗。"
                ) : matchedDogs.length === 1 ? (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <span>已自动匹配：{matchedDogs[0].dog.name} · {matchedDogs[0].customer.name}</span>
                    <Link className={outlineButtonClass} href={`/${locale}/grooming/dogs/${matchedDogs[0].dog.id}`}>
                      查看历史档案
                    </Link>
                  </div>
                ) : (
                  <div>
                    <div>找到 {matchedDogs.length} 只同主人狗狗，请选择本次美容是哪一只。</div>
                    <div className="mt-3 space-y-2">
                      {matchedDogs.map((item) => (
                        <div key={item.dog.id} className="flex flex-col gap-2 rounded-2xl bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
                          <span>
                            {item.dog.name} · 历史 {item.sessionCount} 次 · 图片 {item.photoCount} 张
                          </span>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className={form.existingDogId === item.dog.id ? buttonClass : outlineButtonClass}
                              onClick={() =>
                                setForm({
                                  ...form,
                                  existingDogId: item.dog.id,
                                  dogName: item.dog.name,
                                  dogBreed: item.dog.breed || "",
                                  dogAge: item.dog.age || "",
                                })
                              }
                            >
                              选择这只
                            </button>
                            <Link className={outlineButtonClass} href={`/${locale}/grooming/dogs/${item.dog.id}`}>
                              查看档案
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
            {selectedDog ? (
              <div className="rounded-2xl bg-brand-50 p-4 text-sm text-brand-900">
                本次美容会归入 {selectedDog.dog.name} 的历史档案。历史记录：{selectedDog.sessionCount} 次，图片：{selectedDog.photoCount} 张。
              </div>
            ) : null}
            {!selectedDog ? (
              <>
                <Field label="主人姓名" value={form.customerName} onChange={(value) => setForm({ ...form, customerName: value })} required />
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="电话/微信" value={form.customerPhone} onChange={(value) => setForm({ ...form, customerPhone: value })} />
                  <Field label="邮箱" value={form.customerEmail} onChange={(value) => setForm({ ...form, customerEmail: value })} />
                </div>
                <Field label="狗狗名字" value={form.dogName} onChange={(value) => setForm({ ...form, dogName: value })} required />
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="犬种" value={form.dogBreed} onChange={(value) => setForm({ ...form, dogBreed: value })} />
                  <Field label="年龄" value={form.dogAge} onChange={(value) => setForm({ ...form, dogAge: value })} />
                </div>
              </>
            ) : null}
            <details className="rounded-2xl bg-stone-50 p-4 text-sm text-ink-700">
              <summary className="cursor-pointer font-semibold">Square 关联信息</summary>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <Field label="Square Customer ID" value={form.squareCustomerId} onChange={(value) => setForm({ ...form, squareCustomerId: value })} />
                <Field label="Square Booking ID" value={form.squareBookingId} onChange={(value) => setForm({ ...form, squareBookingId: value })} />
              </div>
            </details>
            <button className={buttonClass} disabled={saving}>
              {saving ? "处理中…" : existingSessionForBooking ? "打开已有美容档案" : "开始美容档案"}
            </button>
          </form>
        </Card>
      </div>
    </Shell>
  );
}

function findMatchingDogs(
  dogs: GroomingDogProfileSummary[],
  lookup: { squareCustomerId?: string | null; email?: string | null; phone?: string | null }
) {
  const squareCustomerId = lookup.squareCustomerId?.trim();
  const email = normalizeEmail(lookup.email);
  const phone = normalizePhone(lookup.phone);

  if (!squareCustomerId && !email && !phone) return [];

  return dogs.filter((item) => {
    if (squareCustomerId && item.dog.square_customer_id === squareCustomerId) return true;
    if (email && normalizeEmail(item.customer.email) === email) return true;
    if (phone && normalizePhone(item.customer.phone) === phone) return true;
    return false;
  });
}

function hasCustomerLookup(form: CreateState) {
  return Boolean(form.squareCustomerId || form.customerEmail || form.customerPhone);
}

function normalizeEmail(value?: string | null) {
  return value?.trim().toLowerCase() || "";
}

function normalizePhone(value?: string | null) {
  return value?.replace(/\D/g, "") || "";
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-stone-50 px-4 py-8 text-ink-900"><div className="mx-auto max-w-6xl">{children}</div></div>;
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-3xl bg-white p-6 shadow-soft ring-1 ring-black/5 md:p-8">{children}</div>;
}

function Field({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="block text-sm font-semibold text-ink-700">
      {label}
      <input className={inputClass} value={value} onChange={(event) => onChange(event.target.value)} required={required} />
    </label>
  );
}

"use client";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import BookingWeek, { dayLabel } from "./BookingWeek";
import { CalendarDays, ChevronRight, Plus, Scissors, ArrowRight, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { StaffPanel, StaffShell, StatusPill, EmptyState } from "./StaffShell";
import { STATUS_OPTIONS } from "./ui";
import {
  bookingDogs,
  localDay,
  weekStart,
  weekAgenda,
  isCancelled,
  staffTime,
  zone,
  type organizeDay,
  type Visit,
} from "@/lib/grooming/workspace";
import type { GroomingDogProfileSummary, SquareBookingSummary } from "@/lib/grooming/types";
import CreateVisit from "./CreateVisit";
import InstallStaffApp from "./InstallStaffApp";

type Dashboard = ReturnType<typeof organizeDay> & {
  alerts?: { id: string; name: string; reason: string }[];
  decisions?: import("@/lib/grooming/reconcile").Decision[];
  date: string;
  squareBookings: SquareBookingSummary[];
  squareConfigured: boolean;
  squareError?: string;
  sessions: Visit[];
  dogs: GroomingDogProfileSummary[];
};
type Props = {
  locale: "zh" | "en";
  authenticated: boolean;
  view: "dashboard" | "session" | "schedule";
  dogId?: string;
};

export default function StaffDashboard({ locale, authenticated, view, dogId }: Props) {
  const [starting, setStarting] = useState("");
  const [data, setData] = useState<Dashboard>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<SquareBookingSummary | null>();
  const [preset, setPreset] = useState(dogId);
  const [filter, setFilter] = useState("");
  const base = "/" + locale + "/grooming";
  const param = useSearchParams().get("date");
  const chosen =
    param &&
    /^[1-9]\d{3}-\d{2}-\d{2}$/.test(param) &&
    Number.isFinite(Date.parse(param)) &&
    new Date(param).toISOString().slice(0, 10) === param
      ? param
      : localDay();
  const monday = view === "schedule" ? weekStart(chosen) : "";
  const selectDate = (day: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("date", day);
    window.history.replaceState(null, "", url);
  };
  const activeRequest = useRef<AbortController | null>(null);
  const load = useCallback(
    async (decision?: string) => {
      activeRequest.current?.abort();
      const controller = new AbortController();
      activeRequest.current = controller;
      const signal = controller.signal;
      setLoading(true);
      setError("");
      try {
        const res = await fetch(
          "/api/grooming/staff/dashboard" + (monday ? "?range=week&date=" + monday : ""),
          {
            method: monday ? "GET" : "POST",
            headers: { "Content-Type": "application/json" },
            body: monday ? undefined : JSON.stringify({ confirm: decision }),
            cache: "no-store",
            signal,
          },
        );
        if (res.status === 401) {
          window.location.reload();
          return;
        }
        if (!res.ok) throw new Error();
        const json: Dashboard = await res.json();
        if (signal.aborted) return;
        setData(json);
        setError("");
      } catch {
        if (!signal?.aborted) setError("工作台加载失败，请刷新重试。");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [monday],
  );
  useEffect(() => {
    if (!authenticated) return;
    void load();
    return () => activeRequest.current?.abort();
  }, [authenticated, load]);
  if (!authenticated) return <Login locale={locale} />;
  const heading = { dashboard: "美容师工作台", session: "当前美容", schedule: "预约日历" }[view];
  const date = data
    ? new Date(data.date + "T12:00:00Z").toLocaleDateString("zh-CN", {
        timeZone: zone,
        month: "long",
        day: "numeric",
        weekday: "long",
      })
    : "";
  async function startVisit(id: string) {
    setStarting(id);
    setError("");
    try {
      const url = "/api/grooming/staff/sessions/" + id;
      const response = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "in_progress", visibleToClient: true }),
      });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok) throw new Error();
      const { squareSync } = await response.json();
      const feedback = squareSync?.error ? "?sync=failed" : squareSync?.synced ? "?sync=ok" : "";
      window.location.assign(base + "/staff/sessions/" + id + feedback);
    } catch {
      setError("未能确认美容状态，请刷新后再试。");
      setStarting("");
    }
  }
  const content = () => {
    if (!data) return loading ? <p role="status">正在加载美容进程…</p> : null;
    const scheduled = view === "schedule";
    const otherWeek = scheduled && data.date !== monday;
    const bookings = scheduled ? (otherWeek ? [] : data.squareBookings) : data.todayBookings;
    const days = scheduled ? weekAgenda(monday, bookings, otherWeek ? [] : data.sessions, data.dogs) : [];
    const dayEntries = days.find((d) => d.date === chosen)?.entries || [];
    const sessions = data.sessions;
    const linked = sessions.filter((x) => x.session.square_booking_id && x.session.status !== "cancelled");
    const visits = new Map(linked.map((x) => [x.session.square_booking_id, x]));
    const remaining = (b: SquareBookingSummary) => {
      const info = bookingDogs(b, data.dogs);
      return info.explicit
        ? info.candidates.filter(
            (d) => !linked.some((v) => v.session.square_booking_id === b.id && v.dog.id === d.dog.id),
          )
        : [];
    };
    const unlinked = bookings.filter((b) => (!visits.has(b.id) || remaining(b).length) && !isCancelled(b));
    const current = [...data.current].sort(
      (a, b) => Number(b.session.status === "in_progress") - Number(a.session.status === "in_progress"),
    );
    const showFiltered = !!filter && view === "dashboard";
    const visible = showFiltered ? data.today.filter((v) => v.session.status === filter) : current;
    const manual = (
      <button
        className="staff-button"
        onClick={() => {
          setSelected(null);
          setPreset(undefined);
        }}
      >
        <Plus size={17} />
        手动建档
      </button>
    );
    const renderVisit = (v: Visit) => (
      <article className="visit-row" key={v.session.id}>
        <Link className="visit-info" href={base + "/staff/dogs/" + v.dog.id} title="打开狗狗档案">
          <span className="staff-dog-mark" aria-hidden="true">
            {Array.from(v.dog.name)[0]}
          </span>
          <div>
            <h3>{v.dog.name}</h3>
            <p>
              {v.customer.name} · {v.dog.breed || "犬种未填"}
              {(scheduled || v.session.appointment_at) && (
                <time className="block">
                  {staffTime(
                    v.session.appointment_at || v.session.created_at,
                    !scheduled &&
                      view === "dashboard" &&
                      data.today.some((item) => item.session.id === v.session.id),
                  )}
                </time>
              )}
            </p>
          </div>
        </Link>
        {v.session.status === "checked_in" && !scheduled && (
          <button
            className="staff-button"
            disabled={!!starting}
            onClick={() => void startVisit(v.session.id)}
          >
            {starting === v.session.id ? "更新中…" : "开始美容"}
          </button>
        )}
        <Link
          aria-label={"继续编辑 " + v.dog.name}
          className="visit-open"
          href={base + "/staff/sessions/" + v.session.id}
        >
          <StatusPill status={v.session.status} />
          <ChevronRight size={17} />
        </Link>
      </article>
    );
    const renderBooking = (b: SquareBookingSummary) => {
      const info = bookingDogs(b, data.dogs);
      const left = remaining(b);
      const visit = left.length ? undefined : visits.get(b.id);
      const names = left.length ? left : linked.filter((v) => v.session.square_booking_id === b.id);
      const label = (
        <>
          <div>
            <h3>{names.map((d) => d.dog.name).join(" / ") || info.title}</h3>
            <p>
              {staffTime(b.startAt, !scheduled)} · {b.serviceName || "美容预约"}
            </p>
          </div>
          {visit ? (
            <StatusPill status={visit.session.status} />
          ) : isCancelled(b) ? (
            <StatusPill status="cancelled" />
          ) : (
            <span className="staff-inline">
              {info.blocked || info.conflicts.length
                ? "核对"
                : info.matches.length > 1
                  ? "选择狗狗"
                  : "已预约"}
              <ChevronRight size={15} />
            </span>
          )}
        </>
      );
      return visit ? (
        <Link key={b.id} className="staff-list-row" href={base + "/staff/sessions/" + visit.session.id}>
          {label}
        </Link>
      ) : (
        <button
          className="staff-list-row text-left"
          key={b.id}
          disabled={isCancelled(b)}
          onClick={() => {
            setPreset(undefined);
            setSelected(b);
          }}
        >
          {label}
        </button>
      );
    };
    const rows = [
      ...visible.map(renderVisit),
      ...(showFiltered && filter === "scheduled" ? unlinked.map(renderBooking) : []),
    ];
    const sync = !data.squareConfigured
      ? "Square 未连接"
      : data.squareError
        ? "Square 读取失败"
        : "Square 预约已读取";
    const selectedDog = data.dogs.find((d) => d.dog.id === preset);
    const todayRows = [
      ...unlinked.map((b) => ({ time: b.startAt || "", row: renderBooking(b) })),
      ...data.today
        .filter((v) => v.session.status === "scheduled")
        .map((v) => ({ time: v.session.appointment_at || v.session.created_at, row: renderVisit(v) })),
    ]
      .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
      .map((entry) => entry.row);
    return (
      <>
        <div className="staff-tools">
          <span className="staff-inline">
            <RefreshCw size={15} />
            {otherWeek ? (error ? "本周读取失败" : "正在读取预约…") : sync}
          </span>
          <div className="flex flex-wrap items-center gap-4">
            {view === "dashboard" && (
              <>
                <Link href={base + "/staff/manage"} className="staff-button-secondary">
                  经营管理
                </Link>
                <InstallStaffApp />
              </>
            )}
            {manual}
          </div>
        </div>
        {data.alerts?.map((alert, i) => (
          <Link className="staff-alert mb-2 block" key={i} href={base + "/staff/sessions/" + alert.id}>
            {alert.name} · {alert.reason}
          </Link>
        ))}
        {data.decisions?.map((d) => (
          <div className="staff-alert mb-2" key={d.key}>
            {d.label}{" "}
            <button
              disabled={loading}
              className="staff-button-secondary"
              onClick={() => {
                if (confirm(d.label + "？")) void load(d.key);
              }}
            >
              核对并确认
            </button>
          </div>
        ))}
        {(!data.squareConfigured || data.squareError) && (
          <p className="staff-alert mb-4">暂时无法读取 Square 预约，仍可手动建档和更新本地记录。</p>
        )}
        {view === "dashboard" && (
          <div className="day-strip" aria-label="今日状态筛选">
            {STATUS_OPTIONS.slice(0, 5).map(({ value, label }) => (
              <button
                key={value}
                aria-pressed={filter === value}
                onClick={() => setFilter(filter === value ? "" : value)}
              >
                <span>{label}</span>
                <strong>{data.counts[value]}</strong>
              </button>
            ))}
          </div>
        )}
        {scheduled && (
          <BookingWeek
            days={days}
            selected={chosen}
            select={selectDate}
            base={base}
            pending={otherWeek && !error}
            unavailable={otherWeek || !!data.squareError || !data.squareConfigured}
            open={(entry) => {
              if (entry.booking && !entry.visits.length && entry.status !== "cancelled") {
                setPreset(undefined);
                setSelected(entry.booking);
              } else document.getElementById("daily-agenda")?.scrollIntoView({ block: "nearest" });
            }}
          />
        )}
        <div
          className={
            view === "session" || (showFiltered && filter === "scheduled")
              ? "staff-grid"
              : "staff-grid staff-grid-dashboard"
          }
        >
          <StaffPanel>
            <div className="staff-panel-heading">
              <h2>
                {scheduled ? (
                  <span id="daily-agenda">{dayLabel(chosen)} · 当日预约</span>
                ) : showFiltered ? (
                  "今日 · " + STATUS_OPTIONS.find((o) => o.value === filter)?.label
                ) : (
                  "当前美容"
                )}
              </h2>
              {showFiltered ? (
                <button className="staff-inline" onClick={() => setFilter("")}>
                  清除筛选
                </button>
              ) : view === "dashboard" ? (
                <Link href={base + "/staff?view=current"} className="staff-inline">
                  查看全部
                  <ArrowRight size={15} />
                </Link>
              ) : null}
            </div>
            <div className="staff-list">
              {scheduled ? (
                otherWeek ? (
                  <p role="status">{error ? "请刷新重试" : "正在加载…"}</p>
                ) : dayEntries.length ? (
                  dayEntries.map((entry) => {
                    const booking = entry.booking;
                    if (booking && (!entry.visits.length || entry.status === "cancelled"))
                      return renderBooking(booking);
                    return (
                      <div key={entry.key} className="staff-list">
                        {entry.visits.map((v) =>
                          renderVisit({ ...v, session: { ...v.session, appointment_at: entry.time } }),
                        )}
                        {booking && remaining(booking).length > 0 && renderBooking(booking)}
                      </div>
                    );
                  })
                ) : (
                  <p className="week-empty">
                    {data.squareError || !data.squareConfigured
                      ? "暂无本地预约，Square 数据不可用"
                      : "当天暂无预约"}
                  </p>
                )
              ) : rows.length ? (
                rows
              ) : (
                <EmptyState
                  icon={Scissors}
                  title={showFiltered ? "今天没有匹配的记录" : "暂时没有进行中的美容"}
                  body="从预约建档，或为到店的狗狗开始一次美容。"
                  action={manual}
                />
              )}
            </div>
          </StaffPanel>
          {view !== "session" && !(showFiltered && filter === "scheduled") && (
            <StaffPanel>
              <div className="staff-panel-heading">
                <h2>{scheduled ? "最近记录" : "今日待到店"}</h2>
                {!scheduled && (
                  <Link className="staff-inline" href={base + "/staff?view=schedule"}>
                    预约与记录
                    <ArrowRight size={15} />
                  </Link>
                )}
              </div>
              <div className="staff-list">
                {scheduled ? data.sessions.slice(0, 40).map(renderVisit) : todayRows}
                {!(scheduled ? data.sessions : todayRows).length && (
                  <EmptyState
                    icon={CalendarDays}
                    title={scheduled ? "暂无美容记录" : "暂无待到店预约"}
                    body={scheduled ? "建档后可在这里继续编辑。" : "可查看未来 31 天的预约。"}
                  />
                )}
              </div>
            </StaffPanel>
          )}
        </div>
        {preset && !selectedDog && <p className="staff-alert">找不到这只狗狗，请返回档案库重新选择。</p>}
        {(selected !== undefined || selectedDog) && (
          <CreateVisit
            dogs={data.dogs}
            booking={selected}
            preset={selectedDog}
            base={base}
            onClose={() => {
              setSelected(undefined);
              setPreset(undefined);
              if (dogId) window.history.replaceState(null, "", base + "/staff");
            }}
          />
        )}
      </>
    );
  };
  return (
    <StaffShell
      active={view}
      locale={locale}
      title={heading}
      subtitle={view === "schedule" ? "周一至周日 · 温哥华时间" : date && date + " · 温哥华时间"}
      onRefresh={() => {
        setLoading(true);
        void load();
      }}
      refreshing={loading}
    >
      {error && (
        <p role="alert" className="staff-alert staff-error">
          {error}
        </p>
      )}
      {content()}
    </StaffShell>
  );
}

const onHydrate = () => () => {};
function Login({ locale }: { locale: string }) {
  // The JSON login handler must be attached before the browser can submit credentials.
  const ready = useSyncExternalStore(
    onHydrate,
    () => true,
    () => false,
  );
  const [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/grooming/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      if (!res.ok) {
        setError("无法登录，请检查后台密码。");
        return;
      }
      window.location.reload();
    } catch {
      setError("连接失败，请重试。");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div lang="zh-CN" className="staff-app login-page">
      <div className="login-frame">
        <div className="login-photo">
          <Image
            src="/home/grooming-showcase/poster-01.webp"
            fill
            sizes="(max-width:640px) 90vw, 410px"
            priority
            alt="造型完成的白色狗狗"
          />
        </div>
        <form className="staff-form" method="post" action="/api/grooming/staff/login" onSubmit={submit}>
          <Link href={"/" + locale} className="staff-logo" aria-label="DeRoi 官网">
            DEROI
          </Link>
          <h1>美容师后台</h1>
          <p>登录后可更新美容进程、查看预约和狗狗档案。</p>
          <label className="staff-field">
            员工账号
            <input name="login" autoComplete="username" placeholder="店主可留空" className="staff-input" />
          </label>
          <label className="staff-field">
            后台密码
            <input
              className="staff-input"
              name="password"
              type="password"
              disabled={!ready}
              autoComplete="current-password"
              required
            />
          </label>
          {error && (
            <div className="staff-alert staff-error" role="alert">
              {error}
            </div>
          )}
          <button className="staff-button" disabled={!ready || saving}>
            {saving ? "登录中…" : "登录工作台"}
            <ArrowRight size={17} />
          </button>
          <InstallStaffApp />
        </form>
      </div>
    </div>
  );
}

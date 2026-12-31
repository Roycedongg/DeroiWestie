"use client";
import "./staff.css";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Check, Settings2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarDays, ClipboardList, LayoutDashboard, PawPrint, RefreshCw, Scissors } from "lucide-react";
import type { GroomingStatus } from "@/lib/grooming/types";
import { STATUS_OPTIONS, statusLabel } from "@/app/components/grooming/ui";

export const staffNav = [
  { key: "dashboard", label: "工作台", icon: LayoutDashboard },
  { key: "session", label: "当前美容", icon: Scissors },
  { key: "dogs", label: "狗狗档案", icon: PawPrint },
  { key: "schedule", label: "预约 / 最近记录", icon: CalendarDays },
] as const;

export function StaffShell({
  locale,
  active,
  children,
  title,
  subtitle,
  onRefresh,
  refreshing = false,
}: {
  locale: "zh" | "en";
  active: (typeof staffNav)[number]["key"] | "manage";
  children: ReactNode;
  title?: string;
  subtitle?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const base = `/${locale}/grooming`;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const hrefs = {
    dashboard: base + "/staff",
    session: base + "/staff?view=current",
    dogs: base + "/staff/dogs",
    schedule: base + "/staff?view=schedule",
  };
  async function logout() {
    setLeaving(true);
    try {
      const res = await fetch("/api/grooming/staff/logout", { method: "POST" });
      if (!res.ok) throw new Error();
      window.location.replace(base + "/staff");
    } catch {
      setError("退出失败，请重试。");
      setLeaving(false);
    }
  }
  return (
    <div lang="zh-CN" className="staff-app min-h-screen bg-[#f4f7f2] text-ink-900">
      <aside className="staff-sidebar hidden lg:flex">
        <Link href={`/${locale}/grooming/staff`} className="staff-brand" aria-label="DeRoi Grooming 工作台">
          <span className="staff-logo">DEROI</span>
          <span>Grooming</span>
        </Link>
        <nav className="staff-nav" aria-label="美容师后台导航">
          {staffNav.map((item) => {
            const Icon = item.icon;
            const href = hrefs[item.key];
            return (
              <Link
                key={item.key}
                href={href}
                aria-current={active === item.key ? "page" : undefined}
                className={active === item.key ? "staff-nav-item is-active" : "staff-nav-item"}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <Link
            href={base + "/staff/manage"}
            className={"staff-nav-item" + (active === "manage" ? " is-active" : "")}
          >
            <Settings2 size={18} />
            经营管理
          </Link>
        </nav>
        <div className="staff-sidebar-foot">
          <CalendarDays size={16} />
          <span>Burnaby · Pacific Time</span>
        </div>
      </aside>

      <div className="staff-main">
        <header className="staff-topbar">
          <div className="min-w-0">
            {title ? <h1>{title}</h1> : null}
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <div className="flex items-center gap-2">
            <Link href={base + "/staff/manage"} className="staff-icon-button lg:hidden" aria-label="经营管理">
              <Settings2 size={18} />
            </Link>
            <button
              type="button"
              className="staff-icon-button"
              aria-label="刷新"
              title="刷新"
              disabled={pending || refreshing}
              onClick={onRefresh || (() => start(() => router.refresh()))}
            >
              <RefreshCw size={17} className={pending || refreshing ? "animate-spin" : ""} />
            </button>
            <button
              type="button"
              className="staff-button-secondary"
              aria-label="退出登录"
              title="退出登录"
              disabled={leaving}
              onClick={logout}
            >
              <LogOut size={17} />
              <span className="hidden sm:inline">退出登录</span>
            </button>
          </div>
        </header>
        <div className="staff-content">
          {error && (
            <div role="alert" className="staff-alert staff-error">
              {error}
            </div>
          )}
          {children}
        </div>
      </div>

      <nav className="staff-mobile-nav" aria-label="移动端导航">
        {staffNav.map((item) => {
          const Icon = item.icon;
          const href = hrefs[item.key];
          return (
            <Link
              key={item.key}
              href={href}
              aria-current={active === item.key ? "page" : undefined}
              className={active === item.key ? "is-active" : undefined}
            >
              <Icon size={20} strokeWidth={1.8} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function StaffPanel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`staff-panel ${className}`}>{children}</section>;
}

export function StatusPill({ status }: { status: GroomingStatus | string }) {
  return <span className={`status-pill status-${status}`}>{statusLabel(status)}</span>;
}

export function ProgressSteps({ status }: { status: GroomingStatus }) {
  const visibleStatuses = STATUS_OPTIONS.filter((item) => item.value !== "cancelled");
  const currentIndex = visibleStatuses.findIndex((item) => item.value === status);
  return (
    <ol className="staff-progress" aria-label="美容进程状态">
      {visibleStatuses.map((item, index) => (
        <li
          aria-current={index === currentIndex ? "step" : undefined}
          key={item.value}
          className={index <= currentIndex ? "is-done" : ""}
        >
          <span>{index < currentIndex ? <Check size={16} /> : index + 1}</span>
          <strong>{item.value === "in_progress" ? "进行中" : item.label}</strong>
        </li>
      ))}
    </ol>
  );
}

export function EmptyState({
  icon: Icon = ClipboardList,
  title,
  body,
  action,
}: {
  icon?: typeof ClipboardList;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="staff-empty">
      <Icon size={24} strokeWidth={1.6} />
      <h3>{title}</h3>
      <p>{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

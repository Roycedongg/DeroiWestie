import Link from "next/link";
import { ChevronRight, Mail, Phone, Search } from "lucide-react";
import { StaffShell, StatusPill, EmptyState } from "./StaffShell";
import { STATUS_OPTIONS } from "./ui";
import { squareLinkStatus, staffTime } from "@/lib/grooming/workspace";
import type { GroomingDogProfileSummary } from "@/lib/grooming/types";

export default function DogsArchiveClient({
  locale,
  dogs,
  filters,
}: {
  locale: "zh" | "en";
  dogs: GroomingDogProfileSummary[];
  filters: string;
}) {
  const params = new URLSearchParams(filters);
  const base = "/" + locale + "/grooming/staff/dogs";
  return (
    <StaffShell
      locale={locale}
      active="dogs"
      title="狗狗档案"
      subtitle={"共 " + dogs.length + " 只狗狗 · 按最近美容时间排列"}
    >
      <form className="archive-filter" action={base} method="get">
        <label className="staff-field">
          搜索档案
          <input
            type="search"
            className="staff-input"
            name="q"
            placeholder="狗狗、主人、电话或邮箱"
            defaultValue={params.get("q") || ""}
          />
        </label>
        <label className="staff-field">
          最近美容
          <select className="staff-input" name="days" defaultValue={params.get("days") || ""}>
            <option value="">全部时间</option>
            {[7, 30, 90].map((n) => (
              <option value={n} key={n}>
                近 {n} 天
              </option>
            ))}
          </select>
        </label>
        <label className="staff-field">
          最近状态
          <select className="staff-input" name="status" defaultValue={params.get("status") || ""}>
            <option value="">全部状态</option>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="staff-field">
          历史次数
          <select className="staff-input" name="visits" defaultValue={params.get("visits") || ""}>
            <option value="">全部次数</option>
            <option value="1">仅 1 次</option>
            <option value="2">至少 2 次</option>
            <option value="5">至少 5 次</option>
            <option value="10">至少 10 次</option>
          </select>
        </label>
        <button className="staff-button">
          <Search size={17} />
          筛选
        </button>
        <Link className="staff-inline" href={base}>
          清除
        </Link>
      </form>
      {dogs.length ? (
        <div className="archive-list">
          {dogs.map(({ dog, customer, latestSession, sessionCount, photoCount }) => (
            <Link key={dog.id} href={base + "/" + dog.id} className="staff-panel archive-card">
              <div className="flex items-center justify-between gap-2">
                <h2>{dog.name}</h2>
                {latestSession && <StatusPill status={latestSession.status} />}
              </div>
              <p>
                {dog.breed || "犬种未填"} · {dog.age || "年龄未填"}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3>主人 · {customer.name}</h3>
                <span className="text-xs font-semibold">{squareLinkStatus({ dog, customer })}</span>
              </div>
              <p>
                <Phone size={15} />
                {customer.phone || "电话未填"}
              </p>
              <p>
                <Mail size={15} />
                {customer.email || "邮箱未填"}
              </p>
              <footer>
                最近美容 · {latestSession ? staffTime(latestSession.created_at) : "暂无"}
                <div className="flex justify-between">
                  历史 {sessionCount} 次 · 图片 {photoCount} 张<ChevronRight size={18} />
                </div>
              </footer>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title="没有匹配的档案"
          body="更换关键词或清除筛选条件。"
          action={
            <Link className="staff-button-secondary" href={base}>
              查看全部
            </Link>
          }
        />
      )}
    </StaffShell>
  );
}

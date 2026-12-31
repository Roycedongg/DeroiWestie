import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { localDay, shiftDay, staffTime, type Appointment } from "@/lib/grooming/workspace";
import { statusLabel } from "./ui";

const weekdays = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
export function dayLabel(date: string) {
  return Number(date.slice(5, 7)) + "月" + Number(date.slice(8)) + "日";
}
export default function BookingWeek({
  days,
  selected,
  select,
  base,
  open,
  pending,
  unavailable,
}: {
  days: { date: string; entries: Appointment[] }[];
  selected: string;
  select: (day: string) => void;
  base: string;
  open: (entry: Appointment) => void;
  pending: boolean;
  unavailable: boolean;
}) {
  const today = localDay();
  const first = days[0].date,
    last = days[6].date;
  const range =
    first.slice(0, 4) +
    "年" +
    dayLabel(first) +
    " – " +
    (last.slice(0, 4) !== first.slice(0, 4) ? last.slice(0, 4) + "年" : "") +
    dayLabel(last);
  return (
    <section aria-label="每周预约日历" className="booking-week">
      <div className="week-controls">
        <h2 aria-live="polite">{range}</h2>
        <div>
          <button className="week-nav" aria-label="上一周" onClick={() => select(shiftDay(selected, -7))}>
            <ChevronLeft size={18} />
          </button>
          <button className="week-nav" onClick={() => select(localDay())}>
            今天
          </button>
          <button className="week-nav" aria-label="下一周" onClick={() => select(shiftDay(selected, 7))}>
            <ChevronRight size={18} />
          </button>
          <label className="week-picker">
            <CalendarDays size={17} />
            选日期
            <input
              type="date"
              aria-label="选择日期"
              value={selected}
              min="1900-01-01"
              max="9998-12-31"
              onChange={(e) => {
                const field = e.currentTarget;
                if (field.value && field.validity.valid) select(field.value);
              }}
            />
          </label>
        </div>
      </div>
      <div className="week-days" aria-busy={pending}>
        {days.map(({ date, entries }, index) => {
          const count = entries.filter((e) => e.status !== "cancelled").length;
          return (
            <div key={date} className="week-column" data-selected={date === selected}>
              <button
                className="week-date"
                aria-pressed={date === selected}
                aria-current={date === today ? "date" : undefined}
                aria-label={dayLabel(date) + weekdays[index] + (pending ? "加载中" : "，" + count + "个预约")}
                onClick={() => select(date)}
              >
                <span>{date === today ? "今天" : weekdays[index]}</span>
                <strong>{Number(date.slice(8))}</strong>
                <small>{pending ? "…" : count ? count + " 单" : entries.length ? "已取消" : "—"}</small>
                <span className="week-mobile-times">
                  {entries
                    .filter((e) => e.status !== "cancelled")
                    .map((e) => (
                      <time key={e.key} dateTime={e.time}>
                        {staffTime(e.time, true)}
                      </time>
                    ))}
                </span>
              </button>
              <div className="week-slots">
                {entries.map((e) => {
                  const text = staffTime(e.time, true) + " " + e.title + " · " + statusLabel(e.status);
                  const body = (
                    <>
                      <time dateTime={e.time}>{staffTime(e.time, true)}</time>
                      <span>{e.title}</span>
                      {e.status !== "scheduled" && <small>{statusLabel(e.status)}</small>}
                    </>
                  );
                  const props = {
                    className: "week-event",
                    title: text,
                    "aria-label": text,
                    "data-status": e.status,
                  };
                  if (e.visits.length === 1 && e.status !== "cancelled" && e.title === e.visits[0].dog.name)
                    return (
                      <Link key={e.key} {...props} href={base + "/staff/sessions/" + e.visits[0].session.id}>
                        {body}
                      </Link>
                    );
                  return (
                    <button
                      key={e.key}
                      {...props}
                      onClick={() => {
                        select(date);
                        open(e);
                      }}
                    >
                      {body}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {pending ? (
        <p role="status" className="week-message">
          正在读取本周预约…
        </p>
      ) : (
        !unavailable && days.every((d) => !d.entries.length) && <p className="week-message">这一周暂无预约</p>
      )}
    </section>
  );
}

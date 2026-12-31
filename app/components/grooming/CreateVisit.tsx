"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { X } from "lucide-react";
import { matchProfiles, staffTime } from "@/lib/grooming/workspace";
import type { GroomingDogProfileSummary, SquareBookingSummary } from "@/lib/grooming/types";

export default function CreateVisit({
  dogs,
  booking,
  preset,
  base,
  onClose,
}: {
  dogs: GroomingDogProfileSummary[];
  booking?: SquareBookingSummary | null;
  preset?: GroomingDogProfileSummary;
  base: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const [phone, setPhone] = useState(booking?.customerPhone || ""),
    [email, setEmail] = useState(booking?.customerEmail || "");
  const [square, setSquare] = useState(booking?.customerId || "");
  const [extra, setExtra] = useState<string[]>([]);
  const [choice, setChoice] = useState("");
  const lookup = matchProfiles(dogs, { phone, email, squareCustomerId: square });
  const matches = preset ? [preset] : lookup.matches;
  const [confirmed, setConfirmed] = useState(false);
  const conflict = !preset && lookup.conflicts.length > 0;
  const selected =
    matches.find((d) => d.dog.id === choice) || (!choice && matches.length === 1 ? matches[0] : null);
  const owners = new Map(matches.map((d) => [d.customer.id, d.customer]));
  const owner = choice === "new" && owners.size === 1 ? matches[0].customer : null;
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lookup.blocked || (conflict && !confirmed)) return;
    if (matches.length && !choice && !selected) {
      setError("请先选择本次美容的狗狗。");
      return;
    }
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setError("");
    try {
      if (booking && selected && owners.size === 1) {
        for (const d of matches.filter((d) => extra.includes(d.dog.id) && d !== selected)) {
          const r = await fetch("/api/grooming/staff/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              existingDogId: d.dog.id,
              squareBookingId: booking.id,
              squareCustomerId: square,
              appointmentAt: booking.startAt,
              customerPhone: phone,
              customerEmail: email,
              confirmConflict: confirmed,
            }),
          });
          if (!r.ok) throw Error((await r.json()).error || "请刷新后核对已创建的记录");
        }
      }
      const res = await fetch("/api/grooming/staff/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          locale: base.split("/")[1],
          existingDogId: selected?.dog.id,
          newDog: !selected,
          ownerId: owner?.id,
          customerName: owner?.name || fields.customerName,
          customerPhone: phone,
          customerEmail: email,
          squareCustomerId: square,
          confirmConflict: conflict && confirmed,
          appointmentAt: booking?.startAt,
        }),
      });
      if (res.status === 401) {
        window.location.reload();
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.session) throw new Error(json.error || "创建失败");
      window.location.assign(
        base +
          "/staff/sessions/" +
          json.session.id +
          (json.squareSync?.error ? "?sync=failed" : json.squareSync?.synced ? "?sync=ok" : ""),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "请稍后重试");
      setSaving(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="staff-dialog"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) onClose();
      }}
      aria-labelledby="create-title"
    >
      <div className="staff-panel-heading">
        <h2 id="create-title">{booking ? "确认预约档案" : "开始一次美容"}</h2>
        <button className="staff-icon-button" aria-label="关闭" disabled={saving} onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      {booking && (
        <p className="mb-4">
          {booking.customerName} · {staffTime(booking.startAt)}
        </p>
      )}
      <form onSubmit={submit} className="staff-form">
        {!preset && (
          <div className="staff-form-grid">
            <label className="staff-field">
              电话 / 微信
              <input
                className="staff-input"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setConfirmed(false);
                  setExtra([]);
                  setChoice("");
                }}
              />
            </label>
            <label className="staff-field">
              邮箱
              <input
                className="staff-input"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setConfirmed(false);
                  setExtra([]);
                  setChoice("");
                }}
              />
            </label>
          </div>
        )}
        {conflict && (
          <div className="staff-alert" role="alert">
            <strong>Square ID 冲突</strong>
            <p>
              {lookup.blocked
                ? "该 ID 对应的主人与狗狗档案不一致，请核对档案后再建档。"
                : "以下档案的联系方式相同，但已关联其他 Square ID。原关联将保留。"}
            </p>
            <p>{lookup.conflicts.map(({ customer, dog }) => customer.name + " · " + dog.name).join("、")}</p>
            {!lookup.blocked && (
              <label className="staff-inline">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                我已核对，本次预约属于另一位客人
              </label>
            )}
          </div>
        )}
        {matches.length > 0 && (
          <div>
            <h3>{preset ? "已选档案" : matches.length === 1 ? "匹配到历史档案" : "请选择本次美容的狗狗"}</h3>
            {matches.map((d) => (
              <label key={d.dog.id} className="staff-inline flex w-full">
                <input
                  type={booking && owners.size === 1 && matches.length > 1 ? "checkbox" : "radio"}
                  checked={d === selected || (!!selected && extra.includes(d.dog.id))}
                  onChange={() => {
                    if (booking && owners.size === 1 && matches.length > 1) {
                      const ids = [...(selected ? [selected.dog.id] : []), ...extra];
                      const next = ids.includes(d.dog.id)
                        ? ids.filter((x) => x !== d.dog.id)
                        : [...ids, d.dog.id];
                      setChoice(next[0] || "");
                      setExtra(next.slice(1));
                    } else setChoice(d.dog.id);
                    setConfirmed(false);
                  }}
                  name="dogChoice"
                />
                {d.dog.name} · {d.customer.name} · 历史 {d.sessionCount} 次
              </label>
            ))}
            {!preset && (
              <label className="staff-inline">
                <input
                  type="radio"
                  name="dogChoice"
                  checked={choice === "new"}
                  onChange={() => {
                    setExtra([]);
                    setChoice("new");
                    setConfirmed(false);
                  }}
                />
                添加新狗狗{owner ? " · " + owner.name : ""}
              </label>
            )}
          </div>
        )}
        {square && (selected || owner) && (
          <p className="text-sm text-ink-600">
            {lookup.exact ? "已匹配 Square 客人" : "已通过联系方式匹配，建档时将关联此主人及名下狗狗"}
            {" · "}
            {selected?.customer.name || owner?.name}
          </p>
        )}
        {!lookup.blocked && !selected && (!matches.length || choice === "new") && (
          <>
            {!owner && (
              <label className="staff-field">
                主人姓名
                <input
                  className="staff-input"
                  required
                  name="customerName"
                  defaultValue={booking?.customerName || ""}
                />
              </label>
            )}
            <label className="staff-field">
              狗狗名字
              <input className="staff-input" required name="dogName" />
            </label>
            <div className="staff-form-grid">
              <label className="staff-field">
                犬种
                <input className="staff-input" name="dogBreed" />
              </label>
              <label className="staff-field">
                年龄
                <input className="staff-input" name="dogAge" />
              </label>
            </div>
          </>
        )}
        {!preset && (
          <details>
            <summary>Square 关联信息</summary>
            <div className="staff-form">
              <label className="staff-field">
                Square Customer ID
                <input
                  className="staff-input"
                  value={square}
                  readOnly={!!booking}
                  onChange={(e) => {
                    setSquare(e.target.value);
                    setConfirmed(false);
                    setExtra([]);
                    setChoice("");
                  }}
                />
              </label>
              <label className="staff-field">
                Square Booking ID
                <input
                  className="staff-input"
                  name="squareBookingId"
                  defaultValue={booking?.id}
                  readOnly={!!booking}
                />
              </label>
            </div>
          </details>
        )}
        {error && (
          <p role="alert" className="staff-alert staff-error">
            {error}
          </p>
        )}
        <button className="staff-button" disabled={saving || lookup.blocked || (conflict && !confirmed)}>
          {saving ? "正在建档…" : "打开美容工作区"}
        </button>
      </form>
    </dialog>
  );
}

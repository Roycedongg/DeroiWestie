"use client";

import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { FormEvent, useState } from "react";
import type { GroomingCustomer, GroomingDog } from "@/lib/grooming/types";
import { squareLinkStatus } from "@/lib/grooming/workspace";
import { StaffPanel } from "@/app/components/grooming/StaffShell";

export default function DogProfileEditor({
  dog,
  customer,
}: {
  dog: GroomingDog;
  customer: GroomingCustomer;
}) {
  const router = useRouter();
  const original = {
    customerName: customer.name,
    customerPhone: customer.phone || "",
    customerEmail: customer.email || "",
    customerNotes: customer.notes || "",
    dogName: dog.name,
    dogBreed: dog.breed || "",
    dogAge: dog.age || "",
    dogNotes: dog.notes || "",
  };
  const [form, setForm] = useState(original);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/grooming/staff/dogs/${dog.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "保存失败");
      setMessage("档案已保存");
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }
  return (
    <StaffPanel>
      <div className="staff-panel-heading">
        <div>
          <h2>主人信息与备注</h2>
          <p className="mt-1 text-xs text-ink-500">同一主人的狗狗共享联系人资料。备注仅美容师可见。</p>
        </div>
        <button
          className="staff-button-secondary"
          type="button"
          disabled={saving}
          onClick={() => {
            setForm(original);
            setError("");
            setMessage("");
            setEditing(!editing);
          }}
        >
          {editing ? "取消编辑" : "编辑资料"}
        </button>
      </div>
      {message ? <div className="staff-alert mb-4">{message}</div> : null}
      {error ? <div className="staff-alert staff-error mb-4">{error}</div> : null}
      {editing ? (
        <form className="staff-form" onSubmit={save}>
          <div className="staff-form-grid">
            <label className="staff-field">
              主人姓名
              <input
                className="staff-input"
                required
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              />
            </label>
            <label className="staff-field">
              狗狗名字
              <input
                className="staff-input"
                required
                value={form.dogName}
                onChange={(e) => setForm({ ...form, dogName: e.target.value })}
              />
            </label>
            <label className="staff-field">
              电话 / 微信
              <input
                className="staff-input"
                value={form.customerPhone}
                onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
              />
            </label>
            <label className="staff-field">
              邮箱
              <input
                className="staff-input"
                type="email"
                value={form.customerEmail}
                onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
              />
            </label>
            <label className="staff-field">
              犬种
              <input
                className="staff-input"
                value={form.dogBreed}
                onChange={(e) => setForm({ ...form, dogBreed: e.target.value })}
              />
            </label>
            <label className="staff-field">
              年龄
              <input
                className="staff-input"
                value={form.dogAge}
                onChange={(e) => setForm({ ...form, dogAge: e.target.value })}
              />
            </label>
          </div>
          <label className="staff-field">
            客人备注
            <textarea
              className="staff-input"
              value={form.customerNotes}
              onChange={(e) => setForm({ ...form, customerNotes: e.target.value })}
            />
          </label>
          <label className="staff-field">
            狗狗护理备注
            <textarea
              className="staff-input"
              value={form.dogNotes}
              onChange={(e) => setForm({ ...form, dogNotes: e.target.value })}
            />
          </label>
          <button className="staff-button" disabled={saving}>
            <Save size={16} />
            {saving ? "保存中…" : "保存档案"}
          </button>
        </form>
      ) : (
        <div className="grid gap-3 text-sm text-ink-600 sm:grid-cols-2">
          <div>
            <strong className="text-ink-900">主人</strong>
            <p className="mt-1">{customer.name}</p>
            <p className="mt-1 text-xs font-semibold">{squareLinkStatus({ dog, customer })}</p>
            {customer.square_customer_id && (
              <p className="mt-1 break-all text-xs">Square Customer ID · {customer.square_customer_id}</p>
            )}
            {dog.square_customer_id && dog.square_customer_id !== customer.square_customer_id && (
              <p className="mt-1 break-all text-xs">狗狗档案中的 ID · {dog.square_customer_id}</p>
            )}
          </div>
          <div>
            <strong className="text-ink-900">电话 / 微信</strong>
            <p className="mt-1">{customer.phone || "未填写"}</p>
          </div>
          <div>
            <strong className="text-ink-900">邮箱</strong>
            <p className="mt-1 break-all">{customer.email || "未填写"}</p>
          </div>
          <div>
            <strong className="text-ink-900">犬种 / 年龄</strong>
            <p className="mt-1">
              {dog.breed || "未填写"} · {dog.age || "未填写"}
            </p>
          </div>
          <div>
            <strong>客人备注</strong>
            <p>{customer.notes || "未填写"}</p>
          </div>
          <div>
            <strong>狗狗护理备注</strong>
            <p>{dog.notes || "未填写"}</p>
          </div>
        </div>
      )}
    </StaffPanel>
  );
}

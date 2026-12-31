"use client";
import Delivery from "./Delivery";
import Assignment from "./Assignment";
import { staffTime } from "@/lib/grooming/workspace";
import Image from "next/image";

import Link from "next/link";
import { Check, Copy, ExternalLink, ImagePlus, PawPrint, Plus, Save, Stethoscope } from "lucide-react";
import { FormEvent, useRef, useCallback, useEffect, useState } from "react";
import type { GroomingPhoto, GroomingSessionBundle, GroomingStatus } from "@/lib/grooming/types";
import { categoryLabel, PHOTO_CATEGORIES, STATUS_OPTIONS } from "@/app/components/grooming/ui";
import { ProgressSteps, StaffPanel, StaffShell, StatusPill } from "@/app/components/grooming/StaffShell";
import StaffNotes from "./StaffNotes";
import CompletedSession from "./CompletedSession";

type ApiBundle = GroomingSessionBundle & { owner?: boolean; shareUrl: string; sharing: boolean };
type Tab = "overview" | "timeline" | "health" | "photos";
const EMPTY_HEALTH = {
  ears: "",
  nails: "",
  paw_pads: "",
  skin: "",
  teeth: "",
  matting: "",
  abnormalities: "",
  vet_recommendation: "",
};

export default function StaffSessionClient({
  locale,
  sessionId,
}: {
  locale: "zh" | "en";
  sessionId: string;
}) {
  const [bundle, setBundle] = useState<ApiBundle | null>(null);
  const [error, setError] = useState("");
  const [syncMessage, setSyncMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Tab | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [updateTitle, setUpdateTitle] = useState("");
  const [updateBody, setUpdateBody] = useState("");
  const [photoCategory, setPhotoCategory] = useState("before");
  const [photoNote, setPhotoNote] = useState("");
  const [photoVisible, setPhotoVisible] = useState(true);
  const [health, setHealth] = useState(EMPTY_HEALTH);

  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState("");
  const dirty = useRef(false);
  const load = useCallback(async () => {
    setError("");
    setRefreshing(true);
    try {
      const res = await fetch(`/api/grooming/staff/sessions/${sessionId}`, { cache: "no-store" });
      if (res.status === 401) {
        window.location.replace("/" + locale + "/grooming/staff");
        return;
      }
      const json = (await res.json()) as ApiBundle & { error?: string };
      if (!res.ok) throw new Error(json.error || "加载美容档案失败");
      const expires = json.session.token_expires_at;
      setBundle({
        ...json,
        sharing: json.session.client_share_enabled && (!expires || Date.parse(expires) > Date.now()),
      });
      if (!dirty.current)
        setHealth({
          ears: json.healthCheck?.ears || "",
          nails: json.healthCheck?.nails || "",
          paw_pads: json.healthCheck?.paw_pads || "",
          skin: json.healthCheck?.skin || "",
          teeth: json.healthCheck?.teeth || "",
          matting: json.healthCheck?.matting || "",
          abnormalities: json.healthCheck?.abnormalities || "",
          vet_recommendation: json.healthCheck?.vet_recommendation || "",
        });
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载美容档案失败");
    } finally {
      setRefreshing(false);
    }
  }, [sessionId, locale]);
  useEffect(() => {
    void load().then(() => {
      const url = new URL(window.location.href);
      const sync = url.searchParams.get("sync");
      if (sync) {
        setSyncMessage(sync === "failed" ? "已保存，但 Square 备注同步失败。" : "已同步到 Square 预约备注。");
        url.searchParams.delete("sync");
        window.history.replaceState(null, "", url);
      }
    });
  }, [load]);

  async function changeStatus(status: GroomingStatus) {
    setSaving(true);
    setError("");
    setNotice("");
    setSyncMessage("");
    try {
      const res = await fetch(`/api/grooming/staff/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, visibleToClient: true }),
      });
      if (res.status === 401) {
        window.location.reload();
        return;
      }
      const json = (await res.json()) as { error?: string; squareSync?: SyncResult };
      if (!res.ok) throw new Error(json.error || "更新状态失败");
      setSyncMessage(syncText(json.squareSync));
      setEditing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新状态失败");
    } finally {
      setSaving(false);
    }
  }
  async function addTimelineUpdate(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    setSyncMessage("");
    try {
      const res = await fetch(`/api/grooming/staff/sessions/${sessionId}/updates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: updateTitle, body: updateBody, visibleToClient: true }),
      });
      if (res.status === 401) {
        window.location.reload();
        return;
      }
      const json = (await res.json()) as { error?: string; squareSync?: SyncResult };
      if (!res.ok) throw new Error(json.error || "添加记录失败");
      setSyncMessage(syncText(json.squareSync));
      setNotice("记录已添加");
      setEditing(null);
      setUpdateTitle("");
      setUpdateBody("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "添加记录失败");
    } finally {
      setSaving(false);
    }
  }
  async function uploadPhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const file = new FormData(formElement).get("file");
    if (!(file instanceof File) || !file.name) return;
    setSaving(true);
    setError("");
    setNotice("");
    setSyncMessage("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("category", photoCategory);
      form.set("note", photoNote);
      form.set("visibleToClient", String(photoVisible));
      const res = await fetch(`/api/grooming/staff/sessions/${sessionId}/photos`, {
        method: "POST",
        body: form,
      });
      if (res.status === 401) {
        window.location.reload();
        return;
      }
      const json = (await res.json()) as { error?: string; squareSync?: SyncResult };
      if (!res.ok) throw new Error(json.error || "上传图片失败");
      setSyncMessage(syncText(json.squareSync));
      setNotice("图片已上传");
      setEditing(null);
      const picker = formElement.elements.namedItem("file");
      if (picker instanceof HTMLInputElement) picker.value = "";
      setPhotoNote("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传图片失败");
    } finally {
      setSaving(false);
    }
  }
  async function saveHealth(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    setSyncMessage("");
    try {
      const res = await fetch(`/api/grooming/staff/sessions/${sessionId}/health`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...health,
          visible_to_client: bundle?.healthCheck?.visible_to_client ?? true,
        }),
      });
      if (res.status === 401) {
        window.location.reload();
        return;
      }
      const json = (await res.json()) as { error?: string; squareSync?: SyncResult };
      if (!res.ok) throw new Error(json.error || "保存健康检查失败");
      dirty.current = false;
      setNotice("健康检查已保存");
      setEditing(null);
      setSyncMessage(syncText(json.squareSync));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存健康检查失败");
    } finally {
      setSaving(false);
    }
  }

  if (!bundle)
    return (
      <StaffShell
        locale={locale}
        active="session"
        title="美容档案"
        onRefresh={() => void load()}
        refreshing={refreshing}
      >
        <StaffPanel>
          <p className="text-sm text-ink-600">{error || "正在加载美容档案…"}</p>
        </StaffPanel>
      </StaffShell>
    );
  const steps = STATUS_OPTIONS.slice(0, 5);
  const index = steps.findIndex((o) => o.value === bundle.session.status);
  const next = steps[index + 1],
    previous = steps[index - 1];
  const busy = saving || refreshing;
  const tabs = [
    ["overview", "概览"],
    ["timeline", "实时记录"],
    ["health", "健康检查"],
    ["photos", "图片档案"],
  ] as const;
  function selectTab(value: Tab) {
    setTab(value);
    setNotice("");
    setError("");
  }
  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setError("");
      setNotice("客人链接已复制");
    } catch {
      setError("无法自动复制，请长按或选中链接复制。");
    }
  }
  const completed = bundle.session.status === "completed";
  const notes = (
    <StaffNotes
      key={bundle.session.id}
      compact={completed}
      bundle={bundle}
      busy={busy}
      setSaving={setSaving}
      onSaved={({ request, habits }) => {
        setBundle({
          ...bundle,
          session: { ...bundle.session, internal_notes: request ?? bundle.session.internal_notes },
          dog: { ...bundle.dog, notes: habits ?? bundle.dog.notes },
        });
        setEditing(null);
        setNotice("");
        setSyncMessage("");
        setError("");
      }}
    />
  );
  const healthEditor = (
    <HealthForm
      health={health}
      previous={bundle.healthCheck}
      setHealth={(value) => {
        dirty.current = true;
        setNotice("");
        setSyncMessage("");
        setHealth(value);
      }}
      saving={busy}
      onSubmit={saveHealth}
    />
  );
  const photosEditor = (
    <PhotoForm
      photos={bundle.photos}
      photoCategory={photoCategory}
      setPhotoCategory={setPhotoCategory}
      photoNote={photoNote}
      setPhotoNote={setPhotoNote}
      photoVisible={photoVisible}
      setPhotoVisible={setPhotoVisible}
      showForm={!completed || editing === "photos"}
      saving={busy}
      onSubmit={uploadPhoto}
    />
  );
  const timelineEditor = (
    <Timeline
      bundle={bundle}
      updateTitle={updateTitle}
      updateBody={updateBody}
      setUpdateTitle={setUpdateTitle}
      setUpdateBody={setUpdateBody}
      showForm={!completed || editing === "timeline"}
      saving={busy}
      onSubmit={addTimelineUpdate}
    />
  );
  const feedback = (
    <>
      <div aria-live="polite">
        {notice && <p className="staff-alert mb-3">{notice}</p>}
        {syncMessage && <p className="staff-alert mb-3">{syncMessage}</p>}
      </div>
      {error && (
        <div className="staff-alert staff-error mb-3" role="alert">
          {error}
        </div>
      )}
    </>
  );
  if (completed) {
    return (
      <CompletedSession
        bundle={bundle}
        locale={locale}
        busy={busy}
        onRefresh={load}
        onCopy={() => copy(bundle.shareUrl)}
        onReopen={() => changeStatus("ready")}
        editing={editing}
        onEdit={(section) => {
          setEditing(section);
          setNotice("");
          setError("");
          setSyncMessage("");
        }}
        feedback={feedback}
        notes={notes}
        healthEditor={healthEditor}
        photos={photosEditor}
        timeline={timelineEditor}
      />
    );
  }
  const latest = bundle.updates.at(-1);
  return (
    <StaffShell
      locale={locale}
      active="session"
      title={bundle.dog.name + " 的美容工作区"}
      subtitle={staffTime(bundle.session.appointment_at || bundle.session.created_at)}
      onRefresh={() => void load()}
      refreshing={busy}
    >
      {bundle.owner && <Assignment id={bundle.session.id} assigned={bundle.session.staff_ids || []} />}
      <Delivery id={bundle.session.id} />
      <div className="staff-grid">
        <StaffPanel>
          <div className="staff-session-hero">
            <div className="flex items-center gap-3">
              <span className="staff-dog-mark">
                <PawPrint size={26} />
              </span>
              <div className="staff-session-meta">
                <h2>{bundle.dog.name}</h2>
                <p>
                  主人 {bundle.customer.name} · {bundle.dog.breed || "犬种未填"} ·{" "}
                  {bundle.dog.age || "年龄未填"}
                </p>
              </div>
            </div>
            <StatusPill status={bundle.session.status} />
          </div>
          {index >= 0 && <ProgressSteps status={bundle.session.status} />}
          <div className="share-row">
            <div>
              <strong>客人实时链接</strong>
              <p>{bundle.shareUrl}</p>
              {/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(bundle.shareUrl) && (
                <p>本机链接仅供测试，客人无法远程打开。</p>
              )}
            </div>
            <button
              className="staff-button-secondary"
              type="button"
              onClick={() => void copy(bundle.shareUrl)}
            >
              <Copy size={16} />
              复制客人链接
            </button>
            <a className="staff-inline" target="_blank" rel="noopener noreferrer" href={bundle.shareUrl}>
              <ExternalLink size={16} />
              打开客人页
            </a>
          </div>
        </StaffPanel>
        <div className="session-grid">
          <StaffPanel>
            <div className="staff-tabbar" aria-label="美容记录">
              {tabs.map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={tab === value}
                  className={"staff-tab " + (tab === value ? "is-active" : "")}
                  onClick={() => selectTab(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            {feedback}
            <div hidden={tab !== "overview"}>
              <div className="staff-grid">
                {notes}
                <h2>最近记录</h2>
                <div>
                  <strong>{latest?.title || "还没有记录"}</strong>
                  {latest && (
                    <p>
                      {staffTime(latest.created_at)} · {latest.visible_to_client ? "客人可见" : "内部"}
                    </p>
                  )}
                  <p>{latest?.body}</p>
                </div>
                <div className="staff-tools">
                  <span>
                    {bundle.healthCheck ? "已记录健康检查" : "尚未填写健康检查"} · {bundle.photos.length}{" "}
                    张图片
                  </span>
                  <Link
                    className="staff-inline"
                    href={"/" + locale + "/grooming/staff/dogs/" + bundle.dog.id}
                  >
                    打开狗狗档案
                  </Link>
                </div>
                <div>
                  <h3>主人联系方式</h3>
                  <p>
                    {bundle.customer.phone || "电话未填"} · {bundle.customer.email || "邮箱未填"}
                  </p>
                </div>
              </div>
            </div>
            {tab === "timeline" && timelineEditor}
            {tab === "health" && (
              <>
                <p className="mb-4 text-sm">
                  {bundle.healthCheck?.visible_to_client === false ? "仅内部可见" : "保存后客人可见"}
                  {" · 每项单选，再点一次可取消"}
                </p>
                {healthEditor}
              </>
            )}
            <div hidden={tab !== "photos"}>{photosEditor}</div>
          </StaffPanel>
          <aside className="staff-panel session-actions">
            <h2>美容操作</h2>
            <div className="step-actions">
              {previous && (
                <button
                  className="staff-button-secondary"
                  disabled={busy}
                  onClick={() => void changeStatus(previous.value)}
                >
                  退回上一步
                </button>
              )}
              {next && (
                <button
                  className="staff-button"
                  disabled={busy}
                  onClick={() => void changeStatus(next.value)}
                >
                  <Check size={16} />
                  {index < 0 ? "恢复预约" : "推进至" + next.label}
                </button>
              )}
            </div>
            <div className="quick-actions">
              <button className="staff-button-secondary" onClick={() => selectTab("timeline")}>
                <Plus size={16} />
                添加实时记录
              </button>
              <button className="staff-button-secondary" onClick={() => selectTab("health")}>
                <Stethoscope size={16} />
                健康检查
              </button>
              <button className="staff-button-secondary" onClick={() => selectTab("photos")}>
                <ImagePlus size={16} />
                上传美容图片
              </button>
            </div>
            {index >= 0 && index < 4 && (
              <button
                type="button"
                className="staff-button-danger"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("确认取消本次美容？客人会看到取消状态，Square 预约不会被取消。"))
                    void changeStatus("cancelled");
                }}
              >
                取消本次美容
              </button>
            )}
          </aside>
        </div>
      </div>
    </StaffShell>
  );
}

function Timeline({
  bundle,
  updateTitle,
  updateBody,
  setUpdateTitle,
  setUpdateBody,
  showForm,
  saving,
  onSubmit,
}: {
  bundle: ApiBundle;
  updateTitle: string;
  updateBody: string;
  setUpdateTitle: (value: string) => void;
  setUpdateBody: (value: string) => void;
  showForm: boolean;
  saving: boolean;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <div className="grid gap-6 ">
      <div hidden={!showForm}>
        <form className="staff-form" onSubmit={onSubmit}>
          <h3 className="font-bold text-[#285b3c]">添加实时记录</h3>
          <label className="staff-field">
            标题
            <input
              className="staff-input"
              required
              value={updateTitle}
              onChange={(e) => setUpdateTitle(e.target.value)}
              placeholder="例如：开始吹干"
            />
          </label>
          <label className="staff-field">
            说明
            <textarea
              className="staff-input"
              value={updateBody}
              onChange={(e) => setUpdateBody(e.target.value)}
              placeholder="补充过程或与客人的沟通内容"
            />
          </label>
          <button className="staff-button" disabled={saving}>
            <Plus size={16} />
            {saving ? "添加中…" : "添加记录"}
          </button>
        </form>
      </div>
      <div className="staff-list">
        {bundle.updates.length ? (
          [...bundle.updates].reverse().map((update) => (
            <div className="staff-list-row" key={update.id}>
              <div>
                <h3>{update.title}</h3>
                <p>
                  {staffTime(update.created_at)} · {update.visible_to_client ? "客人可见" : "内部"}
                </p>
                {update.body ? <p className="mt-2 text-ink-600">{update.body}</p> : null}
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-ink-500">还没有实时记录。</p>
        )}
      </div>
    </div>
  );
}

function HealthForm({
  health,
  previous,
  setHealth,
  saving,
  onSubmit,
}: {
  health: typeof EMPTY_HEALTH;
  previous: GroomingSessionBundle["healthCheck"];
  setHealth: (value: typeof EMPTY_HEALTH) => void;
  saving: boolean;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <form className="staff-form" onSubmit={onSubmit}>
      <div className="staff-health-checks">
        {healthChoices.map(({ key, label, options }) => {
          const original = previous?.[key];
          const legacy = original && !options.includes(original) ? original : null;
          const selected = health[key];
          function choose(value: string) {
            setHealth({ ...health, [key]: selected === value ? "" : value });
          }
          return (
            <div className="staff-health-row" role="group" aria-label={label} key={key}>
              <span>{label}</span>
              <div
                className="staff-health-options"
                style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
              >
                {options.map((option) => (
                  <button
                    type="button"
                    key={option}
                    disabled={saving}
                    aria-pressed={selected === option}
                    onClick={() => choose(option)}
                  >
                    {selected === option && <Check size={14} aria-hidden />}
                    {option}
                  </button>
                ))}
                {legacy && (
                  <button
                    type="button"
                    className="staff-health-original"
                    disabled={saving}
                    aria-pressed={selected === legacy}
                    onClick={() => choose(legacy)}
                  >
                    {selected === legacy && <Check size={14} aria-hidden />}
                    <span>原记录 · {legacy}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="staff-form-grid">
        {healthNotes.map((field) => (
          <label className="staff-field" key={field.key}>
            {field.label}
            <textarea
              className="staff-input"
              rows={2}
              disabled={saving}
              value={health[field.key]}
              onChange={(e) => setHealth({ ...health, [field.key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <button className="staff-button" disabled={saving}>
        <Save size={16} />
        {saving ? "保存中…" : "保存健康检查"}
      </button>
    </form>
  );
}

function PhotoForm({
  photos,
  photoCategory,
  setPhotoCategory,
  photoNote,
  setPhotoNote,
  photoVisible,
  setPhotoVisible,
  showForm,
  saving,
  onSubmit,
}: {
  photos: GroomingPhoto[];
  photoCategory: string;
  setPhotoCategory: (value: string) => void;
  photoNote: string;
  setPhotoNote: (value: string) => void;
  photoVisible: boolean;
  setPhotoVisible: (value: boolean) => void;
  showForm: boolean;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="grid gap-6 ">
      <div hidden={!showForm}>
        <form className="staff-form" onSubmit={onSubmit}>
          <h3 className="font-bold text-[#285b3c]">上传美容图片</h3>
          <label className="staff-field">
            分类
            <select
              className="staff-input"
              value={photoCategory}
              onChange={(e) => setPhotoCategory(e.target.value)}
            >
              {PHOTO_CATEGORIES.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>
          </label>
          <label className="staff-field">
            图片
            <input className="staff-input" type="file" name="file" accept="image/*" required />
          </label>
          <label className="staff-field">
            备注
            <input className="staff-input" value={photoNote} onChange={(e) => setPhotoNote(e.target.value)} />
          </label>
          <label className="flex min-h-[44px] items-center gap-2 text-sm font-bold text-ink-700">
            <input
              type="checkbox"
              checked={photoVisible}
              onChange={(e) => setPhotoVisible(e.target.checked)}
            />
            给客人显示
          </label>
          <button className="staff-button" disabled={saving}>
            <ImagePlus size={16} />
            {saving ? "上传中…" : "上传图片"}
          </button>
        </form>
      </div>
      <div className="staff-photo-grid">
        {photos.length ? (
          photos.map((photo) => (
            <figure className="staff-photo" key={photo.id}>
              {photo.signed_url ? (
                <Image
                  unoptimized
                  width={400}
                  height={300}
                  src={photo.signed_url}
                  alt={photo.note || categoryLabel(photo.category)}
                />
              ) : (
                <div className="flex h-[180px] items-center justify-center text-xs text-ink-500">
                  图片暂不可用
                </div>
              )}
              <figcaption>
                {categoryLabel(photo.category)} · {photo.visible_to_client ? "客人可见" : "内部"}
                {photo.note ? ` · ${photo.note}` : ""}
              </figcaption>
            </figure>
          ))
        ) : (
          <p className="text-sm text-ink-500">还没有美容图片。</p>
        )}
      </div>
    </div>
  );
}

const healthChoices: Array<{ key: keyof typeof EMPTY_HEALTH; label: string; options: string[] }> = [
  { key: "ears", label: "耳朵", options: ["健康", "比较脏", "疑似发炎"] },
  { key: "nails", label: "指甲", options: ["健康", "血线长", "指甲长"] },
  { key: "paw_pads", label: "脚底", options: ["健康", "趾间炎", "红肿"] },
  { key: "skin", label: "皮肤", options: ["健康", "红肿", "掉毛"] },
  { key: "teeth", label: "牙齿", options: ["健康", "牙结石"] },
  { key: "matting", label: "毛结", options: ["无", "少量", "大量"] },
];
const healthNotes: Array<{ key: keyof typeof EMPTY_HEALTH; label: string }> = [
  { key: "abnormalities", label: "异常情况" },
  { key: "vet_recommendation", label: "护理建议" },
];
type SyncResult = { synced?: boolean; skipped?: boolean; reason?: string; error?: string } | null | undefined;
function syncText(result: SyncResult) {
  if (!result) return "";
  if (result.synced) return "已自动同步到 Square 预约备注。";
  if (result.error) return `本地已保存，但 Square 同步失败：${result.error}`;
  return result.skipped ? "已保存到本地，未同步 Square。" : "";
}

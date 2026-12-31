import Assignment from "./Assignment";
import Delivery from "./Delivery";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, ExternalLink, PencilLine, Plus, Undo2 } from "lucide-react";
import { staffTime } from "@/lib/grooming/workspace";
import type { GroomingSessionBundle } from "@/lib/grooming/types";
import { StaffPanel, StaffShell, StatusPill } from "./StaffShell";
import ReportLinks from "./ReportLinks";

type Section = "overview" | "health" | "photos" | "timeline";

export default function CompletedSession({
  bundle,
  locale,
  busy,
  onRefresh,
  onCopy,
  onReopen,
  editing,
  onEdit,
  feedback,
  notes,
  healthEditor,
  photos,
  timeline,
}: {
  bundle: GroomingSessionBundle & { shareUrl: string; sharing: boolean };
  locale: "zh" | "en";
  busy: boolean;
  onRefresh: () => void;
  onCopy: () => void;
  onReopen: () => void;
  editing: Section | null;
  onEdit: (section: Section | null) => void;
  feedback: ReactNode;
  notes: ReactNode;
  healthEditor: ReactNode;
  photos: ReactNode;
  timeline: ReactNode;
}) {
  const { dog, customer, session, healthCheck: health, sharing } = bundle;
  const results = [
    ["耳朵", health?.ears],
    ["指甲", health?.nails],
    ["脚底", health?.paw_pads],
    ["皮肤", health?.skin],
    ["牙齿", health?.teeth],
    ["毛结", health?.matting],
  ] as const;
  function heading(key: Section, title: string, action: string) {
    const open = key === editing;
    const Icon = key === "overview" || key === "health" ? PencilLine : Plus;
    return (
      <div className="staff-panel-heading">
        <h2>{title}</h2>
        <button
          type="button"
          className="staff-inline"
          disabled={busy}
          aria-expanded={open}
          aria-label={open ? "收起" + title : action + title}
          onClick={() => onEdit(open ? null : key)}
        >
          {!open && <Icon size={15} />}
          {open ? "收起" : action}
        </button>
      </div>
    );
  }
  return (
    <StaffShell
      locale={locale}
      active="dogs"
      title={dog.name + " 的美容记录"}
      subtitle={staffTime(session.completed_at || session.appointment_at || session.created_at)}
      onRefresh={onRefresh}
      refreshing={busy}
    >
      <div className="completed-visit">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link className="staff-inline" href={`/${locale}/grooming/staff/dogs/${dog.id}`}>
            <ArrowLeft size={16} />
            返回狗狗档案
          </Link>
          <Link className="staff-button" href={`/${locale}/grooming/staff/manage?visit=${session.id}`}>
            计费与收款
          </Link>
          <StatusPill status={session.status} />
        </div>
        {feedback}
        <StaffPanel className="visit-summary">
          <div>
            <h2>
              {dog.name} {dog.breed && <span> · {dog.breed}</span>}
            </h2>
            <p>
              主人 {customer.name}
              {customer.phone && " · " + customer.phone}
            </p>
            <p className="flex flex-wrap gap-x-4">
              <span>开始 {session.started_at ? staffTime(session.started_at) : "未记录"}</span>
              <span>完成 {session.completed_at ? staffTime(session.completed_at, true) : "未记录"}</span>
            </p>
          </div>
          {sharing ? (
            <div className="flex flex-wrap items-center gap-3">
              <ReportLinks token={session.client_token} staff />
              <button className="staff-inline" onClick={onCopy}>
                <Copy size={15} />
                复制客人链接
              </button>
              <a className="staff-inline" target="_blank" rel="noopener noreferrer" href={bundle.shareUrl}>
                <ExternalLink size={15} />
                打开客人页
              </a>
            </div>
          ) : (
            <p>客人分享链接不可用，报告已停止分享。</p>
          )}
        </StaffPanel>
        {"owner" in bundle && bundle.owner === true && (
          <Assignment id={session.id} assigned={session.staff_ids || []} />
        )}
        <Delivery id={session.id} completed />
        <div className="visit-summary-grid">
          <StaffPanel>
            {heading("overview", "美容需求与习惯", "编辑")}
            <p className="mb-3 text-xs">仅美容师可见</p>
            <div hidden={editing !== "overview"}>{notes}</div>
            {editing !== "overview" && (
              <dl className="visit-facts">
                <div>
                  <dt>本次美容需求</dt>
                  <dd>{session.internal_notes || "未记录"}</dd>
                </div>
                <div>
                  <dt>狗狗习惯与护理备注（当前档案）</dt>
                  <dd>{dog.notes || "未记录"}</dd>
                </div>
              </dl>
            )}
          </StaffPanel>
          <StaffPanel>
            {heading("health", "健康检查", "编辑")}
            <p className="mb-3 text-xs">
              {health?.visible_to_client === false ? "仅内部可见" : health ? "客人可见" : "保存后客人可见"}
            </p>
            {editing === "health" ? (
              healthEditor
            ) : (
              <dl className="visit-facts visit-health">
                {results.map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{value || "未记录"}</dd>
                  </div>
                ))}
                <div className="col-span-full">
                  <dt>异常情况</dt>
                  <dd>{health?.abnormalities || "未记录"}</dd>
                </div>
                <div className="col-span-full">
                  <dt>护理建议</dt>
                  <dd>{health?.vet_recommendation || "未记录"}</dd>
                </div>
              </dl>
            )}
            {session.care_recommendations && (
              <p className="mt-3 whitespace-pre-wrap text-sm">
                回家护理建议 · {session.care_recommendations}
              </p>
            )}
          </StaffPanel>
          <StaffPanel>
            {heading("photos", "美容照片", "补传")}
            {photos}
          </StaffPanel>
          <StaffPanel>
            {heading("timeline", "美容记录", "补充")}
            {editing === "timeline" && <p className="mb-3 text-sm">补充记录保存后客人可见。</p>}
            {timeline}
          </StaffPanel>
        </div>
        <button
          type="button"
          className="staff-inline justify-self-end"
          disabled={busy}
          onClick={() => {
            if (window.confirm("退回待接回状态？客人将暂时无法下载报告，已下载的副本不受影响。")) onReopen();
          }}
        >
          <Undo2 size={15} />
          撤销美容完成
        </button>
      </div>
    </StaffShell>
  );
}

import SquareLink from "@/app/components/grooming/SquareLink"
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { staffTime } from "@/lib/grooming/workspace";
import Link from "next/link";
import { ArrowLeft, CalendarDays, MessageCircle, Plus } from "lucide-react";
import { currentStaff } from "@/lib/grooming/auth";
import { getDogProfile } from "@/lib/grooming/repository";
import DeleteDogButton from "@/app/components/grooming/DeleteDogButton";
import DogProfileEditor from "@/app/components/grooming/DogProfileEditor";
import { StaffPanel, StaffShell, StatusPill } from "@/app/components/grooming/StaffShell";

export const metadata = { title: "狗狗档案 · DeRoi", robots: { index: false } };
export default async function GroomingDogProfilePage({
  params,
}: {
  params: Promise<{ locale: string; dogId: string }>;
}) {
  const { locale, dogId } = await params;
  const safeLocale = locale === "en" ? "en" : "zh";
  const authenticated = await currentStaff();
  if (!authenticated) redirect("/" + safeLocale + "/grooming/staff");
  const profile = await getDogProfile(dogId);
  return (
    <StaffShell
      locale={safeLocale}
      active="dogs"
      title={`${profile.dog.name} 的档案`}
      subtitle={`${profile.customer.name} · ${profile.dog.breed || "犬种未填"}`}
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link className="staff-button-secondary" href={`/${safeLocale}/grooming/staff/dogs`}>
          <ArrowLeft size={16} />
          返回狗狗档案
        </Link>
        <Link
          className="staff-button-secondary"
          href={`/${safeLocale}/grooming/staff?dog=${profile.dog.id}`}
        >
          <Plus size={16} />
          开始美容
        </Link>
      </div>
      <div className="staff-grid">
        <StaffPanel>
          <div className="staff-session-hero">
            <div>
              <h2>{profile.dog.name}</h2>
              <p className="mt-2 text-sm text-ink-600">
                {profile.dog.breed || "犬种未填"} · {profile.dog.age || "年龄未填"}
              </p>
            </div>
            <div className="staff-dog-mark">
              <span className="text-xl font-bold">{profile.dog.name.slice(0, 1).toUpperCase()}</span>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {profile.customer.phone && /^[+\d ()-]+$/.test(profile.customer.phone) && (
              <a
                className="staff-button-secondary"
                href={profile.customer.phone ? `tel:${profile.customer.phone}` : undefined}
              >
                <MessageCircle size={16} />
                联系主人
              </a>
            )}
            {profile.customer.email ? (
              <a className="staff-button-secondary" href={`mailto:${profile.customer.email}`}>
                发送邮件
              </a>
            ) : null}
          </div>
        {authenticated.id==="owner"&&<SquareLink customer={profile.customer.id} linked={!!profile.customer.square_customer_id}/>}
        </StaffPanel>
        <DogProfileEditor
          key={profile.dog.updated_at + profile.customer.updated_at}
          dog={profile.dog}
          customer={profile.customer}
        />
        <StaffPanel>
          <div className="staff-panel-heading">
            <div>
              <h2>美容历史</h2>
              <p className="mt-1 text-xs text-ink-500">按最近一次美容优先显示</p>
            </div>
            <span className="text-xs font-bold text-ink-500">{profile.sessions.length} 次记录</span>
          </div>
          {profile.sessions.length ? (
            <div className="staff-list">
              {profile.sessions.map((bundle) => (
                <Link
                  key={bundle.session.id}
                  href={`/${safeLocale}/grooming/staff/sessions/${bundle.session.id}`}
                  className="staff-list-row"
                >
                  <div>
                    <h3>{staffTime(bundle.session.created_at)}</h3>
                    <p>
                      {bundle.updateCount} 条记录 · {bundle.photoCount} 张图片
                      {bundle.healthCheck ? " · 已完成健康检查" : " · 健康检查未完成"}
                    </p>
                  </div>
                  <div>
                    <StatusPill status={bundle.session.status} />
                    <ChevronRight size={17} />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="staff-empty">
              <CalendarDays size={24} className="mx-auto" />
              <h3>还没有美容记录</h3>
              <p>为这只狗狗开始第一次美容后，历史记录会出现在这里。</p>
            </div>
          )}
        </StaffPanel>
        <div>
          <DeleteDogButton dogId={profile.dog.id} dogName={profile.dog.name} locale={safeLocale} />
        </div>
      </div>
    </StaffShell>
  );
}

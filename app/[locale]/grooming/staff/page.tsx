import StaffDashboard from "@/app/components/grooming/StaffDashboard";
import { isStaffAuthenticated } from "@/lib/grooming/auth";
export const metadata = { title: "美容师工作台 · DeRoi", robots: { index: false } };
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ view?: string; dog?: string }>;
}) {
  const [{ locale }, { view, dog }, authenticated] = await Promise.all([
    params,
    searchParams,
    isStaffAuthenticated(),
  ]);
  return (
    <StaffDashboard
      key={view || dog || "home"}
      authenticated={authenticated}
      locale={locale === "en" ? "en" : "zh"}
      view={view === "current" ? "session" : view === "schedule" ? "schedule" : "dashboard"}
      dogId={dog}
    />
  );
}

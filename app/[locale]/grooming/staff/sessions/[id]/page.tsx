import { redirect } from "next/navigation";
import { isStaffAuthenticated } from "@/lib/grooming/auth";
import StaffSessionClient from "@/app/components/grooming/StaffSessionClient";

export const metadata = { title: "美容工作区 · DeRoi", robots: { index: false } };
export default async function GroomingStaffSessionPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!(await isStaffAuthenticated())) redirect("/" + (locale === "en" ? "en" : "zh") + "/grooming/staff");
  return <StaffSessionClient locale={locale === "en" ? "en" : "zh"} sessionId={id} />;
}

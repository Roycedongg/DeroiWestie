import { redirect } from "next/navigation";
import { isStaffAuthenticated } from "@/lib/grooming/auth";
import Operations from "@/app/components/grooming/Operations";
export default async function Manage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ visit?: string }>;
}) {
  const locale = (await params).locale === "en" ? "en" : "zh";
  if (!(await isStaffAuthenticated())) redirect("/" + locale + "/grooming/staff");
  return <Operations locale={locale} visit={(await searchParams).visit} />;
}

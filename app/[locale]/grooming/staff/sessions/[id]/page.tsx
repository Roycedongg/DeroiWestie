import StaffSessionClient from "@/app/components/grooming/StaffSessionClient";

export default async function GroomingStaffSessionPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  return <StaffSessionClient locale={locale === "en" ? "en" : "zh"} sessionId={id} />;
}

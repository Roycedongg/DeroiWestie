import StaffDashboard from "@/app/components/grooming/StaffDashboard";

export default async function GroomingStaffPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <StaffDashboard locale={locale === "en" ? "en" : "zh"} />;
}

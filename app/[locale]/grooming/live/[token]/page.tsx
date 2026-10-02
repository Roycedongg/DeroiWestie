import LiveGroomingClient from "@/app/components/grooming/LiveGroomingClient";

export default async function LiveGroomingPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  return <LiveGroomingClient locale={locale === "en" ? "en" : "zh"} token={token} />;
}

import ResultsClient from "./results-client";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale === "en" ? "en" : "zh";
  return <ResultsClient locale={locale} />;
}

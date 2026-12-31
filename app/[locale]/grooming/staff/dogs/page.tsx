import { redirect } from "next/navigation";
import { isStaffAuthenticated } from "@/lib/grooming/auth";
import { listDogProfileSummaries } from "@/lib/grooming/repository";
import { filterDogs, localDay } from "@/lib/grooming/workspace";
import DogsArchiveClient from "@/app/components/grooming/DogsArchiveClient";
export const metadata = { title: "狗狗档案 · DeRoi", robots: { index: false } };
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const { locale } = await params;
  const safe = locale === "en" ? "en" : "zh";
  if (!(await isStaffAuthenticated())) redirect("/" + safe + "/grooming/staff");
  const filters = new URLSearchParams(await searchParams);
  const dogs = filterDogs(await listDogProfileSummaries(), filters, localDay());
  return (
    <DogsArchiveClient key={filters.toString()} locale={safe} dogs={dogs} filters={filters.toString()} />
  );
}

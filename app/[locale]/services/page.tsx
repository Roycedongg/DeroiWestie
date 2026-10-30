import type { Metadata } from "next";
import { services, serviceCategories, type Locale } from "@/data/services";
import { getSiteUrl } from "@/lib/site";
import ServicesEditorial from "./ServicesEditorial";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const isEn = locale === "en";
  const safeLocale = isEn ? "en" : "zh";
  const siteUrl = getSiteUrl();

  return {
    title: isEn ? "Services | Pet Grooming in Burnaby, BC" : "服务项目 | Burnaby 宠物美容",
    description: isEn
      ? "Explore DeRoi Grooming's pet grooming in Burnaby, BC, including hand stripping, bath and tidy, full grooming, and coat maintenance."
      : "查看 DeRoi Grooming 在 Burnaby 的宠物美容服务，包括手拔毛、洗护修整、全剪造型与周期护理。",
    alternates: {
      canonical: `${siteUrl}/${safeLocale}/services`,
      languages: { "zh-CN": `${siteUrl}/zh/services`, en: `${siteUrl}/en/services` },
    },
  };
}

export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale: Locale = rawLocale === "en" ? "en" : "zh";

  return <ServicesEditorial locale={locale} categories={serviceCategories} services={services} />;
}

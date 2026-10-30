import type { Metadata } from "next";
import { SITE, getSiteUrl } from "@/lib/site";
import HomeHero from "@/app/components/home/HomeHero";
import HomePathways from "@/app/components/home/HomePathways";
import HomeGroomingShowcase from "@/app/components/home/HomeGroomingShowcase";
import HomeWhyUs from "@/app/components/home/HomeWhyUs";
import ScrollReveal from "@/app/components/home/ScrollReveal";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isEn = locale === "en";
  const safeLocale = isEn ? "en" : "zh";
  const siteUrl = getSiteUrl();

  return {
    title: isEn
      ? "DeRoi Grooming | All-Breed Pet Grooming in Burnaby, BC"
      : "DeRoi Grooming | Burnaby 全犬种宠物美容",
    description: isEn
      ? "DeRoi Grooming offers all-breed pet grooming in Burnaby, BC, including hand stripping, bath and tidy, full grooming, and long-term coat care."
      : "DeRoi Grooming 提供 Burnaby 全犬种宠物美容，包括手拔毛、洗护修整、全剪造型与长期毛质管理。",
    keywords: isEn
      ? [
          "pet grooming in Burnaby",
          "pet grooming Burnaby BC",
          "dog grooming Burnaby BC",
          "hand stripping Burnaby",
          "Westie grooming Burnaby",
          "DeRoi Grooming",
        ]
      : [
          "Burnaby 宠物美容",
          "Burnaby 狗狗美容",
          "西高地护理",
          "手拔毛",
          "DeRoi Grooming",
        ],
    alternates: {
      canonical: `${siteUrl}/${safeLocale}`,
      languages: {
        "zh-CN": `${siteUrl}/zh`,
        en: `${siteUrl}/en`,
      },
    },
  };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isEn = locale === "en";
  const base = isEn ? "/en" : "/zh";
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}${base}`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "PetGrooming",
      name: SITE.name,
      url: pageUrl,
      email: SITE.email,
      areaServed: SITE.areaServed,
      address: {
        "@type": "PostalAddress",
        addressLocality: "Burnaby",
        addressRegion: "BC",
        addressCountry: "CA",
      },
      sameAs: SITE.socialLinks,
      makesOffer: [
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: "Pet Grooming in Burnaby, BC",
          },
        },
        {
          "@type": "Offer",
          itemOffered: {
            "@type": "Service",
            name: "Hand Stripping",
          },
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: SITE.name,
      url: siteUrl,
      email: SITE.email,
      sameAs: SITE.socialLinks,
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE.name,
      url: siteUrl,
      inLanguage: isEn ? "en" : "zh-CN",
    },
  ];

  return (
    <div className="min-h-[100svh] bg-brand">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeHero locale={isEn ? "en" : "zh"} />

      <ScrollReveal>
        <HomePathways locale={isEn ? "en" : "zh"} />
      </ScrollReveal>
      <HomeGroomingShowcase locale={isEn ? "en" : "zh"} />
      <ScrollReveal>
        <HomeWhyUs locale={isEn ? "en" : "zh"} />
      </ScrollReveal>
    </div>
  );
}

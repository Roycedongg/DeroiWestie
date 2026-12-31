"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE } from "@/lib/site";
import DeRoiWordmark from "./DeRoiWordmark";
import MobileNavigation from "./MobileNavigation";

export type Locale = "zh" | "en";

const NAV = [
  { href: "/", zh: "首页", en: "Home" },
  { href: "/services", zh: "服务", en: "Services" },
  { href: "/results", zh: "战绩", en: "Results" },
  { href: "/kennel", zh: "犬舍", en: "Kennel" },
  { href: "/gallery", zh: "作品集", en: "Gallery" },
  { href: "/contact", zh: "联系", en: "Contact" },
  { href: "/about", zh: "关于", en: "About" },
];

const PAGE_LABELS: Record<string, { zh: string; en: string }> = {
  "": { zh: "首页", en: "Home" },
  services: { zh: "服务", en: "Services" },
  results: { zh: "战绩", en: "Results" },
  kennel: { zh: "犬舍", en: "Kennel" },
  gallery: { zh: "作品集", en: "Gallery" },
  contact: { zh: "联系", en: "Contact" },
  about: { zh: "关于", en: "About" },
  placement: { zh: "幼犬申请", en: "Puppy application" },
  grooming: { zh: "美容管理", en: "Staff" },
};

export default function Navbar({ locale }: { locale?: Locale }) {
  const pathname = usePathname() || "/zh";

  const persistLocale = (nextLocale: Locale) => {
    document.cookie = `preferred-locale=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax`;
  };

  // 从 URL 判断语言（最稳）
  const detectedLocale: Locale =
    pathname.startsWith("/en") ? "en" : pathname.startsWith("/zh") ? "zh" : "zh";

  const activeLocale: Locale = locale ?? detectedLocale;
  const isEn = activeLocale === "en";

  // 语言切换：保留当前路径
  const rest = pathname.replace(/^\/(zh|en)(?=\/|$)/, "");
  const zhHref = `/zh${rest || ""}`;
  const enHref = `/en${rest || ""}`;
  const routeKey = rest.split("/").filter(Boolean)[0] ?? "";
  const currentPage = PAGE_LABELS[routeKey] ?? PAGE_LABELS[""];
  if (/^\/grooming\/(staff|dogs)(\/|$)/.test(rest)) return null;
  const isPublicRoute = routeKey !== "grooming";

  return (
    <>
    <header className="sticky top-0 z-50 bg-[#07140d] text-white">
      <div className="mx-auto flex max-w-[1170px] items-center justify-between gap-3 px-5 py-3">
        {/* Brand */}
        <Link href={`/${activeLocale}`} className="flex items-center gap-3" aria-label={`${SITE.name} — ${isEn ? currentPage.en : currentPage.zh}`}>
          <DeRoiWordmark />
          <div className="hidden leading-tight xl:block">
            <div className="text-[11px] text-[#b9cabc]">
              {isEn ? "All-Breed Studio · Westie Kennel" : "全犬种美容 · 西高地犬舍"}
            </div>
          </div>
          <span className="max-w-[7.5rem] truncate text-sm font-bold text-[#d9e5dc] md:hidden">
            {isEn ? currentPage.en : currentPage.zh}
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-4 md:flex lg:gap-6">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={`/${activeLocale}${item.href}`}
              className="rounded-md px-1 py-2 text-sm font-medium text-[#d9e5dc] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b7e5b5]"
            >
              {isEn ? item.en : item.zh}
            </Link>
          ))}
        </nav>

        {/* Language switch */}
        <div className="flex items-center gap-2">
          <Link
            href={zhHref}
            onClick={() => persistLocale("zh")}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              activeLocale === "zh"
                ? "bg-white text-zinc-900"
                : "border border-white/20 text-[#d9e5dc] hover:bg-white/10"
            }`}
          >
            ZH
          </Link>
          <Link
            href={enHref}
            onClick={() => persistLocale("en")}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              activeLocale === "en"
                ? "bg-white text-zinc-900"
                : "border border-white/20 text-[#d9e5dc] hover:bg-white/10"
            }`}
          >
            EN
          </Link>
        </div>
      </div>
    </header>
    {isPublicRoute ? <MobileNavigation locale={activeLocale} /> : null}
    </>
  );
}

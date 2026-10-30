"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { SITE } from "@/lib/site";
import DeRoiWordmark from "./DeRoiWordmark";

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

export default function Navbar({ locale }: { locale?: Locale }) {
  const pathname = usePathname() || "/zh";
  const [mobileOpen, setMobileOpen] = useState(false);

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

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#07140d]/95 text-white backdrop-blur-md">
      <div className="mx-auto flex max-w-[1170px] items-center justify-between gap-3 px-5 py-3">
        {/* Brand */}
        <Link href={`/${activeLocale}`} className="flex items-center gap-3" aria-label={`${SITE.name} — ${isEn ? "Home" : "首页"}`}>
          <DeRoiWordmark />
          <div className="hidden leading-tight min-[430px]:block">
            <div className="text-[11px] text-[#b9cabc]">
              {isEn ? "All-Breed Studio · Westie Kennel" : "全犬种美容 · 西高地犬舍"}
            </div>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-6 md:flex">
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
          <button
            type="button"
            className="ml-1 grid min-h-11 min-w-11 place-items-center rounded-xl border border-white/20 text-[#eaf6e7] md:hidden"
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? (isEn ? "Close menu" : "关闭菜单") : (isEn ? "Open menu" : "打开菜单")}
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile nav */}
      <div
        id="mobile-navigation"
        hidden={!mobileOpen}
        className="border-t border-white/10 bg-[#07140d] md:hidden"
      >
        <nav className="mx-auto grid max-w-[1170px] grid-cols-2 gap-x-5 px-5 py-4" aria-label={isEn ? "Mobile navigation" : "手机导航"}>
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={`/${activeLocale}${item.href}`}
              onClick={() => setMobileOpen(false)}
              className="flex min-h-11 items-center border-b border-white/10 py-3 text-sm font-semibold text-[#d9e5dc] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b7e5b5]"
            >
              {isEn ? item.en : item.zh}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

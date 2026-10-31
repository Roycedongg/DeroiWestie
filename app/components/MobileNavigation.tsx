"use client";

import type { CSSProperties, MouseEvent as ReactMouseEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Home, Menu, MessageCircle, Scissors, X } from "lucide-react";
import { BOOKING_URL } from "@/lib/booking";
import styles from "./mobile-navigation.module.css";

type Locale = "zh" | "en";

const MENU_ITEMS = [
  { href: "", zh: "首页", en: "Home" },
  { href: "/services", zh: "美容服务", en: "Services" },
  { href: "/results", zh: "赛场档案", en: "Show archive" },
  { href: "/kennel", zh: "西高地犬舍", en: "Westie kennel" },
  { href: "/gallery", zh: "作品集", en: "Gallery" },
  { href: "/contact", zh: "联系工作室", en: "Contact" },
  { href: "/about", zh: "关于 DeRoi", en: "About DeRoi" },
] as const;

export default function MobileNavigation({ locale }: { locale: Locale }) {
  const pathname = usePathname() || `/${locale}`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuClosing, setMenuClosing] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);
  const isEn = locale === "en";
  const base = `/${locale}`;
  const route = pathname.replace(/^\/(zh|en)(?=\/|$)/, "");
  const routeKey = route.split("/").filter(Boolean)[0] ?? "";
  const secondaryRoute = ["results", "kennel", "gallery", "about", "placement"].includes(routeKey);

  const restorePageScroll = useCallback(() => {
    document.documentElement.style.removeProperty("overflow");
    document.body.style.removeProperty("overflow");
  }, []);

  const finishClose = useCallback(() => {
    dialogRef.current?.close();
    setMenuOpen(false);
    setMenuClosing(false);
    restorePageScroll();
    menuButtonRef.current?.focus();
  }, [restorePageScroll]);

  const closeMenu = useCallback(() => {
    if (!dialogRef.current?.open || menuClosing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishClose();
      return;
    }
    setMenuClosing(true);
    closeTimerRef.current = window.setTimeout(finishClose, 280);
  }, [finishClose, menuClosing]);

  const openMenu = () => {
    if (dialogRef.current?.open) return;
    setMenuOpen(true);
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    dialogRef.current?.showModal();
  };

  useEffect(() => {
    const footer = document.getElementById("site-footer");
    if (!footer) return;
    const observer = new IntersectionObserver(
      ([entry]) => setFooterVisible(entry.isIntersecting),
      { threshold: 0.06 },
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      restorePageScroll();
    };
  }, [restorePageScroll]);

  const handleBackdrop = (event: ReactMouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) closeMenu();
  };

  const linkStyle = (index: number) => ({ "--menu-index": index } as CSSProperties);

  const switchLocale = (nextLocale: Locale) => {
    document.cookie = `preferred-locale=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax`;
    finishClose();
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        className={`${styles.dialog} ${menuClosing ? styles.dialogClosing : ""}`}
        aria-label={isEn ? "Site menu" : "网站菜单"}
        onClick={handleBackdrop}
        onCancel={(event) => {
          event.preventDefault();
          closeMenu();
        }}
        onClose={() => {
          setMenuOpen(false);
          setMenuClosing(false);
          restorePageScroll();
        }}
      >
        <div className={styles.menuPanel}>
          <header className={styles.menuHeader}>
            <p>{isEn ? "Explore DeRoi" : "浏览 DeRoi"}</p>
            <button type="button" onClick={closeMenu} aria-label={isEn ? "Close menu" : "关闭菜单"}>
              <X size={24} aria-hidden="true" />
            </button>
          </header>

          <nav className={styles.menuLinks} aria-label={isEn ? "Site pages" : "网站页面"}>
            {MENU_ITEMS.map((item, index) => {
              const href = `${base}${item.href}`;
              const active = item.href === "" ? route === "" : route.startsWith(item.href);
              return (
                <Link
                  key={item.href || "home"}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  style={linkStyle(index)}
                  onClick={finishClose}
                >
                  <span>{isEn ? item.en : item.zh}</span>
                  <span aria-hidden="true">↗</span>
                </Link>
              );
            })}
          </nav>

          <div className={styles.menuFooter}>
            <p>{isEn ? "All-breed grooming · Burnaby / Vancouver" : "全犬种美容 · Burnaby / Vancouver"}</p>
            <div className={styles.languageLinks} aria-label={isEn ? "Language" : "语言"}>
              <Link href={`/zh${route}`} onClick={() => switchLocale("zh")} aria-current={locale === "zh" ? "page" : undefined}>中文</Link>
              <Link href={`/en${route}`} onClick={() => switchLocale("en")} aria-current={locale === "en" ? "page" : undefined}>English</Link>
            </div>
          </div>
          <div className={styles.menuSignature} aria-hidden="true">DEROI</div>
        </div>
      </dialog>

      <nav
        className={`${styles.bottomNav} ${footerVisible ? styles.bottomNavHidden : ""}`}
        aria-label={isEn ? "Primary mobile navigation" : "手机主导航"}
      >
        <Link href={base} className={routeKey === "" ? styles.active : ""} aria-current={routeKey === "" ? "page" : undefined}>
          <Home size={21} aria-hidden="true" />
          <span>{isEn ? "Home" : "首页"}</span>
        </Link>
        <Link href={`${base}/services`} className={routeKey === "services" ? styles.active : ""} aria-current={routeKey === "services" ? "page" : undefined}>
          <Scissors size={21} aria-hidden="true" />
          <span>{isEn ? "Services" : "服务"}</span>
        </Link>
        <a className={styles.booking} href={BOOKING_URL} target="_blank" rel="noopener noreferrer">
          <CalendarDays size={22} aria-hidden="true" />
          <span>{isEn ? "Book" : "预约"}</span>
        </a>
        <Link href={`${base}/contact`} className={routeKey === "contact" ? styles.active : ""} aria-current={routeKey === "contact" ? "page" : undefined}>
          <MessageCircle size={21} aria-hidden="true" />
          <span>{isEn ? "Contact" : "联系"}</span>
        </Link>
        <button
          ref={menuButtonRef}
          type="button"
          className={secondaryRoute || menuOpen ? styles.active : ""}
          aria-expanded={menuOpen}
          aria-haspopup="dialog"
          onClick={openMenu}
        >
          <Menu size={22} aria-hidden="true" />
          <span>{isEn ? "Menu" : "菜单"}</span>
        </button>
      </nav>
    </>
  );
}

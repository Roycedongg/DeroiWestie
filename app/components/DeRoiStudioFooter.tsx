"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { knewave } from "@/app/fonts";
import { SITE } from "@/lib/site";
import DeRoiWordmark from "./DeRoiWordmark";
import styles from "./deroi-studio-footer.module.css";

const SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function ScrambleWord({ text }: { text: string }) {
  const [value, setValue] = useState(text);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let animationFrame = 0;
    const totalFrames = 28;

    const run = () => {
      frame += 1;
      const revealed = Math.floor((frame / totalFrames) * text.length);
      setValue(
        text
          .split("")
          .map((character, index) => {
            if (character === " " || index < revealed) return character;
            return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
          })
          .join(""),
      );

      if (frame < totalFrames) animationFrame = requestAnimationFrame(run);
      else setValue(text);
    };

    const startDelay = window.setTimeout(run, 450);
    return () => {
      window.clearTimeout(startDelay);
      cancelAnimationFrame(animationFrame);
    };
  }, [text]);

  return <span aria-label={text}>{value}</span>;
}

export default function DeRoiStudioFooter({ locale }: { locale: "zh" | "en" }) {
  const isEn = locale === "en";
  const [time, setTime] = useState("");
  const wechatDialog = useRef<HTMLDialogElement>(null);
  const rednoteDialog = useRef<HTMLDialogElement>(null);
  const base = `/${locale}`;

  useEffect(() => {
    const update = () => {
      setTime(
        new Intl.DateTimeFormat(isEn ? "en-CA" : "zh-CN", {
          timeZone: "America/Vancouver",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: isEn,
        }).format(new Date()),
      );
    };

    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [isEn]);

  const navigation = [
    { href: base, label: isEn ? "Home" : "首页" },
    { href: `${base}/services`, label: isEn ? "Services" : "美容服务" },
    { href: `${base}/gallery`, label: isEn ? "Gallery" : "作品集" },
    { href: `${base}/kennel`, label: isEn ? "Kennel" : "西高地犬舍" },
    { href: `${base}/contact`, label: isEn ? "Contact" : "联系我们" },
  ];

  const socials = [
    { href: SITE.socialLinks[0], label: "Instagram" },
    { href: SITE.socialLinks[2], label: "Facebook" },
  ];

  return (
    <footer id="site-footer" className={styles.footer}>
      <div className={styles.topGrid}>
        <div className={styles.identity}>
          <DeRoiWordmark size="footer" />
          <div className={styles.emailBlock}>
            <p>{isEn ? "Write to the studio" : "联系工作室"}</p>
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          </div>
        </div>

        <nav className={styles.navigationGroup} aria-label={isEn ? "Footer navigation" : "页尾导航"}>
          <p className={styles.groupLabel}>{isEn ? "Navigation" : "网站导航"}</p>
          <ul className={styles.linkList}>
            {navigation.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.followGroup}>
          <p className={styles.groupLabel}>{isEn ? "Follow" : "关注我们"}</p>
          <ul className={styles.linkList}>
            <li>
              <a href={socials[0].href} target="_blank" rel="noopener noreferrer">{socials[0].label}</a>
            </li>
            <li>
              <button type="button" onClick={() => rednoteDialog.current?.showModal()}>
                {isEn ? "Rednote" : "小红书"}
              </button>
            </li>
            <li>
              <a href={socials[1].href} target="_blank" rel="noopener noreferrer">{socials[1].label}</a>
            </li>
            <li>
              <button type="button" onClick={() => wechatDialog.current?.showModal()}>
                WeChat
              </button>
            </li>
          </ul>
        </div>

        <div className={styles.statement}>
          <p>{isEn ? "All-breed grooming" : "全犬种专业美容"}</p>
          <p>{isEn ? "Long-term coat care" : "长期毛质管理"}</p>
          <p>Burnaby / Vancouver</p>
        </div>
      </div>

      <div className={styles.brandFrame}>
        <i className={`${styles.corner} ${styles.cornerTopLeft}`} />
        <i className={`${styles.corner} ${styles.cornerTopRight}`} />
        <i className={`${styles.corner} ${styles.cornerBottomLeft}`} />
        <i className={`${styles.corner} ${styles.cornerBottomRight}`} />
        <div className={styles.locationBar}>
          <span>{isEn ? "Burnaby, BC · Pacific Time" : "加拿大 Burnaby · 太平洋时间"}</span>
          <span aria-live="off">{time}</span>
        </div>
        <div className={`${knewave.className} ${styles.brandWord}`}>
          <ScrambleWord text="DEROI" />
        </div>
      </div>

      <div className={styles.bottomBar}>
        <p>© {new Date().getFullYear()} {SITE.name}</p>
        <p>{isEn ? "All rights reserved" : "保留所有权利"} · {SITE.kennelName}</p>
      </div>

      <dialog
        ref={rednoteDialog}
        className={styles.wechatDialog}
        aria-labelledby="rednote-dialog-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className={styles.wechatPanel}>
          <div className={styles.wechatHeading}>
            <div>
              <p id="rednote-dialog-title">{isEn ? "Find us on Rednote" : "扫码关注小红书"}</p>
              <span>DeRoi Grooming Studio</span>
            </div>
            <button type="button" aria-label={isEn ? "Close Rednote QR code" : "关闭小红书二维码"} onClick={() => rednoteDialog.current?.close()}>
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <Image
            src="/contact/rednote-deroi.jpg"
            alt={isEn ? "DeRoi Grooming Studio Rednote QR code" : "DeRoi Grooming Studio 小红书二维码"}
            width={987}
            height={1347}
            className={styles.wechatQr}
            sizes="(max-width: 600px) 88vw, 420px"
          />
          <p className={styles.wechatHint}>{isEn ? "Rednote ID: W502966909" : "小红书号：W502966909"}</p>
        </div>
      </dialog>

      <dialog
        ref={wechatDialog}
        className={styles.wechatDialog}
        aria-labelledby="wechat-dialog-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className={styles.wechatPanel}>
          <div className={styles.wechatHeading}>
            <div>
              <p id="wechat-dialog-title">{isEn ? "Scan to connect on WeChat" : "微信扫码联系"}</p>
              <span>{isEn ? "Royce · DeRoi Grooming" : "Royce · DeRoi Grooming"}</span>
            </div>
            <button type="button" aria-label={isEn ? "Close WeChat QR code" : "关闭微信二维码"} onClick={() => wechatDialog.current?.close()}>
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <Image
            src="/contact/wechat-royce.jpg"
            alt={isEn ? "Royce's WeChat QR code" : "Royce 的微信二维码"}
            width={888}
            height={1131}
            className={styles.wechatQr}
            sizes="(max-width: 600px) 88vw, 420px"
          />
          <p className={styles.wechatHint}>{isEn ? "WeChat ID: 502966909" : "微信号：502966909"}</p>
        </div>
      </dialog>
    </footer>
  );
}

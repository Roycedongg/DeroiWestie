"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BOOKING_URL } from "@/lib/booking";
import styles from "./contact.module.css";

type Locale = "zh" | "en";

const CONTACT = {
  brandName: "DeRoi Grooming",
  email: "deroiwestie@gmail.com",
  wechat: "502966909",
  instagram: "https://instagram.com/deroigrooming",
  xhs: "https://www.xiaohongshu.com/user/profile/W502966909",
  facebook: "https://www.facebook.com/yijuan.dong.16",
  location: "Burnaby / Vancouver, BC",
};

function t(locale: Locale, zh: string, en: string) {
  return locale === "zh" ? zh : en;
}

export default function ContactPage() {
  const pathname = usePathname() || "/zh";
  const locale: Locale = pathname.startsWith("/en") ? "en" : "zh";
  const base = `/${locale}`;
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [dogBreed, setDogBreed] = useState("");
  const [dogAge, setDogAge] = useState("");
  const [service, setService] = useState(t(locale, "咨询/方案建议", "Consultation / Plan"));
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState<"email" | "wechat" | null>(null);

  const mailto = useMemo(() => {
    const subject = encodeURIComponent(
      locale === "zh" ? `[${CONTACT.brandName}] 联系/咨询` : `[${CONTACT.brandName}] Contact / Inquiry`
    );
    const lines = locale === "zh"
      ? [
          `姓名: ${name || "-"}`,
          `联系方式: ${contact || "-"}`,
          `犬种: ${dogBreed || "-"}`,
          `年龄: ${dogAge || "-"}`,
          `想做的服务: ${service || "-"}`,
          "",
          "说明:",
          message || "-",
          "",
          `地区: ${CONTACT.location}`,
        ]
      : [
          `Name: ${name || "-"}`,
          `Contact: ${contact || "-"}`,
          `Dog breed: ${dogBreed || "-"}`,
          `Dog age: ${dogAge || "-"}`,
          `Service: ${service || "-"}`,
          "",
          "Message:",
          message || "-",
          "",
          `Location: ${CONTACT.location}`,
        ];
    return `mailto:${CONTACT.email}?subject=${subject}&body=${encodeURIComponent(lines.join("\n"))}`;
  }, [locale, name, contact, dogBreed, dogAge, service, message]);

  async function copy(value: string, key: "email" | "wechat") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.contact}>
        <div className={styles.intro}>
          <div className={styles.introCopy}>
            <h1>{t(locale, "先聊聊你的狗狗", "Tell us about your dog")}</h1>
            <p>
              {t(
                locale,
                "告诉我们犬种、年龄、毛况和你的护理目标。我们会根据毛质与生活方式，帮你确认合适的服务与护理周期。",
                "Share your dog’s breed, age, coat condition and grooming goals. We’ll help you choose the right service and a practical care rhythm."
              )}
            </p>
          </div>

          <dl className={styles.contactList}>
            <div>
              <dt>Email</dt>
              <dd>
                <button type="button" onClick={() => copy(CONTACT.email, "email")}>
                  {copied === "email" ? t(locale, "已复制", "Copied") : CONTACT.email}
                </button>
              </dd>
            </div>
            <div>
              <dt>WeChat</dt>
              <dd>
                <button type="button" onClick={() => copy(CONTACT.wechat, "wechat")}>
                  {copied === "wechat" ? t(locale, "已复制", "Copied") : CONTACT.wechat}
                </button>
              </dd>
            </div>
            <div>
              <dt>{t(locale, "服务地区", "Studio area")}</dt>
              <dd>{CONTACT.location}</dd>
            </div>
          </dl>

          <div className={styles.introActions}>
            <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className={styles.bookButton}>
              {t(locale, "直接预约", "Book directly")}
            </a>
            <Link href={`${base}/services`} className={styles.textLink}>
              {t(locale, "查看服务与价格", "View services & pricing")} <span aria-hidden="true">↗</span>
            </Link>
          </div>

          <nav className={styles.socials} aria-label={t(locale, "社交媒体", "Social media")}>
            <a href={CONTACT.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>
            <a href={CONTACT.xhs} target="_blank" rel="noopener noreferrer">{t(locale, "小红书", "Xiaohongshu")}</a>
            <a href={CONTACT.facebook} target="_blank" rel="noopener noreferrer">Facebook</a>
          </nav>
        </div>

        <div className={styles.formPanel}>
          <div className={styles.formHeading}>
            <h2>{t(locale, "发送咨询", "Send an inquiry")}</h2>
            <p>{t(locale, "填写后会打开你的邮件应用。照片可直接附在邮件中。", "We’ll open your email app after this form. You can attach photos there.")}</p>
          </div>

          <div className={styles.formGrid}>
            <label>
              <span>{t(locale, "你的名字", "Your name")}</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder={t(locale, "例如：Royce", "e.g. Royce")} autoComplete="name" />
            </label>
            <label>
              <span>{t(locale, "联系方式", "Email, phone or WeChat")}</span>
              <input value={contact} onChange={(event) => setContact(event.target.value)} placeholder={t(locale, "微信、电话或邮箱", "Your preferred contact")} autoComplete="email" />
            </label>
            <label>
              <span>{t(locale, "犬种", "Breed")}</span>
              <input value={dogBreed} onChange={(event) => setDogBreed(event.target.value)} placeholder={t(locale, "例如：Westie / Poodle", "e.g. Westie / Poodle")} />
            </label>
            <label>
              <span>{t(locale, "年龄", "Age")}</span>
              <input value={dogAge} onChange={(event) => setDogAge(event.target.value)} placeholder={t(locale, "例如：5个月 / 2岁", "e.g. 5 months / 2 years")} />
            </label>
            <label className={styles.fullField}>
              <span>{t(locale, "想咨询的服务", "Service you’re considering")}</span>
              <select value={service} onChange={(event) => setService(event.target.value)}>
                <option>{t(locale, "咨询/方案建议", "Consultation / Plan")}</option>
                <option>{t(locale, "手拔毛/开荒", "Hand stripping (first/reset)")}</option>
                <option>{t(locale, "循环/维护", "Maintenance (cycle)")}</option>
                <option>{t(locale, "Full Grooming（全剪造型）", "Full Grooming")}</option>
                <option>{t(locale, "洗护 + 局部修整", "Bath & tidy")}</option>
                <option>{t(locale, "幼犬适应", "Puppy intro")}</option>
                <option>{t(locale, "加项", "Add-ons")}</option>
                <option>{t(locale, "幼犬咨询", "Puppy inquiry")}</option>
              </select>
            </label>
            <label className={styles.fullField}>
              <span>{t(locale, "毛况与护理目标", "Coat condition & grooming goals")}</span>
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={t(
                  locale,
                  "可以写下最近一次护理时间、打结情况、希望保留的长度，以及是否害怕吹风或剪指甲。",
                  "Include the last grooming date, matting, preferred length, and any sensitivity to dryers or nail trimming."
                )}
                rows={5}
              />
            </label>
          </div>

          <a href={mailto} className={styles.submitButton}>
            <span>{t(locale, "生成邮件并发送", "Generate email & send")}</span>
            <span className={styles.submitIcon} aria-hidden="true">→</span>
          </a>

          <p className={styles.formNote}>
            {t(
              locale,
              "建议附上头部、背线、四肢和全身照片。价格与时长会根据毛量、打结和配合度确认。",
              "For the best assessment, attach head, topline, leg and full-body photos. Price and duration depend on coat volume, matting and comfort needs."
            )}
          </p>
        </div>
      </section>
    </main>
  );
}

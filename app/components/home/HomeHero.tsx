import Image from "next/image";
import Link from "next/link";
import { BOOKING_URL } from "@/lib/booking";
import { knewave } from "@/app/fonts";
import styles from "./home-sections.module.css";

type Locale = "zh" | "en";

export default function HomeHero({ locale }: { locale: Locale }) {
  const isEn = locale === "en";
  const base = `/${locale}`;

  return (
    <section className={styles.heroSection} aria-labelledby="home-title">
      <div className={styles.heroGlow} aria-hidden="true" />
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <div className={styles.heroMeta}>
            <span>{isEn ? "All-breed grooming" : "全犬种专业美容"}</span>
            <span>Burnaby / Vancouver</span>
          </div>

          <h1 id="home-title" className={`${knewave.className} ${styles.heroTitle}`}>
            Welcome to DeRoi
          </h1>
          <p className={styles.heroStatement}>
            {isEn
              ? "Grooming is not a one-time haircut. It is long-term coat care."
              : "护理不是一次造型，而是长期的毛质管理。"}
          </p>
          <p className={styles.heroBody}>
            {isEn
              ? "Breed structure, coat type, age, and lifestyle shape every plan—from hand stripping and maintenance to bath, tidy, and full grooming."
              : "从犬种结构、毛质、年龄与生活方式出发，制定手拔毛、周期维护、洗护修整与全剪造型方案。"}
          </p>

          <div className={styles.heroActions}>
            <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className={styles.heroPrimaryAction}>
              {isEn ? "Book an appointment" : "立即预约"}
              <span aria-hidden="true">↗</span>
            </a>
            <Link href={`${base}/contact`} className={styles.heroSecondaryAction}>
              {isEn ? "Ask about your dog’s coat" : "先咨询毛况"}
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className={styles.heroFootnote}>
            <span>{isEn ? "All breeds welcome" : "欢迎全部犬种"}</span>
            <Link href={`${base}/kennel`}>
              {isEn ? "Meet DeRoi Westie Kennel" : "了解 DeRoi Westie Kennel"}
            </Link>
          </div>
        </div>

        <div className={styles.heroVisual}>
          <div className={styles.heroImageFrame}>
            <Image
              src="/home/hero.jpg"
              alt={isEn ? "A West Highland White Terrier cared for by DeRoi" : "由 DeRoi 护理的西高地白梗"}
              fill
              priority
              sizes="(max-width: 700px) calc(100vw - 40px), 48vw"
              className={styles.heroImage}
            />
          </div>
          <div className={styles.heroImageCaption}>
            <span>Rollies · Westie</span>
            <span>{isEn ? "Kennel · Show · Daily care" : "犬舍 · 赛场 · 日常护理"}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

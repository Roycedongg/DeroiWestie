import Image from "next/image";
import Link from "next/link";
import { BrushCleaning, HandHeart, PawPrint } from "lucide-react";
import { knewave } from "@/app/fonts";
import styles from "./home-sections.module.css";

type Locale = "zh" | "en";

function BenefitIcon({ type }: { type: "all" | "coat" | "comfort" }) {
  if (type === "all") {
    return <PawPrint aria-hidden="true" />;
  }

  if (type === "coat") {
    return <BrushCleaning aria-hidden="true" />;
  }

  return <HandHeart aria-hidden="true" />;
}

export default function HomeWhyUs({ locale }: { locale: Locale }) {
  const isEn = locale === "en";
  const benefits = [
    {
      icon: "all" as const,
      title: isEn ? "All breeds welcome" : "全部犬种都欢迎",
      body: isEn
        ? "Poodles, Bichons, Golden Retrievers, Shibas, mixed breeds, terriers, and more are all welcome."
        : "贵宾、比熊、金毛、柴犬、混种犬与梗犬，都能找到合适的护理服务。",
    },
    {
      icon: "coat" as const,
      title: isEn ? "Care tailored to each coat" : "按毛质制定方案",
      body: isEn
        ? "Curly, long, double, and wire coats each need different tools, techniques, and maintenance cycles."
        : "卷毛、长毛、双层毛与刚毛，采用不同工具、流程和维护周期。",
    },
    {
      icon: "comfort" as const,
      title: isEn ? "Comfort and communication first" : "舒适与沟通优先",
      body: isEn
        ? "We work at each dog’s pace and adjust or split the service when that makes the experience more sustainable."
        : "根据犬只状态安排节奏，必要时调整方案或分次完成，让护理体验更可持续。",
    },
  ];

  return (
    <section className={styles.whySection} aria-labelledby="why-title">
      <div className={styles.whyInner}>
        <div className={styles.whyHeader}>
          <h2
            id="why-title"
            className={`${knewave.className} ${styles.whyTitle}`}
          >
            {isEn ? (
              <>Why choose DeRoi grooming?</>
            ) : (
              <>为什么选择 DeRoi 专业美容？</>
            )}
          </h2>
          <p className={styles.whyIntro}>
            {isEn
              ? "We provide professional grooming for all dog breeds, with care plans tailored to breed, coat type, age, and lifestyle."
              : "我们为全部犬种提供专业美容，并根据犬种、毛质、年龄与生活方式制定更合适的护理方案。"}
          </p>
        </div>

        <div className={styles.benefitsGrid}>
          {benefits.map((benefit) => (
            <article className={styles.benefit} key={benefit.title}>
              <span className={styles.benefitIcon}>
                <BenefitIcon type={benefit.icon} />
              </span>
              <h3>{benefit.title}</h3>
              <p>{benefit.body}</p>
            </article>
          ))}
        </div>

        <div className={styles.credentialCard}>
          <div className={styles.credentialAction}>
            <h3>
              {isEn
                ? "Expert advice starts with understanding the coat"
                : "专业建议，从了解毛况开始"}
            </h3>
            <Link href={`/${locale}/contact`} className={styles.consultButton}>
              {isEn ? "Ask about the right service" : "先咨询护理方案"}
              <span aria-hidden="true">↗</span>
            </Link>
          </div>

          <div className={styles.credentials} aria-label={isEn ? "Professional credentials" : "专业资质"}>
            <p className={styles.credentialsLabel}>
              {isEn ? "Professional credentials" : "专业资质"}
            </p>
            <div className={styles.credentialsRow}>
              <div className={`${styles.credentialLogo} ${styles.fearFreeLogo}`}>
                <Image
                  src="/credentials/fear-free-certified.png"
                  alt="Fear Free Certified Professional"
                  fill
                  sizes="120px"
                  className={styles.credentialImage}
                />
              </div>
              <div className={`${styles.credentialLogo} ${styles.ckuLogo}`}>
                <Image
                  src="/credentials/cku.png"
                  alt="China Kennel Union"
                  fill
                  sizes="82px"
                  className={styles.credentialImage}
                />
              </div>
              <div className={`${styles.credentialLogo} ${styles.chrisLogo}`}>
                <Image
                  src="/credentials/chris-christensen.png"
                  alt="Chris Christensen"
                  fill
                  sizes="150px"
                  className={styles.credentialImage}
                />
              </div>
            </div>
            <p className={styles.credentialsNote}>
              {isEn
                ? "Grooming for all breeds · Burnaby / Vancouver"
                : "服务全部犬种 · Burnaby / Vancouver"}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

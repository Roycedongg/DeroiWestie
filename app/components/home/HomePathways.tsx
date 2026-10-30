"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dog, MessagesSquare, Scissors } from "lucide-react";
import { knewave } from "@/app/fonts";
import styles from "./home-sections.module.css";

type Locale = "zh" | "en";

type Pathway = {
  title: string;
  description: string;
  href: string;
  image: string;
  imageAlt: string;
  icon: "grooming" | "kennel" | "contact";
};

function PathwayIcon({ icon }: { icon: Pathway["icon"] }) {
  if (icon === "grooming") {
    return <Scissors aria-hidden="true" />;
  }

  if (icon === "kennel") {
    return <Dog aria-hidden="true" />;
  }

  return <MessagesSquare aria-hidden="true" />;
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 12h14m-5-5 5 5-5 5" />
    </svg>
  );
}

export default function HomePathways({ locale }: { locale: Locale }) {
  const isEn = locale === "en";
  const base = `/${locale}`;
  const router = useRouter();
  const [activeIndex, setActiveIndex] = useState(1);

  const pathways: Pathway[] = [
    {
      title: isEn ? "Grooming Services" : "服务项目",
      description: isEn
        ? "Hand stripping, coat maintenance, bath and tidy, full grooming, and puppy introductions for all breeds."
        : "手拔毛、周期维护、洗护修整、全剪造型与幼犬适应，服务全部犬种。",
      href: `${base}/services`,
      image: "/services/thumbs/fullgroom.jpg",
      imageAlt: isEn ? "A finished poodle grooming session" : "完成美容造型的贵宾犬",
      icon: "grooming",
    },
    {
      title: isEn ? "Kennel Gallery" : "犬舍画廊",
      description: isEn
        ? "Our own dogs, puppies, show days, and everyday training moments from the DeRoi kennel."
        : "记录犬舍自家种犬、幼犬、赛场表现与日常训练。",
      href: `${base}/gallery`,
      image: "/gallery/dogs/rollies-01.jpg",
      imageAlt: isEn ? "A dog from DeRoi Westie Kennel" : "DeRoi Westie Kennel 的西高地白梗",
      icon: "kennel",
    },
    {
      title: isEn ? "Contact & Adoption" : "联系与领养",
      description: isEn
        ? "Ask about coat condition, the right grooming plan, or future puppy availability."
        : "咨询毛况、犬种护理方案，或了解未来幼犬领养安排。",
      href: `${base}/contact`,
      image: "/gallery/puppies/Puppies1.jpg",
      imageAlt: isEn ? "DeRoi Westie Kennel puppies" : "DeRoi Westie Kennel 的西高地幼犬",
      icon: "contact",
    },
  ];

  return (
    <section className={styles.pathwaysSection} aria-labelledby="pathways-title">
      <div className={styles.sectionInner}>
        <div className={styles.pathwaysHeader}>
          <h2
            id="pathways-title"
            className={`${knewave.className} ${styles.pathwaysTitle}`}
          >
            {isEn ? (
              <>Professional care, kennel life</>
            ) : (
              <>从专业护理，到犬舍生活</>
            )}
          </h2>
          <p className={styles.pathwaysIntro}>
            {isEn
              ? "Choose the path that matches what you need today: grooming for any breed, our kennel story, or a direct conversation with us."
              : "无论是全犬种美容、了解犬舍，还是先沟通毛况，都可以从这里开始。"}
          </p>
        </div>

        <div className={styles.pathwaysList}>
          {pathways.map((item, index) => {
            const isActive = activeIndex === index;
            const panelId = `pathway-panel-${index}`;

            return (
              <article
                key={item.href}
                className={`${styles.pathwayRow} ${isActive ? styles.pathwayRowActive : ""}`}
                onMouseEnter={() => setActiveIndex(index)}
                onFocusCapture={() => setActiveIndex(index)}
                onClick={() => {
                  if (isActive) router.push(item.href);
                }}
              >
                <button
                  type="button"
                  className={styles.pathwayToggle}
                  aria-expanded={isActive}
                  aria-controls={panelId}
                  onClick={() => {
                    if (!isActive) setActiveIndex(index);
                  }}
                >
                  <span className={styles.pathwayIcon}>
                    <PathwayIcon icon={item.icon} />
                  </span>
                  <span className={styles.pathwayCopy}>
                    <span className={styles.pathwayName}>{item.title}</span>
                    <span className={styles.pathwayDescription}>{item.description}</span>
                  </span>
                  <span className={styles.pathwayArrow}>
                    <ArrowIcon />
                  </span>
                </button>

                <div
                  id={panelId}
                  className={styles.pathwayPanel}
                  hidden={!isActive}
                >
                  <div className={styles.pathwayImage}>
                    <Image
                      src={item.image}
                      alt={item.imageAlt}
                      fill
                      sizes="(max-width: 767px) calc(100vw - 80px), 220px"
                      className={styles.pathwayImageAsset}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

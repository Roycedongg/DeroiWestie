"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { BOOKING_URL } from "@/lib/booking";
import type { Locale, ServiceCategory, ServiceItem } from "@/data/services";
import styles from "./services-editorial.module.css";

type Category = {
  key: ServiceCategory;
  label: Record<Locale, string>;
  desc: Record<Locale, string>;
  tips?: Record<Locale, string[]>;
};

function money(value: number) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(value);
}

function duration(minutes: number, locale: Locale) {
  if (locale === "zh") return minutes < 60 ? `${minutes} 分钟` : `${Math.floor(minutes / 60)} 小时${minutes % 60 ? ` ${minutes % 60} 分钟` : ""}`;
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
}

export default function ServicesEditorial({ locale, categories, services }: { locale: Locale; categories: Category[]; services: ServiceItem[] }) {
  const base = `/${locale}`;
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  const [activeKey, setActiveKey] = useState<ServiceCategory>(categories[0]?.key ?? "Hand Stripping");

  const groups = useMemo(() => categories.map((category) => ({
    category,
    items: services.filter((service) => service.category === category.key),
  })).filter((group) => group.items.length), [categories, services]);

  const activeGroup = groups.find((group) => group.category.key === activeKey) ?? groups[0];
  const activeImage = activeGroup?.items.find((item) => item.thumb)?.thumb;

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        // Reveal once. Re-blurring content while it leaves the viewport reads as
        // a loading failure and makes reverse scrolling unnecessarily difficult.
        if (entry.isIntersecting) entry.target.setAttribute("data-visible", "true");
      });

      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      const key = visible?.target.getAttribute("data-service-category") as ServiceCategory | null;
      if (key) setActiveKey(key);
    }, { rootMargin: "-28% 0px -48%", threshold: [0.1, 0.35, 0.65] });

    cardRefs.current.forEach((card) => card && observer.observe(card));
    return () => observer.disconnect();
  }, [groups.length]);

  const ui = {
    title: locale === "zh" ? "找到适合毛质的护理周期" : "Care shaped around the coat",
    intro: locale === "zh"
      ? "从手拔毛、周期维护到全犬种洗护与造型，每项服务都根据犬种、毛况和长期目标调整。"
      : "From hand stripping and maintenance cycles to all-breed bathing and styling, every service is adjusted to breed, coat condition and long-term goals.",
    details: locale === "zh" ? "查看完整内容" : "View full details",
    includes: locale === "zh" ? "包含内容" : "Included",
    recommended: locale === "zh" ? "适合" : "Recommended for",
    frequency: locale === "zh" ? "建议周期" : "Recommended cycle",
    notes: locale === "zh" ? "护理备注" : "Care notes",
    book: locale === "zh" ? "立即预约" : "Book now",
    consult: locale === "zh" ? "先咨询" : "Contact first",
    priceNote: locale === "zh" ? "价格与时长会根据体型、毛量、打结程度和配合度调整。" : "Price and duration may vary with size, coat volume, matting and cooperation.",
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>{ui.title}</h1>
        </div>
        <p>{ui.intro}</p>
      </header>

      <div className={styles.layout}>
        <aside className={styles.visual} aria-live="polite">
          <div className={styles.stickyVisual}>
            {activeImage ? (
              <Image
                key={activeImage}
                src={activeImage}
                alt={activeGroup.category.label[locale]}
                fill
                sizes="(max-width: 900px) 100vw, 42vw"
                className={styles.visualImage}
                priority
              />
            ) : (
              <div className={styles.typographicVisual}>{activeGroup.category.label[locale]}</div>
            )}
            <div className={styles.visualCaption}>
              <strong>{activeGroup.category.label[locale]}</strong>
            </div>
          </div>
        </aside>

        <section className={styles.cards} aria-label={ui.title}>
          {groups.map(({ category, items }, categoryIndex) => (
            <div
              key={category.key}
              ref={(node) => { cardRefs.current[categoryIndex] = node; }}
              data-service-category={category.key}
              data-visible={categoryIndex === 0 ? "true" : undefined}
              className={styles.revealSlot}
            >
            <article
              className={styles.card}
              onMouseEnter={() => setActiveKey(category.key)}
              onFocus={() => setActiveKey(category.key)}
            >
              <div className={styles.mobileImage}>
                {items[0]?.thumb ? <Image src={items[0].thumb} alt={category.label[locale]} fill sizes="100vw" className={styles.visualImage} /> : <div className={styles.typographicVisual}>{category.label[locale]}</div>}
              </div>

              <div className={styles.cardTop}>
                <h2>{category.label[locale]}</h2>
              </div>
              <p className={styles.description}>{category.desc[locale]}</p>

              {category.tips?.[locale]?.length ? (
                <ul className={styles.features}>{category.tips[locale].map((tip) => <li key={tip}><span aria-hidden="true">✓</span>{tip}</li>)}</ul>
              ) : null}

              <div className={styles.items}>
                {items.map((service) => (
                  <details key={service.id} className={styles.service}>
                    <summary>
                      <span>
                        <strong>{service.title[locale]}</strong>
                        <small>{service.subtitle?.[locale] ?? service.shortDesc[locale]}</small>
                      </span>
                      <span className={styles.price}>{money(service.priceCAD)}<small>{duration(service.durationMin, locale)}</small></span>
                      <span className={styles.disclosure}>{ui.details}<i aria-hidden="true">＋</i></span>
                    </summary>

                    <div className={styles.expanded}>
                      {service.details?.[locale]?.length ? <InfoList title={ui.includes} items={service.details[locale]} /> : null}
                      {service.recommendedFor?.[locale]?.length ? <InfoList title={ui.recommended} items={service.recommendedFor[locale]} /> : null}
                      {service.recommendedFrequency?.[locale] ? <div className={styles.callout}><strong>{ui.frequency}</strong><span>{service.recommendedFrequency[locale]}</span></div> : null}
                      {service.notes?.[locale]?.length ? <InfoList title={ui.notes} items={service.notes[locale]} /> : null}
                      <div className={styles.actions}>
                        <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer">{ui.book}<span aria-hidden="true">↗</span></a>
                        <Link href={`${base}/contact`}>{ui.consult}</Link>
                      </div>
                      <p className={styles.priceNote}>{ui.priceNote}</p>
                    </div>
                  </details>
                ))}
              </div>
            </article>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}

function InfoList({ title, items }: { title: string; items: string[] }) {
  return <div className={styles.infoList}><h3>{title}</h3><ul>{items.map((item) => <li key={item}>{item}</li>)}</ul></div>;
}

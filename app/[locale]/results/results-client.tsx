"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { showResults, type Locale, type ShowResult } from "@/data/results";
import styles from "./results.module.css";

function t(locale: Locale, zh: string, en: string) {
  return locale === "zh" ? zh : en;
}

function formatDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${year}.${month}.${day}`;
}

function sortResults(a: ShowResult, b: ShowResult) {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return a.id.localeCompare(b.id);
}

export default function ResultsClient({ locale }: { locale: Locale }) {
  const pathname = usePathname() || "";
  const activeLocale: Locale = pathname.startsWith("/en") ? "en" : pathname.startsWith("/zh") ? "zh" : locale;
  const [yearFilter, setYearFilter] = useState("All");
  const [dogFilter, setDogFilter] = useState("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ images: { src: string; alt: string }[]; index: number } | null>(null);

  const sorted = useMemo(() => [...showResults].sort(sortResults), []);
  const years = useMemo(() => ["All", ...Array.from(new Set(sorted.map((item) => item.date.slice(0, 4))))], [sorted]);
  const dogs = useMemo(() => ["All", ...Array.from(new Set(sorted.map((item) => item.dogName)))], [sorted]);
  const filtered = useMemo(
    () => sorted.filter((item) => (yearFilter === "All" || item.date.startsWith(yearFilter)) && (dogFilter === "All" || item.dogName === dogFilter)),
    [sorted, yearFilter, dogFilter]
  );

  const ui = {
    title: t(activeLocale, "赛场档案", "Show Archive"),
    intro: t(
      activeLocale,
      "DeRoi Westie Kennel 的真实赛场记录。按年份浏览 Rollies 的犬展表现、评审与获奖照片。",
      "A living record of DeRoi Westie Kennel in the ring. Browse Rollies' show results, judges and award photographs by year."
    ),
    year: t(activeLocale, "年份", "Year"),
    dog: t(activeLocale, "犬只", "Dog"),
    all: t(activeLocale, "全部", "All"),
    open: t(activeLocale, "查看完整战绩", "View full record"),
    close: t(activeLocale, "收起战绩", "Close record"),
    awards: t(activeLocale, "获奖记录", "Awards"),
    judge: t(activeLocale, "评审", "Judges"),
    empty: t(activeLocale, "当前筛选下暂无赛场记录。", "No show records match these filters."),
    image: t(activeLocale, "查看大图", "View image"),
    closeImage: t(activeLocale, "关闭大图", "Close image"),
    previous: t(activeLocale, "上一张", "Previous image"),
    next: t(activeLocale, "下一张", "Next image"),
  };

  useEffect(() => {
    if (!lightbox) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(null);
      if (event.key === "ArrowLeft") {
        setLightbox((current) => current ? { ...current, index: (current.index - 1 + current.images.length) % current.images.length } : null);
      }
      if (event.key === "ArrowRight") {
        setLightbox((current) => current ? { ...current, index: (current.index + 1) % current.images.length } : null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightbox]);

  function openLightbox(result: ShowResult, index: number) {
    if (!result.images?.length) return;
    setLightbox({
      index,
      images: result.images.map((image) => ({
        src: image.src,
        alt: image.alt?.[activeLocale] ?? result.title[activeLocale],
      })),
    });
  }

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <h1>{ui.title}</h1>
          <p>{ui.intro}</p>
        </div>
      </section>

      <section className={styles.archive} aria-label={ui.title}>
        <div className={styles.filters}>
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>{ui.year}</span>
            <div className={styles.yearRail} role="group" aria-label={ui.year}>
              {years.map((year) => (
                <button
                  key={year}
                  type="button"
                  className={yearFilter === year ? styles.filterActive : styles.filterButton}
                  aria-pressed={yearFilter === year}
                  onClick={() => setYearFilter(year)}
                >
                  {year === "All" ? ui.all : year}
                </button>
              ))}
            </div>
          </div>

          <label className={styles.dogFilter}>
            <span className={styles.filterLabel}>{ui.dog}</span>
            <select value={dogFilter} onChange={(event) => setDogFilter(event.target.value)}>
              {dogs.map((dog) => <option key={dog} value={dog}>{dog === "All" ? ui.all : dog}</option>)}
            </select>
          </label>
        </div>

        {filtered.length ? (
          <div className={styles.grid}>
            {filtered.map((result, index) => {
              const expanded = result.id === expandedId;
              const cover = result.images?.[0];
              const prominent = result.tier === "HIGHLIGHT";
              const summary = result.highlights[activeLocale]?.[0];

              return (
                <article
                  key={result.id}
                  className={`${styles.card} ${prominent ? styles.highlight : ""} ${index % 4 === 1 || index % 4 === 2 ? styles.short : styles.tall}`}
                >
                  <button
                    type="button"
                    className={styles.cardToggle}
                    aria-expanded={expanded}
                    aria-controls={`result-${result.id}`}
                    onClick={() => setExpandedId(expanded ? null : result.id)}
                  >
                    <span className={styles.cover}>
                      {cover ? (
                        <Image
                          src={cover.src}
                          alt={cover.alt?.[activeLocale] ?? result.title[activeLocale]}
                          fill
                          sizes="(max-width: 767px) 100vw, 50vw"
                          className={styles.coverImage}
                          priority={index < 2}
                        />
                      ) : null}
                    </span>
                    <span className={styles.cardHeading}>
                      <span>
                        <span className={styles.cardTitle}>{result.title[activeLocale]}</span>
                        <span className={styles.year}>— {result.date.slice(0, 4)}</span>
                      </span>
                      <span className={styles.meta}>{formatDate(result.date)} · {result.dogName}{result.location ? ` · ${result.location}` : ""}</span>
                      {summary ? <span className={styles.summary}>{summary}</span> : null}
                      <span className={styles.toggleText}>{expanded ? ui.close : ui.open}<span aria-hidden="true"> ↘</span></span>
                    </span>
                  </button>

                  <div id={`result-${result.id}`} className={`${styles.details} ${expanded ? styles.detailsOpen : ""}`} hidden={!expanded}>
                    <div className={styles.detailCopy}>
                      <h2>{ui.awards}</h2>
                      <ul>{result.highlights[activeLocale].map((line) => <li key={line}>{line}</li>)}</ul>
                      {result.judge ? <p className={styles.judge}><strong>{ui.judge}</strong><br />{result.judge}</p> : null}
                    </div>

                    {result.images?.length ? (
                      <div className={styles.thumbnails}>
                        {result.images.map((image, imageIndex) => (
                          <button key={image.src} type="button" onClick={() => openLightbox(result, imageIndex)} aria-label={`${ui.image}: ${image.alt?.[activeLocale] ?? result.title[activeLocale]}`}>
                            <Image src={image.src} alt={image.alt?.[activeLocale] ?? result.title[activeLocale]} fill sizes="160px" className={styles.thumbnailImage} />
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : <p className={styles.empty}>{ui.empty}</p>}
      </section>

      {lightbox ? (
        <div className={styles.lightbox} role="dialog" aria-modal="true" aria-label={ui.image} onClick={() => setLightbox(null)}>
          <button type="button" className={styles.lightboxClose} aria-label={ui.closeImage} onClick={() => setLightbox(null)}>×</button>
          <button
            type="button"
            className={`${styles.lightboxNav} ${styles.lightboxPrev}`}
            aria-label={ui.previous}
            onClick={(event) => { event.stopPropagation(); setLightbox((current) => current ? { ...current, index: (current.index - 1 + current.images.length) % current.images.length } : null); }}
          >←</button>
          <div className={styles.lightboxImage} onClick={(event) => event.stopPropagation()}>
            <Image src={lightbox.images[lightbox.index].src} alt={lightbox.images[lightbox.index].alt} fill sizes="90vw" className={styles.contain} />
          </div>
          <button
            type="button"
            className={`${styles.lightboxNav} ${styles.lightboxNext}`}
            aria-label={ui.next}
            onClick={(event) => { event.stopPropagation(); setLightbox((current) => current ? { ...current, index: (current.index + 1) % current.images.length } : null); }}
          >→</button>
        </div>
      ) : null}
    </main>
  );
}

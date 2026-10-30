"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, Play, Volume2, X } from "lucide-react";
import {
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  groomingShowcaseItems,
  type GroomingShowcaseItem,
} from "./grooming-showcase-data";
import styles from "./home-grooming-showcase.module.css";

type Locale = "zh" | "en";

const copy = {
  zh: {
    title: "美容进行时",
    intro: "六段真实护理记录，呈现从毛质判断到细节定型的过程。",
    open: "播放完整视频",
    close: "关闭视频",
    previous: "上一段视频",
    next: "下一段视频",
    soundHint: "可在播放器中开启声音",
    scrollHint: "横向滑动浏览",
  },
  en: {
    title: "Grooming in Motion",
    intro: "Six real care sessions, from coat assessment to the finishing details.",
    open: "Play full video",
    close: "Close video",
    previous: "Previous video",
    next: "Next video",
    soundHint: "Turn on sound in the player",
    scrollHint: "Swipe to explore",
  },
} as const;

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

const easeOutCubic = (value: number) => 1 - Math.pow(1 - value, 3);

function Media({
  item,
  locale,
  videoRef,
}: {
  item: GroomingShowcaseItem;
  locale: Locale;
  videoRef?: (node: HTMLVideoElement | null) => void;
}) {
  if (item.previewSrc) {
    return (
      <>
        <Image
          className={`${styles.media} ${styles.posterImage}`}
          src={item.posterSrc}
          alt=""
          fill
          sizes="(max-width: 767px) 82vw, 26vw"
          aria-hidden="true"
        />
        <video
          ref={videoRef}
          className={`${styles.media} ${styles.previewVideo}`}
          src={item.previewSrc}
          poster={item.posterSrc}
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={item.alt[locale]}
        />
      </>
    );
  }

  return (
    <Image
      className={styles.media}
      src={item.posterSrc}
      alt={item.alt[locale]}
      fill
      sizes="(max-width: 767px) 82vw, 26vw"
    />
  );
}

export default function HomeGroomingShowcase({ locale }: { locale: Locale }) {
  const words = copy[locale];
  const sectionRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  const previewRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const railRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fullVideoRef = useRef<HTMLVideoElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dialogIndex, setDialogIndex] = useState<number | null>(null);
  const playableIndices = useMemo(
    () =>
      groomingShowcaseItems.flatMap((item, index) =>
        item.fullSrc ? [index] : [],
      ),
    [],
  );

  const pausePreviews = useCallback(() => {
    previewRefs.current.forEach((video) => video?.pause());
  }, []);

  const playPreview = useCallback((index: number) => {
    previewRefs.current.forEach((video, videoIndex) => {
      if (!video) return;
      if (videoIndex === index) {
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    });
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktopQuery = window.matchMedia("(min-width: 768px)");
    let animationFrame = 0;

    const updateDesktopScene = () => {
      animationFrame = 0;
      if (!desktopQuery.matches || motionQuery.matches) {
        cardRefs.current.forEach((card) => {
          if (!card) return;
          card.style.opacity = "1";
          card.style.transform = "none";
        });
        pausePreviews();
        return;
      }

      const rect = section.getBoundingClientRect();
      const travel = Math.max(1, rect.height - window.innerHeight);
      const progress = clamp(-rect.top / travel);
      const isVisible = rect.bottom > 0 && rect.top < window.innerHeight;

      groomingShowcaseItems.forEach((item, index) => {
        const card = cardRefs.current[index];
        if (!card) return;
        const start = 0.04 + index * 0.105;
        const itemProgress = easeOutCubic(clamp((progress - start) / 0.2));
        const x = item.desktop.enterX * (1 - itemProgress);
        const y = item.desktop.enterY * (1 - itemProgress);
        const rotation =
          item.desktop.rotation + (1 - itemProgress) * (index % 2 ? 5 : -5);
        const scale = 0.82 + itemProgress * 0.18;
        card.style.opacity = `${itemProgress}`;
        card.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rotation}deg) scale(${scale})`;

        const video = previewRefs.current[index];
        if (!video) return;
        if (isVisible && !dialogRef.current?.open && itemProgress > 0.55) {
          void video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      });

      if (!isVisible || dialogRef.current?.open) {
        pausePreviews();
      }
    };

    const requestUpdate = () => {
      if (!animationFrame) {
        animationFrame = window.requestAnimationFrame(updateDesktopScene);
      }
    };

    updateDesktopScene();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    motionQuery.addEventListener("change", requestUpdate);
    desktopQuery.addEventListener("change", requestUpdate);

    return () => {
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
      motionQuery.removeEventListener("change", requestUpdate);
      desktopQuery.removeEventListener("change", requestUpdate);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      pausePreviews();
    };
  }, [pausePreviews]);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (window.innerWidth >= 768) return;
        const focused = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!focused) return;
        const index = Number((focused.target as HTMLElement).dataset.index);
        setActiveIndex(index);
        if (!dialogRef.current?.open) playPreview(index);
      },
      { root: rail, threshold: [0.55, 0.72, 0.9] },
    );

    cardRefs.current.forEach((card) => card && observer.observe(card));
    return () => observer.disconnect();
  }, [playPreview]);

  const openDialog = (index: number) => {
    const item = groomingShowcaseItems[index];
    if (!item.fullSrc) return;
    setDialogIndex(index);
    pausePreviews();
    dialogRef.current?.showModal();
    window.requestAnimationFrame(() => {
      if (fullVideoRef.current) {
        fullVideoRef.current.muted = true;
        void fullVideoRef.current.play().catch(() => undefined);
      }
    });
  };

  const closeDialog = useCallback(() => {
    fullVideoRef.current?.pause();
    dialogRef.current?.close();
    setDialogIndex(null);
    if (window.innerWidth < 768) playPreview(activeIndex);
  }, [activeIndex, playPreview]);

  const moveDialog = (direction: -1 | 1) => {
    if (dialogIndex === null || playableIndices.length < 2) return;
    const currentPosition = playableIndices.indexOf(dialogIndex);
    const nextPosition =
      (currentPosition + direction + playableIndices.length) %
      playableIndices.length;
    setDialogIndex(playableIndices[nextPosition]);
  };

  const handleBackdropClick = (event: ReactMouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) closeDialog();
  };

  const dialogItem =
    dialogIndex === null ? null : groomingShowcaseItems[dialogIndex];

  return (
    <section
      ref={sectionRef}
      className={styles.section}
      aria-labelledby="grooming-showcase-title"
    >
      <div className={styles.stage}>
        <header className={styles.heading}>
          <h2 id="grooming-showcase-title">{words.title}</h2>
          <p>{words.intro}</p>
        </header>

        <div
          ref={railRef}
          className={styles.rail}
          aria-label={words.scrollHint}
        >
          {groomingShowcaseItems.map((item, index) => {
            const isPlayable = Boolean(item.fullSrc);
            const position = {
              "--showcase-left": item.desktop.left,
              "--showcase-top": item.desktop.top,
              "--showcase-width": item.desktop.width,
              "--showcase-ratio": item.desktop.aspectRatio,
            } as CSSProperties;
            const content = (
              <>
                <div className={styles.mediaFrame}>
                  <Media
                    item={item}
                    locale={locale}
                    videoRef={(node) => {
                      previewRefs.current[index] = node;
                    }}
                  />
                  {isPlayable && (
                    <span className={styles.playIcon} aria-hidden="true">
                      <Play size={19} fill="currentColor" />
                    </span>
                  )}
                </div>
                <span className={styles.itemTitle}>{item.title[locale]}</span>
              </>
            );

            return isPlayable ? (
              <button
                key={item.id}
                ref={(node) => {
                  cardRefs.current[index] = node;
                }}
                type="button"
                data-index={index}
                className={styles.item}
                style={position}
                onClick={() => openDialog(index)}
                aria-label={`${words.open}: ${item.title[locale]}`}
              >
                {content}
              </button>
            ) : (
              <article
                key={item.id}
                ref={(node) => {
                  cardRefs.current[index] = node;
                }}
                data-index={index}
                className={styles.item}
                style={position}
              >
                {content}
              </article>
            );
          })}
        </div>

        <p className={styles.mobileHint} aria-hidden="true">
          {activeIndex + 1} / {groomingShowcaseItems.length} · {words.scrollHint}
        </p>
      </div>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        onClick={handleBackdropClick}
        onClose={() => setDialogIndex(null)}
        onCancel={(event) => {
          event.preventDefault();
          closeDialog();
        }}
        aria-label={dialogItem?.title[locale] ?? words.title}
      >
        {dialogItem?.fullSrc && (
          <div className={styles.dialogPanel}>
            <div className={styles.dialogHeader}>
              <div>
                <h3>{dialogItem.title[locale]}</h3>
                <p>
                  <Volume2 size={16} aria-hidden="true" /> {words.soundHint}
                </p>
              </div>
              <button
                type="button"
                className={styles.dialogClose}
                onClick={closeDialog}
                aria-label={words.close}
              >
                <X size={22} />
              </button>
            </div>
            <video
              key={dialogItem.fullSrc}
              ref={fullVideoRef}
              className={styles.fullVideo}
              src={dialogItem.fullSrc}
              poster={dialogItem.posterSrc}
              controls
              muted
              playsInline
              preload="metadata"
            />
            {playableIndices.length > 1 && (
              <div className={styles.dialogNavigation}>
                <button type="button" onClick={() => moveDialog(-1)}>
                  <ChevronLeft size={20} /> {words.previous}
                </button>
                <button type="button" onClick={() => moveDialog(1)}>
                  {words.next} <ChevronRight size={20} />
                </button>
              </div>
            )}
          </div>
        )}
      </dialog>
    </section>
  );
}

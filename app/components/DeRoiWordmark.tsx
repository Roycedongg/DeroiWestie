import { knewave } from "@/app/fonts";
import styles from "./deroi-wordmark.module.css";

type WordmarkSize = "navigation" | "footer";

export default function DeRoiWordmark({
  size = "navigation",
  tone = "light",
}: {
  size?: WordmarkSize;
  tone?: "light" | "dark";
}) {
  return (
    <span
      className={`${knewave.className} ${styles.wordmark} ${styles[size]} ${styles[tone]}`}
      aria-label="DeRoi Grooming"
    >
      DEROI
    </span>
  );
}

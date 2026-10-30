// app/fonts.ts
import { Knewave } from "next/font/google";
import localFont from "next/font/local";

export const knewave = Knewave({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-knewave",
});

export const shangShouShuLanTi = localFont({
  src: "./assets/fonts/shang-shou-shu-lan-ti-home.woff2",
  variable: "--font-cjk-handwritten",
  display: "swap",
  weight: "400",
  style: "normal",
});

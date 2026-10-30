import "./globals.css";
import type { Metadata } from "next";
import {
  Noto_Sans_SC,
  Noto_Serif_SC,
  Nunito,
  Quicksand,
  ZCOOL_XiaoWei,
} from "next/font/google";
import { SITE, getSiteUrl } from "@/lib/site";
import { knewave, shangShouShuLanTi } from "./fonts";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

const quicksand = Quicksand({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-heading",
});

const notoSansSc = Noto_Sans_SC({
  weight: "variable",
  variable: "--font-cjk-body",
  display: "swap",
  preload: false,
});

const notoSerifSc = Noto_Serif_SC({
  weight: "variable",
  variable: "--font-cjk-serif",
  display: "swap",
  preload: false,
});

const zcoolXiaoWei = ZCOOL_XiaoWei({
  weight: "400",
  variable: "--font-cjk-display",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: SITE.defaultTitle,
    template: "%s",
  },
  description: SITE.defaultDescription,
  applicationName: SITE.name,
  keywords: [
    "pet grooming in Burnaby",
    "pet grooming Burnaby BC",
    "dog grooming Burnaby BC",
    "hand stripping Burnaby",
    "Westie grooming Burnaby",
    "DeRoi Grooming",
    "DeRoi Westie Kennel",
  ],
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title: SITE.defaultTitle,
    description: SITE.defaultDescription,
    url: getSiteUrl(),
  },
  twitter: {
    card: "summary_large_image",
    title: SITE.defaultTitle,
    description: SITE.defaultDescription,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${nunito.variable} ${quicksand.variable} ${knewave.variable} ${notoSansSc.variable} ${notoSerifSc.variable} ${zcoolXiaoWei.variable} ${shangShouShuLanTi.variable} min-h-screen bg-brand text-zinc-100 antialiased`}
      >
        {children}
      </body>
    </html>
  );


}

"use client";

import { usePathname } from "next/navigation";
import DeRoiStudioFooter from "./DeRoiStudioFooter";

export default function Footer({ locale }: { locale: "zh" | "en" }) {
  const pathname = usePathname() || "";
  if (/^\/(zh|en)\/grooming(?:\/|$)/.test(pathname)) return null;
  return <DeRoiStudioFooter locale={locale} />;
}

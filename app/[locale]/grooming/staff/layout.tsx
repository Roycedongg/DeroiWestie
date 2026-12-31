import type { Metadata, Viewport } from "next";
import StaffApp from "@/app/components/grooming/StaffApp";

export const viewport: Viewport = {
  themeColor: "#173d2b",
  viewportFit: "cover",
};

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale === "en" ? "en" : "zh";
  return {
    applicationName: "DeRoi Staff",
    description: "DeRoi 美容师工作台、预约与狗狗档案",
    manifest: `/${locale}/grooming/staff/manifest.webmanifest`,
    appleWebApp: { capable: true, title: "DeRoi Staff", statusBarStyle: "default" },
    icons: {
      apple: [{ url: "/staff-icons/apple-touch-icon.png", sizes: "180x180" }],
      icon: [{ url: "/staff-icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    },
    robots: { index: false, follow: false },
  };
}

export default async function StaffLayout({ children, params }: Props & { children: React.ReactNode }) {
  const locale = (await params).locale === "en" ? "en" : "zh";
  return (
    <>
      <StaffApp scope={`/${locale}/grooming/staff`} />
      {children}
    </>
  );
}

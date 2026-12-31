import type { MetadataRoute } from "next";

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== "zh" && locale !== "en") return new Response(null, { status: 404 });
  const base = `/${locale}/grooming/staff`;
  const manifest: MetadataRoute.Manifest = {
    id: base,
    name: "DeRoi Staff",
    short_name: "DeRoi Staff",
    description: "DeRoi 美容师工作台、预约与狗狗档案",
    lang: "zh-CN",
    start_url: base,
    scope: base,
    display: "standalone",
    theme_color: "#173d2b",
    background_color: "#f4f7f2",
    icons: [
      { src: "/staff-icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/staff-icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/staff-icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "当前美容", url: base + "?view=current" },
      { name: "狗狗档案", url: base + "/dogs" },
      { name: "预约与最近记录", url: base + "?view=schedule" },
    ],
  };
  return Response.json(manifest, {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-cache" },
  });
}

export type SupportedLocale = "zh" | "en";

const fallbackSiteUrl = "https://deroiwestie.com";

function normalizeSiteUrl(url: string) {
  return url.endsWith("/") ? url.slice(0, -1) : url;
}

export function getSiteUrl() {
  const rawUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!rawUrl) return fallbackSiteUrl;
  const normalized = normalizeSiteUrl(rawUrl);
  try {
    return new URL(normalized).origin;
  } catch {
    return fallbackSiteUrl;
  }
}

export const SITE = {
  name: "DeRoi Grooming",
  kennelName: "DeRoi Westie Kennel",
  defaultTitle: "DeRoi Grooming | All-Breed Pet Grooming in Burnaby, BC",
  defaultDescription:
    "DeRoi Grooming offers all-breed pet grooming in Burnaby, BC, including hand stripping, bath and tidy, full grooming, and long-term coat care.",
  email: "deroiwestie@gmail.com",
  location: "Burnaby / Vancouver, BC, Canada",
  areaServed: ["Burnaby, BC", "Vancouver, BC"],
  bookingUrl:
    "https://app.squareup.com/appointments/book/lhf1g98g1x9daw/LH9X6X2DRC5N8/start",
  socialLinks: [
    "https://instagram.com/deroigrooming",
    "https://www.xiaohongshu.com/user/profile/W502966909",
    "https://www.facebook.com/yijuan.dong.16",
  ],
};

export const LOCALES: SupportedLocale[] = ["zh", "en"];

export const LOCALE_SEGMENTS = [
  "",
  "/about",
  "/services",
  "/results",
  "/kennel",
  "/gallery",
  "/contact",
  "/placement",
];

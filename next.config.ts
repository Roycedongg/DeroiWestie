import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdfkit", "twilio"],
  outputFileTracingIncludes: {
    "/api/grooming/**": [
      "./node_modules/@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-400-normal.woff",
    ],
  },
  async redirects() {
    return [
      {
        source: "/:locale(zh|en)/grooming/dogs/:path*",
        destination: "/:locale/grooming/staff/dogs/:path*",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/staff-sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
      {
        source: "/api/grooming/staff/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
  reactCompiler: true,
  /*i18n: {
    locales: ["zh", "en"],
    defaultLocale: "zh",
  },*/
};

export default nextConfig;

import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "github.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "raw.githubusercontent.com" },
      // Telegram public-preview CDN (sync:telegram → t.me/s/<channel> photos)
      { protocol: "https", hostname: "**.telesco.pe" },
      { protocol: "https", hostname: "**.cdn-telegram.org" },
    ],
  },
  experimental: {
    mdxRs: false,
  },
};

export default withNextIntl(nextConfig);

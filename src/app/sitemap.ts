import type { MetadataRoute } from "next";
import { SITE_URL, SITE_LOCALES } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return SITE_LOCALES.map((locale) => ({
    url: `${SITE_URL}/${locale}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: locale === "ru" ? 1.0 : 0.9,
    alternates: {
      languages: Object.fromEntries(
        SITE_LOCALES.map((l) => [l, `${SITE_URL}/${l}`]),
      ),
    },
  }));
}

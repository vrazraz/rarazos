/** Public base URL for the site, used in OG/sitemap/canonical links. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const SITE_NAME = "razrazOS";

export const SITE_DESCRIPTION_RU =
  "Личный сайт Виталия — дизайнера сложных B2B / AI / MLOps систем. Виртуальный рабочий стол с портфолио, блогом и pet-проектами.";

export const SITE_DESCRIPTION_EN =
  "Personal site of Vitaliy — designer of complex B2B / AI / MLOps systems. A virtual desktop with portfolio, blog, and pet projects.";

export const SITE_LOCALES = ["ru", "en"] as const;

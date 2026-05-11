import type { MDXRemoteSerializeResult } from "next-mdx-remote";

/* -------------------------------------------------------------------------- */
/*  Frontmatter shapes                                                        */
/* -------------------------------------------------------------------------- */

export type AboutMeta = {
  title: string;
  role?: string;
  location?: string;
};

export type BlogMeta = {
  title: string;
  slug: string;
  publishedAt: string; // ISO date
  lead: string;
  cover?: string;
  draft?: boolean;
};

export type PortfolioMeta = {
  title: string;
  slug: string;
  year: number;
  type: "B2B" | "B2E" | "AI" | "MLOps" | string;
  role: string;
  period: string;
  team?: string;
  stack: string[];
  nda?: boolean;
  featured?: boolean;
  cover?: string;
  links?: Array<{ label: string; url: string }>;
  lead?: string;
};

export type PetMeta = {
  title: string;
  slug: string;
  /** owner/name — example: "vrazraz/foo" */
  repo?: string;
  demoUrl?: string;
  stack: string[];
  featured?: boolean;
  hidden?: boolean;
  lead?: string;
};

/**
 * Telegram-mirror post (PRD §9.1). Stored as JSON in `content/feed/`.
 * In Phase 4 these will be auto-imported from the @prouxui channel; for now
 * a few seed files live in the repo as placeholders.
 */
export type FeedPost = {
  id: number;
  slug: string;
  /** ISO 8601 */
  date: string;
  editedAt?: string | null;
  text: string;
  media?: Array<{ type: "photo" | "video" | "link"; path?: string; url?: string }>;
  views?: number;
  hidden?: boolean;
};

/* -------------------------------------------------------------------------- */
/*  Loaded content (serialized for client transport)                          */
/* -------------------------------------------------------------------------- */

export type AboutContent = {
  meta: AboutMeta;
  source: MDXRemoteSerializeResult;
};

export type BlogPost = {
  meta: BlogMeta;
  source: MDXRemoteSerializeResult;
};

export type PortfolioCase = {
  meta: PortfolioMeta;
  source: MDXRemoteSerializeResult;
};

export type PetProject = {
  meta: PetMeta;
  source: MDXRemoteSerializeResult;
};

export type SiteContent = {
  about: AboutContent | null;
  blog: BlogPost[];
  portfolio: PortfolioCase[];
  pet: PetProject[];
  feed: FeedPost[];
};

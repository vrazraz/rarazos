import "server-only";

import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import type { BlogMeta, FeedPost, PetMeta, PortfolioMeta } from "./content-types";

const CONTENT_ROOT = path.join(process.cwd(), "content");

export type Locale = "ru" | "en";
export type Collection = "blog" | "portfolio" | "pet";

export type AdminListItem = {
  slug: string;
  title: string;
  publishedAt?: string;
  year?: number;
  type?: string;
  hasRu: boolean;
  hasEn: boolean;
};

export type AdminPostData<TMeta> = {
  slug: string;
  locale: Locale;
  meta: TMeta;
  body: string;
};

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/*  List items in a collection (groups RU+EN variants by basename)            */
/* -------------------------------------------------------------------------- */

export async function listCollection(
  collection: Collection,
): Promise<AdminListItem[]> {
  const dir = path.join(CONTENT_ROOT, collection);
  if (!(await exists(dir))) return [];

  const files = await fs.readdir(dir);
  const grouped = new Map<string, { ru?: string; en?: string }>();
  for (const f of files) {
    const m = f.match(/^(.+)\.(ru|en)\.mdx$/);
    if (!m) continue;
    const [, base, lang] = m;
    const entry = grouped.get(base) ?? {};
    (entry as Record<"ru" | "en", string | undefined>)[lang as Locale] = f;
    grouped.set(base, entry);
  }

  const items: AdminListItem[] = await Promise.all(
    Array.from(grouped.entries()).map(async ([slug, langs]) => {
      const filename = langs.ru ?? langs.en!;
      const raw = await fs.readFile(path.join(dir, filename), "utf-8");
      const { data } = matter(raw);
      return {
        slug,
        title: (data.title as string) ?? slug,
        publishedAt: data.publishedAt as string | undefined,
        year: data.year as number | undefined,
        type: data.type as string | undefined,
        hasRu: !!langs.ru,
        hasEn: !!langs.en,
      };
    }),
  );

  // Newest first
  return items.sort((a, b) => {
    const at = a.publishedAt ?? `${a.year ?? 0}`;
    const bt = b.publishedAt ?? `${b.year ?? 0}`;
    return bt.localeCompare(at);
  });
}

/* -------------------------------------------------------------------------- */
/*  Read a single post for editing                                            */
/* -------------------------------------------------------------------------- */

export async function readBlogPost(
  slug: string,
  locale: Locale,
): Promise<AdminPostData<BlogMeta> | null> {
  const file = path.join(CONTENT_ROOT, "blog", `${slug}.${locale}.mdx`);
  if (!(await exists(file))) return null;
  const raw = await fs.readFile(file, "utf-8");
  const { data, content } = matter(raw);
  return { slug, locale, meta: data as BlogMeta, body: content };
}

export async function readPortfolioCase(
  slug: string,
  locale: Locale,
): Promise<AdminPostData<PortfolioMeta> | null> {
  const file = path.join(CONTENT_ROOT, "portfolio", `${slug}.${locale}.mdx`);
  if (!(await exists(file))) return null;
  const raw = await fs.readFile(file, "utf-8");
  const { data, content } = matter(raw);
  return { slug, locale, meta: data as PortfolioMeta, body: content };
}

export async function readPetProject(
  slug: string,
  locale: Locale,
): Promise<AdminPostData<PetMeta> | null> {
  const file = path.join(CONTENT_ROOT, "pet", `${slug}.${locale}.mdx`);
  if (!(await exists(file))) return null;
  const raw = await fs.readFile(file, "utf-8");
  const { data, content } = matter(raw);
  return { slug, locale, meta: data as PetMeta, body: content };
}

/* -------------------------------------------------------------------------- */
/*  Feed (JSON files in content/feed/)                                        */
/* -------------------------------------------------------------------------- */

const FEED_DIR = path.join(CONTENT_ROOT, "feed");

export type AdminFeedItem = FeedPost & { fileName: string };

export async function listFeed(): Promise<AdminFeedItem[]> {
  if (!(await exists(FEED_DIR))) return [];
  const files = await fs.readdir(FEED_DIR);
  const items = await Promise.all(
    files
      .filter((f) => f.endsWith(".json"))
      .map(async (fileName) => {
        const raw = await fs.readFile(path.join(FEED_DIR, fileName), "utf-8");
        return { ...(JSON.parse(raw) as FeedPost), fileName };
      }),
  );
  return items.sort((a, b) => b.date.localeCompare(a.date));
}

export async function setFeedHidden(fileName: string, hidden: boolean): Promise<void> {
  if (!/^[a-z0-9][a-z0-9._-]*\.json$/i.test(fileName)) {
    throw new Error("Invalid feed filename.");
  }
  const file = path.join(FEED_DIR, fileName);
  const raw = await fs.readFile(file, "utf-8");
  const data = JSON.parse(raw) as FeedPost;
  data.hidden = hidden;
  await fs.writeFile(file, JSON.stringify(data, null, 2) + "\n", "utf-8");
}

export async function setFeedSlug(fileName: string, slug: string): Promise<void> {
  if (!/^[a-z0-9][a-z0-9._-]*\.json$/i.test(fileName)) {
    throw new Error("Invalid feed filename.");
  }
  if (!/^[a-z0-9][a-z0-9-]{0,80}$/i.test(slug)) {
    throw new Error("Invalid slug.");
  }
  const file = path.join(FEED_DIR, fileName);
  const raw = await fs.readFile(file, "utf-8");
  const data = JSON.parse(raw) as FeedPost;
  data.slug = slug;
  await fs.writeFile(file, JSON.stringify(data, null, 2) + "\n", "utf-8");
}

/* -------------------------------------------------------------------------- */
/*  Write / delete                                                            */
/* -------------------------------------------------------------------------- */

function ensureSafeSlug(slug: string) {
  if (!/^[a-z0-9][a-z0-9\-]{0,80}$/i.test(slug)) {
    throw new Error("Invalid slug. Use a–z, 0–9, dash; 1–80 chars.");
  }
}

export async function writeMdx(
  collection: Collection,
  slug: string,
  locale: Locale,
  meta: Record<string, unknown>,
  body: string,
): Promise<void> {
  ensureSafeSlug(slug);
  const dir = path.join(CONTENT_ROOT, collection);
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, `${slug}.${locale}.mdx`);
  const serialized = matter.stringify(body.replace(/\r\n/g, "\n"), meta);
  await fs.writeFile(file, serialized, "utf-8");
}

export async function deleteMdxLocale(
  collection: Collection,
  slug: string,
  locale: Locale,
): Promise<void> {
  ensureSafeSlug(slug);
  const file = path.join(CONTENT_ROOT, collection, `${slug}.${locale}.mdx`);
  if (await exists(file)) await fs.unlink(file);
}

export async function deleteMdxAll(
  collection: Collection,
  slug: string,
): Promise<void> {
  ensureSafeSlug(slug);
  for (const lang of ["ru", "en"] as const) {
    await deleteMdxLocale(collection, slug, lang);
  }
}

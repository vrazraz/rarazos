import "server-only";

import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { serialize } from "next-mdx-remote/serialize";
import type { MDXRemoteSerializeResult } from "next-mdx-remote";
import type {
  AboutContent,
  AboutMeta,
  BlogMeta,
  BlogPost,
  FeedPost,
  PetMeta,
  PetProject,
  PortfolioCase,
  PortfolioMeta,
  SiteContent,
} from "./content-types";

const CONTENT_ROOT = path.join(process.cwd(), "content");

async function readMdx(filePath: string): Promise<{
  data: Record<string, unknown>;
  source: MDXRemoteSerializeResult;
}> {
  const raw = await fs.readFile(filePath, "utf-8");
  const { data, content } = matter(raw);
  const source = (await serialize(content, {
    parseFrontmatter: false,
    mdxOptions: { development: false },
  })) as MDXRemoteSerializeResult;
  return { data, source };
}

/** Same as readMdx but returns null (and logs) on compile errors instead of throwing.
 *  Lets a single bad file (e.g. a synced README with funky HTML) skip the page
 *  rather than 500-ing the whole site. */
async function readMdxSafe(filePath: string) {
  try {
    return await readMdx(filePath);
  } catch (err) {
    console.warn(
      `[content] failed to compile ${path.relative(process.cwd(), filePath)}: ${(err as Error).message?.split("\n")[0] ?? err}`,
    );
    return null;
  }
}

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * Find the best file for the given (basename, locale): prefer
 *   <name>.<locale>.mdx → <name>.en.mdx → <name>.ru.mdx → <name>.mdx
 */
async function resolveLocalizedFile(
  dir: string,
  baseName: string,
  locale: string,
): Promise<string | null> {
  const candidates = [
    `${baseName}.${locale}.mdx`,
    `${baseName}.en.mdx`,
    `${baseName}.ru.mdx`,
    `${baseName}.mdx`,
  ];
  for (const name of candidates) {
    const full = path.join(dir, name);
    if (await exists(full)) return full;
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/*  About                                                                     */
/* -------------------------------------------------------------------------- */

export async function loadAbout(locale: string): Promise<AboutContent | null> {
  const file = await resolveLocalizedFile(CONTENT_ROOT, "about", locale);
  if (!file) return null;
  const result = await readMdxSafe(file);
  if (!result) return null;
  return { meta: result.data as AboutMeta, source: result.source };
}

/* -------------------------------------------------------------------------- */
/*  Collections (blog, portfolio)                                             */
/* -------------------------------------------------------------------------- */

type CollectionItem<TMeta> = { meta: TMeta; source: MDXRemoteSerializeResult };

async function readCollection<TMeta>(
  collection: "blog" | "portfolio" | "pet",
  locale: string,
): Promise<Array<CollectionItem<TMeta>>> {
  const dir = path.join(CONTENT_ROOT, collection);
  if (!(await exists(dir))) return [];

  const allFiles = await fs.readdir(dir);
  // Group by basename so each post/case is loaded once even when both
  // language variants exist.
  const baseNames = new Set<string>();
  for (const f of allFiles) {
    const m = f.match(/^(.+?)\.(ru|en)\.mdx$/) ?? f.match(/^(.+?)\.mdx$/);
    if (m) baseNames.add(m[1]);
  }

  const items = await Promise.all(
    Array.from(baseNames).map(async (base): Promise<CollectionItem<TMeta> | null> => {
      const file = await resolveLocalizedFile(dir, base, locale);
      if (!file) return null;
      const result = await readMdxSafe(file);
      if (!result) return null;
      return { meta: result.data as TMeta, source: result.source };
    }),
  );

  return items.filter((x): x is CollectionItem<TMeta> => x !== null);
}

export async function loadBlog(locale: string): Promise<BlogPost[]> {
  const items = await readCollection<BlogMeta>("blog", locale);
  return items
    .filter((p) => !p.meta.draft)
    .sort((a, b) => b.meta.publishedAt.localeCompare(a.meta.publishedAt));
}

export async function loadPortfolio(locale: string): Promise<PortfolioCase[]> {
  const items = await readCollection<PortfolioMeta>("portfolio", locale);
  return items.sort((a, b) => {
    if (a.meta.featured !== b.meta.featured) return a.meta.featured ? -1 : 1;
    return b.meta.year - a.meta.year;
  });
}

export async function loadPet(locale: string): Promise<PetProject[]> {
  const items = await readCollection<PetMeta>("pet", locale);
  return items
    .filter((p) => !p.meta.hidden)
    .sort((a, b) => {
      if (a.meta.featured !== b.meta.featured) return a.meta.featured ? -1 : 1;
      return a.meta.title.localeCompare(b.meta.title);
    });
}

/* -------------------------------------------------------------------------- */
/*  Feed (Telegram mirror — reads JSON files from content/feed/)              */
/* -------------------------------------------------------------------------- */

export async function loadFeed(): Promise<FeedPost[]> {
  const dir = path.join(CONTENT_ROOT, "feed");
  if (!(await exists(dir))) return [];
  const files = await fs.readdir(dir);
  const posts = await Promise.all(
    files
      .filter((f) => f.endsWith(".json"))
      .map(async (f) => {
        const raw = await fs.readFile(path.join(dir, f), "utf-8");
        return JSON.parse(raw) as FeedPost;
      }),
  );
  return posts
    .filter((p) => !p.hidden)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/* -------------------------------------------------------------------------- */
/*  Aggregate                                                                 */
/* -------------------------------------------------------------------------- */

export async function loadSiteContent(locale: string): Promise<SiteContent> {
  const [about, blog, portfolio, pet, feed] = await Promise.all([
    loadAbout(locale),
    loadBlog(locale),
    loadPortfolio(locale),
    loadPet(locale),
    loadFeed(),
  ]);
  return { about, blog, portfolio, pet, feed };
}

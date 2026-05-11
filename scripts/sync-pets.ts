/**
 * sync:pets — fetches every public, non-archived, non-fork repository owned
 * by `GITHUB_USER`, downloads each one's README, and writes:
 *
 *     content/pet/<slug>.ru.mdx
 *     content/pet/<slug>.en.mdx
 *
 * (PRD §9.2). If the existing file has `overrideContent: true` in its
 * frontmatter, the file is left untouched — that's the manual-edit path.
 *
 * Run:
 *     pnpm sync:pets
 *
 * On the prod VPS this should run on a cron / systemd timer (~ hourly).
 */

import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { Octokit } from "@octokit/rest";

const USER = process.env.GITHUB_USER ?? "vrazraz";
const TOKEN = process.env.GITHUB_TOKEN;
const CONTENT_DIR = path.join(process.cwd(), "content", "pet");

const octokit = new Octokit({
  auth: TOKEN,
  userAgent: "razrazOS-pet-sync/1.0",
});

type RepoMeta = {
  name: string;
  full_name: string;
  description: string | null;
  homepage: string | null;
  topics: string[];
  default_branch: string;
  pushed_at: string | null;
  stargazers_count: number;
};

/**
 * GitHub repo names can contain `.` and `_` and start with weird characters
 * (e.g. `.github.io`). Normalize to a slug that matches our admin validator
 * `^[a-z0-9][a-z0-9-]{0,80}$`.
 */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Real-world READMEs often contain raw HTML that breaks the MDX compiler.
 * Strip the common offenders and convert them to markdown equivalents.
 * For everything else we leave it to the MDX-load fallback in lib/content.ts.
 */
function normalizeReadme(md: string): string {
  return md
    .replace(/<br\s*\/?>/gi, "  \n")
    .replace(/<\/?strong>/gi, "**")
    .replace(/<\/?b>/gi, "**")
    .replace(/<\/?em>/gi, "*")
    .replace(/<\/?i>/gi, "*")
    .replace(/<\/?p\s*[^>]*>/gi, "")
    .replace(/<\/?u>/gi, "")
    .replace(/<\/?small>/gi, "")
    .replace(/<\/?sub>/gi, "")
    .replace(/<\/?sup>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
}

async function listRepos(): Promise<RepoMeta[]> {
  const all: RepoMeta[] = [];
  const iterator = octokit.paginate.iterator(octokit.rest.repos.listForUser, {
    username: USER,
    type: "owner",
    sort: "pushed",
    per_page: 100,
  });
  for await (const { data } of iterator) {
    for (const r of data) {
      if (r.archived || r.disabled || r.fork || r.private) continue;
      all.push({
        name: r.name,
        full_name: r.full_name,
        description: r.description,
        homepage: r.homepage,
        topics: r.topics ?? [],
        default_branch: r.default_branch,
        pushed_at: r.pushed_at,
        stargazers_count: r.stargazers_count,
      });
    }
  }
  return all;
}

/**
 * Try to fetch a Russian-language README first (`README.ru.md`), fall back to
 * the default one. Returns `{ source, isRu }` where `isRu` indicates whether
 * the content came from a `.ru` variant.
 */
async function fetchReadme(
  owner: string,
  repo: string,
): Promise<{ ruSource: string | null; defaultSource: string | null }> {
  let ruSource: string | null = null;
  let defaultSource: string | null = null;

  try {
    const ruRes = await octokit.rest.repos.getContent({
      owner,
      repo,
      path: "README.ru.md",
    });
    if (!Array.isArray(ruRes.data) && "content" in ruRes.data) {
      ruSource = Buffer.from(ruRes.data.content, "base64").toString("utf-8");
    }
  } catch (err) {
    if (isRateLimit(err)) throw err;
    /* 404 or similar — no Russian variant, that's fine */
  }

  try {
    const res = await octokit.rest.repos.getReadme({ owner, repo });
    defaultSource = Buffer.from(res.data.content, "base64").toString("utf-8");
  } catch (err) {
    if (isRateLimit(err)) throw err;
    /* 404 or similar — no README at all */
  }

  return { ruSource, defaultSource };
}

async function readExistingFrontmatter(
  slug: string,
  locale: "ru" | "en",
): Promise<Record<string, unknown> | null> {
  const file = path.join(CONTENT_DIR, `${slug}.${locale}.mdx`);
  try {
    const raw = await fs.readFile(file, "utf-8");
    return matter(raw).data;
  } catch {
    return null;
  }
}

async function writeMdx(
  slug: string,
  locale: "ru" | "en",
  meta: Record<string, unknown>,
  body: string,
) {
  await fs.mkdir(CONTENT_DIR, { recursive: true });
  const file = path.join(CONTENT_DIR, `${slug}.${locale}.mdx`);
  const out = matter.stringify(body, meta);
  await fs.writeFile(file, out, "utf-8");
}

function buildMeta(repo: RepoMeta, lastSyncedAt: string) {
  const slug = slugify(repo.name);
  return {
    title: repo.name,
    slug,
    repo: repo.full_name,
    demoUrl: repo.homepage ?? "",
    stack: repo.topics,
    stars: repo.stargazers_count,
    featured: false,
    hidden: false,
    overrideContent: false,
    lastSyncedAt,
    lead: repo.description ?? "",
  };
}

function isRateLimit(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { status?: number; message?: string };
  return e.status === 403 && /rate limit/i.test(e.message ?? "");
}

async function main() {
  console.log(`[sync:pets] github.com/${USER} →  ${CONTENT_DIR}`);
  if (!TOKEN) {
    console.warn("[sync:pets] ⚠  GITHUB_TOKEN not set — anonymous API (60 req/h)");
  }

  let repos: RepoMeta[];
  try {
    repos = await listRepos();
  } catch (err) {
    if (isRateLimit(err)) {
      console.error(
        "[sync:pets] ✗  GitHub rate limit reached. Set GITHUB_TOKEN in .env.local " +
          "(scope: public_repo) to lift the 60 req/h cap, or wait until the window resets.",
      );
      process.exit(1);
    }
    throw err;
  }
  console.log(`[sync:pets] found ${repos.length} non-archived owner repos`);

  const now = new Date().toISOString();
  let written = 0;
  let skippedNoReadme = 0;
  let skippedOverride = 0;

  for (const repo of repos) {
    const slug = slugify(repo.name);
    let ruSource: string | null;
    let defaultSource: string | null;
    try {
      ({ ruSource, defaultSource } = await fetchReadme(USER, repo.name));
    } catch (err) {
      if (isRateLimit(err)) {
        console.error(
          "[sync:pets] ✗  hit rate limit mid-run — stopping early. Files already written are kept.",
        );
        break;
      }
      console.warn(`  err   ${repo.name}: ${(err as Error).message}`);
      continue;
    }

    if (!ruSource && !defaultSource) {
      skippedNoReadme += 1;
      console.log(`  skip  ${repo.name} (no README)`);
      continue;
    }

    const meta = buildMeta(repo, now);

    for (const locale of ["ru", "en"] as const) {
      const existing = await readExistingFrontmatter(slug, locale);
      if (existing?.overrideContent === true) {
        skippedOverride += 1;
        console.log(`  keep  ${repo.name}.${locale} (overrideContent)`);
        continue;
      }

      const rawBody =
        locale === "ru" ? (ruSource ?? defaultSource ?? "") : (defaultSource ?? ruSource ?? "");
      await writeMdx(slug, locale, meta, normalizeReadme(rawBody));
      written += 1;
    }
    console.log(`  ok    ${repo.name}`);
  }

  console.log(
    `[sync:pets] done — wrote ${written} files, ${skippedNoReadme} repos w/o README, ${skippedOverride} preserved overrides`,
  );
}

main().catch((err: unknown) => {
  console.error("[sync:pets] FAILED:", err);
  process.exit(1);
});

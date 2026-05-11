/**
 * sync:telegram — scrapes the public preview page `t.me/s/<channel>` for the
 * configured Telegram channel and writes each post to:
 *
 *     content/feed/tg-<id>.json
 *
 * (PRD §9.1, fallback path). The Bot API path with media + entities can be
 * added in the future; the scraper is enough for the widget + feed window.
 *
 * Run:
 *     pnpm sync:telegram
 *
 * On the prod VPS this should run on a cron / systemd timer (~ every 5 min).
 */

import fs from "node:fs/promises";
import path from "node:path";
import * as cheerio from "cheerio";

type FeedMedia = { type: "photo" | "video" | "link"; url?: string };
type FeedPost = {
  id: number;
  slug: string;
  date: string;
  text: string;
  media?: FeedMedia[];
  views?: number;
  hidden: boolean;
};

const CHANNEL_RAW = process.env.TELEGRAM_CHANNEL ?? "@prouxui";
const CHANNEL = CHANNEL_RAW.replace(/^@/, "").trim();
const FEED_DIR = path.join(process.cwd(), "content", "feed");
const URL = `https://t.me/s/${CHANNEL}`;

async function fetchHtml(): Promise<string> {
  const res = await fetch(URL, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; razrazOS-feed-sync/1.0; +https://github.com/vrazraz)",
      "Accept-Language": "ru,en;q=0.5",
    },
  });
  if (!res.ok) {
    throw new Error(`GET ${URL} → ${res.status} ${res.statusText}`);
  }
  return res.text();
}

function parseViews(s: string | undefined): number | undefined {
  if (!s) return undefined;
  const m = /^([\d.,]+)\s*([KkMm]?)/.exec(s.trim());
  if (!m) return undefined;
  const base = parseFloat(m[1].replace(",", "."));
  if (Number.isNaN(base)) return undefined;
  const mult = m[2].toLowerCase() === "k" ? 1000 : m[2].toLowerCase() === "m" ? 1_000_000 : 1;
  return Math.round(base * mult);
}

type CheerioElLike = { html(): string | null };

function extractText($el: CheerioElLike): string {
  // Get raw HTML, replace <br> tokens with newlines, strip remaining tags
  // by re-parsing in a fresh cheerio instance.
  const html = $el.html() ?? "";
  const withBreaks = html.replace(/<br\s*\/?>/gi, "\n");
  const $tmp = cheerio.load(`<div>${withBreaks}</div>`);
  // Inline links: keep label, append "(url)" if the label differs from href
  $tmp("a").each((_, a) => {
    const $a = $tmp(a);
    const href = $a.attr("href");
    const label = $a.text();
    if (href && label && href !== label && !label.includes(href)) {
      $a.replaceWith(`${label} (${href})`);
    } else {
      $a.replaceWith(label);
    }
  });
  return $tmp("div").text().trim();
}

function parsePosts(html: string): FeedPost[] {
  const $ = cheerio.load(html);
  const posts: FeedPost[] = [];

  $(".tgme_widget_message").each((_, el) => {
    const $el = $(el);
    const dataPost = $el.attr("data-post"); // "<channel>/<id>"
    if (!dataPost) return;
    const id = parseInt(dataPost.split("/")[1] ?? "0", 10);
    if (!id) return;

    const $time = $el.find(".tgme_widget_message_date time").first();
    const date = $time.attr("datetime") ?? new Date().toISOString();

    const $textNode = $el.find(".tgme_widget_message_text").first();
    const text = $textNode.length ? extractText($textNode) : "";

    const media: FeedMedia[] = [];

    // Photos — single or grouped. URL is in style="background-image:url('…')"
    $el.find(".tgme_widget_message_photo_wrap").each((_, p) => {
      const style = $(p).attr("style") ?? "";
      const m = /background-image\s*:\s*url\(\s*['"]?([^'")]+)['"]?\s*\)/i.exec(style);
      if (m) media.push({ type: "photo", url: m[1] });
    });

    // Video thumbnails — show as photo (the actual mp4 isn't embedded for now).
    $el.find(".tgme_widget_message_video_thumb").each((_, v) => {
      const style = $(v).attr("style") ?? "";
      const m = /background-image\s*:\s*url\(\s*['"]?([^'")]+)['"]?\s*\)/i.exec(style);
      if (m) media.push({ type: "video", url: m[1] });
    });

    // Roundvideo and other video containers without thumb — at least mark presence.
    if (
      media.every((m) => m.type !== "video") &&
      $el.find(".tgme_widget_message_video, .tgme_widget_message_video_player, .tgme_widget_message_roundvideo").length > 0
    ) {
      media.push({ type: "video" });
    }

    // Link previews (telegram link cards)
    $el.find("a.tgme_widget_message_link_preview").each((_, a) => {
      const url = $(a).attr("href");
      if (url) media.push({ type: "link", url });
    });

    if (!text && media.length === 0) return;

    const views = parseViews($el.find(".tgme_widget_message_views").first().text());

    posts.push({
      id,
      slug: `tg-${id}`,
      date,
      text,
      media: media.length ? media : undefined,
      views,
      hidden: false,
    });
  });

  return posts;
}

async function main() {
  console.log(`[sync:telegram] ${URL}  →  ${FEED_DIR}`);
  await fs.mkdir(FEED_DIR, { recursive: true });

  const html = await fetchHtml();
  const posts = parsePosts(html).sort((a, b) => b.id - a.id);

  console.log(`[sync:telegram] parsed ${posts.length} posts`);

  if (posts.length === 0) {
    console.warn(
      `[sync:telegram] ⚠  No posts parsed. Channel may be empty/private, or the t.me/s/ markup changed.`,
    );
    return;
  }

  let written = 0;
  for (const post of posts) {
    const file = path.join(FEED_DIR, `${post.slug}.json`);
    await fs.writeFile(file, JSON.stringify(post, null, 2) + "\n", "utf-8");
    written += 1;
  }
  console.log(`[sync:telegram] wrote ${written} files`);
}

main().catch((err: unknown) => {
  console.error("[sync:telegram] FAILED:", err);
  process.exit(1);
});

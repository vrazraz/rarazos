"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link2, MessageSquare, Send, Video } from "lucide-react";
import type { FeedPost } from "@/lib/content-types";

type FeedWidgetProps = {
  posts: FeedPost[];
  canvasSize: { width: number; height: number } | null;
  /** When called with a postId, the Feed window should scroll to that post. */
  onOpenFeed: (postId?: number) => void;
};

const MIN_WIDTH = 280;
const MAX_WIDTH = 420;
const TOP_OFFSET = 16;
const RIGHT_OFFSET = 16;
const BOTTOM_OFFSET = 16;

export function FeedWidget({ posts, canvasSize, onOpenFeed }: FeedWidgetProps) {
  const t = useTranslations("feed");

  if (!canvasSize) return null;

  const width = Math.max(
    MIN_WIDTH,
    Math.min(MAX_WIDTH, Math.round(canvasSize.width / 4)),
  );
  const height = Math.max(220, canvasSize.height - TOP_OFFSET - BOTTOM_OFFSET);

  return (
    <aside
      style={{ width, height, top: TOP_OFFSET, right: RIGHT_OFFSET }}
      className="absolute z-[3] flex flex-col overflow-hidden rounded-2xl border border-[var(--color-window-border)] bg-[color-mix(in_oklab,var(--color-window)_88%,transparent)] shadow-window backdrop-blur-md"
      aria-label={t("title")}
    >
      {/* Header */}
      <header className="flex items-center gap-2 border-b border-[var(--color-window-border)] bg-[color-mix(in_oklab,var(--color-window-bar)_70%,transparent)] px-3 py-2">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white" style={{ backgroundImage: "linear-gradient(180deg,#5eb6f0,#2a85d6)" }}>
          <Send size={14} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base leading-tight">
            {t("title")}
          </p>
          <p className="truncate font-mono text-[10px] uppercase tracking-wider text-ink-soft">
            @prouxui
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--color-accent-warm)_18%,transparent)] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-ink">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--color-accent-warm)]" />
          live
        </span>
      </header>

      {/* Posts */}
      <ul className="flex-1 divide-y divide-[var(--color-rule)] overflow-y-auto">
        {posts.length === 0 ? (
          <li className="grid h-full place-items-center p-6 text-center text-sm text-ink-soft">
            <div>
              <MessageSquare size={20} className="mx-auto mb-2 opacity-50" />
              <p>{t("stub")}</p>
            </div>
          </li>
        ) : (
          posts.map((p) => (
            <FeedItem key={p.id} post={p} onOpen={() => onOpenFeed(p.id)} />
          ))
        )}
      </ul>

      {/* Footer */}
      <footer className="border-t border-[var(--color-rule)] bg-[color-mix(in_oklab,var(--color-window-bar)_50%,transparent)] px-3 py-2">
        <button
          type="button"
          onClick={() => onOpenFeed()}
          className="w-full rounded-md py-1.5 text-center font-mono text-[11px] uppercase tracking-wider text-ink-soft transition hover:bg-[var(--color-paper-2)] hover:text-ink"
        >
          {posts.length > 0
            ? `Открыть всю ленту (${posts.length})`
            : "Открыть"}
        </button>
      </footer>
    </aside>
  );
}

function FeedItem({ post, onOpen }: { post: FeedPost; onOpen: () => void }) {
  const photos = (post.media ?? []).filter((m) => m.url && (m.type === "photo" || m.type === "video"));
  const firstPhoto = photos[0];
  const linkPreview = (post.media ?? []).find((m) => m.type === "link" && m.url);

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="block w-full px-3 py-3 text-left transition hover:bg-[var(--color-paper-2)]"
      >
        <p className="font-mono text-[10px] uppercase tracking-wider text-ink-soft">
          {formatRelative(post.date)}
        </p>

        <div className="mt-1 flex items-start gap-2">
          <p
            className="flex-1 text-[13px] leading-snug text-ink"
            style={{
              display: "-webkit-box",
              WebkitLineClamp: 4,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {post.text || (firstPhoto ? "[фото]" : linkPreview ? linkPreview.url : "")}
          </p>

          {firstPhoto?.url ? (
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)]">
              <Image
                src={firstPhoto.url}
                alt=""
                fill
                sizes="48px"
                className="object-cover"
                unoptimized
              />
              {photos.length > 1 ? (
                <span className="absolute bottom-0 right-0 rounded-tl bg-black/70 px-1 font-mono text-[9px] leading-tight text-white">
                  +{photos.length - 1}
                </span>
              ) : null}
              {firstPhoto.type === "video" ? (
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-black/55 text-white">
                    <Video size={10} />
                  </span>
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        {!firstPhoto && linkPreview ? (
          <p className="mt-1.5 inline-flex items-center gap-1 truncate text-[10px] text-ink-soft">
            <Link2 size={11} />
            <span className="truncate font-mono">
              {linkPreview.url?.replace(/^https?:\/\//, "")}
            </span>
          </p>
        ) : null}
      </button>
    </li>
  );
}

/* -------------------------------------------------------------------------- */

function formatRelative(iso: string): string {
  const date = new Date(iso);
  const now = Date.now();
  const diffMs = now - date.getTime();
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diffMs < minute) return "только что";
  if (diffMs < hour) return `${Math.floor(diffMs / minute)} мин`;
  if (diffMs < day) return `${Math.floor(diffMs / hour)} ч`;
  if (diffMs < 7 * day) return `${Math.floor(diffMs / day)} д`;
  return date.toLocaleDateString(undefined, { day: "2-digit", month: "short" });
}

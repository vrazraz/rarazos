"use client";

import { useEffect, useState, useTransition } from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  adminListFeed,
  adminSetFeedSlug,
  adminToggleFeedHidden,
} from "@/app/admin-actions";
import type { AdminFeedItem } from "@/lib/admin-content";

export function FeedTab() {
  const [items, setItems] = useState<AdminFeedItem[] | null>(null);
  const [pending, startTransition] = useTransition();
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [slugDraft, setSlugDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    startTransition(async () => {
      try {
        setItems(await adminListFeed());
      } catch {
        setItems([]);
      }
    });
  };

  useEffect(() => {
    refresh();
  }, []);

  const toggle = (item: AdminFeedItem) => {
    setError(null);
    startTransition(async () => {
      try {
        await adminToggleFeedHidden({
          fileName: item.fileName,
          hidden: !item.hidden,
        });
        refresh();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  const startEditSlug = (item: AdminFeedItem) => {
    setEditingSlug(item.fileName);
    setSlugDraft(item.slug);
    setError(null);
  };

  const commitSlug = (item: AdminFeedItem) => {
    setError(null);
    if (slugDraft === item.slug) {
      setEditingSlug(null);
      return;
    }
    startTransition(async () => {
      try {
        await adminSetFeedSlug({ fileName: item.fileName, slug: slugDraft });
        setEditingSlug(null);
        refresh();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl">Лента</h2>
        <p className="font-mono text-[11px] text-ink-soft">
          {items?.length ?? "…"} постов · из <code>content/feed/</code>
        </p>
      </div>

      {error ? (
        <p className="mb-3 rounded-md border border-[#d83a3a] bg-[color-mix(in_oklab,#d83a3a_10%,transparent)] px-3 py-2 text-xs text-[#d83a3a]">
          {error}
        </p>
      ) : null}

      {items === null ? (
        <p className="text-sm text-ink-soft">Загружаю…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-ink-soft">
          Пусто. Запустите <code>pnpm sync:telegram</code>.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--color-rule)]">
          {items.map((it) => (
            <li
              key={it.fileName}
              className={`flex flex-wrap items-start justify-between gap-3 py-3 ${
                it.hidden ? "opacity-50" : ""
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">
                  {new Date(it.date).toLocaleDateString(undefined, {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                  {" · id "}
                  {it.id}
                </p>
                {editingSlug === it.fileName ? (
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={slugDraft}
                      autoFocus
                      onChange={(e) => setSlugDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitSlug(it);
                        if (e.key === "Escape") setEditingSlug(null);
                      }}
                      className="rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 py-0.5 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => commitSlug(it)}
                      className="font-mono text-[11px] uppercase text-ink-soft hover:text-ink"
                    >
                      ok
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingSlug(null)}
                      className="font-mono text-[11px] uppercase text-ink-soft hover:text-ink"
                    >
                      cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startEditSlug(it)}
                    className="mt-0.5 block font-mono text-[12px] text-ink-soft hover:text-ink"
                  >
                    {it.slug}
                  </button>
                )}
                <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{it.text}</p>
              </div>
              <button
                type="button"
                onClick={() => toggle(it)}
                disabled={pending}
                title={it.hidden ? "Показать пост" : "Скрыть пост"}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 py-1 font-mono text-[11px] uppercase tracking-wider transition hover:text-ink disabled:opacity-50"
              >
                {it.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                {it.hidden ? "скрыт" : "виден"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

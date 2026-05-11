"use client";

import { useEffect, useState, useTransition } from "react";
import { Plus } from "lucide-react";
import {
  adminDeleteBlog,
  adminListBlog,
  adminReadBlog,
  adminSaveBlog,
} from "@/app/admin-actions";
import type { AdminListItem, Locale } from "@/lib/admin-content";
import type { BlogMeta } from "@/lib/content-types";
import { PostEditor, type EditorValues, type Field } from "./post-editor";

const FIELDS: Field[] = [
  { name: "title", label: "title", type: "text", required: true },
  { name: "publishedAt", label: "publishedAt", type: "date", required: true },
  { name: "lead", label: "lead", type: "textarea-frontmatter", rows: 2, required: true },
  { name: "draft", label: "draft", type: "checkbox" },
];

const TEMPLATE_BODY = `# Заголовок\n\nПервый абзац...\n`;

type Mode =
  | { kind: "list" }
  | {
      kind: "edit";
      slug: string;
      locale: Locale;
      meta: BlogMeta;
      body: string;
      isNew: boolean;
    };

export function BlogTab() {
  const [items, setItems] = useState<AdminListItem[] | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [pending, startTransition] = useTransition();

  const refresh = () => {
    startTransition(async () => {
      try {
        const data = await adminListBlog();
        setItems(data);
      } catch {
        setItems([]);
      }
    });
  };

  useEffect(() => {
    refresh();
  }, []);

  const openNew = () => {
    setMode({
      kind: "edit",
      slug: "",
      locale: "ru",
      isNew: true,
      body: TEMPLATE_BODY,
      meta: {
        title: "",
        slug: "",
        publishedAt: new Date().toISOString().slice(0, 10),
        lead: "",
      },
    });
  };

  const openEdit = (slug: string, locale: Locale) => {
    startTransition(async () => {
      const data = await adminReadBlog(slug, locale);
      if (data) {
        setMode({
          kind: "edit",
          slug,
          locale,
          isNew: false,
          meta: data.meta,
          body: data.body,
        });
      } else {
        setMode({
          kind: "edit",
          slug,
          locale,
          isNew: true,
          body: TEMPLATE_BODY,
          meta: { title: "", slug, publishedAt: new Date().toISOString().slice(0, 10), lead: "" },
        });
      }
    });
  };

  if (mode.kind === "edit") {
    return (
      <PostEditor
        title={mode.isNew ? "Новый пост" : `Редактировать: ${mode.meta.title || mode.slug}`}
        fields={FIELDS}
        initialMeta={mode.meta as unknown as EditorValues}
        initialBody={mode.body}
        initialSlug={mode.slug}
        initialLocale={mode.locale}
        locked={!mode.isNew}
        onSave={async ({ slug, locale, meta, body }) => {
          const res = await adminSaveBlog({
            slug,
            locale,
            meta: meta as unknown as BlogMeta,
            body,
          });
          if (res.ok) {
            refresh();
            setMode({ kind: "list" });
          }
          return res;
        }}
        onDelete={
          mode.isNew
            ? undefined
            : async () => {
                await adminDeleteBlog(mode.slug);
                refresh();
                setMode({ kind: "list" });
              }
        }
        onCancel={() => setMode({ kind: "list" })}
      />
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl">Блог</h2>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-ink)] bg-[var(--color-accent-warm)] px-3 py-1.5 text-xs font-medium text-ink shadow-sticker transition hover:-translate-y-0.5"
        >
          <Plus size={12} />
          новый пост
        </button>
      </div>

      {items === null ? (
        <p className="text-sm text-ink-soft">Загружаю…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-ink-soft">Постов пока нет.</p>
      ) : (
        <ul className="divide-y divide-[var(--color-rule)]">
          {items.map((it) => (
            <li
              key={it.slug}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg leading-tight">{it.title}</p>
                <p className="font-mono text-[11px] text-ink-soft">
                  {it.publishedAt} · {it.slug} ·{" "}
                  <LangFlag has={it.hasRu} label="ru" />{" "}
                  <LangFlag has={it.hasEn} label="en" />
                </p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => openEdit(it.slug, "ru")}
                  className="rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 py-1 font-mono text-[11px] uppercase transition hover:text-ink disabled:opacity-50"
                >
                  ru
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => openEdit(it.slug, "en")}
                  className="rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 py-1 font-mono text-[11px] uppercase transition hover:text-ink disabled:opacity-50"
                >
                  en
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LangFlag({ has, label }: { has: boolean; label: string }) {
  return (
    <span className={has ? "text-ink" : "text-ink-soft/50 line-through"}>
      {label}
    </span>
  );
}

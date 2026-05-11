"use client";

import { useEffect, useState, useTransition } from "react";
import { Plus } from "lucide-react";
import {
  adminDeletePet,
  adminListPet,
  adminReadPet,
  adminSavePet,
} from "@/app/admin-actions";
import type { AdminListItem, Locale } from "@/lib/admin-content";
import type { PetMeta } from "@/lib/content-types";
import { PostEditor, type EditorValues, type Field } from "./post-editor";

const FIELDS: Field[] = [
  { name: "title", label: "title", type: "text", required: true },
  { name: "repo", label: "repo (owner/name)", type: "text" },
  { name: "demoUrl", label: "demoUrl", type: "text" },
  { name: "stack", label: "stack (csv)", type: "tags", placeholder: "TypeScript, React" },
  { name: "lead", label: "lead", type: "textarea-frontmatter", rows: 2 },
  { name: "featured", label: "featured", type: "checkbox" },
  { name: "hidden", label: "hidden", type: "checkbox" },
];

const TEMPLATE_BODY = `# Заголовок\n\n...\n`;

type Mode =
  | { kind: "list" }
  | {
      kind: "edit";
      slug: string;
      locale: Locale;
      meta: PetMeta;
      body: string;
      isNew: boolean;
    };

export function PetTab() {
  const [items, setItems] = useState<AdminListItem[] | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [pending, startTransition] = useTransition();

  const refresh = () => {
    startTransition(async () => {
      try {
        setItems(await adminListPet());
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
        stack: [],
      },
    });
  };

  const openEdit = (slug: string, locale: Locale) => {
    startTransition(async () => {
      const data = await adminReadPet(slug, locale);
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
          meta: { title: "", slug, stack: [] },
        });
      }
    });
  };

  if (mode.kind === "edit") {
    return (
      <PostEditor
        title={mode.isNew ? "Новый pet-проект" : `Редактировать: ${mode.meta.title || mode.slug}`}
        fields={FIELDS}
        initialMeta={mode.meta as unknown as EditorValues}
        initialBody={mode.body}
        initialSlug={mode.slug}
        initialLocale={mode.locale}
        locked={!mode.isNew}
        hint="Сохранение проставит overrideContent=true — sync:pets перестанет перезатирать этот проект."
        onSave={async ({ slug, locale, meta, body }) => {
          const res = await adminSavePet({
            slug,
            locale,
            meta: meta as unknown as PetMeta,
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
                await adminDeletePet(mode.slug);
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
        <h2 className="font-display text-2xl">AI Pets</h2>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-ink)] bg-[var(--color-accent-warm)] px-3 py-1.5 text-xs font-medium text-ink shadow-sticker"
        >
          <Plus size={12} />
          новый pet
        </button>
      </div>

      {items === null ? (
        <p className="text-sm text-ink-soft">Загружаю…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-ink-soft">Пусто. Запустите <code>pnpm sync:pets</code> или создайте вручную.</p>
      ) : (
        <ul className="divide-y divide-[var(--color-rule)]">
          {items.map((it) => (
            <li
              key={it.slug}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg leading-tight">{it.title}</p>
                <p className="font-mono text-[11px] text-ink-soft">{it.slug}</p>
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

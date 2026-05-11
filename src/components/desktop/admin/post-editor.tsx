"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, ImagePlus, Save, Trash2 } from "lucide-react";
import { adminUploadImage } from "@/app/admin-actions";
import type { Locale } from "@/lib/admin-content";

export type Field =
  | { name: string; label: string; type: "text"; required?: boolean; placeholder?: string }
  | { name: string; label: string; type: "number"; required?: boolean }
  | { name: string; label: string; type: "date"; required?: boolean }
  | { name: string; label: string; type: "select"; options: string[]; required?: boolean }
  | { name: string; label: string; type: "tags"; placeholder?: string }
  | { name: string; label: string; type: "checkbox" }
  | { name: string; label: string; type: "textarea-frontmatter"; rows?: number; required?: boolean };

export type EditorValues = Record<string, unknown>;

type PostEditorProps = {
  title: string;
  fields: Field[];
  initialMeta: EditorValues;
  initialBody: string;
  initialSlug: string;
  initialLocale: Locale;
  /** When true, slug + locale are locked (editing existing). */
  locked?: boolean;
  /** Optional hint text shown below the title bar (e.g. for pet-override behavior). */
  hint?: string;
  onSave: (args: {
    slug: string;
    locale: Locale;
    meta: EditorValues;
    body: string;
  }) => Promise<{ ok: true } | { ok: false; error?: string }>;
  onDelete?: () => Promise<void>;
  onCancel: () => void;
};

export function PostEditor({
  title,
  fields,
  initialMeta,
  initialBody,
  initialSlug,
  initialLocale,
  locked,
  hint,
  onSave,
  onDelete,
  onCancel,
}: PostEditorProps) {
  const [slug, setSlug] = useState(initialSlug);
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [meta, setMeta] = useState<EditorValues>(initialMeta);
  const [body, setBody] = useState(initialBody);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setMeta(initialMeta);
    setBody(initialBody);
    setSlug(initialSlug);
    setLocale(initialLocale);
  }, [initialMeta, initialBody, initialSlug, initialLocale]);

  const setField = (name: string, value: unknown) =>
    setMeta((m) => ({ ...m, [name]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!slug) {
      setError("Slug обязателен");
      return;
    }
    // Sync slug into the frontmatter for collections that store it (blog/portfolio do)
    const finalMeta: EditorValues = { ...meta, slug };
    startTransition(async () => {
      const res = await onSave({ slug, locale, meta: finalMeta, body });
      if (!res.ok) setError(res.error ?? "Не сохранилось");
    });
  };

  const remove = () => {
    if (!onDelete) return;
    if (!window.confirm("Удалить запись (RU + EN)?")) return;
    startTransition(async () => {
      await onDelete();
    });
  };

  return (
    <form onSubmit={submit} className="flex h-full flex-col">
      <header className="mb-3 flex items-center gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-soft transition hover:text-ink"
        >
          <ArrowLeft size={12} />
          к списку
        </button>
        <h2 className="font-display text-2xl">{title}</h2>
        <div className="ml-auto flex items-center gap-2">
          {onDelete ? (
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d83a3a] bg-[color-mix(in_oklab,#d83a3a_10%,transparent)] px-3 py-1.5 text-xs text-[#d83a3a] transition hover:bg-[color-mix(in_oklab,#d83a3a_18%,transparent)] disabled:opacity-50"
            >
              <Trash2 size={12} />
              удалить
            </button>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-ink)] bg-[var(--color-accent-warm)] px-3 py-1.5 text-xs font-medium text-ink shadow-sticker disabled:opacity-60"
          >
            <Save size={12} />
            {pending ? "сохраняю…" : "сохранить"}
          </button>
        </div>
      </header>

      {hint ? (
        <p className="mb-3 rounded-md border border-[var(--color-window-border)] bg-[color-mix(in_oklab,var(--color-accent-yellow)_18%,transparent)] px-3 py-2 text-[12px] text-ink-soft">
          {hint}
        </p>
      ) : null}

      {/* Slug + locale */}
      <div className="mb-3 grid gap-2 @md:grid-cols-[1fr_auto]">
        <Labelled label="slug">
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            disabled={locked}
            className="w-full rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 py-1.5 font-mono text-sm outline-none focus:border-[var(--color-accent-warm)] disabled:opacity-60"
          />
        </Labelled>
        <Labelled label="lang">
          <div className="flex gap-1 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] p-1">
            {(["ru", "en"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLocale(l)}
                className={`rounded px-2 py-0.5 font-mono text-[11px] uppercase ${
                  locale === l
                    ? "bg-[var(--color-ink)] text-[var(--color-paper)]"
                    : "text-ink-soft"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </Labelled>
      </div>

      {/* Frontmatter fields */}
      <div className="mb-3 grid gap-2 @md:grid-cols-2">
        {fields.map((f) => (
          <Labelled key={f.name} label={f.label} fullSpan={f.type === "textarea-frontmatter"}>
            {renderField(f, meta[f.name], (v) => setField(f.name, v))}
          </Labelled>
        ))}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col">
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="font-mono text-[10px] uppercase tracking-wider text-ink-soft">
            body — markdown / mdx
          </p>
          <UploadImageButton
            onInsert={(url) => {
              const ta = bodyRef.current;
              const insert = `![](${url})`;
              if (!ta) {
                setBody((b) => `${b}\n\n${insert}\n`);
                return;
              }
              const start = ta.selectionStart;
              const end = ta.selectionEnd;
              const next = body.slice(0, start) + insert + body.slice(end);
              setBody(next);
              // Move caret after insert
              requestAnimationFrame(() => {
                ta.focus();
                const pos = start + insert.length;
                ta.setSelectionRange(pos, pos);
              });
            }}
          />
        </div>
        <textarea
          ref={bodyRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          spellCheck={false}
          className="flex-1 min-h-[220px] resize-none rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] p-3 font-mono text-[13px] leading-[1.55] outline-none focus:border-[var(--color-accent-warm)]"
        />
      </div>

      {error ? (
        <p className="mt-2 rounded-md border border-[#d83a3a] bg-[color-mix(in_oklab,#d83a3a_10%,transparent)] px-3 py-2 text-xs text-[#d83a3a]">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function UploadImageButton({ onInsert }: { onInsert: (url: string) => void }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onPick = (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    setError(null);
    startTransition(async () => {
      const res = await adminUploadImage(fd);
      if (res.ok) {
        onInsert(res.url);
      } else {
        setError(res.error);
      }
    });
  };

  return (
    <div className="flex items-center gap-2">
      {error ? (
        <span className="font-mono text-[10px] text-[#d83a3a]">{error}</span>
      ) : null}
      <button
        type="button"
        disabled={pending}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-ink-soft transition hover:text-ink disabled:opacity-50"
      >
        <ImagePlus size={11} />
        {pending ? "загрузка…" : "вставить картинку"}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function Labelled({
  label,
  children,
  fullSpan,
}: {
  label: string;
  children: React.ReactNode;
  fullSpan?: boolean;
}) {
  return (
    <label className={`flex flex-col gap-0.5 ${fullSpan ? "@md:col-span-2" : ""}`}>
      <span className="font-mono text-[10px] uppercase tracking-wider text-ink-soft">
        {label}
      </span>
      {children}
    </label>
  );
}

function renderField(f: Field, value: unknown, set: (v: unknown) => void) {
  const baseInput =
    "w-full rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 py-1.5 text-sm outline-none focus:border-[var(--color-accent-warm)]";

  switch (f.type) {
    case "text":
      return (
        <input
          type="text"
          value={(value as string) ?? ""}
          onChange={(e) => set(e.target.value)}
          placeholder={f.placeholder}
          required={f.required}
          className={baseInput}
        />
      );
    case "number":
      return (
        <input
          type="number"
          value={(value as number | undefined) ?? ""}
          onChange={(e) => set(e.target.value === "" ? undefined : Number(e.target.value))}
          required={f.required}
          className={baseInput}
        />
      );
    case "date":
      return (
        <input
          type="date"
          value={typeof value === "string" ? value.slice(0, 10) : ""}
          onChange={(e) => set(e.target.value)}
          required={f.required}
          className={baseInput}
        />
      );
    case "select":
      return (
        <select
          value={(value as string) ?? ""}
          onChange={(e) => set(e.target.value)}
          required={f.required}
          className={baseInput}
        >
          <option value="">—</option>
          {f.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    case "tags": {
      const arr = Array.isArray(value) ? (value as string[]) : [];
      return (
        <input
          type="text"
          value={arr.join(", ")}
          onChange={(e) =>
            set(
              e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            )
          }
          placeholder={f.placeholder ?? "tag1, tag2, tag3"}
          className={baseInput}
        />
      );
    }
    case "checkbox":
      return (
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => set(e.target.checked)}
          className="h-4 w-4 accent-[var(--color-accent-warm)]"
        />
      );
    case "textarea-frontmatter":
      return (
        <textarea
          value={(value as string) ?? ""}
          onChange={(e) => set(e.target.value)}
          rows={f.rows ?? 2}
          required={f.required}
          className={`${baseInput} resize-y`}
        />
      );
  }
}

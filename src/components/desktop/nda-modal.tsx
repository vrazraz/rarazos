"use client";

import { useEffect, useState, useTransition } from "react";
import { Lock, X } from "lucide-react";
import { unlockNdaAction } from "@/app/nda-actions";

type NdaModalProps = {
  open: boolean;
  onClose: () => void;
  caseTitle?: string;
};

export function NdaModal({ open, onClose, caseTitle }: NdaModalProps) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    setCode("");
    setError(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await unlockNdaAction(code);
      if (!res.ok) setError(res.error);
      else onClose();
    });
  };

  return (
    <div
      className="fixed inset-0 z-[10000] grid place-items-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        className="w-[min(360px,90vw)] rounded-[var(--radius-window)] border border-[var(--color-window-border)] bg-window p-5 shadow-window"
      >
        <div className="mb-3 flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--color-window-border)] bg-[var(--color-paper-2)]">
            <Lock size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl leading-tight">Под NDA</p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-ink-soft">
              {caseTitle ?? "Закрытый кейс"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="text-ink-soft hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>

        <p className="mb-3 text-xs text-ink-soft">
          Введите код доступа. Один код открывает все NDA-кейсы на этом устройстве на 7 дней.
        </p>

        <input
          autoFocus
          type="password"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="••••"
          autoComplete="off"
          className="w-full rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-3 py-2 text-center font-mono tracking-widest outline-none focus:border-[var(--color-accent-warm)]"
        />

        {error ? (
          <p className="mt-2 rounded-md border border-[#d83a3a] bg-[color-mix(in_oklab,#d83a3a_10%,transparent)] px-3 py-2 text-xs text-[#d83a3a]">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending || !code}
          className="mt-3 w-full rounded-md border border-[var(--color-ink)] bg-[var(--color-accent-warm)] px-3 py-2 text-sm font-medium text-ink shadow-sticker transition hover:-translate-y-0.5 disabled:opacity-60"
        >
          {pending ? "Проверяю…" : "Открыть"}
        </button>

        <p className="mt-3 text-center text-[10px] text-ink-soft">
          Это «мягкий» барьер — не реальная защита.
        </p>
      </form>
    </div>
  );
}

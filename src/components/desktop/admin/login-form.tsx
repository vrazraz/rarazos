"use client";

import { useState, useTransition } from "react";
import { Lock } from "lucide-react";
import { loginAction } from "@/app/admin-actions";

export function LoginForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await loginAction(password);
      if (!res.ok) setError(res.error);
      // On ok: revalidatePath in the action triggers a re-fetch and the
      // server now returns adminAuthed=true → AdminContentView re-renders
      // with the panel.
    });
  };

  return (
    <article className="grid h-full place-items-center text-center">
      <form onSubmit={submit} className="w-full max-w-xs space-y-3">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-window-border)] bg-[var(--color-paper-2)]">
          <Lock size={20} />
        </span>
        <div>
          <h1 className="font-display text-2xl">Админка</h1>
          <p className="mt-1 text-xs text-ink-soft">
            Введите пароль из <code>ADMIN_PASSWORD</code>
          </p>
        </div>

        <input
          type="password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          autoComplete="current-password"
          className="w-full rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-3 py-2 text-center font-mono text-sm outline-none focus:border-[var(--color-accent-warm)]"
        />

        <button
          type="submit"
          disabled={pending || !password}
          className="w-full rounded-md border border-[var(--color-ink)] bg-[var(--color-accent-warm)] px-3 py-2 text-sm font-medium text-ink shadow-sticker transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Проверяю…" : "Войти"}
        </button>

        {error ? (
          <p className="rounded-md border border-[#d83a3a] bg-[color-mix(in_oklab,#d83a3a_10%,transparent)] px-3 py-2 text-xs text-[#d83a3a]">
            {error}
          </p>
        ) : null}
      </form>
    </article>
  );
}

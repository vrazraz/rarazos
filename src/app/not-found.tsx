import Link from "next/link";

export default function GlobalNotFound() {
  return (
    <html lang="ru">
      <body className="grid min-h-dvh place-items-center bg-paper text-ink">
        <div className="text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-ink-soft">
            404
          </p>
          <h1 className="mt-2 font-display text-6xl">Страница не найдена</h1>
          <p className="mt-3 text-ink-soft">Page not found.</p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-[var(--radius-sticker)] border border-[var(--color-ink)] bg-[var(--color-accent-warm)] px-5 py-2.5 text-sm font-medium shadow-sticker"
          >
            На главную / Home
          </Link>
        </div>
      </body>
    </html>
  );
}

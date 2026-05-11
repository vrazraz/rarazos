"use client";

import { useEffect, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/routing";
import type { Locale } from "@/i18n/config";
import type { IconId } from "./types";

type MenuBarProps = {
  /** Title of the focused window — shown as the "active app" name */
  activeAppKey: IconId | null;
};

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000 * 30);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function MenuBar({ activeAppKey }: MenuBarProps) {
  const t = useTranslations("desktop.icons");
  const tSite = useTranslations("site");
  const now = useClock();

  const time = now
    ? now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : "--:--";

  return (
    <div className="relative z-[1000] flex h-7 items-center gap-4 border-b border-[var(--color-window-border)] bg-[color-mix(in_oklab,var(--color-window-bar)_85%,transparent)] px-3 text-[12px] text-ink backdrop-blur-md">
      <span className="font-display text-base leading-none">
        razraz<span className="text-accent-warm">OS</span>
      </span>
      <span className="hidden font-medium md:inline-block">
        {activeAppKey ? t(activeAppKey) : tSite("name")}
      </span>
      <span className="hidden text-ink-soft md:inline-block">Файл</span>
      <span className="hidden text-ink-soft md:inline-block">Правка</span>
      <span className="hidden text-ink-soft md:inline-block">Вид</span>
      <div className="ml-auto flex items-center gap-3">
        <MiniLanguageToggle />
        <MiniThemeToggle />
        <span className="font-mono tabular-nums text-ink-soft">{time}</span>
      </div>
    </div>
  );
}

function MiniThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label="Toggle theme"
      className="inline-flex h-5 w-5 items-center justify-center rounded-full text-ink-soft transition hover:bg-[var(--color-paper-2)] hover:text-ink"
    >
      {isDark ? <Sun size={12} /> : <Moon size={12} />}
    </button>
  );
}

function MiniLanguageToggle() {
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const next = locale === "ru" ? "en" : "ru";
  return (
    <button
      type="button"
      onClick={() =>
        startTransition(() => router.replace(pathname, { locale: next }))
      }
      disabled={pending}
      aria-label="Toggle language"
      className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full px-1 font-mono text-[10px] uppercase tracking-wider text-ink-soft transition hover:bg-[var(--color-paper-2)] hover:text-ink disabled:opacity-50"
    >
      {locale === "ru" ? "EN" : "RU"}
    </button>
  );
}

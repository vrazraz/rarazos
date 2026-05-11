"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const t = useTranslations("nav");

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={t("toggleTheme")}
      className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sticker)] border border-[var(--color-window-border)] bg-[var(--color-paper-2)] transition hover:-translate-y-0.5 hover:shadow-sticker"
    >
      {isDark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

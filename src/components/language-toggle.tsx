"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/routing";
import { type Locale, locales } from "@/i18n/config";
import { useTransition } from "react";

export function LanguageToggle() {
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const t = useTranslations("nav");

  const next = locale === "ru" ? "en" : "ru";

  const switchTo = () => {
    startTransition(() => {
      router.replace(pathname, { locale: next });
    });
  };

  return (
    <button
      type="button"
      onClick={switchTo}
      aria-label={t("toggleLanguage")}
      disabled={pending}
      className="inline-flex h-9 min-w-[2.75rem] items-center justify-center rounded-[var(--radius-sticker)] border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 font-mono text-xs uppercase tracking-wider transition hover:-translate-y-0.5 hover:shadow-sticker disabled:opacity-60"
    >
      <span aria-hidden="true">{locale === "ru" ? "EN" : "RU"}</span>
    </button>
  );
}

export const supportedLocales = locales;

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { setRequestLocale, getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { fontBody, fontDisplay, fontMono } from "@/lib/fonts";
import { Providers } from "@/components/providers";
import {
  SITE_DESCRIPTION_EN,
  SITE_DESCRIPTION_RU,
  SITE_LOCALES,
  SITE_NAME,
  SITE_URL,
} from "@/lib/site";
import "../globals.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isRu = locale === "ru";
  const description = isRu ? SITE_DESCRIPTION_RU : SITE_DESCRIPTION_EN;
  const title = isRu ? `${SITE_NAME} — Виталий` : `${SITE_NAME} — Vitaliy`;
  const url = `${SITE_URL}/${locale}`;

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: title,
      template: `%s · ${SITE_NAME}`,
    },
    description,
    applicationName: SITE_NAME,
    authors: [{ name: isRu ? "Виталий" : "Vitaliy" }],
    creator: isRu ? "Виталий" : "Vitaliy",
    alternates: {
      canonical: url,
      languages: Object.fromEntries(
        SITE_LOCALES.map((l) => [l, `${SITE_URL}/${l}`]),
      ),
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url,
      locale: isRu ? "ru_RU" : "en_US",
      alternateLocale: isRu ? ["en_US"] : ["ru_RU"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      creator: "@nafanyah",
    },
    robots: { index: true, follow: true },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!(routing.locales as readonly string[]).includes(locale)) notFound();

  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${fontBody.variable} ${fontDisplay.variable} ${fontMono.variable}`}
    >
      <body className="overflow-hidden">
        <Providers>
          <NextIntlClientProvider messages={messages}>
            {children}
          </NextIntlClientProvider>
        </Providers>
      </body>
    </html>
  );
}

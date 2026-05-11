import { setRequestLocale } from "next-intl/server";
import { Desktop } from "@/components/desktop/desktop";
import { loadSiteContent } from "@/lib/content";
import { isNdaUnlocked } from "@/lib/nda";
import { isAdminAuthed } from "@/lib/session";

// Page reads session cookies for admin auth → forces dynamic rendering.
export const dynamic = "force-dynamic";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [content, adminAuthed, ndaUnlocked] = await Promise.all([
    loadSiteContent(locale),
    isAdminAuthed(),
    isNdaUnlocked(),
  ]);
  return (
    <Desktop content={content} adminAuthed={adminAuthed} ndaUnlocked={ndaUnlocked} />
  );
}

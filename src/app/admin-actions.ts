"use server";

import { revalidatePath } from "next/cache";
import { getAdminSession, isAdminAuthed } from "@/lib/session";
import { adminAutoCommit } from "@/lib/admin-git";
import { saveUploadedImage } from "@/lib/admin-uploads";
import {
  type AdminFeedItem,
  type AdminListItem,
  type AdminPostData,
  type Locale,
  deleteMdxAll,
  deleteMdxLocale,
  listCollection,
  listFeed,
  readBlogPost,
  readPetProject,
  readPortfolioCase,
  setFeedHidden,
  setFeedSlug,
  writeMdx,
} from "@/lib/admin-content";
import type { BlogMeta, PetMeta, PortfolioMeta } from "@/lib/content-types";

/* -------------------------------------------------------------------------- */
/*  Rate-limited login                                                        */
/* -------------------------------------------------------------------------- */

const FAILED_ATTEMPTS = new Map<string, { count: number; firstAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const RATE_KEY = "global"; // single-user setup; per-IP would need a header

function isRateLimited(): boolean {
  const entry = FAILED_ATTEMPTS.get(RATE_KEY);
  if (!entry) return false;
  if (Date.now() - entry.firstAt > WINDOW_MS) {
    FAILED_ATTEMPTS.delete(RATE_KEY);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailedAttempt() {
  const entry = FAILED_ATTEMPTS.get(RATE_KEY) ?? { count: 0, firstAt: Date.now() };
  entry.count += 1;
  FAILED_ATTEMPTS.set(RATE_KEY, entry);
}

export type LoginResult = { ok: true } | { ok: false; error: string };

export async function loginAction(password: string): Promise<LoginResult> {
  if (isRateLimited()) {
    return { ok: false, error: "Слишком много попыток. Подождите 15 минут." };
  }
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    return {
      ok: false,
      error: "ADMIN_PASSWORD не задан в .env.local — нечего проверять.",
    };
  }
  if (typeof password !== "string" || password !== expected) {
    recordFailedAttempt();
    return { ok: false, error: "Неверный пароль." };
  }

  const session = await getAdminSession();
  session.authed = true;
  session.loggedInAt = Date.now();
  await session.save();
  FAILED_ATTEMPTS.delete(RATE_KEY);

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  const session = await getAdminSession();
  session.destroy();
  revalidatePath("/", "layout");
}

/* -------------------------------------------------------------------------- */
/*  CRUD — every action checks auth first                                     */
/* -------------------------------------------------------------------------- */

async function requireAuth() {
  if (!(await isAdminAuthed())) {
    throw new Error("Unauthorized");
  }
}

/* ----- Blog ----- */

export async function adminListBlog(): Promise<AdminListItem[]> {
  await requireAuth();
  return listCollection("blog");
}

export async function adminReadBlog(
  slug: string,
  locale: Locale,
): Promise<AdminPostData<BlogMeta> | null> {
  await requireAuth();
  return readBlogPost(slug, locale);
}

export async function adminSaveBlog(args: {
  slug: string;
  locale: Locale;
  meta: BlogMeta;
  body: string;
}): Promise<{ ok: true }> {
  await requireAuth();
  await writeMdx("blog", args.slug, args.locale, args.meta as unknown as Record<string, unknown>, args.body);
  await adminAutoCommit(`admin: save blog/${args.slug}.${args.locale}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminDeleteBlogLocale(args: {
  slug: string;
  locale: Locale;
}): Promise<{ ok: true }> {
  await requireAuth();
  await deleteMdxLocale("blog", args.slug, args.locale);
  await adminAutoCommit(`admin: delete blog/${args.slug}.${args.locale}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminDeleteBlog(slug: string): Promise<{ ok: true }> {
  await requireAuth();
  await deleteMdxAll("blog", slug);
  await adminAutoCommit(`admin: delete blog/${slug}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ----- Portfolio ----- */

export async function adminListPortfolio(): Promise<AdminListItem[]> {
  await requireAuth();
  return listCollection("portfolio");
}

export async function adminReadPortfolio(
  slug: string,
  locale: Locale,
): Promise<AdminPostData<PortfolioMeta> | null> {
  await requireAuth();
  return readPortfolioCase(slug, locale);
}

export async function adminSavePortfolio(args: {
  slug: string;
  locale: Locale;
  meta: PortfolioMeta;
  body: string;
}): Promise<{ ok: true }> {
  await requireAuth();
  await writeMdx("portfolio", args.slug, args.locale, args.meta as unknown as Record<string, unknown>, args.body);
  await adminAutoCommit(`admin: save portfolio/${args.slug}.${args.locale}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminDeletePortfolio(slug: string): Promise<{ ok: true }> {
  await requireAuth();
  await deleteMdxAll("portfolio", slug);
  await adminAutoCommit(`admin: delete portfolio/${slug}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ----- Pet ----- */

export async function adminListPet(): Promise<AdminListItem[]> {
  await requireAuth();
  return listCollection("pet");
}

export async function adminReadPet(
  slug: string,
  locale: Locale,
): Promise<AdminPostData<PetMeta> | null> {
  await requireAuth();
  return readPetProject(slug, locale);
}

export async function adminSavePet(args: {
  slug: string;
  locale: Locale;
  meta: PetMeta;
  body: string;
}): Promise<{ ok: true }> {
  await requireAuth();
  // Force overrideContent=true on every admin save so the next sync:pets
  // run won't clobber the manual edit.
  const meta = { ...args.meta, overrideContent: true };
  await writeMdx("pet", args.slug, args.locale, meta as unknown as Record<string, unknown>, args.body);
  await adminAutoCommit(`admin: save pet/${args.slug}.${args.locale}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminDeletePet(slug: string): Promise<{ ok: true }> {
  await requireAuth();
  await deleteMdxAll("pet", slug);
  await adminAutoCommit(`admin: delete pet/${slug}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ----- Feed ----- */

export async function adminListFeed(): Promise<AdminFeedItem[]> {
  await requireAuth();
  return listFeed();
}

export async function adminToggleFeedHidden(args: {
  fileName: string;
  hidden: boolean;
}): Promise<{ ok: true }> {
  await requireAuth();
  await setFeedHidden(args.fileName, args.hidden);
  await adminAutoCommit(`admin: feed ${args.hidden ? "hide" : "show"} ${args.fileName}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminSetFeedSlug(args: {
  fileName: string;
  slug: string;
}): Promise<{ ok: true }> {
  await requireAuth();
  await setFeedSlug(args.fileName, args.slug);
  await adminAutoCommit(`admin: feed slug ${args.fileName} → ${args.slug}`);
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ----- Image upload ----- */

export type UploadResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

export async function adminUploadImage(formData: FormData): Promise<UploadResult> {
  await requireAuth();
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "Файл не получен." };
  try {
    const { url } = await saveUploadedImage(file);
    await adminAutoCommit(`admin: upload ${url}`);
    revalidatePath("/", "layout");
    return { ok: true, url };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

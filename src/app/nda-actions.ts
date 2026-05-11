"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { NDA_COOKIE, NDA_TTL_DAYS, getNdaPasscode } from "@/lib/nda";

const ATTEMPTS = new Map<string, { count: number; firstAt: number }>();
const MAX = 5;
const WINDOW_MS = 15 * 60 * 1000;
const KEY = "global";

function blocked(): boolean {
  const e = ATTEMPTS.get(KEY);
  if (!e) return false;
  if (Date.now() - e.firstAt > WINDOW_MS) {
    ATTEMPTS.delete(KEY);
    return false;
  }
  return e.count >= MAX;
}

function fail() {
  const e = ATTEMPTS.get(KEY) ?? { count: 0, firstAt: Date.now() };
  e.count += 1;
  ATTEMPTS.set(KEY, e);
}

export type NdaResult = { ok: true } | { ok: false; error: string };

export async function unlockNdaAction(passcode: string): Promise<NdaResult> {
  if (blocked()) {
    return { ok: false, error: "Слишком много попыток. Подождите 15 минут." };
  }
  const expected = getNdaPasscode();
  if (passcode !== expected) {
    fail();
    return { ok: false, error: "Неверный код." };
  }
  const c = await cookies();
  c.set(NDA_COOKIE, expected, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * NDA_TTL_DAYS,
  });
  ATTEMPTS.delete(KEY);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function lockNdaAction(): Promise<void> {
  const c = await cookies();
  c.delete(NDA_COOKIE);
  revalidatePath("/", "layout");
}

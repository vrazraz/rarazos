import "server-only";

import { cookies } from "next/headers";

export const NDA_COOKIE = "razsite_nda";
export const NDA_TTL_DAYS = 7;

/** Returns the configured passcode (env > default 1234). */
export function getNdaPasscode(): string {
  return process.env.NDA_PASSCODE ?? "1234";
}

/**
 * Server-side check: is the current request authorized to see NDA content?
 * The cookie value is the passcode itself — soft barrier, not real security
 * (PRD §5.4 explicitly notes this). For real secrecy, don't publish the case.
 */
export async function isNdaUnlocked(): Promise<boolean> {
  const c = await cookies();
  const value = c.get(NDA_COOKIE)?.value;
  return Boolean(value && value === getNdaPasscode());
}

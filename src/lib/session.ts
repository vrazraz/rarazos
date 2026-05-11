import "server-only";

import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";

export type AdminSession = {
  authed?: boolean;
  loggedInAt?: number;
};

const DEV_FALLBACK_SECRET =
  "dev-only-please-set-SESSION_SECRET-in-production-32+chars";

const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET || DEV_FALLBACK_SECRET,
  cookieName: "razsite_admin",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  },
};

export async function getAdminSession() {
  return getIronSession<AdminSession>(await cookies(), sessionOptions);
}

export async function isAdminAuthed(): Promise<boolean> {
  const s = await getAdminSession();
  return Boolean(s.authed);
}

/**
 * The session cookie: `<userId>.<expiresAtSeconds>.<origin>.<hmac>`,
 * HMAC-SHA256 with SESSION_SECRET over everything before the hmac. The origin
 * says where the session started (`canvas` or `website`), signed with it so it
 * can't be changed by hand; a cookie from before it existed
 * (`<userId>.<expires>.<hmac>`) still verifies, as `canvas`. HttpOnly; in production Secure + SameSite=None so it survives
 * inside the Canvas iframe (D-020), Lax locally over http. It says only
 * *who* signed in — staff/admin status is re-read from the database on every
 * request, so removing someone from the allowlist takes effect immediately.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "dalaa_session";
export const SESSION_SECONDS = 12 * 60 * 60;

export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set (32+ characters)");
  }
  return secret;
}

/** Cross-site (iframe) cookies must be Secure, which local http can't be. */
export function sessionCookieOptions(production: boolean) {
  return {
    httpOnly: true,
    secure: production,
    sameSite: production ? ("none" as const) : ("lax" as const),
    path: "/",
    maxAge: SESSION_SECONDS,
  };
}

/** Where a session started: a Canvas launch, or a sign-in on the website (/sign-in). */
export type SessionOrigin = "canvas" | "website";
const ORIGINS: readonly string[] = ["canvas", "website"] satisfies SessionOrigin[];

export type Session = { readonly userId: string; readonly origin: SessionOrigin };

function mac(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function signSession(
  userId: string,
  origin: SessionOrigin,
  secret: string,
  nowSeconds: number,
): string {
  const payload = `${userId}.${nowSeconds + SESSION_SECONDS}.${origin}`;
  return `${payload}.${mac(payload, secret)}`;
}

/** Who and from where, or null if the cookie is forged, malformed, or expired. */
export function verifySession(
  token: string | undefined,
  secret: string,
  nowSeconds: number,
): Session | null {
  const parts = token?.split(".") ?? [];
  if (parts.length !== 3 && parts.length !== 4) return null;
  const given = parts.pop()!;
  const [userId, expires, origin = "canvas"] = parts;
  if (!ORIGINS.includes(origin)) return null;
  const expected = Buffer.from(mac(parts.join("."), secret));
  const actual = Buffer.from(given);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  if (!(Number(expires) > nowSeconds)) return null;
  return { userId, origin: origin as SessionOrigin };
}

import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { SESSION_SECONDS, sessionCookieOptions, signSession, verifySession } from "./session";

const secret = "s".repeat(32);
const now = 1_800_000_000;

describe("session cookie", () => {
  it("round-trips the user id until it expires", () => {
    const token = signSession("user-1", "website", secret, now);
    expect(verifySession(token, secret, now + 60)).toEqual({ userId: "user-1", origin: "website" });
    expect(verifySession(token, secret, now + SESSION_SECONDS)).toBeNull();
  });

  it("rejects a tampered user id, expiry, origin, or signature", () => {
    const [, expires, origin, sig] = signSession("user-1", "website", secret, now).split(".");
    expect(verifySession(`user-1.${expires}.${origin}.${sig}`, secret, now)).not.toBeNull();
    expect(verifySession(`user-2.${expires}.${origin}.${sig}`, secret, now)).toBeNull();
    expect(verifySession(`user-1.${Number(expires) + 9999}.${origin}.${sig}`, secret, now)).toBeNull();
    expect(verifySession(`user-1.${expires}.canvas.${sig}`, secret, now)).toBeNull();
    expect(verifySession(`user-1.${expires}.admin.${sig}`, secret, now)).toBeNull();
    // Dropping the origin doesn't turn it into an old cookie: the signature covered it.
    expect(verifySession(`user-1.${expires}.${sig}`, secret, now)).toBeNull();
    expect(verifySession(`user-1.${expires}.${origin}.x${sig.slice(1)}`, secret, now)).toBeNull();
  });

  it("each origin round-trips", () => {
    for (const origin of ["canvas", "website"] as const) {
      expect(verifySession(signSession("user-1", origin, secret, now), secret, now)?.origin).toBe(origin);
    }
  });

  it("a cookie from before origins existed still verifies, as canvas", () => {
    const payload = `user-1.${now + 600}`;
    const oldMac = createHmac("sha256", secret).update(payload).digest("base64url");
    expect(verifySession(`${payload}.${oldMac}`, secret, now)).toEqual({ userId: "user-1", origin: "canvas" });
    expect(verifySession(`${payload}.${oldMac}`, secret, now + 601)).toBeNull();
  });

  it("rejects a cookie signed with another secret, or garbage", () => {
    expect(verifySession(signSession("user-1", "website", "t".repeat(32), now), secret, now)).toBeNull();
    for (const bad of [undefined, "", "a.b", "a.b.c.d", "a.b.c.d.e", "user-1.NaN.sig"]) {
      expect(verifySession(bad, secret, now)).toBeNull();
    }
  });

  it("is SameSite=None + Secure in production (Canvas iframe), Lax locally", () => {
    expect(sessionCookieOptions(true)).toMatchObject({ httpOnly: true, secure: true, sameSite: "none" });
    expect(sessionCookieOptions(false)).toMatchObject({ httpOnly: true, secure: false, sameSite: "lax" });
  });
});

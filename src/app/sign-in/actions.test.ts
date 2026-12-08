import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE, signSession, verifySession } from "@/auth/session";
import type { Db } from "@/db/types";
import { testDb } from "@/test/db";

// The sign-in actions against the test database and a cookie jar; the
// password check (Supabase) is stubbed to accept.
const h = vi.hoisted(() => ({
  db: undefined as Db | undefined,
  userId: "",
  jar: new Map<string, { value: string; options: unknown }>(),
}));
vi.mock("@/db/client", () => ({ db: () => h.db }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => h.jar.get(name),
    set: (name: string, value: string, options: unknown) => h.jar.set(name, { value, options }),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("@/auth/password", () => ({ signInWithPassword: async () => ({ ok: true, userId: h.userId }) }));
vi.mock("@/auth/supabase", () => ({ supabasePasswords: {} }));

const SECRET = "s".repeat(40);
const now = () => Math.floor(Date.now() / 1000);
const session = () => verifySession(h.jar.get(SESSION_COOKIE)?.value, SECRET, now());

describe("signing in on the website (ralph T04)", () => {
  let actions: typeof import("./actions");

  beforeAll(async () => {
    const db = (h.db = await testDb());
    const [{ id: inst }] = await db.query<{ id: string }>("select id from institutions where slug = 'byu'");
    await db.query("insert into staff_allowlist (institution_id, external_id, is_admin) values ($1, 'natetest', true)", [inst]);
    [{ id: h.userId }] = await db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, 'natetest', 'Nate') returning id",
      [inst],
    );
    process.env.SESSION_SECRET = SECRET;
    vi.stubEnv("DEV_SIGN_IN", "1");
    vi.stubEnv("DEV_SIGN_IN_PASSWORD", "");
    actions = await import("./actions");
  });

  // Someone who opened DALAA from Canvas first: signing in replaces that session.
  beforeEach(() => {
    h.jar.clear();
    h.jar.set(SESSION_COOKIE, { value: signSession(h.userId, "canvas", SECRET, now()), options: {} });
  });

  it("a password sign-in starts a website session", async () => {
    const form = new FormData();
    form.set("email", "nate@example.edu");
    form.set("password", "x");
    // A super user lands in the superuser portal (ralph T05).
    await expect(actions.passwordSignIn(form)).rejects.toThrow("redirect /superuser");
    expect(session()).toEqual({ userId: h.userId, origin: "website" });
  });

  it("the test sign-in with a login ID starts a website session", async () => {
    const form = new FormData();
    form.set("netId", "natetest");
    await expect(actions.devSignIn(form)).rejects.toThrow("redirect /superuser");
    expect(session()).toEqual({ userId: h.userId, origin: "website" });
  });

  // A teacher has no portal, so the test sign-in stands in for a Canvas launch (ralph T05).
  it("the test sign-in for a plain teacher starts a Canvas session", async () => {
    const [{ id: inst }] = await h.db!.query<{ id: string }>("select id from institutions where slug = 'byu'");
    await h.db!.query("insert into staff_allowlist (institution_id, external_id) values ($1, 'teacher1') on conflict do nothing", [inst]);
    const form = new FormData();
    form.set("netId", "teacher1");
    form.set("name", "Teacher One");
    await expect(actions.devSignIn(form)).rejects.toThrow("redirect /");
    expect(session()?.origin).toBe("canvas");
  });

  it("signing out lands on the sign-in page", async () => {
    await expect(actions.signOut()).rejects.toThrow("redirect /sign-in");
    expect(session()).toBeNull();
  });
});

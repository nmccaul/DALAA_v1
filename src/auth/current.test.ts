import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db/types";
import { testDb } from "@/test/db";
import { SESSION_COOKIE, signSession } from "./session";

// The actor carries where the session started (ralph T04).
const h = vi.hoisted(() => ({
  db: undefined as Db | undefined,
  jar: new Map<string, { value: string; options: unknown }>(),
}));
vi.mock("@/db/client", () => ({ db: () => h.db }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => h.jar.get(name),
    set: (name: string, value: string, options: unknown) => h.jar.set(name, { value, options }),
  }),
  headers: async () => new Headers(),
}));

const SECRET = "s".repeat(40);
const now = () => Math.floor(Date.now() / 1000);

describe("the actor's session origin", () => {
  let userId: string;
  let current: typeof import("./current");

  beforeAll(async () => {
    const db = (h.db = await testDb());
    const [{ id: inst }] = await db.query<{ id: string }>("select id from institutions where slug = 'byu'");
    [{ id: userId }] = await db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, 'pat', 'Pat') returning id",
      [inst],
    );
    process.env.SESSION_SECRET = SECRET;
    current = await import("./current");
  });

  it("is the one the session was signed with", async () => {
    for (const origin of ["canvas", "website"] as const) {
      h.jar.set(SESSION_COOKIE, { value: signSession(userId, origin, SECRET, now()), options: {} });
      expect(await current.realActor()).toMatchObject({ userId, origin });
      expect(await current.currentActor()).toMatchObject({ userId, origin });
    }
  });

  it("startSession signs the origin in, and no cookie is no actor", async () => {
    h.jar.clear();
    expect(await current.realActor()).toBeNull();
    await current.startSession(userId, "website");
    expect(await current.realActor()).toMatchObject({ userId, origin: "website" });
  });
});

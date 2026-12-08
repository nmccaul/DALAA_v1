import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import postgres from "postgres";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, dropIfIdle, IDLE_RESET_MS, QueryTimeoutError, resetPoolStateForTests, withTimeout } from "./client";

const settle = (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));

/** Rejections nobody handled, while a test runs (on Vercel one ended the server, 2026-12-07). */
let unhandled: unknown[] = [];
const record = (reason: unknown) => unhandled.push(reason);
beforeEach(() => {
  unhandled = [];
  process.on("unhandledRejection", record);
});
afterEach(() => {
  process.off("unhandledRejection", record);
});

describe("query time limit (sign-in hung for 300 s, 2026-12-04 and 12-07)", () => {
  it("passes a query's answer through", async () => {
    expect(await withTimeout(Promise.resolve([1]), 50, () => {})).toEqual([1]);
  });

  it("gives up on a query that never answers, and drops the pool so the next one starts fresh", async () => {
    const reset = vi.fn();
    const never = new Promise<never>(() => {});
    await expect(withTimeout(never, 20, reset)).rejects.toBeInstanceOf(QueryTimeoutError);
    expect(reset).toHaveBeenCalledOnce();
  });

  it("passes a query's own error through without dropping the pool", async () => {
    const reset = vi.fn();
    await expect(withTimeout(Promise.reject(new Error("syntax")), 50, reset)).rejects.toThrow("syntax");
    expect(reset).not.toHaveBeenCalled();
  });

  it("a query that fails after the time limit is still handled", async () => {
    const late = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("canceling statement due to statement timeout")), 40));
    await expect(withTimeout(late, 10, () => {})).rejects.toBeInstanceOf(QueryTimeoutError);
    await settle(80);
    expect(unhandled).toEqual([]);
  });
});

describe("postgres.js, patched (patches/postgres+3.4.9.patch)", () => {
  it("dropping the pool while a connection is still opening leaves no unhandled rejection", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dalaa-pg-"));
    const pg = new PGlite();
    const server = new PGLiteSocketServer({ db: pg, path: join(dir, ".s.PGSQL.5432"), maxConnections: 10 });
    await server.start();
    try {
      // Each new connection first looks up array types without awaiting it; ending the pool
      // at different moments catches that lookup in flight (what resetPool does on a timeout).
      for (const wait of [0, 1, 2, 5, 10, 20]) {
        const sql = postgres({ host: dir, database: "postgres", username: "postgres", prepare: false, max: 1 });
        const query = withTimeout(sql.unsafe("select 1") as unknown as Promise<unknown>, 2_000, () => {}).catch(() => {});
        await settle(wait);
        await sql.end({ timeout: 0 }).catch(() => {});
        await query;
      }
      await settle();
      expect(unhandled).toEqual([]);
    } finally {
      await server.stop();
      await pg.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("an idle pool is replaced, not reused (Nathan, 2026-12-08: idle, then /admin/all timed out)", () => {
  let dir: string;
  let pg: PGlite;
  let server: PGLiteSocketServer;
  const savedUrl = process.env.DATABASE_URL;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), "dalaa-pg-"));
    pg = new PGlite();
    // postgres.js can't take a socket path from a URL, so this one listens on a local port.
    const port = 55_000 + Math.floor(Math.random() * 5_000);
    server = new PGLiteSocketServer({ db: pg, host: "127.0.0.1", port, maxConnections: 20 });
    await server.start();
    process.env.DATABASE_URL = `postgres://postgres@127.0.0.1:${port}/postgres`;
    resetPoolStateForTests();
  });
  afterEach(async () => {
    dropIfIdle(Date.now() + 10 * IDLE_RESET_MS);
    await settle();
    resetPoolStateForTests();
    if (savedUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = savedUrl;
    await server.stop();
    await pg.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("keeps a pool in use, and drops one that sat idle longer than IDLE_RESET_MS", async () => {
    expect(await db().query("select 1 as one")).toEqual([{ one: 1 }]);
    expect(dropIfIdle(Date.now() + 1_000)).toBe(false);
    expect(dropIfIdle(Date.now() + IDLE_RESET_MS + 1)).toBe(true);
    expect(dropIfIdle(Date.now() + IDLE_RESET_MS + 1)).toBe(false); // nothing left to drop
  });

  it("the next query after an idle pause opens a fresh pool, even through a Db kept from before", async () => {
    const kept = db();
    expect(await kept.query("select 1 as one")).toEqual([{ one: 1 }]);
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(Date.now() + IDLE_RESET_MS + 1_000); // the instance was frozen this long
      expect(await kept.query("select 2 as two")).toEqual([{ two: 2 }]);
      expect(dropIfIdle(Date.now() + 1_000)).toBe(false); // that query made the new pool active
    } finally {
      vi.useRealTimers();
    }
    await settle();
    expect(unhandled).toEqual([]);
  });

  it("never drops the pool while a query or transaction is running on it", async () => {
    const seen = await db().transaction(async (tx) => {
      const dropped = dropIfIdle(Date.now() + 10 * IDLE_RESET_MS);
      const [row] = await tx.query<{ ok: number }>("select 1 as ok");
      return { dropped, row };
    });
    expect(seen).toEqual({ dropped: false, row: { ok: 1 } });
  });
});

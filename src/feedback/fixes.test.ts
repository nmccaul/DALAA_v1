import { beforeEach, describe, expect, it } from "vitest";
import { testDb } from "@/test/db";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { claimReport, combineReports, findReport, getFix, listLine, openReports, readOnly, recordFix, resolveFixed, setPriority } from "./fixes";
import { getReport, resolveReport } from "./store";
import { listMyReports, standing } from "./mine";

let db: Db;
let userId: string;
let admin: Actor;
let n = 0;

async function report(kind = "bug", ageMinutes = 0, note = "The Send button did nothing."): Promise<string> {
  n += 1;
  const [{ id }] = await db.query<{ id: string }>(
    `insert into feedback_reports (user_id, client_key, kind, note, url, created_at)
     values ($1, $2, $3, $4, 'http://localhost:3000/courses/abc/students?x=1', now() - make_interval(mins => $5))
     returning id`,
    [userId, `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, kind, note, ageMinutes],
  );
  return id;
}

beforeEach(async () => {
  db = await testDb();
  const [{ id: inst }] = await db.query<{ id: string }>("select id from institutions");
  [{ id: userId }] = await db.query<{ id: string }>(
    "insert into users (institution_id, external_id, display_name) values ($1, 'boss', 'Boss') returning id",
    [inst],
  );
  admin = { userId, institutionId: inst, netId: "boss", displayName: "Boss", isStaff: true, isAdmin: true };
});

describe("openReports", () => {
  it("lists open reports the loop hasn't closed, bugs and confusing before ideas, oldest first", async () => {
    const idea = await report("idea", 90);
    const newBug = await report("bug", 5);
    const oldConfusing = await report("confusing", 60);
    const claimed = await report("bug", 30);
    const closed = await report("bug", 120);
    const resolved = await report("bug", 200);
    await claimReport(db, claimed);
    await recordFix(db, closed, { status: "cant_reproduce", note: "Send works on every page I tried." });
    await db.query("update feedback_reports set status = 'resolved', resolved_at = now() where id = $1", [resolved]);

    const rows = await openReports(db);
    expect(rows.map((r) => r.id)).toEqual([oldConfusing, claimed, newBug, idea]);
    expect(rows.find((r) => r.id === claimed)?.fixStatus).toBe("in_progress");

    // Priority goes first: an urgent idea beats every unset bug, and Can wait beats unset.
    await db.query("update feedback_reports set priority = 'p0' where id = $1", [idea]);
    await db.query("update feedback_reports set priority = 'p2' where id = $1", [newBug]);
    expect((await openReports(db)).map((r) => r.id)).toEqual([idea, newBug, oldConfusing, claimed]);
  });

  it("prints short id, priority, kind, age, path and the start of the note on one line", async () => {
    await report("bug", 150, `Line one\nline two ${"x".repeat(100)}`);
    const [row] = await openReports(db);
    const line = listLine(row);
    const [shortId, priority, kind, age, path, note] = line.split("\t");
    expect(shortId).toBe(row.id.slice(0, 8));
    expect([priority, kind, age, path]).toEqual(["-", "bug", "2h", "/courses/abc/students"]);
    expect(note).toHaveLength(80);
    expect(note.startsWith("Line one line two")).toBe(true);
  });
});

describe("setPriority", () => {
  it("sets a priority, clears it with none, and refuses anything else", async () => {
    const id = await report();
    const priority = async () => (await db.query<{ priority: string | null }>("select priority from feedback_reports where id = $1", [id]))[0].priority;
    expect(await setPriority(db, id, "p0")).toBe(true);
    expect(await priority()).toBe("p0");
    expect(await setPriority(db, id, "urgent")).toBe(false);
    expect(await priority()).toBe("p0");
    expect(await setPriority(db, id, "none")).toBe(true);
    expect(await priority()).toBeNull();
  });
});

describe("findReport", () => {
  it("finds a report by its first 8 characters and refuses what isn't an id", async () => {
    const id = await report();
    expect(await findReport(db, id.slice(0, 8).toUpperCase())).toEqual({ id });
    expect(await findReport(db, "abc")).toHaveProperty("problem");
    expect(await findReport(db, "'; drop table users; --")).toHaveProperty("problem");
    expect(await findReport(db, "ffffffff")).toEqual({ problem: "No report starts with ffffffff." });
  });
});

describe("claim, record and resolve", () => {
  it("lets one pass claim a report, and not a second one or a closed report", async () => {
    const id = await report();
    expect(await claimReport(db, id, "fix/feedback-abc")).toBe(true);
    expect(await claimReport(db, id)).toBe(false);
    expect(await getFix(db, id)).toMatchObject({ status: "in_progress", branch: "fix/feedback-abc" });

    const done = await report();
    await db.query("update feedback_reports set status = 'resolved', resolved_at = now() where id = $1", [done]);
    expect(await claimReport(db, done)).toBe(false);
  });

  it("records an outcome and keeps earlier fields a later record leaves out", async () => {
    const id = await report();
    await recordFix(db, id, { status: "in_progress", prUrl: "https://github.com/nmccaul/DALAA_v1/pull/200", branch: "fix/feedback-x" });
    expect(await recordFix(db, id, { status: "fixed", commit: "ABC1234" })).toEqual({ ok: true });
    expect(await getFix(db, id)).toEqual({
      status: "fixed",
      branch: "fix/feedback-x",
      prUrl: "https://github.com/nmccaul/DALAA_v1/pull/200",
      note: null,
      commit: "abc1234",
    });
  });

  it("refuses a bad status, commit or link, and a report that isn't there", async () => {
    const id = await report();
    expect(await recordFix(db, id, { status: "done" as never })).toMatchObject({ ok: false });
    expect(await recordFix(db, id, { status: "fixed", commit: "not-a-sha" })).toMatchObject({ ok: false });
    expect(await recordFix(db, id, { status: "fixed", prUrl: "javascript:alert(1)" })).toMatchObject({ ok: false });
    expect(await recordFix(db, "00000000-0000-4000-8000-000000000000", { status: "fixed" })).toEqual({ ok: false, problem: "No such report." });
    expect(await getFix(db, id)).toBeNull();
  });

  it("resolves the report with the merge SHA and marks the fix fixed, once", async () => {
    const id = await report();
    await claimReport(db, id);
    expect(await resolveFixed(db, id, "deadbee")).toEqual({ ok: true });
    expect(await resolveFixed(db, id, "cafef00")).toMatchObject({ ok: false });
    const detail = await getReport(db, admin, id);
    expect(detail).toMatchObject({ status: "resolved", fixedCommit: "deadbee", fix: { status: "fixed", commit: "deadbee" } });
    expect(await openReports(db)).toEqual([]);
  });

  it("refuses to resolve without a real SHA and changes nothing", async () => {
    const id = await report();
    expect(await resolveFixed(db, id, "main")).toMatchObject({ ok: false });
    expect((await getReport(db, admin, id))?.status).toBe("open");
    expect(await getFix(db, id)).toBeNull();
  });

  it("shows no fix on a report the loop hasn't touched", async () => {
    const id = await report();
    expect((await getReport(db, admin, id))?.fix).toBeNull();
  });
});

describe("combineReports", () => {
  it("keeps one report for both: the other leaves the list, says so to its sender, and is resolved with it", async () => {
    const keep = await report("idea", 60);
    const other = await report("idea", 30, "Same idea, different words.");
    expect(await combineReports(db, keep, other)).toEqual({ ok: true });

    const rows = await openReports(db);
    expect(rows.map((r) => r.id)).toEqual([keep]);
    expect(rows[0].combined).toBe(1);
    expect(listLine(rows[0])).toContain("[+1 similar]");
    expect(await getReport(db, admin, keep)).toMatchObject({ combinedInto: null, combinedHere: [other] });
    expect(await getReport(db, admin, other)).toMatchObject({ combinedInto: keep, combinedHere: [] });
    const mine = await listMyReports(db, admin);
    expect(standing(mine.find((r) => r.id === other)!).label).toBe("Tracked with a similar report");

    expect(await resolveFixed(db, keep, "deadbee")).toEqual({ ok: true });
    expect(await getReport(db, admin, other)).toMatchObject({ status: "resolved", fixedCommit: "deadbee", fix: { status: "fixed" } });
  });

  it("resolves combined reports with the admin's Mark resolved too", async () => {
    const keep = await report();
    const other = await report();
    await combineReports(db, keep, other);
    expect(await resolveReport(db, admin, keep, null)).toBe(true);
    expect((await getReport(db, admin, other))?.status).toBe("resolved");
  });

  it("moves reports already combined into the other, so a chain is one step", async () => {
    const [a, b, c] = [await report(), await report(), await report()];
    await combineReports(db, b, c);
    await combineReports(db, a, b);
    expect((await getReport(db, admin, a))?.combinedHere.sort()).toEqual([b, c].sort());
    expect((await getReport(db, admin, c))?.combinedInto).toBe(a);
  });

  it("refuses itself, a closed report, a missing one, and keeping one that's combined", async () => {
    const [a, b, c] = [await report(), await report(), await report()];
    expect(await combineReports(db, a, a)).toMatchObject({ ok: false });
    expect(await combineReports(db, a, "00000000-0000-4000-8000-000000000000")).toMatchObject({ ok: false });
    await combineReports(db, a, b);
    expect(await combineReports(db, b, c)).toMatchObject({ ok: false });
    await resolveFixed(db, c, "deadbee");
    expect(await combineReports(db, a, c)).toMatchObject({ ok: false, problem: "Both reports must be open." });
  });
});

describe("readOnly", () => {
  it("lets reads through and refuses any write", async () => {
    const id = await report();
    expect(await readOnly(db, openReports)).toHaveLength(1);
    await expect(readOnly(db, (tx) => claimReport(tx, id))).rejects.toThrow(/read-only/);
    expect(await getFix(db, id)).toBeNull();
  });
});

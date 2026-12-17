import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { canvasClient } from "@/canvas/client";
import type { TeacherCanvas } from "@/canvas/connection";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { linkedCourse } from "@/test/course";
import { testDb } from "@/test/db";
import { fakeCanvasClient } from "@/test/fake-canvas/server";
import { draft } from "@/tools/study-chat/test-fixtures";
import { editActivity } from "./edit";

const practice = (): TeacherCanvas => ({ client: fakeCanvasClient() });
const failing = (status: number): TeacherCanvas => ({
  client: canvasClient({ baseUrl: "https://canvas.test", token: "t", fetch: async () => new Response("{}", { status }) }),
});
const due = new Date("2027-02-01T06:59:00Z");

describe("editActivity", () => {
  let db: Db;
  let prof: Actor;
  let course: string;

  /** A Study Chat whose rubric is 4 + 6 = 10 points, unless `settings` says otherwise. */
  const activity = async (over: { settings?: unknown; points?: number | null; link?: string } = {}) => {
    const [{ id }] = await db.query<{ id: string }>(
      `insert into activities (course_id, tool, title, settings, points, creation_key, created_by, lti_resource_link_id)
       values ($1, 'study-chat', 'Harbor Bikes', $2::text::jsonb, $3, $4, $5, $6) returning id`,
      [course, JSON.stringify(over.settings ?? draft()), over.points === undefined ? 10 : over.points, randomUUID(), prof.userId, over.link ?? null],
    );
    return id;
  };
  const stored = async (id: string) =>
    (
      await db.query<{ title: string; points: number | null; due_at: Date | null; settings: ReturnType<typeof draft> }>(
        "select title, points::float8 as points, due_at, settings from activities where id = $1",
        [id],
      )
    )[0];
  const criteria = async (id: string) => (await stored(id)).settings.rubric.criteria.map((c) => c.points);

  beforeEach(async () => {
    db = await testDb();
    const [{ id: inst }] = await db.query<{ id: string }>("select id from institutions");
    const [{ id: user }] = await db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, 'prof', 'prof') returning id",
      [inst],
    );
    prof = { userId: user, institutionId: inst, netId: "prof", displayName: "prof", isStaff: true, isAdmin: false };
    course = await linkedCourse(db, prof, 1101);
  });

  it("renames it, sets its due date, and scales its rubric to the new points in whole points", async () => {
    const id = await activity();
    expect(await editActivity(db, prof, null, id, { title: "  Harbor   Bikes, again ", dueAt: due, points: 15 })).toEqual({ ok: true });
    const row = await stored(id);
    expect([row.title, row.points, row.due_at]).toEqual(["Harbor Bikes, again", 15, due]);
    expect(await criteria(id)).toEqual([6, 9]);
    // The scenario's title is the activity's name in Study Chat, so a later save keeps it.
    expect(row.settings.scenarios[0].title).toBe("Harbor Bikes, again");
  });

  it("leaves the rubric alone when the points don't change, and clears a due date", async () => {
    const id = await activity();
    await editActivity(db, prof, null, id, { title: "Harbor Bikes", dueAt: due, points: 10 });
    expect(await editActivity(db, prof, null, id, { title: "Harbor Bikes", dueAt: null, points: null })).toEqual({ ok: true });
    expect(await criteria(id)).toEqual([4, 6]);
    expect((await stored(id)).due_at).toBeNull();
  });

  it("refuses points that would push a criterion past the rubric's limit, saving nothing", async () => {
    const id = await activity();
    // 4 + 6 scaled to 5000 is 2000 + 3000: past the 1000 a criterion can be worth.
    const refused = await editActivity(db, prof, null, id, { title: "Harbor Bikes", dueAt: null, points: 5000 });
    expect(refused.ok).toBe(false);
    expect(refused.ok ? "" : refused.reason).toMatch(/^Those points don't fit its rubric: /);
    expect([(await stored(id)).points, await criteria(id)]).toEqual([10, [4, 6]]);
  });

  it("refuses points below one per criterion, points with no criteria, and a blank or long name", async () => {
    const id = await activity();
    expect(await editActivity(db, prof, null, id, { title: "X", dueAt: null, points: 1 })).toEqual({
      ok: false,
      reason: "Points must be a whole number, at least 2: each rubric criterion needs 1.",
    });
    expect((await editActivity(db, prof, null, id, { title: "X", dueAt: null, points: 7.5 })).ok).toBe(false);
    expect((await editActivity(db, prof, null, id, { title: " ", dueAt: null, points: null })).ok).toBe(false);
    expect((await editActivity(db, prof, null, id, { title: "x".repeat(121), dueAt: null, points: null })).ok).toBe(false);
    const empty = await activity({ settings: { ...draft(), rubric: { ...draft().rubric, criteria: [] } }, points: null });
    expect(await editActivity(db, prof, null, empty, { title: "X", dueAt: null, points: 10 })).toEqual({
      ok: false,
      reason: "Add rubric criteria first: its points are theirs added up.",
    });
    expect(await criteria(id)).toEqual([4, 6]);
  });

  it("changes its Canvas assignment first, and nothing when Canvas refuses or isn't connected", async () => {
    const id = await activity();
    const made = await fakeCanvasClient().createAssignment(1101, {
      name: "Harbor Bikes",
      pointsPossible: 10,
      dueAt: null,
      lockAt: null,
      published: false,
      launchUrl: `https://dalaa.test/api/lti/launch?activity_id=${id}`,
    });
    await db.query("update activities set canvas_assignment_id = $2 where id = $1", [id, String(made.id)]);

    expect((await editActivity(db, prof, failing(400), id, { title: "New", dueAt: due, points: 20 })).ok).toBe(false);
    expect((await editActivity(db, prof, null, id, { title: "New", dueAt: due, points: 20 })).ok).toBe(false);
    expect([(await stored(id)).title, await criteria(id)]).toEqual(["Harbor Bikes", [4, 6]]);

    expect(await editActivity(db, prof, practice(), id, { title: "New", dueAt: due, points: 20 })).toEqual({ ok: true });
    const inCanvas = await fakeCanvasClient().updateAssignment(1101, made.id, {});
    expect([inCanvas.name, inCanvas.points_possible, inCanvas.due_at]).toEqual(["New", 20, due.toISOString()]);
    expect(await criteria(id)).toEqual([8, 12]);
  });

  it("renames one added from Canvas by hand, but leaves its due date and points to Canvas", async () => {
    const id = await activity({ link: "rl-1" });
    expect(await editActivity(db, prof, null, id, { title: "Renamed", dueAt: null, points: null })).toEqual({ ok: true });
    expect(await editActivity(db, prof, null, id, { title: "Renamed", dueAt: due, points: null })).toEqual({
      ok: false,
      reason: "It was added from Canvas, so change its due date and points in Canvas.",
    });
    expect((await editActivity(db, prof, null, id, { title: "Renamed", dueAt: null, points: 12 })).ok).toBe(false);
    expect((await stored(id)).title).toBe("Renamed");
  });
});

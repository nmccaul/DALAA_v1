import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { canvasClient } from "@/canvas/client";
import type { TeacherCanvas } from "@/canvas/connection";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { linkedCourse } from "@/test/course";
import { testDb } from "@/test/db";
import { PRACTICE_ASSIGNMENT_GROUPS } from "@/test/fake-canvas/data";
import { fakeCanvasClient } from "@/test/fake-canvas/server";
import { assignActivity } from "./assign";
import { moveActivity, STAYS_IN_CANVAS } from "./move";

const practice = (): TeacherCanvas => ({ client: fakeCanvasClient() });
const failing = (status: number): TeacherCanvas => ({
  client: canvasClient({ baseUrl: "https://canvas.test", token: "t", fetch: async () => new Response("{}", { status }) }),
});
const APP = "https://dalaa.test";
const [first, second] = PRACTICE_ASSIGNMENT_GROUPS.get(1101)!.map((g) => String(g.id));

describe("moveActivity", () => {
  let db: Db;
  let prof: Actor;
  let course: string;

  const activity = async (link: string | null = null) => {
    const [{ id }] = await db.query<{ id: string }>(
      `insert into activities (course_id, tool, title, settings, points, creation_key, created_by, lti_resource_link_id)
       values ($1, 'study-chat', 'Harbor Bikes', '{}', 10, $2, $3, $4) returning id`,
      [course, randomUUID(), prof.userId, link],
    );
    return id;
  };
  const stored = async (id: string) =>
    (
      await db.query<{ canvas_group_id: string | null; canvas_assignment_id: string | null; status: string }>(
        "select canvas_group_id, canvas_assignment_id, status from activities where id = $1",
        [id],
      )
    )[0];
  const groupInCanvas = async (assignmentId: string) =>
    (await fakeCanvasClient().updateAssignment(1101, Number(assignmentId), {})).assignment_group_id;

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

  it("puts one not in Canvas yet in a group without assigning it, and asks to assign it", async () => {
    const id = await activity();
    expect(await moveActivity(db, prof, null, id, second)).toEqual({ ok: true, assignNow: true });
    expect(await stored(id)).toEqual({ canvas_group_id: second, canvas_assignment_id: null, status: "draft" });
    expect(await moveActivity(db, prof, null, id, null)).toEqual({ ok: true, assignNow: false });
    expect((await stored(id)).canvas_group_id).toBeNull();
  });

  it("assigns into the group it was put in, then forgets it: Canvas says where it is", async () => {
    const id = await activity();
    await moveActivity(db, prof, null, id, second);
    const made = await assignActivity(db, prof, practice(), id, { dueAt: null }, APP);
    if (!made.ok) throw new Error(made.reason);
    expect(String(await groupInCanvas(made.canvasAssignmentId))).toBe(second);
    expect((await stored(id)).canvas_group_id).toBeNull();
  });

  it("moves one in Canvas to another group there, and never back out of Canvas", async () => {
    const id = await activity();
    const made = await assignActivity(db, prof, practice(), id, { dueAt: null, groupId: Number(first) }, APP);
    if (!made.ok) throw new Error(made.reason);
    expect(await moveActivity(db, prof, practice(), id, second)).toEqual({ ok: true, assignNow: false });
    expect(String(await groupInCanvas(made.canvasAssignmentId))).toBe(second);
    expect((await stored(id)).canvas_group_id).toBeNull();
    expect(await moveActivity(db, prof, practice(), id, null)).toEqual({ ok: false, reason: STAYS_IN_CANVAS });
  });

  it("changes nothing when Canvas refuses, isn't connected, or doesn't have the group", async () => {
    const id = await activity();
    const made = await assignActivity(db, prof, practice(), id, { dueAt: null, groupId: Number(first) }, APP);
    if (!made.ok) throw new Error(made.reason);
    for (const [canvas, group, reason] of [
      [null, second, /Connect Canvas first/],
      [failing(401), second, /Reconnect Canvas/],
      [failing(503), second, /Nothing was moved/],
      [practice(), "999", /didn't accept that group/],
    ] as const) {
      const r = await moveActivity(db, prof, canvas, id, group);
      expect(r.ok).toBe(false);
      expect(!r.ok && r.reason).toMatch(reason);
    }
    expect(String(await groupInCanvas(made.canvasAssignmentId))).toBe(first);
  });

  it("places one dragged in Canvas above the activity it was dropped on, or at the end, in Canvas's order", async () => {
    const assigned = async (group: string) => {
      const id = await activity();
      const made = await assignActivity(db, prof, practice(), id, { dueAt: null, groupId: Number(group) }, APP);
      if (!made.ok) throw new Error(made.reason);
      return { id, canvas: Number(made.canvasAssignmentId) };
    };
    const [a, b, c] = [await assigned(first), await assigned(first), await assigned(first)];
    const d = await assigned(second);
    // Canvas's order of these, wherever other tests' assignments sit.
    const order = async (group: string) =>
      (await fakeCanvasClient().assignmentGroupsWithAssignments(1101))
        .find((g) => String(g.id) === group)!
        .assignments!.map((x) => x.id)
        .filter((x) => [a, b, c, d].some((m) => m.canvas === x));
    const name = (ids: number[]) => ids.map((x) => [a, b, c, d].find((m) => m.canvas === x)!.id);

    expect(await moveActivity(db, prof, practice(), c.id, first, a.id)).toEqual({ ok: true, assignNow: false });
    expect(name(await order(first))).toEqual([c.id, a.id, b.id]);
    // Down: above the one after b, i.e. the end.
    await moveActivity(db, prof, practice(), c.id, first, null);
    expect(name(await order(first))).toEqual([a.id, b.id, c.id]);
    // Into another group, above d.
    await moveActivity(db, prof, practice(), a.id, second, d.id);
    expect(name(await order(first))).toEqual([b.id, c.id]);
    expect(name(await order(second))).toEqual([a.id, d.id]);
    expect(await moveActivity(db, prof, practice(), a.id, "424242", null)).toMatchObject({
      ok: false,
      reason: expect.stringMatching(/doesn't have that group/),
    });
  });

  it("dragging one not in Canvas within its own group changes nothing and doesn't ask to assign", async () => {
    const id = await activity();
    await moveActivity(db, prof, null, id, second);
    expect(await moveActivity(db, prof, null, id, second, null)).toEqual({ ok: true, assignNow: false });
    expect(await moveActivity(db, prof, null, id, first, null)).toEqual({ ok: true, assignNow: true });
    expect((await stored(id)).canvas_group_id).toBe(first);
  });

  it("leaves one added from Canvas by hand to Canvas, and refuses what isn't yours or isn't a group", async () => {
    const linked = await activity("link-1");
    expect(await moveActivity(db, prof, practice(), linked, second)).toMatchObject({ ok: false, reason: expect.stringMatching(/move it in Canvas/) });
    expect((await stored(linked)).canvas_group_id).toBeNull();
    const id = await activity();
    expect(await moveActivity(db, prof, null, id, "first")).toMatchObject({ ok: false });
    const other: Actor = { ...prof, userId: randomUUID() };
    expect(await moveActivity(db, other, null, id, second)).toMatchObject({ ok: false });
  });
});

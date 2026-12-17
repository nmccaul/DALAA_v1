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
import { setPublished } from "./publish";

const practice = (): TeacherCanvas => ({ client: fakeCanvasClient() });

/** A Canvas that answers every request with `status`. */
const failing = (status: number): TeacherCanvas => ({
  client: canvasClient({ baseUrl: "https://canvas.test", token: "t", fetch: async () => new Response("{}", { status }) }),
});

describe("setPublished", () => {
  let db: Db;
  let prof: Actor;
  let course: string;

  /** A ready Study Chat (complete settings and points) unless `over` says otherwise. */
  const activity = async (over: { points?: number | null; settings?: unknown; status?: string; link?: string } = {}) => {
    const [{ id }] = await db.query<{ id: string }>(
      `insert into activities (course_id, tool, title, settings, status, points, creation_key, created_by, lti_resource_link_id)
       values ($1, 'study-chat', 'Harbor Bikes', $2::text::jsonb, $3, $4, $5, $6, $7) returning id`,
      [
        course,
        JSON.stringify(over.settings ?? draft()),
        over.status ?? "draft",
        over.points === undefined ? 12 : over.points,
        randomUUID(),
        prof.userId,
        over.link ?? null,
      ],
    );
    return id;
  };
  const status = async (id: string) =>
    (await db.query<{ status: string }>("select status from activities where id = $1", [id]))[0].status;
  /** Gives the activity a Canvas assignment, unpublished, as Assign would. */
  const inCanvas = async (id: string) => {
    const made = await fakeCanvasClient().createAssignment(1101, {
      name: "Harbor Bikes",
      pointsPossible: 12,
      dueAt: null,
      lockAt: null,
      published: false,
      launchUrl: `https://dalaa.test/api/lti/launch?activity_id=${id}`,
    });
    await db.query("update activities set canvas_assignment_id = $2 where id = $1", [id, String(made.id)]);
    return made.id;
  };
  const canvasPublished = async (assignmentId: number) =>
    (await fakeCanvasClient().updateAssignment(1101, assignmentId, {})).published;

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

  it("publishes and unpublishes one that isn't in Canvas, and doing it twice changes nothing", async () => {
    const id = await activity();
    expect(await setPublished(db, prof, null, id, true)).toEqual({ ok: true });
    expect(await setPublished(db, prof, null, id, true)).toEqual({ ok: true });
    expect(await status(id)).toBe("published");
    expect(await setPublished(db, prof, null, id, false)).toEqual({ ok: true });
    expect(await status(id)).toBe("draft");
  });

  it("publishes only a ready activity: complete settings and points", async () => {
    const noPoints = await activity({ points: null });
    expect(await setPublished(db, prof, null, noPoints, true)).toEqual({
      ok: false,
      reason: "Finish setting it up before you publish: Give it points.",
    });
    const noGoal = await activity({ settings: { ...draft(), goal: undefined } });
    const result = await setPublished(db, prof, null, noGoal, true);
    expect(result.ok).toBe(false);
    expect(await status(noPoints)).toBe("draft");
    expect(await status(noGoal)).toBe("draft");
  });

  it("switches its Canvas assignment too, and only after Canvas confirms", async () => {
    const id = await activity();
    const assignment = await inCanvas(id);
    expect(await setPublished(db, prof, practice(), id, true)).toEqual({ ok: true });
    expect([await status(id), await canvasPublished(assignment)]).toEqual(["published", true]);
    expect(await setPublished(db, prof, practice(), id, false)).toEqual({ ok: true });
    expect([await status(id), await canvasPublished(assignment)]).toEqual(["draft", false]);
  });

  it("changes nothing when Canvas refuses, can't be reached, or isn't connected", async () => {
    const id = await activity({ status: "published" });
    await inCanvas(id);
    expect(await setPublished(db, prof, failing(400), id, false)).toEqual({
      ok: false,
      reason: "Canvas won't unpublish it, usually because students have already submitted. Nothing was changed.",
    });
    expect((await setPublished(db, prof, failing(503), id, false)).ok).toBe(false);
    expect((await setPublished(db, prof, failing(403), id, false)).ok).toBe(false);
    expect((await setPublished(db, prof, null, id, false)).ok).toBe(false);
    expect(await status(id)).toBe("published");
  });

  it("switches one added from Canvas by hand in DALAA and says to change it there too", async () => {
    const id = await activity({ link: "rl-1" });
    expect(await setPublished(db, prof, null, id, true)).toEqual({
      ok: true,
      note: "Published in DALAA. It was added from Canvas, so publish it there too if it isn't.",
    });
    expect(await status(id)).toBe("published");
  });

  it("refuses an activity the teacher doesn't teach", async () => {
    const id = await activity();
    const [{ id: user }] = await db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, 'other', 'other') returning id",
      [prof.institutionId],
    );
    const other = { ...prof, userId: user, netId: "other" };
    expect(await setPublished(db, other, null, id, true)).toEqual({ ok: false, reason: "That activity isn't one of yours." });
    expect(await status(id)).toBe("draft");
  });
});

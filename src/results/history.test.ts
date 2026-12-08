import { beforeEach, describe, expect, it } from "vitest";
import { listDeletedActivities, restoreActivity } from "@/activities/archive";
import { deleteActivity } from "@/activities/delete";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { testDb } from "@/test/db";

/** Grade history (D-058, audit H4): every change to a result is kept, by a trigger on `results`. */
describe("result_changes", () => {
  let db: Db;
  let inst: string;
  let prof: Actor;
  let course: string;
  let activity: string;
  let attempt: string;

  const user = async (netId: string, isAdmin = false): Promise<Actor> => {
    const [{ id }] = await db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, $2, $2) returning id",
      [inst, netId],
    );
    return { userId: id, institutionId: inst, netId, displayName: netId, isStaff: true, isAdmin };
  };
  const changes = () =>
    db.query<{ kind: string; changed_by: string | null; before: Record<string, unknown>; after: Record<string, unknown> }>(
      "select kind, changed_by, before, after from result_changes where attempt_id = $1 order by id",
      [attempt],
    );
  const grade = (score: number, feedback: string) =>
    db.query(
      `update results set status = 'graded', score = $2, max_score = 10, criteria = '[]', touchpoints = '[]',
              feedback = $3, graded_at = now() where attempt_id = $1`,
      [attempt, score, feedback],
    );

  beforeEach(async () => {
    db = await testDb();
    [{ id: inst }] = await db.query<{ id: string }>("select id from institutions");
    prof = await user("prof");
    const student = await user("student");
    [{ id: course }] = await db.query<{ id: string }>(
      "insert into courses (institution_id, code, title, term, created_by) values ($1, 'C', 'C', 'F26', $2) returning id",
      [inst, prof.userId],
    );
    await db.query("insert into course_members (course_id, user_id, role) values ($1, $2, 'instructor')", [course, prof.userId]);
    [{ id: activity }] = await db.query<{ id: string }>(
      `insert into activities (course_id, tool, title, settings, points, status, created_by)
       values ($1, 'study-chat', 'Harbor Bikes', '{}', 10, 'published', $2) returning id`,
      [course, prof.userId],
    );
    [{ id: attempt }] = await db.query<{ id: string }>(
      "insert into attempts (activity_id, user_id, status, ended_by, completed_at) values ($1, $2, 'completed', 'student', now()) returning id",
      [activity, student.userId],
    );
    await db.query("insert into results (attempt_id) values ($1)", [attempt]);
  });

  it("keeps DALAA's grade, a re-grade and a teacher's score, each with what it was before", async () => {
    await grade(6, "Thin.");
    await grade(8, "Better on a re-grade.");
    await db.query(
      "update results set teacher_score = 9, teacher_scored_by = $2, teacher_scored_at = now(), teacher_note = 'Strong case.' where attempt_id = $1",
      [attempt, prof.userId],
    );
    const log = await changes();
    expect(log.map((c) => c.kind)).toEqual(["graded", "graded", "teacher"]);
    expect(log[0]).toMatchObject({ changed_by: null, before: { status: "grading", score: null }, after: { status: "graded", score: 6 } });
    expect(log[1]).toMatchObject({ before: { score: 6, feedback: "Thin." }, after: { score: 8 } });
    expect(log[2]).toMatchObject({ changed_by: prof.userId, before: { teacher_score: null }, after: { teacher_score: 9, teacher_note: "Strong case." } });
  });

  it("writes nothing for an update that changes nothing it records", async () => {
    await grade(6, "Thin.");
    await db.query("update results set started_at = now() where attempt_id = $1", [attempt]);
    expect(await changes()).toHaveLength(1);
  });

  it("goes with its activity when it's deleted, and comes back with it when restored", async () => {
    await grade(7, "Fine.");
    const root = await user("root", true);
    await deleteActivity(db, prof, activity, true);
    expect(await changes()).toEqual([]);
    const [deleted] = await listDeletedActivities(db, root);
    await restoreActivity(db, root, deleted.id);
    expect((await changes()).map((c) => c.kind)).toEqual(["graded"]);
    // New changes after a restore still get their own ids.
    await grade(9, "Re-graded after the restore.");
    expect(await changes()).toHaveLength(2);
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { testDb } from "@/test/db";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { getTakenActivity } from "@/attempts/store";
import { listDeletedActivities, restoreActivity } from "./archive";
import { listStudentAssignments } from "./queries";
import { emptyTrash, restoreFromTrash, setArchived, trashActivity, TRASH_DAYS } from "./trash";

describe("Archive and Trash", () => {
  let db: Db;
  let inst: string;
  let prof: Actor;
  let other: Actor;
  let student: Actor;
  let course: string;
  let activity: string;

  const actor = async (netId: string, isStaff = true): Promise<Actor> => {
    const [{ id }] = await db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, $2, $2) returning id",
      [inst, netId],
    );
    return { userId: id, institutionId: inst, netId, displayName: netId, isStaff, isAdmin: false };
  };
  const state = async () =>
    (await db.query<{ archived: boolean; trashed: boolean }>(
      "select archived_at is not null as archived, trashed_at is not null as trashed from activities where id = $1",
      [activity],
    ))[0];
  const start = () =>
    db.query("insert into attempts (activity_id, user_id, status) values ($1, $2, 'in_progress')", [activity, student.userId]);
  const age = (days: number) =>
    db.query("update activities set trashed_at = now() - make_interval(days => $2) where id = $1", [activity, days]);

  beforeEach(async () => {
    db = await testDb();
    [{ id: inst }] = await db.query<{ id: string }>("select id from institutions");
    prof = await actor("prof");
    other = await actor("other");
    student = await actor("student", false);
    [{ id: course }] = await db.query<{ id: string }>(
      "insert into courses (institution_id, code, title, term, created_by) values ($1, 'C', 'C', 'F26', $2) returning id",
      [inst, prof.userId],
    );
    await db.query(
      "insert into course_members (course_id, user_id, role) values ($1, $2, 'instructor'), ($1, $3, 'student')",
      [course, prof.userId, student.userId],
    );
    [{ id: activity }] = await db.query<{ id: string }>(
      `insert into activities (course_id, tool, title, settings, points, status, created_by)
       values ($1, 'study-chat', 'Harbor Bikes', '{}', 10, 'published', $2) returning id`,
      [course, prof.userId],
    );
  });

  it("closes a trashed activity to students, and restoring opens it again", async () => {
    expect(await getTakenActivity(db, student, activity)).not.toBeNull();
    expect(await trashActivity(db, prof, activity, false)).toEqual({ ok: true, courseId: course });
    expect(await state()).toEqual({ archived: false, trashed: true });
    expect(await getTakenActivity(db, student, activity)).toBeNull();
    expect(await listStudentAssignments(db, student)).toEqual([]);

    expect(await restoreFromTrash(db, prof, activity)).toEqual({ ok: true, courseId: course });
    expect(await state()).toEqual({ archived: false, trashed: false });
    expect(await getTakenActivity(db, student, activity)).not.toBeNull();
  });

  it("asks before trashing students' work, and keeps the first date on a retry", async () => {
    await start();
    expect(await trashActivity(db, prof, activity, false)).toEqual({
      ok: false,
      reason: `1 student has started it. Tick the box: their work is deleted when Trash empties in ${TRASH_DAYS} days.`,
    });
    expect(await state()).toEqual({ archived: false, trashed: false });
    expect(await trashActivity(db, prof, activity, true)).toMatchObject({ ok: true });
    await age(5);
    expect(await trashActivity(db, prof, activity, true)).toMatchObject({ ok: true });
    const [{ days }] = await db.query<{ days: number }>(
      "select extract(day from now() - trashed_at)::int as days from activities where id = $1",
      [activity],
    );
    expect(days).toBe(5);
  });

  it("archive only hides it: students keep it, and a trashed one can't be archived", async () => {
    expect(await setArchived(db, prof, activity, true)).toMatchObject({ ok: true });
    expect(await state()).toEqual({ archived: true, trashed: false });
    expect(await getTakenActivity(db, student, activity)).not.toBeNull();
    expect(await setArchived(db, prof, activity, false)).toMatchObject({ ok: true });
    expect(await state()).toEqual({ archived: false, trashed: false });

    await setArchived(db, prof, activity, true);
    await trashActivity(db, prof, activity, false);
    expect(await state()).toEqual({ archived: false, trashed: true });
    expect(await setArchived(db, prof, activity, true)).toEqual({ ok: false, reason: "It's in Trash. Restore it first." });
  });

  it("empties only what has been in Trash too long, keeping the copy the DALAA team can restore", async () => {
    await start();
    await trashActivity(db, prof, activity, true);
    await age(TRASH_DAYS - 1);
    expect(await emptyTrash(db, other, course)).toBe(0);
    expect(await emptyTrash(db, prof, course)).toBe(0);
    await age(TRASH_DAYS + 1);
    expect(await emptyTrash(db, other, course)).toBe(0);
    expect(await emptyTrash(db, prof, course)).toBe(1);
    expect(await db.query("select id from activities where id = $1", [activity])).toEqual([]);

    const root: Actor = { ...(await actor("root")), isAdmin: true };
    const [deleted] = await listDeletedActivities(db, root);
    expect(deleted).toMatchObject({ activityId: activity, attempts: 1 });
    await restoreActivity(db, root, deleted.id);
    expect(await state()).toEqual({ archived: false, trashed: false });
    expect(await emptyTrash(db, prof, course)).toBe(0);
  });

  it("refuses someone who doesn't teach the course", async () => {
    expect(await trashActivity(db, other, activity, true)).toMatchObject({ ok: false });
    expect(await restoreFromTrash(db, other, activity)).toMatchObject({ ok: false });
    expect(await setArchived(db, other, activity, true)).toMatchObject({ ok: false });
    expect(await state()).toEqual({ archived: false, trashed: false });
  });
});

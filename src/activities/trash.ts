/**
 * Archive and Trash (D-061). Both belong to the teacher and only change what
 * DALAA shows: neither touches Canvas.
 *
 * - **Archive** hides an activity from the Activities list until the teacher
 *   filters for it. Students who can open it still can.
 * - **Trash** closes it to students at once (`OPEN_TO_STUDENTS_SQL`) and keeps
 *   it for `TRASH_DAYS`, when the teacher can restore it. After that it's
 *   deleted the usual way (`deleteActivity`), which keeps the copy the DALAA
 *   team can restore (D-058). Once a student has started it, the teacher has
 *   to say their work goes too, as with deleting.
 */

import { and, coursesTaughtBy, type Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { deleteActivity } from "./delete";
import { getTaughtActivity } from "./store";
import { TRASH_DAYS } from "./trash-days";

export { TRASH_DAYS };

export type TrashResult = { ok: true; courseId: string } | { ok: false; reason: string };

const NOT_YOURS = "That activity is already deleted, or isn't one of yours.";

/** Moves an activity to Trash. Refused once students have started it, unless `withStudentWork`. */
export async function trashActivity(db: Db, actor: Actor, activityId: string, withStudentWork: boolean): Promise<TrashResult> {
  const activity = await getTaughtActivity(db, actor, activityId);
  if (!activity) return { ok: false, reason: NOT_YOURS };
  return db.transaction(async (tx) => {
    // The row lock waits out a student starting it right now, so the count below is the real one.
    await tx.query("select id from activities where id = $1 for update", [activity.id]);
    const [{ started }] = await tx.query<{ started: number }>(
      "select count(*)::int as started from attempts where activity_id = $1",
      [activity.id],
    );
    if (started > 0 && !withStudentWork) {
      return {
        ok: false,
        reason: `${started} ${started === 1 ? "student has" : "students have"} started it. Tick the box: their work is deleted when Trash empties in ${TRASH_DAYS} days.`,
      };
    }
    // Trashing again keeps the first date, so a retry doesn't push the deletion back.
    await tx.query(
      "update activities set trashed_at = coalesce(trashed_at, now()), archived_at = null, updated_at = now() where id = $1",
      [activity.id],
    );
    return { ok: true, courseId: activity.courseId };
  });
}

/** Takes an activity out of Trash, as it was. Students who could open it before can again. */
export async function restoreFromTrash(db: Db, actor: Actor, activityId: string): Promise<TrashResult> {
  const activity = await getTaughtActivity(db, actor, activityId);
  if (!activity) return { ok: false, reason: NOT_YOURS };
  await db.query("update activities set trashed_at = null, updated_at = now() where id = $1 and trashed_at is not null", [activity.id]);
  return { ok: true, courseId: activity.courseId };
}

/** Archives an activity, or brings it back to the list. */
export async function setArchived(db: Db, actor: Actor, activityId: string, archived: boolean): Promise<TrashResult> {
  const activity = await getTaughtActivity(db, actor, activityId);
  if (!activity) return { ok: false, reason: NOT_YOURS };
  const [changed] = await db.query<{ id: string }>(
    `update activities set archived_at = case when $2 then coalesce(archived_at, now()) end, updated_at = now()
      where id = $1 and trashed_at is null returning id`,
    [activity.id, archived],
  );
  if (!changed) return { ok: false, reason: "It's in Trash. Restore it first." };
  return { ok: true, courseId: activity.courseId };
}

/**
 * Deletes what has been in the course's Trash longer than `TRASH_DAYS`, with
 * its students' work (the teacher agreed to that when trashing it). Runs when
 * the teacher opens the course, so no scheduler is needed. Returns how many.
 */
export async function emptyTrash(db: Db, actor: Actor, courseId: string): Promise<number> {
  const where = and(
    { text: `a.course_id = $1 and a.trashed_at < now() - make_interval(days => ${TRASH_DAYS})`, values: [courseId] },
    coursesTaughtBy(actor, "c"),
  );
  const old = await db.query<{ id: string }>(
    `select a.id from activities a join courses c on c.id = a.course_id where ${where.text}`,
    where.values,
  );
  let deleted = 0;
  for (const { id } of old) {
    if ((await deleteActivity(db, actor, id, true)).ok) deleted += 1;
  }
  return deleted;
}

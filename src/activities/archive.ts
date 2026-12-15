/**
 * Deleted activities can be restored (D-058, audit H1). Deleting an activity
 * cascades to everything students did in it; before that, `archiveActivity`
 * keeps a full copy of the activity and every row under it, in the deleting
 * transaction. A super user can list them and put one back exactly as it was
 * (`restoreActivity`), from /superuser/deleted.
 *
 * The copy is each table's rows as `to_jsonb(row)`; a restore re-inserts them
 * with `jsonb_populate_recordset`, so columns added later just come back
 * empty. `result_changes.id` is an identity column "by default", so its
 * saved ids go back as they were.
 */

import { can } from "@/auth/access";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Every table under an activity, parents first (the order a restore inserts
 * in), with how its rows are found from the activity `$1`.
 */
export const ARCHIVED_TABLES: readonly { table: string; rows: string }[] = [
  { table: "activities", rows: "select * from activities where id = $1" },
  { table: "activity_materials", rows: "select * from activity_materials where activity_id = $1" },
  { table: "attempts", rows: "select * from attempts where activity_id = $1" },
  { table: "attempt_work", rows: "select w.* from attempt_work w join attempts a on a.id = w.attempt_id where a.activity_id = $1" },
  { table: "chat_turns", rows: "select t.* from chat_turns t join attempts a on a.id = t.attempt_id where a.activity_id = $1" },
  { table: "chat_touchpoints", rows: "select t.* from chat_touchpoints t join attempts a on a.id = t.attempt_id where a.activity_id = $1" },
  { table: "chat_positions", rows: "select p.* from chat_positions p join attempts a on a.id = p.attempt_id where a.activity_id = $1" },
  { table: "results", rows: "select r.* from results r join attempts a on a.id = r.attempt_id where a.activity_id = $1" },
  { table: "result_changes", rows: "select c.* from result_changes c join attempts a on a.id = c.attempt_id where a.activity_id = $1" },
  { table: "disputes", rows: "select d.* from disputes d join attempts a on a.id = d.attempt_id where a.activity_id = $1" },
  { table: "grade_pushes", rows: "select * from grade_pushes where activity_id = $1" },
  { table: "grade_push_lines", rows: "select l.* from grade_push_lines l join grade_pushes p on p.id = l.push_id where p.activity_id = $1" },
  { table: "class_briefs", rows: "select * from class_briefs where activity_id = $1" },
];

/** Keeps a copy of the activity and everything under it. Call inside the deleting transaction, before the delete. */
export async function archiveActivity(tx: Db, actor: Actor, activityId: string): Promise<void> {
  const parts = ARCHIVED_TABLES.map(
    ({ table, rows }) => `'${table}', coalesce((select jsonb_agg(to_jsonb(x)) from (${rows}) x), '[]'::jsonb)`,
  ).join(",\n");
  await tx.query(
    `insert into deleted_activities (activity_id, course_id, title, attempts, deleted_by, snapshot)
     select a.id, a.course_id, a.title,
            (select count(*) from attempts where activity_id = a.id)::int,
            $2, jsonb_build_object(${parts})
       from activities a where a.id = $1`,
    [activityId, actor.userId],
  );
}

export type DeletedActivity = {
  id: string;
  activityId: string;
  courseId: string;
  courseLabel: string;
  title: string;
  attempts: number;
  deletedBy: string | null;
  deletedAt: Date;
  restoredAt: Date | null;
};

/** The deleted activities, newest first, for super users. */
export async function listDeletedActivities(db: Db, actor: Actor, limit = 200): Promise<DeletedActivity[]> {
  if (!can(actor).superAdmin) return [];
  const rows = await db.query<{
    id: string;
    activity_id: string;
    course_id: string;
    course_label: string | null;
    title: string;
    attempts: number;
    deleted_by: string | null;
    deleted_at: Date;
    restored_at: Date | null;
  }>(
    `select d.id, d.activity_id, d.course_id, d.title, d.attempts, d.deleted_at, d.restored_at,
            c.code || ' · ' || c.title as course_label, u.display_name as deleted_by
       from deleted_activities d
       left join courses c on c.id = d.course_id
       left join users u on u.id = d.deleted_by
      order by d.deleted_at desc
      limit $1`,
    [limit],
  );
  return rows.map((r) => ({
    id: r.id,
    activityId: r.activity_id,
    courseId: r.course_id,
    courseLabel: r.course_label ?? "A course that's gone",
    title: r.title,
    attempts: r.attempts,
    deletedBy: r.deleted_by,
    deletedAt: r.deleted_at,
    restoredAt: r.restored_at,
  }));
}

export class RestoreRefused extends Error {}

/**
 * Puts a deleted activity back exactly as it was, with all its students'
 * work. Super users only. Refused, with a plain reason, when it's already
 * back, its course is gone, or something it pointed to (a material) has since
 * been deleted; nothing is half-restored.
 */
export async function restoreActivity(db: Db, actor: Actor, deletedId: string): Promise<{ courseId: string; activityId: string }> {
  if (!can(actor).superAdmin) throw new RestoreRefused("Only the DALAA team can restore an activity.");
  if (!UUID.test(deletedId)) throw new RestoreRefused("That deleted activity isn't in the list.");
  return db.transaction(async (tx) => {
    const [row] = await tx.query<{ activity_id: string; course_id: string; restored_at: Date | null; snapshot: Record<string, unknown[]> }>(
      "select activity_id, course_id, restored_at, snapshot from deleted_activities where id = $1 for update",
      [deletedId],
    );
    if (!row) throw new RestoreRefused("That deleted activity isn't in the list.");
    if (row.restored_at) throw new RestoreRefused("It's already been restored.");
    const [course] = await tx.query("select 1 from courses where id = $1", [row.course_id]);
    if (!course) throw new RestoreRefused("Its course has been deleted, so it can't come back.");
    const [live] = await tx.query("select 1 from activities where id = $1", [row.activity_id]);
    if (live) throw new RestoreRefused("An activity with the same id is already there.");
    try {
      for (const { table } of ARCHIVED_TABLES) {
        const rows = row.snapshot[table] ?? [];
        if (rows.length === 0) continue;
        await tx.query(`insert into ${table} select * from jsonb_populate_recordset(null::${table}, $1::text::jsonb)`, [JSON.stringify(rows)]);
      }
    } catch (error) {
      // A foreign key it needs is gone (most often a material deleted since).
      if ((error as { code?: string }).code === "23503") {
        throw new RestoreRefused("Something it used (a material, most likely) was deleted since, so it can't come back as it was.");
      }
      throw error;
    }
    // One deleted because it sat in Trash comes back out of it, or the next emptying would delete it again.
    await tx.query("update activities set trashed_at = null where id = $1", [row.activity_id]);
    await tx.query("update deleted_activities set restored_at = now(), restored_by = $2 where id = $1", [deletedId, actor.userId]);
    return { courseId: row.course_id, activityId: row.activity_id };
  });
}

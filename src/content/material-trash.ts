/**
 * Trash for materials (D-062), as for activities (D-061): the teacher's own,
 * and only DALAA's copy. A trashed material is listed only under Filters ›
 * Status › Trash, where it can be restored for TRASH_DAYS; after that it's
 * deleted the usual way (deleteMaterial). One that a published activity uses
 * can't be trashed (D-041): students mid-activity never lose their reading.
 * Drafts that use one keep it until it's deleted.
 */

import { TRASH_DAYS } from "@/activities/trash-days";
import { getTaughtCourse, notTeachingReason } from "@/courses/queries";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { deleteMaterial } from "./delete";
import type { MaterialRef } from "./folders";
import { MATERIAL_TABLE } from "./tables";

export { TRASH_DAYS };


export type TrashMaterialsResult =
  | { ok: true; trashed: MaterialRef[]; refused: { name: string; activities: string[] }[] }
  | { ok: false; reason: string };

/** Moves materials to Trash, all but those a published activity uses, which it names. Trashing again keeps the first date. */
export async function trashMaterials(db: Db, actor: Actor, courseId: string, items: readonly MaterialRef[]): Promise<TrashMaterialsResult> {
  if (!(await getTaughtCourse(db, actor, courseId))) return { ok: false, reason: notTeachingReason(actor) };
  if (items.length === 0) return { ok: false, reason: "Tick the materials to move to Trash first." };
  return db.transaction(async (tx) => {
    const trashed: MaterialRef[] = [];
    const refused: { name: string; activities: string[] }[] = [];
    for (const { seenBy, id } of items) {
      const { table, column } = MATERIAL_TABLE[seenBy];
      // The row lock waits out an activity being published with it right now.
      const [row] = await tx.query<{ name: string }>(`select name from ${table} where id = $1 and course_id = $2 for update`, [id, courseId]);
      if (!row) continue;
      const live = await tx.query<{ title: string }>(
        `select distinct a.title from activity_materials m join activities a on a.id = m.activity_id
          where m.${column} = $1 and a.status = 'published' order by a.title`,
        [id],
      );
      if (live.length > 0) {
        refused.push({ name: row.name, activities: live.map((a) => a.title) });
        continue;
      }
      await tx.query(`update ${table} set trashed_at = coalesce(trashed_at, now()) where id = $1`, [id]);
      trashed.push({ seenBy, id });
    }
    return { ok: true, trashed, refused };
  });
}

/** Takes materials out of Trash, as they were. */
export async function restoreMaterials(db: Db, actor: Actor, courseId: string, items: readonly MaterialRef[]): Promise<{ ok: boolean }> {
  if (!(await getTaughtCourse(db, actor, courseId))) return { ok: false };
  for (const { seenBy, id } of items) {
    await db.query(`update ${MATERIAL_TABLE[seenBy].table} set trashed_at = null where id = $1 and course_id = $2`, [id, courseId]);
  }
  return { ok: true };
}

/**
 * Deletes what has been in the course's Trash longer than TRASH_DAYS. Runs
 * when the teacher opens Materials, so no scheduler is needed. Returns how many.
 */
export async function emptyMaterialTrash(db: Db, actor: Actor, courseId: string): Promise<number> {
  if (!(await getTaughtCourse(db, actor, courseId))) return 0;
  let deleted = 0;
  for (const seenBy of ["students", "ai"] as const) {
    const old = await db.query<{ id: string }>(
      `select id from ${MATERIAL_TABLE[seenBy].table} where course_id = $1 and trashed_at < now() - make_interval(days => ${TRASH_DAYS})`,
      [courseId],
    );
    for (const { id } of old) {
      if ((await deleteMaterial(db, actor, courseId, seenBy, id)).ok) deleted += 1;
    }
  }
  return deleted;
}

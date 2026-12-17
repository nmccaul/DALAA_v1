/**
 * A material's status on the Materials tab (D-062): who sees it, and whether
 * the teacher has checked it.
 *
 * Who sees it is which table it's in: course_content (students and the AI)
 * or course_guides (the AI only), kept apart so no student query can reach a
 * note by joining the wrong table. Changing it moves the row, keeping its id,
 * so links to it, the activities using it and its tags carry on. Hiding a
 * reading is one click, unless it's a PDF whose pages students see: AI-only
 * notes keep only text, so that asks first. Showing a note to students always
 * asks first (the page does, before calling here).
 */

import { getTaughtCourse, notTeachingReason } from "@/courses/queries";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import type { MaterialRef } from "./folders";
import { MATERIAL_TABLE } from "./tables";


/** The columns both tables share, copied when a material changes table. */
const COLUMNS = "id, course_id, source, name, body, creation_key, created_by, created_at, updated_at, updated_by, source_url, folder_id, checked_at, trashed_at";

export type StatusResult = { ok: true } | { ok: false; reason: string; confirm?: boolean };

const GONE = "That material is gone. Reload the page.";

/**
 * Makes a material seen by `to`: "students" (students and the AI) or "ai"
 * (the AI only). A PDF reading going AI-only loses its pages, so it needs
 * `confirmed`. Asking again once it's moved changes nothing.
 */
export async function setSeenBy(
  db: Db,
  actor: Actor,
  courseId: string,
  material: MaterialRef,
  to: MaterialRef["seenBy"],
  confirmed = false,
): Promise<StatusResult> {
  if (!(await getTaughtCourse(db, actor, courseId))) return { ok: false, reason: notTeachingReason(actor) };
  const from = MATERIAL_TABLE[material.seenBy];
  const into = MATERIAL_TABLE[to];
  if (from === into) return { ok: true };
  return db.transaction(async (tx) => {
    const [row] = await tx.query<{ has_file: boolean }>(
      `select exists (select 1 from content_files f where f.content_id = m.id) as has_file
         from ${from.table} m where m.id = $1 and m.course_id = $2 for update`,
      [material.id, courseId],
    );
    if (!row) {
      // Moved already (a second click): the teacher got what they asked for.
      const moved = await tx.query(`select 1 from ${into.table} where id = $1 and course_id = $2`, [material.id, courseId]);
      return moved.length > 0 ? { ok: true } : { ok: false, reason: GONE };
    }
    if (row.has_file && !confirmed) {
      return { ok: false, confirm: true, reason: "Students see this reading as PDF pages. An AI-only note keeps only its text, so the pages go." };
    }
    await tx.query(`insert into ${into.table} (${COLUMNS}) select ${COLUMNS} from ${from.table} where id = $1`, [material.id]);
    await tx.query(`update activity_materials set ${into.column} = $1, ${from.column} = null where ${from.column} = $1`, [material.id]);
    await tx.query(`update material_tags set ${into.column} = $1, ${from.column} = null where ${from.column} = $1`, [material.id]);
    // activities.content_id / guide_id are retired (activity_materials replaced them) but still point here on old rows.
    await tx.query(`update activities set ${from.column} = null where ${from.column} = $1`, [material.id]);
    await tx.query(`delete from ${from.table} where id = $1`, [material.id]);
    return { ok: true };
  });
}

/** "Looks good": the teacher has checked a material they just added, so it's no longer a draft. */
export async function markChecked(db: Db, actor: Actor, courseId: string, id: string): Promise<StatusResult> {
  if (!(await getTaughtCourse(db, actor, courseId))) return { ok: false, reason: notTeachingReason(actor) };
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, reason: GONE };
  for (const { table } of Object.values(MATERIAL_TABLE)) {
    await db.query(`update ${table} set checked_at = coalesce(checked_at, now()) where id = $1 and course_id = $2`, [id, courseId]);
  }
  return { ok: true };
}

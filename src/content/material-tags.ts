/**
 * Tags on materials (D-062): the same tags as on activities (D-061), the
 * teacher's own in every course, plus those others who teach the course
 * share there. Who sees which tags is one scope (tagsVisibleIn, through
 * visibleTags); tags the actor doesn't see are never touched.
 */

import { makeTags, newTagNames, visibleTags, type Tag } from "@/activities/tags";
import { getTaughtCourse, notTeachingReason } from "@/courses/queries";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import type { MaterialRef } from "./folders";
import { MATERIAL_TABLE } from "./tables";

/** A ticked row's key, as `materialRef` reads it: "students:<id>" or "ai:<id>". */
export const materialKey = (m: MaterialRef) => `${m.seenBy}:${m.id}`;

/** The tags the actor sees in a course, A to Z, and which of them each saved material has (by `materialKey`). */
export async function materialTagging(db: Db, actor: Actor, courseId: string): Promise<{ tags: Tag[]; on: Map<string, string[]> }> {
  if (!(await getTaughtCourse(db, actor, courseId))) return { tags: [], on: new Map() };
  const tags = await visibleTags(db, actor, courseId);
  const rows = await db.query<{ key: string; tag_id: string }>(
    `select coalesce('students:' || c.id, 'ai:' || g.id) as key, mt.tag_id
       from material_tags mt
       left join course_content c on c.id = mt.content_id
       left join course_guides g on g.id = mt.guide_id
      where coalesce(c.course_id, g.course_id) = $1 and mt.tag_id = any($2::uuid[])`,
    [courseId, tags.map((t) => t.id)],
  );
  const on = new Map<string, string[]>();
  for (const r of rows) on.set(r.key, [...(on.get(r.key) ?? []), r.tag_id]);
  return { tags, on };
}

/**
 * Tags… for the ticked materials: `add` (and `newNames`, made the actor's
 * tags) go on all of them, `remove` come off all of them, the rest stay as
 * they are. Only tags the actor sees; doing it again changes nothing.
 */
export async function changeMaterialTags(
  db: Db,
  actor: Actor,
  courseId: string,
  items: readonly MaterialRef[],
  change: { add: readonly string[]; remove: readonly string[]; newNames: readonly string[] },
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!(await getTaughtCourse(db, actor, courseId))) return { ok: false, reason: notTeachingReason(actor) };
  if (items.length === 0) return { ok: false, reason: "Tick the materials to tag first." };
  const names = newTagNames(change.newNames);
  if (!Array.isArray(names)) return { ok: false, ...names };
  const visible = new Set((await visibleTags(db, actor, courseId)).map((t) => t.id));
  return db.transaction(async (tx) => {
    const add = [...new Set([...change.add.filter((id) => visible.has(id)), ...(await makeTags(tx, actor, names))])];
    const remove = change.remove.filter((id) => visible.has(id) && !add.includes(id));
    for (const seenBy of ["students", "ai"] as const) {
      const { table, column } = MATERIAL_TABLE[seenBy];
      // Only this course's materials; ids from elsewhere are dropped here.
      const mine = await tx.query<{ id: string }>(`select id from ${table} where course_id = $1 and id = any($2::uuid[])`, [
        courseId,
        items.filter((i) => i.seenBy === seenBy).map((i) => i.id),
      ]);
      const ids = mine.map((m) => m.id);
      if (ids.length === 0) continue;
      await tx.query(`delete from material_tags where ${column} = any($1::uuid[]) and tag_id = any($2::uuid[])`, [ids, remove]);
      await tx.query(
        `insert into material_tags (tag_id, ${column}) select t, m from unnest($1::uuid[]) t, unnest($2::uuid[]) m on conflict do nothing`,
        [add, ids],
      );
    }
    return { ok: true };
  });
}

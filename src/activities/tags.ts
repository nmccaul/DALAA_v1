/**
 * Tags on activities (D-061). A teacher's tags are theirs, in every course.
 * In a course they see their own and those of the others who teach it and
 * share theirs there (Setup), and can put any of those on its activities or
 * take them off. Who sees which tags is one scope, tagsVisibleIn.
 */

import { taughtCourse } from "@/courses/class-list";
import { and, tagsVisibleIn, type Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { getTaughtActivity } from "./store";

/** The longest tag, as the tags table allows. */
export const MAX_TAG = 40;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A tag as typed: trimmed, with single spaces; null when blank or too long. */
export function tagName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, " ");
  return name && name.length <= MAX_TAG ? name : null;
}

export type Tag = { id: string; name: string; mine: boolean; owner: string };

/** The tags the actor sees in a course, A to Z, and which of them each activity has. */
export async function courseTagging(
  db: Db,
  actor: Actor,
  courseId: string,
): Promise<{ tags: Tag[]; on: Map<string, string[]> }> {
  if (!UUID.test(courseId) || !(await taughtCourse(db, actor, courseId))) return { tags: [], on: new Map() };
  const tags = await visibleTags(db, actor, courseId);
  const visible = tagsVisibleIn(actor, courseId, "t");
  const where = and({ text: "a.course_id = $1", values: [courseId] }, visible);
  const rows = await db.query<{ activity_id: string; tag_id: string }>(
    `select at.activity_id, at.tag_id
       from activity_tags at
       join activities a on a.id = at.activity_id
       join tags t on t.id = at.tag_id
      where ${where.text}`,
    where.values,
  );
  const on = new Map<string, string[]>();
  for (const r of rows) on.set(r.activity_id, [...(on.get(r.activity_id) ?? []), r.tag_id]);
  return { tags, on };
}

/** The tags the actor sees in a course they teach, A to Z (for tagging materials too, D-062). Check the course first. */
export async function visibleTags(db: Db, actor: Actor, courseId: string): Promise<Tag[]> {
  const visible = tagsVisibleIn(actor, courseId, "t");
  const n = visible.values.length;
  return db.query<Tag>(
    `select t.id, t.name, t.owner_id = $${n + 1} as mine, u.display_name as owner
       from tags t join users u on u.id = t.owner_id
      where ${visible.text}
      order by lower(t.name), u.display_name, t.id`,
    [...visible.values, actor.userId],
  );
}

export type TagResult = { ok: true } | { ok: false; reason: string };

/** Typed tag names, checked: trimmed, kept to MAX_TAG, at most 20 at a time. The names, or why not. */
export function newTagNames(newNames: readonly string[]): string[] | { reason: string } {
  const names = newNames.filter((raw) => raw.trim() !== "").map(tagName);
  if (names.some((name) => name === null)) return { reason: `Keep each tag to ${MAX_TAG} characters.` };
  if (names.length > 20) return { reason: "Add up to 20 new tags at a time." };
  return names as string[];
}

/** Makes these the actor's tags, finding ones they already have whatever the case, and returns their ids. */
export async function makeTags(tx: Db, actor: Actor, names: readonly string[]): Promise<string[]> {
  const made: string[] = [];
  for (const name of names) {
    await tx.query("insert into tags (owner_id, name) values ($1, $2) on conflict (owner_id, (lower(name))) do nothing", [actor.userId, name]);
    const [{ id }] = await tx.query<{ id: string }>("select id from tags where owner_id = $1 and lower(name) = lower($2)", [actor.userId, name]);
    made.push(id);
  }
  return made;
}

/**
 * Sets which of the tags the actor sees are on an activity: `tagIds` stay or
 * go on, the rest come off, and `newNames` become the actor's tags (or find
 * ones they already have, whatever the case) and go on too. Tags the actor
 * doesn't see are left as they are. Saving the same thing twice changes nothing.
 */
export async function setActivityTags(
  db: Db,
  actor: Actor,
  activityId: string,
  tagIds: readonly string[],
  newNames: readonly string[],
): Promise<TagResult> {
  const activity = await getTaughtActivity(db, actor, activityId);
  if (!activity) return { ok: false, reason: "That activity isn't one of yours." };
  const names = newTagNames(newNames);
  if (!Array.isArray(names)) return { ok: false, ...names };

  const visible = new Set((await visibleTags(db, actor, activity.courseId)).map((t) => t.id));
  const kept = tagIds.filter((id) => visible.has(id));
  return db.transaction(async (tx) => {
    const made = await makeTags(tx, actor, names);
    const want = [...new Set([...kept, ...made])];
    await tx.query(
      "delete from activity_tags where activity_id = $1 and tag_id = any($2::uuid[]) and not (tag_id = any($3::uuid[]))",
      [activity.id, [...visible], want],
    );
    await tx.query("insert into activity_tags (activity_id, tag_id) select $1, unnest($2::uuid[]) on conflict do nothing", [
      activity.id,
      want,
    ]);
    return { ok: true };
  });
}

/** Whether the actor shares their tags in this course (Setup). */
export async function sharesTags(db: Db, actor: Actor, courseId: string): Promise<boolean> {
  if (!UUID.test(courseId)) return false;
  const rows = await db.query("select 1 from course_tag_shares where course_id = $1 and owner_id = $2", [courseId, actor.userId]);
  return rows.length > 0;
}

/** Turns sharing the actor's tags in a course they teach on or off. */
export async function setTagSharing(db: Db, actor: Actor, courseId: string, share: boolean): Promise<TagResult> {
  if (!actor.isStaff || !UUID.test(courseId) || !(await taughtCourse(db, actor, courseId))) {
    return { ok: false, reason: "That course isn't one of yours." };
  }
  await db.query(
    share
      ? "insert into course_tag_shares (course_id, owner_id) values ($1, $2) on conflict do nothing"
      : "delete from course_tag_shares where course_id = $1 and owner_id = $2",
    [courseId, actor.userId],
  );
  return { ok: true };
}

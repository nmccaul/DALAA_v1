/**
 * Folders on the Materials tab (D-062): the teacher's own way to sort a
 * course's materials. They stay in DALAA and never appear in Canvas Files.
 * A folder is made inside the one the teacher is in, so a folder never ends
 * up inside itself. Only empty folders can be deleted: what's in one never
 * disappears with it. The read-only "From Canvas" folder isn't stored; it's
 * where the Materials tab lists the Canvas course's Pages and Files.
 */

import { getTaughtCourse, notTeachingReason } from "@/courses/queries";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import type { MaterialRow } from "./materials";
import { MATERIAL_TABLE, type SeenBy } from "./tables";

export type Folder = { id: string; parentId: string | null; name: string };

export type FolderResult = { ok: true } | { ok: false; reason: string };

/** The longest folder name, as material_folders allows. */
export const FOLDER_NAME_MAX = 80;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A saved material as the Materials tab names it (a ticked row): which table, and its id. */
export type MaterialRef = { seenBy: SeenBy; id: string };

/** "students:<id>" or "ai:<id>", as a ticked row sends it; null for anything else. */
export function materialRef(raw: string): MaterialRef | null {
  const [seenBy, id] = raw.split(":");
  return (seenBy === "students" || seenBy === "ai") && UUID.test(id ?? "") ? { seenBy, id } : null;
}

/** The course's folders, A to Z; none for a course the actor doesn't teach. */
export async function listFolders(db: Db, actor: Actor, courseId: string): Promise<Folder[]> {
  if (!(await getTaughtCourse(db, actor, courseId))) return [];
  return db.query<Folder>(
    `select id, parent_id as "parentId", name from material_folders where course_id = $1 order by lower(name), id`,
    [courseId],
  );
}

/** The folders from the top level down to `id`, ending with it; empty for the top level or an unknown id. */
export function folderTrail(folders: readonly Folder[], id: string | null): Folder[] {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const trail: Folder[] = [];
  for (let f = id ? byId.get(id) : undefined; f && !trail.includes(f); f = f.parentId ? byId.get(f.parentId) : undefined) {
    trail.unshift(f);
  }
  return trail;
}

/** `id` and every folder inside it, however deep. */
export function foldersWithin(folders: readonly Folder[], id: string): Set<string> {
  const within = new Set([id]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const f of folders) {
      if (f.parentId && within.has(f.parentId) && !within.has(f.id)) {
        within.add(f.id);
        grew = true;
      }
    }
  }
  return within;
}

/** The read-only folder listing the Canvas course's Pages and Files; not stored. */
export const FROM_CANVAS = "canvas";

/** Where a row lives: "From Canvas" (a Canvas Page or File), a folder's id, or null for the top level. */
export const placeOf = (r: MaterialRow) => (r.canvas ? FROM_CANVAS : r.folderId);

/**
 * What the Materials tab shows in a place (`here`: a folder's id,
 * FROM_CANVAS, or null for the top level): its folders and materials, and
 * what a search there looks through, everywhere unless `within` (this place
 * and the folders inside it).
 */
export function folderView(rows: readonly MaterialRow[], folders: readonly Folder[], here: string | null, within: boolean) {
  const subfolders = here === FROM_CANVAS ? [] : folders.filter((f) => f.parentId === here);
  // What's in Trash shows only when the filter asks for it, so never in a folder's own list.
  const listed = rows.filter((r) => placeOf(r) === here && !r.trashedAt);
  if (!within || here === null) return { subfolders, listed, searched: [...rows], searchedFolders: [...folders] };
  if (here === FROM_CANVAS) return { subfolders, listed, searched: rows.filter((r) => r.canvas), searchedFolders: [] };
  const scope = foldersWithin(folders, here);
  return {
    subfolders,
    listed,
    searched: rows.filter((r) => scope.has(placeOf(r) ?? "")),
    searchedFolders: folders.filter((f) => scope.has(f.id) && f.id !== here),
  };
}

function cleanName(raw: string): string | { reason: string } {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) return { reason: "Give the folder a name." };
  if (name.length > FOLDER_NAME_MAX) return { reason: `Keep the name to ${FOLDER_NAME_MAX} characters.` };
  return name;
}

const TAKEN = (name: string) => `There's already a folder called "${name}" here.`;

/**
 * Makes a folder inside `parentId` (null: the top level). `id` is
 * client-generated, so a retried submit makes one folder.
 */
export async function createFolder(
  db: Db,
  actor: Actor,
  courseId: string,
  input: { id: string; parentId: string | null; name: string },
): Promise<FolderResult> {
  if (!(await getTaughtCourse(db, actor, courseId))) return { ok: false, reason: notTeachingReason(actor) };
  const name = cleanName(input.name);
  if (typeof name !== "string") return { ok: false, ...name };
  if (!UUID.test(input.id)) return { ok: false, reason: "Reload the page and try again." };
  if (input.parentId && !(await folderIn(db, courseId, input.parentId))) return { ok: false, reason: "That folder is gone. Reload the page." };
  await db.query(
    `insert into material_folders (id, course_id, parent_id, name, created_by) values ($1, $2, $3, $4, $5) on conflict do nothing`,
    [input.id, courseId, input.parentId, name, actor.userId],
  );
  // Made now, or by the first of two submits; otherwise the name was taken.
  const made = await db.query("select 1 from material_folders where id = $1 and course_id = $2", [input.id, courseId]);
  return made.length > 0 ? { ok: true } : { ok: false, reason: TAKEN(name) };
}

/** Renames one of the course's folders. */
export async function renameFolder(db: Db, actor: Actor, courseId: string, folderId: string, raw: string): Promise<FolderResult> {
  if (!(await getTaughtCourse(db, actor, courseId))) return { ok: false, reason: notTeachingReason(actor) };
  const name = cleanName(raw);
  if (typeof name !== "string") return { ok: false, ...name };
  const folder = await folderIn(db, courseId, folderId);
  if (!folder) return { ok: false, reason: "That folder is gone. Reload the page." };
  const clash = await db.query(
    `select 1 from material_folders
      where course_id = $1 and parent_id is not distinct from $2 and lower(name) = lower($3) and id <> $4`,
    [courseId, folder.parentId, name, folderId],
  );
  if (clash.length > 0) return { ok: false, reason: TAKEN(name) };
  await db.query("update material_folders set name = $2, updated_at = now() where id = $1", [folderId, name]);
  return { ok: true };
}

/** Deletes an empty folder (what's in Trash doesn't count). One with anything in it says so: what's in a folder never goes with it. */
export async function deleteFolder(db: Db, actor: Actor, courseId: string, folderId: string): Promise<FolderResult> {
  if (!(await getTaughtCourse(db, actor, courseId))) return { ok: false, reason: notTeachingReason(actor) };
  // Already gone (a second click): the teacher got what they asked for.
  if (!UUID.test(folderId)) return { ok: true };
  return db.transaction(async (tx) => {
    const [folder] = await tx.query("select id from material_folders where id = $1 and course_id = $2 for update", [folderId, courseId]);
    if (!folder) return { ok: true };
    const [{ held }] = await tx.query<{ held: number }>(
      `select (select count(*) from material_folders where parent_id = $1)
            + (select count(*) from course_content where folder_id = $1 and trashed_at is null)
            + (select count(*) from course_guides where folder_id = $1 and trashed_at is null) as held`,
      [folderId],
    );
    if (Number(held) > 0) return { ok: false, reason: "Move what's in it somewhere else first, then delete the folder." };
    // What's in it and in Trash goes to the top level, so a restore still finds a place.
    for (const { table } of Object.values(MATERIAL_TABLE)) {
      await tx.query(`update ${table} set folder_id = null where folder_id = $1`, [folderId]);
    }
    await tx.query("delete from material_folders where id = $1", [folderId]);
    return { ok: true };
  });
}

/**
 * Moves saved materials into `folderId` (null: the top level). Ones that
 * aren't this course's are left alone. Moving again changes nothing.
 * Returns how many moved.
 */
export async function moveMaterials(
  db: Db,
  actor: Actor,
  courseId: string,
  items: readonly MaterialRef[],
  folderId: string | null,
): Promise<{ ok: true; moved: number } | { ok: false; reason: string }> {
  if (!(await getTaughtCourse(db, actor, courseId))) return { ok: false, reason: notTeachingReason(actor) };
  if (items.length === 0) return { ok: false, reason: "Tick the materials to move first." };
  if (folderId && !(await folderIn(db, courseId, folderId))) return { ok: false, reason: "That folder is gone. Reload the page." };
  let moved = 0;
  for (const seenBy of ["students", "ai"] as const) {
    const ids = items.filter((i) => i.seenBy === seenBy).map((i) => i.id);
    if (ids.length === 0) continue;
    const rows = await db.query(
      `update ${MATERIAL_TABLE[seenBy].table} set folder_id = $3 where course_id = $1 and id = any($2::uuid[]) returning id`,
      [courseId, ids, folderId],
    );
    moved += rows.length;
  }
  return { ok: true, moved };
}

async function folderIn(db: Db, courseId: string, folderId: string): Promise<Folder | null> {
  if (!UUID.test(folderId)) return null;
  const [folder] = await db.query<Folder>(
    `select id, parent_id as "parentId", name from material_folders where id = $1 and course_id = $2`,
    [folderId, courseId],
  );
  return folder ?? null;
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assignToCanvasOn } from "@/activities/assign";
import { layoutAfterChange } from "@/activities/canvas-layout";
import { copyActivity } from "@/activities/copy";
import { editActivity } from "@/activities/edit";
import { moveActivity } from "@/activities/move";
import { setPublished } from "@/activities/publish";
import { setActivityTags } from "@/activities/tags";
import { deleteActivity } from "@/activities/delete";
import { restoreFromTrash, setArchived, trashActivity } from "@/activities/trash";
import { requireActor } from "@/auth/current";
import { clientFor } from "@/canvas/connection";
import type { DeleteState } from "@/components/confirm-delete";
import { db } from "@/db/client";
import { activityAnchor } from "@/tools/catalog";

/**
 * "Copy" and "Copy to this course" on the Activities tab: copies the activity
 * into this course as a draft and opens the copy. `creationKey` is
 * client-generated, so a double click makes one copy.
 */
export async function copyActivityAction(form: FormData): Promise<void> {
  const courseId = String(form.get("courseId") ?? "");
  const copied = await copyActivity(
    db(),
    await requireActor(),
    String(form.get("activityId") ?? ""),
    courseId,
    String(form.get("creationKey") ?? ""),
  );
  // A fixed message on the page, not the reason in the URL: anyone could put text there.
  if (!copied.ok) redirect(`/courses/${courseId}?copyerror=1`);
  redirect(`/courses/${courseId}/activities/${copied.id}`);
}

/**
 * The trash button on an Activities row, after the teacher confirms (D-041).
 * `confirmed` is the "delete the students' work too" box; it's required only
 * once a student has started.
 */
export async function deleteActivityAction(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const deleted = await deleteActivity(db(), await requireActor(), String(form.get("activityId") ?? ""), form.get("confirmed") === "1");
  if (!deleted.ok) return { error: deleted.reason };
  redirect(`/courses/${deleted.courseId}?deleted=1`);
}

export type TrashState = { error?: string };

/**
 * "Move to trash" on an Activities row (D-061). `confirmed` is the "their
 * work goes when Trash empties" box, required only once a student has
 * started. The list then says where it went, with Undo.
 */
export async function trashActivityAction(_prev: TrashState, form: FormData): Promise<TrashState> {
  const activityId = String(form.get("activityId") ?? "");
  const trashed = await trashActivity(db(), await requireActor(), activityId, form.get("confirmed") === "1");
  if (!trashed.ok) return { error: trashed.reason };
  redirect(`/courses/${trashed.courseId}?trashed=${activityId}`);
}

/** Restore (from Trash) and Unarchive on a row, and Undo after trashing or archiving: back in the list where it was. */
export async function restoreActivityAction(form: FormData): Promise<void> {
  const activityId = String(form.get("activityId") ?? "");
  const actor = await requireActor();
  const back = form.get("from") === "archive" ? await setArchived(db(), actor, activityId, false) : await restoreFromTrash(db(), actor, activityId);
  if (back.ok) redirect(`/courses/${back.courseId}#${activityAnchor(activityId)}`);
}

/** Archive on a row (D-061): hidden from the list until the teacher filters for it. */
export async function archiveActivityAction(form: FormData): Promise<void> {
  const activityId = String(form.get("activityId") ?? "");
  const archived = await setArchived(db(), await requireActor(), activityId, true);
  if (archived.ok) redirect(`/courses/${archived.courseId}?archived=${activityId}`);
}

export type PublishState = { error?: string; note?: string };

/**
 * The publish switch on an Activities row (D-061): publishes or unpublishes
 * in DALAA and on its Canvas assignment. A refusal or a note shows on the page.
 */
export async function publishAction(_prev: PublishState, form: FormData): Promise<PublishState> {
  const actor = await requireActor();
  // A token that can't be read is the same as no connection: the refusal says to connect.
  const canvas = await clientFor(db(), actor).catch(() => null);
  const result = await setPublished(db(), actor, canvas, String(form.get("activityId") ?? ""), form.get("publish") === "1");
  if (!result.ok) return { error: result.reason };
  revalidatePath(`/courses/${String(form.get("courseId") ?? "")}`);
  return { note: result.note };
}

export type EditState = { error?: string; saved?: number };

/**
 * The Edit Activity popup's Save (D-061). The due date arrives as an ISO
 * string (the browser converts the teacher's time); blank is none. Points
 * blank leaves them as they are.
 */
export async function editActivityAction(_prev: EditState, form: FormData): Promise<EditState> {
  const actor = await requireActor();
  const due = String(form.get("dueAt") ?? "");
  const dueAt = due ? new Date(due) : null;
  if (dueAt && Number.isNaN(dueAt.getTime())) return { error: "That due date isn't a date." };
  const pointsText = String(form.get("points") ?? "").trim();
  const points = pointsText ? Number(pointsText) : null;
  if (points !== null && !Number.isFinite(points)) return { error: "Points must be a number." };

  const canvas = await clientFor(db(), actor).catch(() => null);
  const result = await editActivity(db(), actor, canvas, String(form.get("activityId") ?? ""), {
    title: String(form.get("title") ?? ""),
    dueAt,
    points,
  });
  if (!result.ok) return { error: result.reason };
  revalidatePath(`/courses/${String(form.get("courseId") ?? "")}`);
  return { saved: Date.now() };
}

export type MoveState = { error?: string; moved?: number };

/**
 * ⋮ › Move to… (D-061). `groupId` blank is "Not in Canvas yet". Moving one
 * not in Canvas into a Canvas group doesn't assign it, so the list then asks
 * "Assign it now?" (`?assignnow=`). The row has moved to another group by
 * then, so the question is the page's, not the row's popup's.
 */
export async function moveActivityAction(_prev: MoveState, form: FormData): Promise<MoveState> {
  const group = String(form.get("groupId") ?? "");
  const error = await move(String(form.get("courseId") ?? ""), String(form.get("activityId") ?? ""), group || null, undefined);
  return error ? { error } : { moved: Date.now() };
}

/**
 * Dropping a dragged row, or moving it with the arrow keys (D-061): to
 * `groupId` (null: "Not in Canvas yet"), above `before` (null: the end).
 * Returns why not, or nothing.
 */
export async function dropActivityAction(
  courseId: string,
  activityId: string,
  groupId: string | null,
  before: string | null,
): Promise<string | undefined> {
  return move(courseId, activityId, groupId, before);
}

async function move(courseId: string, activityId: string, groupId: string | null, before: string | null | undefined) {
  const actor = await requireActor();
  const canvas = await clientFor(db(), actor).catch(() => null);
  const result = await moveActivity(db(), actor, canvas, activityId, groupId, before);
  if (!result.ok) return result.reason;
  await layoutAfterChange(db(), actor, courseId);
  if (result.assignNow && assignToCanvasOn()) redirect(`/courses/${courseId}?assignnow=${activityId}#${activityAnchor(activityId)}`);
  revalidatePath(`/courses/${courseId}`);
}

export type TagState = { error?: string; saved?: number };

/**
 * Tags… on an Activities row (D-061): the ticked tags (`tagId`, repeated)
 * stay or go on, the rest it sees come off, and each `newTag` becomes one of
 * the teacher's tags and goes on.
 */
export async function tagActivityAction(_prev: TagState, form: FormData): Promise<TagState> {
  const result = await setActivityTags(
    db(),
    await requireActor(),
    String(form.get("activityId") ?? ""),
    form.getAll("tagId").map(String),
    form.getAll("newTag").map(String),
  );
  if (!result.ok) return { error: result.reason };
  revalidatePath(`/courses/${String(form.get("courseId") ?? "")}`);
  return { saved: Date.now() };
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { copyActivity } from "@/activities/copy";
import { editActivity } from "@/activities/edit";
import { setPublished } from "@/activities/publish";
import { deleteActivity } from "@/activities/delete";
import { requireActor } from "@/auth/current";
import { clientFor } from "@/canvas/connection";
import type { DeleteState } from "@/components/confirm-delete";
import { db } from "@/db/client";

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

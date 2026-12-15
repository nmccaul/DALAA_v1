/**
 * The publish switch (D-061): one switch for whether students can see an
 * activity, in DALAA and on its Canvas assignment. Canvas is asked first, and
 * DALAA changes only once Canvas has confirmed, so the two never disagree
 * because of a failed call. An activity added from Canvas by hand has no
 * assignment DALAA can change: DALAA switches and says to change it there too.
 */

import { CanvasError } from "@/canvas/client";
import type { TeacherCanvas } from "@/canvas/connection";
import { canvasIdOf, taughtCourse } from "@/courses/class-list";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { whatsMissing } from "@/tools/screens";
import { getTaughtActivity } from "./store";

/**
 * Why an activity can't be published yet, or null when it's Ready: the one
 * check for the publish switch and for Assign's "Students can see it now".
 */
export function notReadyReason(activity: Parameters<typeof whatsMissing>[0]): string | null {
  const missing = whatsMissing(activity);
  return missing.length > 0 ? `Finish setting it up before you publish: ${missing.join(" ")}` : null;
}

export type PublishResult = { ok: true; note?: string } | { ok: false; reason: string };

export async function setPublished(
  db: Db,
  actor: Actor,
  canvas: TeacherCanvas | null,
  activityId: string,
  publish: boolean,
): Promise<PublishResult> {
  const activity = await getTaughtActivity(db, actor, activityId);
  if (!activity) return { ok: false, reason: "That activity isn't one of yours." };
  const notReady = publish ? notReadyReason(activity) : null;
  if (notReady) return { ok: false, reason: notReady };
  if ((activity.status === "published") === publish) return { ok: true };

  const [row] = await db.query<{ canvas_assignment_id: string | null; lti_resource_link_id: string | null }>(
    "select canvas_assignment_id, lti_resource_link_id from activities where id = $1",
    [activity.id],
  );
  let note: string | undefined;
  if (row.canvas_assignment_id) {
    const course = await taughtCourse(db, actor, activity.courseId);
    if (!canvas || !course?.canvas_course_id) {
      return { ok: false, reason: "Connect Canvas first: this activity is in Canvas Assignments, so the switch changes it there too." };
    }
    try {
      await canvas.client.updateAssignment(canvasIdOf(course.canvas_course_id), Number(row.canvas_assignment_id), {
        published: publish,
      });
    } catch (e) {
      if (!(e instanceof CanvasError)) throw e;
      return { ok: false, reason: canvasRefusal(e, publish) };
    }
  } else if (row.lti_resource_link_id) {
    note = publish
      ? "Published in DALAA. It was added from Canvas, so publish it there too if it isn't."
      : "Unpublished in DALAA. It was added from Canvas, so unpublish it there too.";
  }
  await db.query("update activities set status = $2, updated_at = now() where id = $1", [
    activity.id,
    publish ? "published" : "draft",
  ]);
  return { ok: true, note };
}

function canvasRefusal(e: CanvasError, publish: boolean): string {
  switch (e.kind) {
    case "token-rejected":
      return "Canvas didn't accept your connection. Reconnect Canvas and try again.";
    case "forbidden":
      return "Canvas won't let your account change this assignment.";
    case "not-found":
      return "Its Canvas assignment isn't in Canvas anymore.";
    case "bad-response":
      // Canvas won't unpublish an assignment that has submissions.
      return publish
        ? "Canvas didn't publish the assignment. Try again, or publish it in Canvas."
        : "Canvas won't unpublish it, usually because students have already submitted. Nothing was changed.";
    default:
      return "Canvas didn't answer. Nothing was changed; try again in a minute.";
  }
}

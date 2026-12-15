/**
 * The Edit Activity popup (D-061, copied from Canvas's): name, due date and
 * points. Points scale the tool's parts (rubric criteria) to whole points
 * (scale.ts). An activity Assign put in Canvas changes there first, and DALAA
 * saves only once Canvas has confirmed. One added from Canvas by hand keeps
 * its due date and points, which are Canvas's.
 */

import { CanvasError } from "@/canvas/client";
import type { TeacherCanvas } from "@/canvas/connection";
import { canvasIdOf, taughtCourse } from "@/courses/class-list";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { screensFor } from "@/tools/screens";
import { scaleToTotal } from "./scale";
import { getTaughtActivity } from "./store";

/** The longest name, as Study Chat's scenario title allows. */
export const MAX_NAME = 120;

/** `points` null: leave them as they are. */
export type EditRequest = { title: string; dueAt: Date | null; points: number | null };

export type EditResult = { ok: true } | { ok: false; reason: string };

export async function editActivity(
  db: Db,
  actor: Actor,
  canvas: TeacherCanvas | null,
  activityId: string,
  request: EditRequest,
): Promise<EditResult> {
  const activity = await getTaughtActivity(db, actor, activityId);
  if (!activity) return { ok: false, reason: "That activity isn't one of yours." };
  const title = request.title.trim().replace(/\s+/g, " ");
  if (!title) return { ok: false, reason: "Give it a name." };
  if (title.length > MAX_NAME) return { ok: false, reason: `Keep the name to ${MAX_NAME} characters.` };

  const hook = screensFor(activity.tool)?.quickEdit;
  let settings = activity.settings;
  let points = activity.points;
  if (hook) {
    const parts = hook.parts(activity.settings);
    let scaled = parts;
    if (request.points !== null && request.points !== activity.points) {
      if (parts.length === 0) return { ok: false, reason: "Add rubric criteria first: its points are theirs added up." };
      const next = scaleToTotal(parts, request.points);
      if (!next) return { ok: false, reason: `Points must be a whole number, at least ${parts.length}: each rubric criterion needs 1.` };
      scaled = next;
    }
    try {
      settings = hook.apply(activity.settings, { title, parts: scaled });
    } catch {
      return { ok: false, reason: "Open More options to finish its settings first." };
    }
    points = parts.length > 0 ? scaled.reduce((s, p) => s + p, 0) : activity.points;
  } else if (title !== activity.title || (request.points !== null && request.points !== activity.points)) {
    return { ok: false, reason: "Change its name and points under More options." };
  }

  const [row] = await db.query<{ canvas_assignment_id: string | null; lti_resource_link_id: string | null; due_at: Date | null }>(
    "select canvas_assignment_id, lti_resource_link_id, due_at from activities where id = $1",
    [activity.id],
  );
  const dueChanged = (row.due_at?.getTime() ?? null) !== (request.dueAt?.getTime() ?? null);
  if (row.canvas_assignment_id) {
    const course = await taughtCourse(db, actor, activity.courseId);
    if (!canvas || !course?.canvas_course_id) {
      return { ok: false, reason: "Connect Canvas first: this activity is in Canvas Assignments, so it changes there too." };
    }
    try {
      await canvas.client.updateAssignment(canvasIdOf(course.canvas_course_id), Number(row.canvas_assignment_id), {
        name: title,
        ...(points !== null && { pointsPossible: points }),
        dueAt: request.dueAt,
      });
    } catch (e) {
      if (!(e instanceof CanvasError)) throw e;
      return { ok: false, reason: canvasRefusal(e) };
    }
  } else if (row.lti_resource_link_id && (dueChanged || points !== activity.points)) {
    return { ok: false, reason: "It was added from Canvas, so change its due date and points in Canvas." };
  }

  await db.query(
    "update activities set title = $2, settings = $3::text::jsonb, points = $4, due_at = $5, updated_at = now() where id = $1",
    [activity.id, title, JSON.stringify(settings), points, request.dueAt],
  );
  return { ok: true };
}

function canvasRefusal(e: CanvasError): string {
  switch (e.kind) {
    case "token-rejected":
      return "Canvas didn't accept your connection. Reconnect Canvas and try again.";
    case "forbidden":
      return "Canvas won't let your account change this assignment.";
    case "not-found":
      return "Its Canvas assignment isn't in Canvas anymore.";
    case "bad-response":
      return "Canvas didn't accept the change. Check the due date and points. Nothing was changed.";
    default:
      return "Canvas didn't answer. Nothing was changed; try again in a minute.";
  }
}

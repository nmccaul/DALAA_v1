/**
 * ⋮ › Move to… (D-061): moving an activity to another group of the list.
 *
 * - One Assign put in Canvas moves there: its Canvas assignment changes group,
 *   and DALAA records nothing (Canvas says where it is).
 * - One not in Canvas yet is only put in the group; it isn't assigned. The
 *   list shows it there as "Not assigned yet", and Assign makes its Canvas
 *   assignment in that group.
 * - Nothing in Canvas moves back to "Not in Canvas yet": DALAA never deletes
 *   from Canvas, so the teacher deletes the assignment there first.
 *
 * Dragging a row (`before` given) also places it: one in Canvas goes just
 * above that activity's assignment in Canvas's order, or at the end of the
 * group. Canvas keeps that order; DALAA keeps none of its own, so dragging
 * one not in Canvas only changes its group.
 */

import { CanvasError, inCanvasOrder } from "@/canvas/client";
import type { TeacherCanvas } from "@/canvas/connection";
import { canvasIdOf, taughtCourse } from "@/courses/class-list";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { assignmentFor } from "./canvas-layout";
import { getTaughtActivity } from "./store";

/** Why something in Canvas can't move to "Not in Canvas yet", said before the teacher tries. */
export const STAYS_IN_CANVAS = "To take it out of Canvas, delete its assignment in Canvas first. DALAA never deletes from Canvas.";

export type MoveResult = { ok: true; assignNow: boolean } | { ok: false; reason: string };

/**
 * `groupId` null: "Not in Canvas yet". `before`: the activity it was dropped
 * above, null for the end of the group, left out (Move to…) for no place.
 */
export async function moveActivity(
  db: Db,
  actor: Actor,
  canvas: TeacherCanvas | null,
  activityId: string,
  groupId: string | null,
  before?: string | null,
): Promise<MoveResult> {
  const activity = await getTaughtActivity(db, actor, activityId);
  if (!activity) return { ok: false, reason: "That activity isn't one of yours." };
  if (groupId !== null && !/^[0-9]+$/.test(groupId)) return { ok: false, reason: "Pick a group from the list." };
  const [row] = await db.query<Links>(`select ${LINKS} from activities where id = $1`, [activity.id]);

  if (row.canvas_assignment_id) {
    if (groupId === null) return { ok: false, reason: STAYS_IN_CANVAS };
    const course = await taughtCourse(db, actor, activity.courseId);
    if (!canvas || !course?.canvas_course_id) {
      return { ok: false, reason: "Connect Canvas first: this activity is in Canvas Assignments, so it moves there." };
    }
    const canvasCourseId = canvasIdOf(course.canvas_course_id);
    try {
      let position: number | undefined;
      if (before !== undefined) {
        const group = (await canvas.client.assignmentGroupsWithAssignments(canvasCourseId)).find((g) => String(g.id) === groupId);
        if (!group) return { ok: false, reason: "Canvas doesn't have that group anymore. Reload the page to see its groups." };
        const others = inCanvasOrder(group.assignments ?? []).filter((a) => String(a.id) !== row.canvas_assignment_id);
        const anchor = before === null ? null : await placeable(db, actor, before);
        const at = anchor ? others.findIndex((a) => a.id === assignmentFor(anchor, others)?.id) : -1;
        position = at < 0 ? others.length + 1 : at + 1;
      }
      await canvas.client.updateAssignment(canvasCourseId, Number(row.canvas_assignment_id), {
        groupId: Number(groupId),
        ...(position !== undefined && { position }),
      });
    } catch (e) {
      if (!(e instanceof CanvasError)) throw e;
      return { ok: false, reason: canvasRefusal(e) };
    }
    return { ok: true, assignNow: false };
  }
  if (row.lti_resource_link_id) {
    return { ok: false, reason: "It was added from Canvas, so move it in Canvas Assignments." };
  }

  // Dragged within the group it's already in: DALAA keeps no order for these.
  if (before !== undefined && groupId === row.canvas_group_id) return { ok: true, assignNow: false };
  await db.query("update activities set canvas_group_id = $2, updated_at = now() where id = $1", [activity.id, groupId]);
  return { ok: true, assignNow: groupId !== null };
}

type Links = { canvas_assignment_id: string | null; lti_resource_link_id: string | null; canvas_group_id: string | null };
const LINKS = "canvas_assignment_id, lti_resource_link_id, canvas_group_id";

/** The activity a row was dropped above, as assignmentFor reads it; null if it isn't one of the teacher's. */
async function placeable(db: Db, actor: Actor, activityId: string) {
  const activity = await getTaughtActivity(db, actor, activityId);
  if (!activity) return null;
  const [row] = await db.query<Links>(`select ${LINKS} from activities where id = $1`, [activity.id]);
  return {
    id: activity.id,
    assigned: true,
    canvasAssignmentId: row.canvas_assignment_id,
    ltiResourceLinkId: row.lti_resource_link_id,
    canvasGroupId: row.canvas_group_id,
  };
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
      return "Canvas didn't accept that group. Reload the page to see Canvas's groups. Nothing was moved.";
    default:
      return "Canvas didn't answer. Nothing was moved; try again in a minute.";
  }
}

/**
 * The Activities tab grouped like Canvas Assignments (D-061): the course's
 * assignment groups in Canvas's order, each activity in the group its Canvas
 * assignment is in, with the module it's in, then "Not in Canvas yet". Read
 * only: nothing here changes Canvas (moving is move.ts). Reads through the teacher's own Canvas
 * client (src/canvas/connection.ts).
 */

import { CanvasError, inCanvasOrder, type CanvasAssignment, type CanvasClient } from "@/canvas/client";
import { clientFor } from "@/canvas/connection";
import { VaultError } from "@/canvas/vault";
import { canvasIdOf, taughtCourse } from "@/courses/class-list";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { NOT_IN_CANVAS_ANCHOR } from "@/tools/catalog";

/** What the list needs from Canvas: its groups with their assignments, and each assignment's module. */
export type CanvasLayout = {
  groups: { id: number; name: string; weight: number | null; assignments: CanvasAssignment[] }[];
  /** Module name by assignment id. An assignment in several modules shows the first. */
  moduleOf: Map<number, string>;
};

/** Reads the layout from Canvas. Throws CanvasError like any other Canvas call. */
export async function loadCanvasLayout(client: CanvasClient, canvasCourseId: number): Promise<CanvasLayout> {
  const [course, groups, modules] = await Promise.all([
    client.course(canvasCourseId),
    client.assignmentGroupsWithAssignments(canvasCourseId),
    client.modules(canvasCourseId),
  ]);
  const moduleOf = new Map<number, string>();
  const sorted = [...modules].sort((a, b) => a.position - b.position);
  // Canvas leaves `items` out of a module with many; read those on their own, a few at a time (the page waits on them).
  const items = await mapLimit(sorted, MODULE_READS, (m) =>
    m.items ? Promise.resolve(m.items) : m.items_count > 0 ? client.moduleItems(canvasCourseId, m.id) : Promise.resolve([]),
  );
  for (const [i, m] of sorted.entries()) {
    for (const item of items[i]) {
      if (item.type === "Assignment" && item.content_id !== undefined && !moduleOf.has(item.content_id)) {
        moduleOf.set(item.content_id, m.name);
      }
    }
  }
  const weighted = course.apply_assignment_group_weights === true;
  return {
    groups: [...groups]
      .sort((a, b) => a.position - b.position)
      .map((g) => ({
        id: g.id,
        name: g.name,
        weight: weighted ? (g.group_weight ?? 0) : null,
        assignments: inCanvasOrder(g.assignments ?? []),
      })),
    moduleOf,
  };
}

/** How many module item reads run at once: fast enough for the page, gentle on Canvas's throttle. */
const MODULE_READS = 4;

/** `run` over `items`, at most `limit` at a time, results in `items`' order. Rejects with the first failure. */
async function mapLimit<T, R>(items: readonly T[], limit: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await run(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** Why the list isn't grouped like Canvas. */
export type LayoutProblem = "not-connected" | "not-linked" | "reconnect" | "unavailable";

/** Each problem in a sentence, after which the list shows "In Canvas" and "Not in Canvas yet". */
export const LAYOUT_PROBLEM: Record<Exclude<LayoutProblem, "not-connected">, string> = {
  "not-linked": "This course isn't connected to a Canvas course, so Canvas's assignment groups aren't shown.",
  reconnect: "Canvas didn't accept your connection. Reconnect Canvas to see its assignment groups and modules.",
  unavailable: "We couldn't reach Canvas just now, so its assignment groups aren't shown. Try again in a minute.",
};

/** The course's Canvas layout through this teacher's own connection, or why there isn't one. */
export async function courseCanvasLayout(
  db: Db,
  actor: Actor,
  courseId: string,
): Promise<{ layout: CanvasLayout } | { problem: LayoutProblem }> {
  const course = await taughtCourse(db, actor, courseId);
  if (!course?.canvas_course_id) return { problem: "not-linked" };
  try {
    const canvas = await clientFor(db, actor);
    if (!canvas) return { problem: "not-connected" };
    return { layout: await loadCanvasLayout(canvas.client, canvasIdOf(course.canvas_course_id)) };
  } catch (e) {
    if (e instanceof VaultError) return { problem: "reconnect" };
    if (!(e instanceof CanvasError)) throw e;
    return { problem: e.kind === "token-rejected" ? "reconnect" : "unavailable" };
  }
}

/** What placing an activity reads. */
export type Placeable = {
  id: string;
  assigned: boolean;
  canvasAssignmentId: string | null;
  ltiResourceLinkId: string | null;
  /** The group it was put in before being assigned; it shows there, flagged as not assigned yet. */
  canvasGroupId: string | null;
};

/** A group of the list: a Canvas assignment group, "In Canvas" for what couldn't be placed, or "Not in Canvas yet". */
export type ListGroup<T> = {
  /** Also its page anchor; "Not in Canvas yet" is NOT_IN_CANVAS_ANCHOR. */
  key: string;
  title: string;
  /** Percent of the grade; null when the course doesn't weight groups. */
  weight: number | null;
  rows: { activity: T; module: string | null }[];
};

/**
 * The Canvas assignment that launches this activity: the one Assign made
 * (`canvas_assignment_id`), else one whose launch URL names it, else one
 * Canvas launches with the resource link it was opened from (an activity
 * added from Canvas, D-034).
 */
export function assignmentFor(activity: Placeable, assignments: readonly CanvasAssignment[]): CanvasAssignment | null {
  const tool = (a: CanvasAssignment) => a.external_tool_tag_attributes ?? null;
  return (
    assignments.find((a) => activity.canvasAssignmentId !== null && String(a.id) === activity.canvasAssignmentId) ??
    assignments.find((a) => launchesActivity(tool(a)?.url, activity.id)) ??
    assignments.find((a) => activity.ltiResourceLinkId !== null && tool(a)?.resource_link_id === activity.ltiResourceLinkId) ??
    null
  );
}

/** Whether a launch URL carries this activity's id (`…/api/lti/launch?activity_id=<id>`, assign.ts). */
function launchesActivity(url: string | undefined, activityId: string): boolean {
  if (!url) return false;
  try {
    return new URL(url).searchParams.get("activity_id") === activityId;
  } catch {
    return false;
  }
}

/**
 * The list's groups. With a layout: every Canvas group in Canvas's order
 * (empty ones too, as Canvas shows them), its activities in Canvas's order,
 * then those put there but not assigned yet; then "In Canvas" for activities
 * in Canvas whose assignment wasn't found; then "Not in Canvas yet", with
 * whatever was put in a group Canvas no longer has. Without one: "In Canvas",
 * then "Not in Canvas yet". Every activity lands in exactly one group.
 */
export function groupActivities<T extends Placeable>(activities: readonly T[], layout: CanvasLayout | null): ListGroup<T>[] {
  const groupIds = new Set(layout?.groups.map((g) => String(g.id)));
  const waitingIn = (a: T) => (!a.assigned && a.canvasGroupId !== null && groupIds.has(a.canvasGroupId) ? a.canvasGroupId : null);
  const notInCanvas = activities.filter((a) => !a.assigned && waitingIn(a) === null).map((activity) => ({ activity, module: null }));
  const inCanvas = activities.filter((a) => a.assigned);
  const all = layout?.groups.flatMap((g) => g.assignments) ?? [];
  const assignmentOf = new Map(inCanvas.map((a) => [a.id, assignmentFor(a, all)?.id ?? null]));
  const groups: ListGroup<T>[] = (layout?.groups ?? []).map((g) => ({
    key: `group-${g.id}`,
    title: g.name,
    weight: g.weight,
    rows: [
      ...g.assignments.flatMap((assignment) =>
        inCanvas
          .filter((a) => assignmentOf.get(a.id) === assignment.id)
          .map((activity) => ({ activity, module: layout!.moduleOf.get(assignment.id) ?? null })),
      ),
      ...activities.filter((a) => waitingIn(a) === String(g.id)).map((activity) => ({ activity, module: null })),
    ],
  }));
  const unplaced = inCanvas.filter((a) => assignmentOf.get(a.id) === null).map((activity) => ({ activity, module: null }));
  if (!layout || unplaced.length > 0) groups.push({ key: "in-canvas", title: "In Canvas", weight: null, rows: unplaced });
  groups.push({ key: NOT_IN_CANVAS_ANCHOR, title: "Not in Canvas yet", weight: null, rows: notInCanvas });
  return groups;
}

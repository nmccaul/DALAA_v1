import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { CanvasError, inCanvasOrder, type CanvasAssignment } from "@/canvas/client";
import type { Actor } from "@/db/scope";
import { createCourse, linkedCourse } from "@/test/course";
import { testDb } from "@/test/db";
import { PRACTICE_LINKED_ACTIVITY_ID, PRACTICE_RESOURCE_LINK_ID } from "@/test/fake-canvas/data";
import { fakeCanvasClient } from "@/test/fake-canvas/server";
import {
  assignmentFor,
  courseCanvasLayout,
  groupActivities,
  loadCanvasLayout,
  refreshCanvasLayout,
  savedCanvasLayout,
  type CanvasLayout,
  type Placeable,
} from "./canvas-layout";

const activity = (id: string, over: Partial<Placeable> = {}): Placeable => ({
  id,
  assigned: true,
  canvasAssignmentId: null,
  ltiResourceLinkId: null,
  canvasGroupId: null,
  ...over,
});

const assignment = (id: number, tool: CanvasAssignment["external_tool_tag_attributes"] = null): CanvasAssignment => ({
  id,
  name: `A${id}`,
  points_possible: 10,
  due_at: null,
  lock_at: null,
  assignment_group_id: 1,
  published: true,
  submission_types: ["external_tool"],
  html_url: "",
  external_tool_tag_attributes: tool,
});

describe("assignmentFor", () => {
  const assigned = assignment(7);
  const byUrl = assignment(8, { url: "https://dalaa.example/api/lti/launch?activity_id=a2", new_tab: false });
  const byLink = assignment(9, { url: "https://dalaa.example/api/lti/launch", new_tab: false, resource_link_id: "rl-3" });
  const all = [byUrl, byLink, assigned];

  it("finds the assignment Assign made, then one whose launch URL names it, then one launched with its link", () => {
    expect(assignmentFor(activity("a1", { canvasAssignmentId: "7" }), all)).toBe(assigned);
    expect(assignmentFor(activity("a2"), all)).toBe(byUrl);
    expect(assignmentFor(activity("a3", { ltiResourceLinkId: "rl-3" }), all)).toBe(byLink);
  });

  it("prefers the assignment Assign made over a URL that also names it", () => {
    expect(assignmentFor(activity("a2", { canvasAssignmentId: "7" }), all)).toBe(assigned);
  });

  it("finds nothing for an activity no assignment launches, or a bad URL", () => {
    expect(assignmentFor(activity("a4", { ltiResourceLinkId: "rl-other" }), all)).toBeNull();
    expect(assignmentFor(activity("a5"), [assignment(10, { url: "not a url", new_tab: false })])).toBeNull();
  });
});

describe("inCanvasOrder", () => {
  it("orders a group's assignments by Canvas's position, whatever order they were listed in", () => {
    const listed = [{ ...assignment(3), position: 3 }, { ...assignment(1), position: 1 }, { ...assignment(2), position: 2 }];
    expect(inCanvasOrder(listed).map((a) => a.id)).toEqual([1, 2, 3]);
  });

  it("keeps the listed order when Canvas sends no position", () => {
    expect(inCanvasOrder([assignment(5), assignment(4)]).map((a) => a.id)).toEqual([5, 4]);
  });
});

describe("groupActivities", () => {
  const layout: CanvasLayout = {
    groups: [
      { id: 1, name: "Chats", weight: 60, assignments: [assignment(11), assignment(12)] },
      { id: 2, name: "Exams", weight: 40, assignments: [] },
    ],
    moduleOf: new Map([[12, "Week 2"]]),
  };

  it("puts each activity in its assignment's group, in Canvas's order, with its module", () => {
    const groups = groupActivities(
      [
        activity("first-in-our-list", { canvasAssignmentId: "12" }),
        activity("second", { canvasAssignmentId: "11" }),
        activity("lost", { canvasAssignmentId: "99" }),
        activity("draft", { assigned: false }),
      ],
      layout,
    );
    expect(groups.map((g) => [g.key, g.title, g.weight, g.rows.map((r) => [r.activity.id, r.module])])).toEqual([
      ["group-1", "Chats", 60, [["second", null], ["first-in-our-list", "Week 2"]]],
      ["group-2", "Exams", 40, []],
      ["in-canvas", "In Canvas", null, [["lost", null]]],
      ["not-in-canvas", "Not in Canvas yet", null, [["draft", null]]],
    ]);
  });

  it("leaves out \"In Canvas\" when every activity in Canvas was placed", () => {
    const groups = groupActivities([activity("x", { canvasAssignmentId: "11" })], layout);
    expect(groups.map((g) => g.key)).toEqual(["group-1", "group-2", "not-in-canvas"]);
  });

  it("without Canvas, shows \"In Canvas\" and \"Not in Canvas yet\"", () => {
    const groups = groupActivities([activity("x"), activity("y", { assigned: false })], null);
    expect(groups.map((g) => [g.key, g.rows.map((r) => r.activity.id)])).toEqual([
      ["in-canvas", ["x"]],
      ["not-in-canvas", ["y"]],
    ]);
  });

  it("shows one put in a Canvas group but not assigned in that group, after its assignments", () => {
    const groups = groupActivities(
      [
        activity("waiting", { assigned: false, canvasGroupId: "1" }),
        activity("in", { canvasAssignmentId: "11" }),
        activity("gone-group", { assigned: false, canvasGroupId: "77" }),
        // Assigned since: Canvas says where it is, not the group it was put in.
        activity("assigned-since", { canvasAssignmentId: "12", canvasGroupId: "2" }),
      ],
      layout,
    );
    expect(groups.map((g) => [g.key, g.rows.map((r) => r.activity.id)])).toEqual([
      ["group-1", ["in", "assigned-since", "waiting"]],
      ["group-2", []],
      ["not-in-canvas", ["gone-group"]],
    ]);
    expect(groupActivities([activity("w", { assigned: false, canvasGroupId: "1" })], null).at(-1)?.rows).toHaveLength(1);
  });

  it("lists every activity exactly once", () => {
    const list = [
      activity("a", { canvasAssignmentId: "11" }),
      activity("b", { canvasAssignmentId: "11" }),
      activity("c"),
      activity("d", { assigned: false }),
      activity("e", { assigned: false, canvasGroupId: "2" }),
    ];
    for (const l of [layout, null]) {
      const ids = groupActivities(list, l).flatMap((g) => g.rows.map((r) => r.activity.id));
      expect(ids.sort()).toEqual(["a", "b", "c", "d", "e"]);
    }
  });
});

describe("loadCanvasLayout", () => {
  it("reads the groups with their weights and assignments, and each assignment's module", async () => {
    const layout = await loadCanvasLayout(fakeCanvasClient(), 1102);
    expect(layout.groups.map((g) => [g.name, g.weight, g.assignments.map((a) => a.id)])).toEqual([
      ["Assignments", 60, [31_001, 31_003]],
      ["Case discussions", 40, [31_002]],
    ]);
    // "Cases" has more items than Canvas lists inline: they're read on their own.
    expect(Object.fromEntries(layout.moduleOf)).toEqual({ 31001: "Week 1: Strategy basics", 31002: "Cases" });
  });

  it("matches activities linked by launch URL and by resource link", async () => {
    const layout = await loadCanvasLayout(fakeCanvasClient(), 1102);
    const groups = groupActivities(
      [activity(PRACTICE_LINKED_ACTIVITY_ID), activity("from-canvas", { ltiResourceLinkId: PRACTICE_RESOURCE_LINK_ID })],
      layout,
    );
    expect(groups.map((g) => g.rows.map((r) => [r.activity.id, r.module]))).toEqual([
      [[PRACTICE_LINKED_ACTIVITY_ID, "Week 1: Strategy basics"]],
      [["from-canvas", "Cases"]],
      [],
    ]);
  });

  it("shows no weights when the course doesn't weight its groups", async () => {
    const layout = await loadCanvasLayout(fakeCanvasClient(), 1101);
    expect(layout.groups.map((g) => g.weight)).toEqual([null, null]);
  });

  it("raises when Canvas throttles (403), never returning part of a layout", async () => {
    await expect(loadCanvasLayout(fakeCanvasClient("practice-throttled"), 1102)).rejects.toBeInstanceOf(CanvasError);
  });
});

describe("courseCanvasLayout", () => {
  it("says why there's no layout: a course not linked to Canvas, or a teacher not connected", async () => {
    const db = await testDb();
    const [{ id: inst }] = await db.query<{ id: string }>("select id from institutions");
    const [{ id }] = await db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, 'prof', 'prof') returning id",
      [inst],
    );
    const prof: Actor = { userId: id, institutionId: inst, netId: "prof", displayName: "prof", isStaff: true, isAdmin: false };
    const plain = await createCourse(db, prof, { creationKey: randomUUID(), code: "X", title: "X", term: "Winter 2027", students: [] });
    expect(await courseCanvasLayout(db, prof, plain.courseId)).toEqual({ problem: "not-linked" });
    expect(await courseCanvasLayout(db, prof, await linkedCourse(db, prof, 1102))).toEqual({ problem: "not-connected" });
  });
});

describe("savedCanvasLayout and refreshCanvasLayout", () => {
  async function connectedTeacher() {
    const db = await testDb();
    const [{ id: inst }] = await db.query<{ id: string }>("select id from institutions");
    const [{ id }] = await db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, 'prof', 'prof') returning id",
      [inst],
    );
    const prof: Actor = { userId: id, institutionId: inst, netId: "prof", displayName: "prof", isStaff: true, isAdmin: false };
    const courseId = await linkedCourse(db, prof, 1102);
    // Only whether a token is stored is read here; Canvas itself is `live`.
    await db.query("insert into canvas_connections (user_id, mode, canvas_user_id, canvas_user_name, token_ciphertext, token_last4) values ($1, 'canvas', 1, 'x', 'sealed', '0000')", [id]);
    return { db, prof, courseId };
  }
  const fromCanvas = (name: string): CanvasLayout => ({
    groups: [{ id: 1, name, weight: null, assignments: [assignment(11)] }],
    moduleOf: new Map([[11, "Week 1"]]),
  });
  const live = (layout: CanvasLayout) => async () => ({ layout });

  it("has nothing saved at first, then shows what Canvas last gave, fresh", async () => {
    const { db, prof, courseId } = await connectedTeacher();
    expect(await savedCanvasLayout(db, prof, courseId)).toEqual({ layout: null, fresh: false });
    expect(await refreshCanvasLayout(db, prof, courseId, live(fromCanvas("Chats")))).toMatchObject({ changed: true });
    expect(await savedCanvasLayout(db, prof, courseId)).toEqual({ layout: fromCanvas("Chats"), fresh: true });
  });

  it("says changed only when Canvas's layout differs from the saved one", async () => {
    const { db, prof, courseId } = await connectedTeacher();
    await refreshCanvasLayout(db, prof, courseId, live(fromCanvas("Chats")));
    expect(await refreshCanvasLayout(db, prof, courseId, live(fromCanvas("Chats")))).toMatchObject({ changed: false });
    expect(await refreshCanvasLayout(db, prof, courseId, live(fromCanvas("Exams")))).toMatchObject({ changed: true });
  });

  it("isn't fresh once it's old", async () => {
    const { db, prof, courseId } = await connectedTeacher();
    await refreshCanvasLayout(db, prof, courseId, live(fromCanvas("Chats")));
    await db.query("update canvas_layouts set fetched_at = now() - interval '1 minute'");
    expect(await savedCanvasLayout(db, prof, courseId)).toEqual({ layout: fromCanvas("Chats"), fresh: false });
  });

  it("keeps the saved layout when Canvas can't answer, but asks again next time", async () => {
    const { db, prof, courseId } = await connectedTeacher();
    await refreshCanvasLayout(db, prof, courseId, live(fromCanvas("Chats")));
    const down = async () => ({ problem: "unavailable" as const });
    expect(await refreshCanvasLayout(db, prof, courseId, down)).toEqual({ problem: "unavailable" });
    expect(await savedCanvasLayout(db, prof, courseId)).toEqual({ layout: fromCanvas("Chats"), fresh: false });
  });

  it("says why there's nothing to show without asking Canvas", async () => {
    const { db, prof, courseId } = await connectedTeacher();
    const plain = await createCourse(db, prof, { creationKey: randomUUID(), code: "X", title: "X", term: "Winter 2027", students: [] });
    expect(await savedCanvasLayout(db, prof, plain.courseId)).toEqual({ problem: "not-linked" });
    await db.query("delete from canvas_connections");
    expect(await savedCanvasLayout(db, prof, courseId)).toEqual({ problem: "not-connected" });
  });

  it("keeps each teacher's saved layout their own", async () => {
    const { db, prof, courseId } = await connectedTeacher();
    await refreshCanvasLayout(db, prof, courseId, live(fromCanvas("Chats")));
    const other: Actor = { ...prof, userId: randomUUID() };
    expect(await savedCanvasLayout(db, other, courseId)).toEqual({ problem: "not-linked" });
  });
});

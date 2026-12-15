import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { testDb } from "@/test/db";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import {
  createFolder,
  deleteFolder,
  folderTrail,
  folderView,
  foldersWithin,
  FROM_CANVAS,
  listFolders,
  materialRef,
  moveMaterials,
  renameFolder,
  type Folder,
} from "./folders";
import { saveGuide } from "./guide";
import { updateMaterial } from "./material";
import { listCourseMaterials, type MaterialRow } from "./materials";
import { saveContent } from "./store";

describe("folderTrail and foldersWithin", () => {
  const folders: Folder[] = [
    { id: "unit1", parentId: null, name: "Unit 1" },
    { id: "week1", parentId: "unit1", name: "Week 1" },
    { id: "day1", parentId: "week1", name: "Day 1" },
    { id: "unit2", parentId: null, name: "Unit 2" },
  ];

  it("names the folders from the top level down", () => {
    expect(folderTrail(folders, "day1").map((f) => f.name)).toEqual(["Unit 1", "Week 1", "Day 1"]);
    expect(folderTrail(folders, null)).toEqual([]);
    expect(folderTrail(folders, "gone")).toEqual([]);
  });

  it("finds every folder inside one, however deep, and not its neighbours", () => {
    expect([...foldersWithin(folders, "unit1")].sort()).toEqual(["day1", "unit1", "week1"]);
    expect([...foldersWithin(folders, "unit2")]).toEqual(["unit2"]);
  });

  it("reads a ticked row as a table and an id, and nothing else", () => {
    const id = randomUUID();
    expect(materialRef(`ai:${id}`)).toEqual({ seenBy: "ai", id });
    expect(materialRef(`students:${id}`)).toEqual({ seenBy: "students", id });
    expect(materialRef(`canvas:${id}`)).toBeNull();
    expect(materialRef("students:'; drop table x")).toBeNull();
  });
});

describe("material folders", () => {
  let db: Db;
  let inst: string;
  let prof: Actor;
  let other: Actor;
  let course: string;

  const actor = async (netId: string): Promise<Actor> => {
    const [{ id }] = await db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, $2, $2) returning id",
      [inst, netId],
    );
    return { userId: id, institutionId: inst, netId, displayName: netId, isStaff: true, isAdmin: false };
  };
  const newCourse = async (owner: Actor) => {
    const [{ id }] = await db.query<{ id: string }>(
      "insert into courses (institution_id, code, title, term, created_by) values ($1, 'C', 'C', 'W27', $2) returning id",
      [inst, owner.userId],
    );
    await db.query("insert into course_members (course_id, user_id, role) values ($1, $2, 'instructor')", [id, owner.userId]);
    return id;
  };
  const paste = (name: string) => ({ kind: "paste" as const, name, text: "Sales fell." });
  const folder = async (name: string, parentId: string | null = null, by = prof, inCourse = course) => {
    const id = randomUUID();
    const made = await createFolder(db, by, inCourse, { id, parentId, name });
    if (!made.ok) throw new Error(made.reason);
    return id;
  };

  beforeEach(async () => {
    db = await testDb();
    [{ id: inst }] = await db.query<{ id: string }>("select id from institutions");
    prof = await actor("prof");
    other = await actor("other");
    course = await newCourse(prof);
  });

  it("makes folders inside folders, once per submit, A to Z", async () => {
    const unit = await folder("  Unit   1 ");
    const id = randomUUID();
    const week = { id, parentId: unit, name: "Week 1" };
    expect(await createFolder(db, prof, course, week)).toEqual({ ok: true });
    expect(await createFolder(db, prof, course, week)).toEqual({ ok: true });
    expect(await listFolders(db, prof, course)).toEqual([
      { id: unit, parentId: null, name: "Unit 1" },
      { id, parentId: unit, name: "Week 1" },
    ]);
  });

  it("keeps one name per place, whatever the case, at the top level too", async () => {
    const unit = await folder("Readings");
    expect(await createFolder(db, prof, course, { id: randomUUID(), parentId: null, name: "readings" })).toMatchObject({
      ok: false,
      reason: expect.stringContaining("already a folder"),
    });
    // Inside another folder the name is free.
    await folder("Readings", unit);
    const notes = await folder("Notes");
    expect(await renameFolder(db, prof, course, notes, "READINGS")).toMatchObject({ ok: false });
    expect(await renameFolder(db, prof, course, notes, "Teaching notes")).toEqual({ ok: true });
    expect((await listFolders(db, prof, course)).map((f) => f.name)).toContain("Teaching notes");
  });

  it("refuses a teacher who doesn't teach the course, and a folder from another course", async () => {
    expect(await createFolder(db, other, course, { id: randomUUID(), parentId: null, name: "Mine" })).toMatchObject({ ok: false });
    expect(await listFolders(db, other, course)).toEqual([]);
    const theirs = await newCourse(other);
    const elsewhere = await folder("Elsewhere", null, other, theirs);
    expect(await createFolder(db, prof, course, { id: randomUUID(), parentId: elsewhere, name: "Inside" })).toMatchObject({ ok: false });
    const reading = await saveContent(db, prof, course, randomUUID(), paste("Case"));
    if (!reading.ok) throw new Error("setup");
    // The database holds the line too: a material only goes in a folder of its own course.
    await expect(db.query("update course_content set folder_id = $1 where id = $2", [elsewhere, reading.content.id])).rejects.toThrow();
  });

  it("moves readings and AI-only notes into a folder and back out, leaving other courses' alone", async () => {
    const unit = await folder("Unit 1");
    const reading = await saveContent(db, prof, course, randomUUID(), paste("Case"));
    const note = await saveGuide(db, prof, course, randomUUID(), paste("Teaching note"));
    const theirs = await newCourse(other);
    const foreign = await saveContent(db, other, theirs, randomUUID(), paste("Not yours"));
    if (!reading.ok || !note.ok || !foreign.ok) throw new Error("setup");
    const items = [
      { seenBy: "students" as const, id: reading.content.id },
      { seenBy: "ai" as const, id: note.content.id },
      { seenBy: "students" as const, id: foreign.content.id },
    ];

    expect(await moveMaterials(db, prof, course, items, unit)).toEqual({ ok: true, moved: 2 });
    expect((await listCourseMaterials(db, prof, course)).map((m) => m.folderId)).toEqual([unit, unit]);
    expect((await listCourseMaterials(db, other, theirs))[0].folderId).toBeNull();
    expect(await moveMaterials(db, prof, course, items, null)).toEqual({ ok: true, moved: 2 });
    expect((await listCourseMaterials(db, prof, course)).map((m) => m.folderId)).toEqual([null, null]);
    expect(await moveMaterials(db, other, course, items, null)).toMatchObject({ ok: false });
  });

  it("deletes only an empty folder", async () => {
    const unit = await folder("Unit 1");
    const week = await folder("Week 1", unit);
    const reading = await saveContent(db, prof, course, randomUUID(), paste("Case"));
    if (!reading.ok) throw new Error("setup");
    await moveMaterials(db, prof, course, [{ seenBy: "students", id: reading.content.id }], week);

    expect(await deleteFolder(db, prof, course, unit)).toMatchObject({ ok: false, reason: expect.stringContaining("Move what's in it") });
    expect(await deleteFolder(db, prof, course, week)).toMatchObject({ ok: false });
    await moveMaterials(db, prof, course, [{ seenBy: "students", id: reading.content.id }], null);
    expect(await deleteFolder(db, prof, course, week)).toEqual({ ok: true });
    expect(await deleteFolder(db, prof, course, unit)).toEqual({ ok: true });
    expect(await deleteFolder(db, prof, course, unit)).toEqual({ ok: true });
    expect(await listFolders(db, prof, course)).toEqual([]);
  });

  it("deletes a folder whose only material is in Trash, moving that to the top level", async () => {
    const unit = await folder("Unit 1");
    const reading = await saveContent(db, prof, course, randomUUID(), paste("Case"));
    if (!reading.ok) throw new Error("setup");
    await moveMaterials(db, prof, course, [{ seenBy: "students", id: reading.content.id }], unit);
    await db.query("update course_content set trashed_at = now() where id = $1", [reading.content.id]);
    expect(await deleteFolder(db, prof, course, unit)).toEqual({ ok: true });
    expect((await listCourseMaterials(db, prof, course))[0]).toMatchObject({ folderId: null, trashedAt: expect.any(Date) });
  });

  it("says who last changed a material: who added it, then who edited it", async () => {
    const coTeacher = await actor("coteacher");
    await db.query("insert into course_members (course_id, user_id, role) values ($1, $2, 'instructor')", [course, coTeacher.userId]);
    const reading = await saveContent(db, prof, course, randomUUID(), paste("Case"));
    if (!reading.ok) throw new Error("setup");
    expect((await listCourseMaterials(db, prof, course))[0].modifiedBy).toBe("prof");
    await updateMaterial(db, coTeacher, course, reading.content.id, { name: "Case", body: "Sales rose." });
    expect((await listCourseMaterials(db, prof, course))[0].modifiedBy).toBe("coteacher");
  });
});

describe("folderView", () => {
  const folders: Folder[] = [
    { id: "unit1", parentId: null, name: "Unit 1" },
    { id: "week1", parentId: "unit1", name: "Week 1" },
    { id: "unit2", parentId: null, name: "Unit 2" },
  ];
  const row = (name: string, folderId: string | null, canvas = false): MaterialRow => ({
    key: name,
    name,
    source: canvas ? "canvas-page" : "paste",
    seenBy: canvas ? "canvas" : "students",
    usedIn: [],
    date: new Date(0),
    modifiedBy: null,
    folderId,
    draft: false,
    trashedAt: null,
    hasFile: false,
    url: null,
    savedId: canvas ? null : name,
    canvas: canvas ? { kind: "page", url: name } : null,
  });
  const trashed = { ...row("trashed", null), trashedAt: new Date(0) };
  const rows = [row("top", null), row("in unit", "unit1"), row("in week", "week1"), row("elsewhere", "unit2"), row("canvas page", null, true), trashed];
  const names = (list: { name: string }[]) => list.map((r) => r.name);

  it("lists a place's own folders and materials, not what's in Trash; Canvas items only under From Canvas", () => {
    const top = folderView(rows, folders, null, false);
    expect(names(top.subfolders)).toEqual(["Unit 1", "Unit 2"]);
    expect(names(top.listed)).toEqual(["top"]);
    expect(names(folderView(rows, folders, "unit1", false).listed)).toEqual(["in unit"]);
    expect(names(folderView(rows, folders, FROM_CANVAS, false).listed)).toEqual(["canvas page"]);
    expect(folderView(rows, folders, FROM_CANVAS, false).subfolders).toEqual([]);
  });

  it("searches everywhere unless told to stay in this folder and the folders inside it", () => {
    // Search covers Trash too; the filter shows it only when asked (list-filter's hidden choices).
    expect(names(folderView(rows, folders, "unit1", false).searched)).toEqual(names(rows));
    const within = folderView(rows, folders, "unit1", true);
    expect(names(within.searched)).toEqual(["in unit", "in week"]);
    expect(names(within.searchedFolders)).toEqual(["Week 1"]);
    expect(names(folderView(rows, folders, FROM_CANVAS, true).searched)).toEqual(["canvas page"]);
    // At the top level, "only here" is everywhere.
    expect(names(folderView(rows, folders, null, true).searched)).toEqual(names(rows));
  });
});

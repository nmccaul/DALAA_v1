import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { setActivityMaterials } from "@/activities/materials";
import { testDb } from "@/test/db";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { saveGuide } from "./guide";
import { markChecked, setSeenBy } from "./material-status";
import { changeMaterialTags, materialTagging } from "./material-tags";
import { emptyMaterialTrash, restoreMaterials, trashMaterials } from "./material-trash";
import { listCourseMaterials, loadMaterialRows } from "./materials";
import { saveContent } from "./store";

describe("materials' status, tags and Trash (D-062)", () => {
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
  const reading = async (name: string, draft = false) => {
    const saved = await saveContent(db, prof, course, randomUUID(), paste(name), { draft });
    if (!saved.ok) throw new Error(saved.reason);
    return saved.content.id;
  };
  const activity = async (title: string, published: boolean, contentIds: string[], guideIds: string[] = []) => {
    const [{ id }] = await db.query<{ id: string }>(
      `insert into activities (course_id, tool, title, settings, created_by, status, points)
       values ($1, 'study-chat', $2, '{}', $3, $4, 10) returning id`,
      [course, title, prof.userId, published ? "published" : "draft"],
    );
    await setActivityMaterials(db, prof, id, { contentIds, guideIds });
    return id;
  };
  const byName = async () => Object.fromEntries((await listCourseMaterials(db, prof, course)).map((m) => [m.name, m]));

  beforeEach(async () => {
    db = await testDb();
    [{ id: inst }] = await db.query<{ id: string }>("select id from institutions");
    prof = await actor("prof");
    other = await actor("other");
    course = await newCourse(prof);
  });

  it("is a draft when added on the Materials tab, until Looks good; saved anywhere else it's checked", async () => {
    const added = await reading("Added on Materials", true);
    await reading("Picked in the wizard");
    expect((await byName())["Added on Materials"].draft).toBe(true);
    expect((await byName())["Picked in the wizard"].draft).toBe(false);
    expect(await markChecked(db, other, course, added)).toMatchObject({ ok: false });
    expect(await markChecked(db, prof, course, added)).toEqual({ ok: true });
    expect((await byName())["Added on Materials"].draft).toBe(false);
  });

  it("hides a reading from students by moving it, keeping its id, its activities and its tags", async () => {
    const id = await reading("Case");
    const used = await activity("Week 1 chat", true, [id]);
    await changeMaterialTags(db, prof, course, [{ seenBy: "students", id }], { add: [], remove: [], newNames: ["Unit 1"] });

    expect(await setSeenBy(db, prof, course, { seenBy: "students", id }, "ai")).toEqual({ ok: true });
    // A second click finds it moved already.
    expect(await setSeenBy(db, prof, course, { seenBy: "students", id }, "ai")).toEqual({ ok: true });
    expect((await byName()).Case).toMatchObject({ id, seenBy: "ai", usedIn: [{ id: used }] });
    expect(await db.query("select 1 from course_content where id = $1", [id])).toEqual([]);
    const { on } = await materialTagging(db, prof, course);
    expect(on.get(`ai:${id}`)).toHaveLength(1);

    expect(await setSeenBy(db, prof, course, { seenBy: "ai", id }, "students")).toEqual({ ok: true });
    expect((await byName()).Case).toMatchObject({ id, seenBy: "students", usedIn: [{ id: used }] });
    expect(await setSeenBy(db, other, course, { seenBy: "students", id }, "ai")).toMatchObject({ ok: false });
  });

  it("asks before a PDF reading goes AI-only, since its pages go", async () => {
    const id = await reading("Scanned case");
    await db.query("insert into content_files (content_id, media_type, bytes) values ($1, 'application/pdf', '\\x25504446')", [id]);
    expect((await byName())["Scanned case"].hasFile).toBe(true);
    expect(await setSeenBy(db, prof, course, { seenBy: "students", id }, "ai")).toMatchObject({ ok: false, confirm: true });
    expect(await setSeenBy(db, prof, course, { seenBy: "students", id }, "ai", true)).toEqual({ ok: true });
    expect(await db.query("select 1 from content_files where content_id = $1", [id])).toEqual([]);
  });

  it("won't trash what a published activity uses (D-041), and restores the rest as they were", async () => {
    const live = await reading("In a live activity");
    const loose = await reading("Not used");
    const note = await saveGuide(db, prof, course, randomUUID(), paste("Note"));
    if (!note.ok) throw new Error("setup");
    await activity("Live chat", true, [live]);
    const items = [
      { seenBy: "students" as const, id: live },
      { seenBy: "students" as const, id: loose },
      { seenBy: "ai" as const, id: note.content.id },
    ];

    expect(await trashMaterials(db, prof, course, items)).toEqual({
      ok: true,
      trashed: items.slice(1),
      refused: [{ name: "In a live activity", activities: ["Live chat"] }],
    });
    expect((await byName())["Not used"].trashedAt).toBeInstanceOf(Date);
    // Trash is left out of the activity wizard's list.
    expect((await loadMaterialRows(db, prof, course)).rows.map((r) => r.name)).toEqual(["In a live activity"]);
    expect((await loadMaterialRows(db, prof, course, { withTrash: true })).rows).toHaveLength(3);

    await restoreMaterials(db, prof, course, items.slice(1, 2));
    expect((await byName())["Not used"].trashedAt).toBeNull();
    expect(await trashMaterials(db, other, course, items)).toMatchObject({ ok: false });
  });

  it("empties Trash after 30 days, taking it out of draft activities too", async () => {
    const old = await reading("Old");
    const recent = await reading("Recent");
    await activity("Draft chat", false, [old]);
    await trashMaterials(db, prof, course, [{ seenBy: "students", id: old }, { seenBy: "students", id: recent }]);
    await db.query("update course_content set trashed_at = now() - interval '31 days' where id = $1", [old]);

    expect(await emptyMaterialTrash(db, other, course)).toBe(0);
    expect(await emptyMaterialTrash(db, prof, course)).toBe(1);
    expect(Object.keys(await byName())).toEqual(["Recent"]);
  });

  it("adds and removes tags on several materials at once, only tags the teacher sees", async () => {
    const a = await reading("A");
    const b = await reading("B");
    const items = [{ seenBy: "students" as const, id: a }, { seenBy: "students" as const, id: b }];
    await changeMaterialTags(db, prof, course, items, { add: [], remove: [], newNames: ["Exam", "Unit 1"] });
    const { tags, on } = await materialTagging(db, prof, course);
    const [exam, unit] = tags.map((t) => t.id);
    expect(on.get(`students:${a}`)?.sort()).toEqual([exam, unit].sort());

    // Doing it twice changes nothing; a removal leaves the other tag alone.
    await changeMaterialTags(db, prof, course, items, { add: [exam], remove: [unit], newNames: [] });
    await changeMaterialTags(db, prof, course, items, { add: [exam], remove: [unit], newNames: [] });
    expect((await materialTagging(db, prof, course)).on.get(`students:${b}`)).toEqual([exam]);

    // Someone else's unshared tag isn't theirs to put on.
    const [{ id: theirs }] = await db.query<{ id: string }>("insert into tags (owner_id, name) values ($1, 'Secret') returning id", [other.userId]);
    await changeMaterialTags(db, prof, course, items, { add: [theirs], remove: [], newNames: [] });
    expect(await db.query("select 1 from material_tags where tag_id = $1", [theirs])).toEqual([]);
    expect(await changeMaterialTags(db, other, course, items, { add: [], remove: [], newNames: ["X"] })).toMatchObject({ ok: false });
  });

  it("keeps a tag on a material once, and on exactly one kind of material", async () => {
    const id = await reading("A");
    const [{ id: tag }] = await db.query<{ id: string }>("insert into tags (owner_id, name) values ($1, 'T') returning id", [prof.userId]);
    await db.query("insert into material_tags (tag_id, content_id) values ($1, $2)", [tag, id]);
    await expect(db.query("insert into material_tags (tag_id, content_id) values ($1, $2)", [tag, id])).rejects.toThrow();
    await expect(db.query("insert into material_tags (tag_id) values ($1)", [tag])).rejects.toThrow();
  });
});

describe("the status migration", () => {
  it("counts every material saved before it as checked", async () => {
    const db = await testDb({ before: "20261215080000_material_status_tags_trash.sql" });
    const [{ id: inst }] = await db.query<{ id: string }>("select id from institutions");
    const [{ id: user }] = await db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, 'p', 'p') returning id",
      [inst],
    );
    const [{ id: course }] = await db.query<{ id: string }>(
      "insert into courses (institution_id, code, title, term, created_by) values ($1, 'C', 'C', 'W27', $2) returning id",
      [inst, user],
    );
    for (const table of ["course_content", "course_guides"]) {
      await db.query(`insert into ${table} (course_id, source, name, body, creation_key, created_by) values ($1, 'paste', 'x', 'x', gen_random_uuid(), $2)`, [
        course,
        user,
      ]);
    }
    await db.migrateRest();
    expect(await db.query("select checked_at is not null as checked from course_content union all select checked_at is not null from course_guides")).toEqual([
      { checked: true },
      { checked: true },
    ]);
  });
});

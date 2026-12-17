import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { linkedCourse } from "@/test/course";
import { testDb } from "@/test/db";
import { courseTagging, setActivityTags, setTagSharing, sharesTags, tagName } from "./tags";

describe("tags", () => {
  let db: Db;
  let prof: Actor;
  let ta: Actor;
  let course: string;
  let activity: string;

  const user = async (netId: string, isStaff = true): Promise<Actor> => {
    const [{ id: inst }] = await db.query<{ id: string }>("select id from institutions");
    const [{ id }] = await db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, $2, $2) returning id",
      [inst, netId],
    );
    return { userId: id, institutionId: inst, netId, displayName: netId, isStaff, isAdmin: false };
  };
  const teaches = (who: Actor, courseId: string, status = "active") =>
    db.query("insert into course_members (course_id, user_id, role, status) values ($1, $2, 'instructor', $3)", [
      courseId,
      who.userId,
      status,
    ]);
  const newActivity = async (courseId: string) => {
    const [{ id }] = await db.query<{ id: string }>(
      `insert into activities (course_id, tool, title, settings, creation_key, created_by)
       values ($1, 'study-chat', 'Harbor Bikes', '{}', $2, $3) returning id`,
      [courseId, randomUUID(), prof.userId],
    );
    return id;
  };
  /** The names of the tags `who` sees on the activity. */
  const seen = async (who: Actor, id = activity) => {
    const { tags, on } = await courseTagging(db, who, course);
    return (on.get(id) ?? []).map((t) => tags.find((x) => x.id === t)!.name).sort();
  };
  const tagIds = async (who: Actor) => (await courseTagging(db, who, course)).tags.map((t) => t.id);

  beforeEach(async () => {
    db = await testDb();
    prof = await user("prof");
    ta = await user("ta");
    course = await linkedCourse(db, prof, 1101);
    await teaches(ta, course);
    activity = await newActivity(course);
  });

  it("reads a tag as typed: trimmed, single spaces, 1 to 40 characters", () => {
    expect(tagName("  Week   3 ")).toBe("Week 3");
    expect(tagName("   ")).toBeNull();
    expect(tagName("x".repeat(41))).toBeNull();
  });

  it("makes new tags the teacher's, one per name whatever the case, and saving twice changes nothing", async () => {
    expect(await setActivityTags(db, prof, activity, [], ["Exam", "week 3"])).toEqual({ ok: true });
    expect(await seen(prof)).toEqual(["Exam", "week 3"]);
    const other = await newActivity(course);
    await setActivityTags(db, prof, other, [], ["EXAM"]);
    expect(await seen(prof, other)).toEqual(["Exam"]);
    expect(await tagIds(prof)).toHaveLength(2);
    await setActivityTags(db, prof, other, [], ["EXAM"]);
    expect(await seen(prof, other)).toEqual(["Exam"]);
    await expect(db.query("insert into tags (owner_id, name) values ($1, 'exam')", [prof.userId])).rejects.toThrow(/duplicate key/);
    await expect(db.query("insert into tags (owner_id, name) values ($1, ' x')", [prof.userId])).rejects.toThrow(/check constraint/);
  });

  it("takes off what's unticked, follows the teacher to their other courses, and refuses a tag too long", async () => {
    await setActivityTags(db, prof, activity, [], ["Exam", "Reading"]);
    const exam = (await courseTagging(db, prof, course)).tags.find((t) => t.name === "Exam")!.id;
    await setActivityTags(db, prof, activity, [exam], []);
    expect(await seen(prof)).toEqual(["Exam"]);
    const elsewhere = await linkedCourse(db, prof, 1102);
    expect((await courseTagging(db, prof, elsewhere)).tags.map((t) => t.name)).toEqual(["Exam", "Reading"]);
    expect(await setActivityTags(db, prof, activity, [], ["x".repeat(41)])).toMatchObject({ ok: false });
  });

  it("shows a teacher's tags to the others who teach the course only while they share them there", async () => {
    await setActivityTags(db, prof, activity, [], ["Exam"]);
    expect(await seen(ta)).toEqual([]);
    expect(await setTagSharing(db, prof, course, true)).toEqual({ ok: true });
    expect(await sharesTags(db, prof, course)).toBe(true);
    expect(await seen(ta)).toEqual(["Exam"]);
    expect((await courseTagging(db, ta, course)).tags).toEqual([expect.objectContaining({ name: "Exam", mine: false, owner: "prof" })]);
    // Shared only here, not in prof's other courses.
    const elsewhere = await linkedCourse(db, prof, 1102);
    await teaches(ta, elsewhere);
    expect((await courseTagging(db, ta, elsewhere)).tags).toEqual([]);
    // A sharer who no longer teaches the course stops showing.
    await db.query("update course_members set status = 'flagged' where course_id = $1 and user_id = $2", [course, prof.userId]);
    expect(await seen(ta)).toEqual([]);
    await db.query("update course_members set status = 'active' where course_id = $1 and user_id = $2", [course, prof.userId]);
    await setTagSharing(db, prof, course, false);
    expect(await seen(ta)).toEqual([]);
  });

  it("lets a co-teacher put shared tags on and off, and leaves tags they can't see alone", async () => {
    await setActivityTags(db, prof, activity, [], ["Exam"]);
    await setActivityTags(db, ta, activity, [], ["TA notes"]);
    // prof doesn't see the TA's tag, so prof's save keeps it.
    await setActivityTags(db, prof, activity, [], []);
    expect(await seen(ta)).toEqual(["TA notes"]);
    await setActivityTags(db, prof, activity, [], ["Exam"]);
    await setTagSharing(db, prof, course, true);
    expect(await seen(ta)).toEqual(["Exam", "TA notes"]);
    await setActivityTags(db, ta, activity, await tagIds(ta), []);
    await setActivityTags(db, ta, activity, [], []);
    expect(await seen(prof)).toEqual([]);
    // A tag id the TA can't see is ignored, not put on.
    const hidden = (await courseTagging(db, prof, course)).tags[0].id;
    await setTagSharing(db, prof, course, false);
    await setActivityTags(db, ta, activity, [hidden], []);
    await setTagSharing(db, prof, course, true);
    expect(await seen(prof)).toEqual([]);
  });

  it("refuses who doesn't teach the course: tagging, sharing and reading", async () => {
    const stranger = await user("stranger");
    expect(await setActivityTags(db, stranger, activity, [], ["Mine"])).toMatchObject({ ok: false });
    expect(await setTagSharing(db, stranger, course, true)).toMatchObject({ ok: false });
    expect(await courseTagging(db, stranger, course)).toEqual({ tags: [], on: new Map() });
    await teaches(stranger, course, "flagged");
    expect(await setActivityTags(db, stranger, activity, [], ["Mine"])).toMatchObject({ ok: false });
  });
});

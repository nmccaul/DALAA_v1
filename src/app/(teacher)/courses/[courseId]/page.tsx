import { randomUUID } from "node:crypto";
import { CheckCircle, Circle } from "@phosphor-icons/react/dist/ssr";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { assignToCanvasOn } from "@/activities/assign";
import { REMINDER_COOKIE, showsReminder } from "@/activities/draft-reminder";
import { listCourseActivities, listOtherCourseActivities, type ActivityRow, type OtherCourseActivity } from "@/activities/queries";
import { loginIdLabel } from "@/auth/login-id";
import { ActivityMenu } from "@/components/activity-menu";
import { ListSearch, NoMatches, SearchBox, SearchGroup, SearchItem } from "@/components/list-search";
import { LocalTime } from "@/components/local-time";
import { RowMenu } from "@/components/row-menu";
import { Button, EmptyState, rowMenuItem } from "@/components/ui";
import { loadTaughtCourse } from "@/courses/load";
import { keepFrom } from "@/courses/origin";
import { COURSE_MENU_LABEL } from "@/lti/config";
import { db } from "@/db/client";
import { activityAnchor, activityListPath, editActivityPath, NOT_IN_CANVAS_ANCHOR, teacherActivityPath } from "@/tools/catalog";
import { describeActivity } from "@/tools/screens";
import { copyActivityAction } from "./actions";
import { DeleteActivity } from "./delete-activity";
import { DraftReminder } from "./draft-reminder";
import { activitiesView } from "./view";

const pointsFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

const points = (p: number | null) => (p === null ? "" : ` · ${pointsFormat.format(p)} ${p === 1 ? "pt" : "pts"}`);

/**
 * The Activities tab (D-061): one list, grouped like Canvas Assignments, with
 * what's in Canvas on top and "Not in Canvas yet" below. + Activity's "Copy
 * one from another course" shows the teacher's other courses instead.
 */
export default async function CourseAssignmentsPage({ params, searchParams }: PageProps<"/courses/[courseId]">) {
  const { actor, course } = await loadTaughtCourse((await params).courseId);
  const q = await searchParams;
  const [activities, elsewhere] = await Promise.all([
    listCourseActivities(db(), actor, course.id),
    listOtherCourseActivities(db(), actor, course.id),
  ]);
  const create = <ActivityMenu courseId={course.id} />;
  // Every kind, before creating one (feedback e4a2f33b).
  const kindsLink = (
    <Link href={`/courses/${course.id}/help#kinds`} className="text-sm text-accent-text underline underline-offset-2">
      What kinds are there?
    </Link>
  );

  if (activities.length === 0 && elsewhere.length === 0) {
    const host = (await headers()).get("host") ?? "";
    return (
      <EmptyState
        title="No activities yet"
        action={
          <div className="flex items-center gap-3">
            {create}
            {kindsLink}
          </div>
        }
      >
        <p>
          Choose a type, give it your material, and DALAA drafts the activity for you to edit. Students on your class
          list can already sign in at{" "}
          <span className="font-medium text-text" translate="no">
            {host}/sign-in
          </span>{" "}
          with their {loginIdLabel().noun}.
        </p>
      </EmptyState>
    );
  }

  const base = `/courses/${course.id}`;
  const assignOn = assignToCanvasOn();
  const view = activitiesView(q.show);

  if (view === "other") {
    return (
      <ListSearch className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchBox placeholder="Search for activity" />
          <Link href={base} className="text-sm text-accent-text hover:underline">
            ← This course&apos;s activities
          </Link>
        </div>
        <h2 className="text-lg font-bold">Copy one from another course</h2>
        {q.copyerror && (
          <p role="alert" className="rounded-control border border-border-strong bg-subtle px-4 py-3">
            We couldn&apos;t copy that activity. You can copy only from courses you teach.
          </p>
        )}
        <OtherCourses activities={elsewhere} courseId={course.id} />
      </ListSearch>
    );
  }

  const inCanvas = activities.filter((a) => a.assigned);
  const notInCanvas = activities.filter((a) => !a.assigned);
  // Unfinished drafts, so a teacher who stepped away finds them again (feedback 391261a8, b0f7f57b).
  const drafts = notInCanvas.filter((a) => a.status === "draft").map((a) => a.id);
  const remind = showsReminder(inCanvas.length > 0, drafts, (await cookies()).get(REMINDER_COOKIE)?.value);
  const row = (a: ActivityRow) => <CourseRow key={a.id} activity={a} courseId={course.id} assignOn={assignOn} />;

  return (
    <ListSearch className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchBox placeholder="Search for activity" />
        <div className="flex items-center gap-3">
          {kindsLink}
          {create}
        </div>
      </div>
      {remind && <DraftReminder draftIds={drafts} href={activityListPath(course.id)} />}
      {q.deleted && (
        <p role="status" className="rounded-control bg-accent-soft px-4 py-3 text-accent-text">
          Activity deleted.
        </p>
      )}
      {q.copyerror && (
        <p role="alert" className="rounded-control border border-border-strong bg-subtle px-4 py-3">
          We couldn&apos;t copy that activity. You can copy only from courses you teach.
        </p>
      )}

      <ActivityGroup
        title="In Canvas"
        rows={inCanvas}
        empty={
          assignOn
            ? "Nothing is in Canvas yet. Assign adds an activity to Canvas Assignments, where students open it and where its grade goes."
            : `Nothing is in Canvas yet. To add one, in Canvas go to Assignments → + Assignment → Submission type: External Tool → Find → ${COURSE_MENU_LABEL}, and pick it. It moves here after the first time someone opens it from there.`
        }
        row={row}
      />
      <ActivityGroup
        id={NOT_IN_CANVAS_ANCHOR}
        title="Not in Canvas yet"
        rows={notInCanvas}
        empty="Everything in this course is in Canvas. Use + Activity to make another."
        row={row}
      />
      <NoMatches texts={activities.map((a) => a.title)} noun="activities" />
    </ListSearch>
  );
}

/**
 * One group of the list, like a Canvas assignment group (D-061): a heading
 * with its count, then its rows. While searching it hides when none of its
 * rows match.
 */
function ActivityGroup({
  id,
  title,
  rows,
  empty,
  row,
}: {
  id?: string;
  title: string;
  rows: readonly ActivityRow[];
  empty: string;
  row: (a: ActivityRow) => ReactNode;
}) {
  const section = (
    <section id={id} aria-label={title} className="scroll-mt-4 border border-border">
      <h2 className="flex items-baseline gap-2 border-b border-border bg-subtle px-4 py-2.5 text-base font-bold">
        {title} <span className="text-sm font-normal text-muted">{rows.length}</span>
      </h2>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-muted">{empty}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {rows.map((a) => (
            <SearchItem key={a.id} text={a.title}>
              {row(a)}
            </SearchItem>
          ))}
        </ul>
      )}
    </section>
  );
  return rows.length === 0 ? section : <SearchGroup texts={rows.map((a) => a.title)}>{section}</SearchGroup>;
}

/**
 * A Canvas-style row (D-061): the kind's icon, the title, what it is with its
 * due date and points, then whether students can see it and a ⋮ menu.
 */
function CourseRow({ activity: a, courseId, assignOn }: { activity: ActivityRow; courseId: string; assignOn: boolean }) {
  const { label, icon: Icon } = describeActivity(a);
  const base = `/courses/${courseId}`;
  const published = a.status === "published";
  return (
    <li id={activityAnchor(a.id)} className="flex scroll-mt-4 items-center gap-x-4 py-3 pr-2 pl-4 hover:bg-subtle">
      {Icon && (
        <span className="shrink-0">
          <Icon size={24} aria-hidden />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Link href={teacherActivityPath(courseId, a)} className="font-bold break-words text-text hover:text-accent hover:underline">
          {a.title}
        </Link>
        <span className="mt-0.5 text-[13px] text-muted">
          {label}
          {" · "}
          {a.dueAt ? <>Due <LocalTime value={a.dueAt} /></> : "No due date"}
          {points(a.points)}
          {published && ` · ${a.submitted} submitted · ${a.graded} graded`}
        </span>
      </div>
      <PublishIcon published={published} />
      <RowMenu label={`Actions for ${a.title}`}>
        <Link href={editActivityPath(courseId, a)} className={rowMenuItem}>
          Edit
        </Link>
        {published && (
          <Link href={`${base}/results?assignment=${a.id}`} className={rowMenuItem}>
            Open results
          </Link>
        )}
        {assignOn && (!a.assigned || a.canvasAssignmentId) && (
          <Link href={`${base}/activities/${a.id}/assign`} className={rowMenuItem}>
            {a.assigned ? "Change due date" : "Assign"}
          </Link>
        )}
        <CopyButton activityId={a.id} courseId={courseId} label="Copy" menuItem />
        <div className="my-1 border-t border-border" />
        <DeleteActivity activity={a} label="Delete…" labelClassName={`${rowMenuItem} hover:text-danger`} />
      </RowMenu>
    </li>
  );
}

/** Whether students can see it, as stored: Canvas's green check, or a grey circle for a draft. */
function PublishIcon({ published }: { published: boolean }) {
  const text = published ? "Published" : "Draft: students can’t see it";
  return (
    <span role="img" aria-label={text} title={text} className="grid size-9 shrink-0 place-items-center">
      {published ? (
        <CheckCircle size={24} weight="fill" className="text-success" aria-hidden />
      ) : (
        <Circle size={24} className="text-muted" aria-hidden />
      )}
    </span>
  );
}

/** The teacher's other courses' activities, one list per course, each with "Copy to this course". */
function OtherCourses({ activities, courseId }: { activities: OtherCourseActivity[]; courseId: string }) {
  if (activities.length === 0) {
    return (
      <p className="border border-dashed border-border-strong px-6 py-10 text-muted">
        Activities from your other courses show up here, ready to copy into this one.
      </p>
    );
  }
  const groups = new Map<string, OtherCourseActivity[]>();
  for (const a of activities) groups.set(a.courseId, [...(groups.get(a.courseId) ?? []), a]);
  return (
    <div className="flex flex-col gap-4">
      {[...groups.values()].map((rows) => (
        <SearchGroup key={rows[0].courseId} texts={rows.map((a) => a.title)}>
          <section className="border border-border">
            <h2 className="border-b border-border bg-subtle px-4 py-2.5 text-base font-bold">
              {rows[0].courseCode} <span className="font-normal text-muted">· {rows[0].courseTerm}</span>
            </h2>
            <ul className="flex flex-col divide-y divide-border">
              {rows.map((a) => {
                const { label, icon: Icon } = describeActivity(a);
                return (
                  <SearchItem key={a.id} text={a.title}>
                    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5 pr-4 pl-4 hover:bg-subtle">
                      {Icon && (
                        <span className="shrink-0">
                          <Icon size={24} aria-hidden />
                        </span>
                      )}
                      <div className="flex min-w-0 flex-[1_1_260px] flex-col">
                        <Link
                          href={keepFrom(`/courses/${a.courseId}/activities/${a.id}`, courseId)}
                          className="font-bold break-words text-text hover:text-accent hover:underline"
                        >
                          {a.title}
                        </Link>
                        <span className="mt-0.5 text-[13px] text-muted">
                          {label}
                          {points(a.points)}
                          {" · Last edit "}
                          <LocalTime value={a.updatedAt} style="day" />
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-3.5">
                        <StatusPill status={a.status} />
                        {a.copiedAt && (
                          // Already copied here (feedback f7026325); copying again stays possible.
                          <span className="text-[13px] font-bold whitespace-nowrap text-accent-text">
                            ✓ Copied <LocalTime value={a.copiedAt} style="day" />
                          </span>
                        )}
                        <CopyButton
                          activityId={a.id}
                          courseId={courseId}
                          label={a.copiedAt ? "Copy again" : "Copy to this course"}
                        />
                      </div>
                    </li>
                  </SearchItem>
                );
              })}
            </ul>
          </section>
        </SearchGroup>
      ))}
      <NoMatches texts={activities.map((a) => a.title)} noun="activities in your other courses" />
    </div>
  );
}

function StatusPill({ status }: { status: "draft" | "published" }) {
  return status === "published" ? (
    <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[13px] font-bold whitespace-nowrap text-accent-text">
      Published
    </span>
  ) : (
    <span className="rounded-full border border-dashed border-muted bg-surface px-2.5 py-0.5 text-[13px] font-bold whitespace-nowrap text-muted">
      Draft
    </span>
  );
}

/** Copies the activity into this course as a draft and opens the copy: a button, or an item in a row's ⋮ menu. */
function CopyButton({ activityId, courseId, label, menuItem = false }: { activityId: string; courseId: string; label: string; menuItem?: boolean }) {
  return (
    <form action={copyActivityAction}>
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="activityId" value={activityId} />
      <input type="hidden" name="creationKey" value={randomUUID()} />
      {menuItem ? (
        <button className={rowMenuItem}>{label}</button>
      ) : (
        <Button variant="secondary" className="text-sm">
          {label}
        </Button>
      )}
    </form>
  );
}

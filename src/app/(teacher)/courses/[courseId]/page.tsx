import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { assignToCanvasOn } from "@/activities/assign";
import {
  courseCanvasLayout,
  groupActivities,
  LAYOUT_PROBLEM,
  savedCanvasLayout,
  type CanvasLayout,
  type LayoutProblem,
  type ListGroup,
} from "@/activities/canvas-layout";
import type { Actor } from "@/db/scope";
import { REMINDER_COOKIE, showsReminder } from "@/activities/draft-reminder";
import { STAYS_IN_CANVAS } from "@/activities/move";
import { courseTagging, type Tag } from "@/activities/tags";
import { emptyTrash, TRASH_DAYS } from "@/activities/trash";
import { listCourseActivities, listOtherCourseActivities, type ActivityRow, type OtherCourseActivity } from "@/activities/queries";
import { loginIdLabel } from "@/auth/login-id";
import { ActivityMenu } from "@/components/activity-menu";
import { FilterChips, FilterPopover } from "@/components/filter-popover";
import type { Facets, FilterSection } from "@/components/list-filter";
import { ListSearch, NoMatches, SearchBox, SearchGroup, SearchItem, WhenUnfiltered, type ListFilter } from "@/components/list-search";
import { LocalTime } from "@/components/local-time";
import { RowMenu } from "@/components/row-menu";
import { Button, EmptyState, rowMenuItem } from "@/components/ui";
import { loadTaughtCourse } from "@/courses/load";
import { keepFrom } from "@/courses/origin";
import { setupPath } from "@/courses/setup-paths";
import { COURSE_MENU_LABEL } from "@/lti/config";
import { db } from "@/db/client";
import { activityAnchor, activityListPath, editActivityPath, NOT_IN_CANVAS_ANCHOR, teacherActivityPath } from "@/tools/catalog";
import { describeActivity, screensFor, whatsMissing } from "@/tools/screens";
import { archiveActivityAction, copyActivityAction, restoreActivityAction } from "./actions";
import { DragHandle, DropGroup, MoveStatus } from "./drag-list";
import { EditActivity } from "./edit-activity";
import { CanvasLayoutCheck } from "./canvas-layout-check";
import { AssignNow, MoveActivity } from "./move-activity";
import { DraftReminder } from "./draft-reminder";
import { PublishToggle } from "./publish-toggle";
import { TagActivity } from "./tag-activity";
import { GoneNotice, TrashActivity } from "./trash-activity";
import { activitiesView } from "./view";

const pointsFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** Archived or in Trash: hidden from the list until the teacher filters for it (D-061). */
const gone = (a: ActivityRow) => a.archivedAt !== null || a.trashedAt !== null;

const points = (p: number | null) => (p === null ? "" : ` · ${pointsFormat.format(p)} ${p === 1 ? "pt" : "pts"}`);

/**
 * The Activities tab (D-061): one list, grouped like Canvas Assignments, with
 * what's in Canvas on top and "Not in Canvas yet" below. + Activity's "Copy
 * one from another course" shows the teacher's other courses instead.
 */
export default async function CourseAssignmentsPage({ params, searchParams }: PageProps<"/courses/[courseId]">) {
  const { actor, course } = await loadTaughtCourse((await params).courseId);
  const q = await searchParams;
  // What has been in Trash too long goes now; no scheduler needed (D-061). Not while
  // someone views as the teacher (D-053): that's read only, and this deletes.
  if (!actor.viewing) await emptyTrash(db(), actor, course.id);
  const [activities, elsewhere, tagging] = await Promise.all([
    listCourseActivities(db(), actor, course.id),
    listOtherCourseActivities(db(), actor, course.id),
    courseTagging(db(), actor, course.id),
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

  const canvas = await canvasLayoutNow(actor, course.id);
  const groups = groupActivities(activities, canvas.layout);
  const facets = new Map(activities.map((a) => [a.id, facetsOf(a, tagging.on.get(a.id) ?? [])]));
  const filter: ListFilter = {
    sections: filterSections(activities, tagging.tags),
    rows: activities.map((a) => ({ text: a.title, facets: facets.get(a.id)! })),
    noun: "activities",
  };
  // Move to… needs Canvas's groups; without them there's nowhere to move.
  const canvasGroups = canvas.layout?.groups.map((g) => ({ id: String(g.id), name: g.name })) ?? [];
  // Just moved into a Canvas group without being assigned (Move to…): ask once.
  const assigning = groups
    .filter((g) => canvasGroupOf(g.key) !== null)
    .flatMap((g) => g.rows.map((r) => ({ activity: r.activity, group: g.title })))
    .find((r) => r.activity.id === q.assignnow && !r.activity.assigned);
  // Unfinished drafts, so a teacher who stepped away finds them again (feedback 391261a8, b0f7f57b).
  const drafts = activities.filter((a) => !a.assigned && a.status === "draft" && !gone(a)).map((a) => a.id);
  // Just trashed or archived: say where it went.
  const goneTo = q.trashed ? "trash" : q.archived ? "archived" : null;
  const justGone = activities.find((a) => a.id === (q.trashed ?? q.archived) && (goneTo === "trash" ? a.trashedAt : a.archivedAt));
  const remind = showsReminder(activities.some((a) => a.assigned), drafts, (await cookies()).get(REMINDER_COOKIE)?.value);

  return (
    <ListSearch className="flex flex-col gap-4" filter={filter}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <SearchBox placeholder="Search for activity" />
          <FilterPopover />
        </div>
        <div className="flex items-center gap-3">
          {kindsLink}
          {create}
        </div>
      </div>
      <FilterChips />
      {remind && <DraftReminder draftIds={drafts} href={activityListPath(course.id)} />}
      {justGone && goneTo && <GoneNotice activityId={justGone.id} title={justGone.title} to={goneTo} />}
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

      {canvas.check && (
        <Suspense fallback={null}>
          <CanvasLayoutCheck actor={actor} courseId={course.id} />
        </Suspense>
      )}
      {canvas.problem &&
        (canvas.problem === "not-connected" ? (
          <p className="text-sm text-muted">
            <Link href={`/canvas/connect?next=${encodeURIComponent(base)}`} className="text-accent-text hover:underline">
              Connect Canvas
            </Link>{" "}
            to group this list like Canvas Assignments, with each activity&apos;s module.
          </p>
        ) : (
          <p className="text-sm text-muted">{LAYOUT_PROBLEM[canvas.problem]}</p>
        ))}

      {assigning && assignOn && (
        <AssignNow
          title={assigning.activity.title}
          group={assigning.group}
          assignHref={`${base}/activities/${assigning.activity.id}/assign`}
          listHref={activityListPath(course.id, assigning.activity)}
        />
      )}
      {groups.map((g) => (
        <ActivityGroup
          key={g.key}
          group={g}
          empty={emptyText(g.key, assignOn)}
          // Dragging needs Canvas's groups, as Move to… does; "In Canvas" (not found there) takes no drops.
          dropInto={canvasGroups.length > 0 && g.key !== "in-canvas" ? course.id : null}
          facets={facets}
        >
          {(a, module) => (
            <CourseRow
              activity={a}
              module={module}
              courseId={course.id}
              assignOn={assignOn}
              canvasGroups={canvasGroups}
              groupKey={g.key}
              tags={tagging.tags}
              tagged={tagging.on.get(a.id) ?? []}
            />
          )}
        </ActivityGroup>
      ))}
      {canvasGroups.length > 0 && <MoveStatus />}
      <NoMatches texts={filter.rows.map((r) => r.text)} facets={filter.rows.map((r) => r.facets)} noun="activities" />
    </ListSearch>
  );
}

/**
 * The Canvas layout to show now (D-061). Normally the one saved from Canvas
 * last time, so the tab doesn't wait on Canvas; `check`: ask Canvas behind
 * the page and refresh it if Canvas changed (CanvasLayoutCheck). View as
 * (D-053) is read only, so it saves nothing: it asks Canvas first, as the tab
 * always did.
 */
async function canvasLayoutNow(
  actor: Actor,
  courseId: string,
): Promise<{ layout: CanvasLayout | null; problem: LayoutProblem | null; check: boolean }> {
  if (actor.viewing) {
    const live = await courseCanvasLayout(db(), actor, courseId);
    return "layout" in live ? { layout: live.layout, problem: null, check: false } : { layout: null, problem: live.problem, check: false };
  }
  const saved = await savedCanvasLayout(db(), actor, courseId);
  if ("problem" in saved) return { layout: null, problem: saved.problem, check: false };
  return { layout: saved.layout, problem: null, check: !saved.fresh };
}

/** The Canvas group id behind a list group's key ("group-<id>"), or null for "In Canvas" and "Not in Canvas yet". */
function canvasGroupOf(key: string): string | null {
  return key.startsWith("group-") ? key.slice("group-".length) : null;
}

/** The filter popover's sections (D-061): only kinds the course has, and tags the teacher sees here. */
function filterSections(activities: readonly ActivityRow[], tags: readonly Tag[]): FilterSection[] {
  const kinds = [...new Set(activities.map((a) => describeActivity(a).label))].sort();
  return [
    { key: "kind", title: "Kind", options: kinds.map((k) => ({ value: k, label: k })) },
    {
      key: "status",
      title: "Status",
      options: [
        { value: "draft", label: "Draft (not finished)" },
        { value: "ready", label: "Ready, not published" },
        { value: "published", label: "Published" },
        { value: "archived", label: "Archived", hidden: true },
        { value: "trash", label: "Trash", hidden: true },
      ],
    },
    {
      key: "canvas",
      title: "Canvas",
      options: [
        { value: "in", label: "In Canvas" },
        { value: "out", label: "Not in Canvas yet" },
      ],
    },
    { key: "tag", title: "Tags", options: tags.map((t) => ({ value: t.id, label: t.mine ? t.name : `${t.name} · ${t.owner}'s` })) },
  ];
}

/** What a row has in each filter section, from what's stored: its kind, status (Trash and Archived first), Canvas, and tags. */
function facetsOf(a: ActivityRow, tagIds: readonly string[]): Facets {
  const status = a.trashedAt
    ? "trash"
    : a.archivedAt
      ? "archived"
      : a.status === "published"
        ? "published"
        : whatsMissing(a).length === 0
          ? "ready"
          : "draft";
  return { kind: [describeActivity(a).label], status: [status], canvas: [a.assigned ? "in" : "out"], tag: tagIds };
}

/** What an empty group says. A Canvas group with no activities says nothing; Canvas lists its other assignments. */
function emptyText(key: string, assignOn: boolean): string | null {
  if (key === NOT_IN_CANVAS_ANCHOR) return "Everything in this course is in Canvas. Use + Activity to make another.";
  if (key !== "in-canvas") return null;
  return assignOn
    ? "Nothing is in Canvas yet. Assign adds an activity to Canvas Assignments, where students open it and where its grade goes."
    : `Nothing is in Canvas yet. To add one, in Canvas go to Assignments → + Assignment → Submission type: External Tool → Find → ${COURSE_MENU_LABEL}, and pick it. It moves here after the first time someone opens it from there.`;
}

/**
 * One group of the list, like a Canvas assignment group (D-061): its name,
 * its share of the grade when Canvas weights groups, and how many activities
 * it holds, then its rows. While searching or filtering it hides when none of
 * its rows match, and an empty one hides. What's archived or in Trash
 * isn't counted, and shows only when the filter asks for it.
 * `dropInto`: the course, when rows can be dragged into it.
 */
function ActivityGroup({
  group: g,
  empty,
  dropInto,
  facets,
  children,
}: {
  group: ListGroup<ActivityRow>;
  empty: string | null;
  dropInto: string | null;
  /** Each activity's filter facets, by id. */
  facets: Map<string, Facets>;
  children: (a: ActivityRow, module: string | null) => ReactNode;
}) {
  const listed = g.rows.filter((r) => !gone(r.activity)).length;
  const count = `${listed} ${listed === 1 ? "activity" : "activities"}`;
  const plain = (
    <section id={g.key} aria-label={g.title} className="scroll-mt-4 border border-border">
      <h2 className="flex flex-wrap items-baseline gap-x-2 border-b border-border bg-subtle px-4 py-2.5 text-base font-bold">
        {g.title}
        <span className="text-sm font-normal text-muted">
          {g.weight !== null && `${pointsFormat.format(g.weight)}% of total · `}
          {count}
        </span>
      </h2>
      {listed === 0 && empty && (
        <WhenUnfiltered>
          <p className="px-4 py-6 text-muted">{empty}</p>
        </WhenUnfiltered>
      )}
      {g.rows.length > 0 && (
        <ul className="flex flex-col divide-y divide-border">
          {g.rows.map(({ activity: a, module }) => (
            <SearchItem key={a.id} text={a.title} facets={facets.get(a.id)}>
              {children(a, module)}
            </SearchItem>
          ))}
        </ul>
      )}
    </section>
  );
  const section = dropInto ? (
    <DropGroup
      courseId={dropInto}
      groupKey={g.key}
      groupId={canvasGroupOf(g.key)}
      outOfCanvas={g.key === NOT_IN_CANVAS_ANCHOR}
      staysInCanvas={STAYS_IN_CANVAS}
    >
      {plain}
    </DropGroup>
  ) : (
    plain
  );
  return (
    <SearchGroup texts={g.rows.map((r) => r.activity.title)} facets={g.rows.map((r) => facets.get(r.activity.id)!)} keep={listed === 0}>
      {section}
    </SearchGroup>
  );
}

/**
 * A Canvas-style row (D-061): the kind's icon, the title, its Canvas module,
 * what it is with its due date and points, then the publish switch and a ⋮ menu.
 * One put in a Canvas group but not assigned says so in red, with Assign.
 */
function CourseRow({
  activity: a,
  module,
  courseId,
  assignOn,
  canvasGroups,
  groupKey,
  tags,
  tagged,
}: {
  activity: ActivityRow;
  module: string | null;
  courseId: string;
  assignOn: boolean;
  canvasGroups: { id: string; name: string }[];
  /** The list group it shows in (ListGroup's key). */
  groupKey: string;
  /** Every tag the teacher sees in the course, and the ids of those this activity has. */
  tags: Tag[];
  tagged: string[];
}) {
  /** The Canvas group it shows in; null in "In Canvas" and "Not in Canvas yet". */
  const groupId = canvasGroupOf(groupKey);
  const { label, icon: Icon } = describeActivity(a);
  const base = `/courses/${courseId}`;
  const published = a.status === "published";
  const assignHref = assignOn ? `${base}/activities/${a.id}/assign` : null;
  const linkedByHand = !a.canvasAssignmentId && a.ltiResourceLinkId !== null;
  const waiting = !a.assigned && groupId !== null && !gone(a);
  // What Move to… moves can be dragged; one in Canvas found in no group can't, nor one in Trash.
  const movable = canvasGroups.length > 0 && !linkedByHand && !a.trashedAt && (a.canvasAssignmentId ? groupId !== null : !a.assigned);
  const inCanvasHere = movable && Boolean(a.canvasAssignmentId);
  return (
    <li
      id={activityAnchor(a.id)}
      data-activity={a.id}
      data-in-canvas={inCanvasHere ? "" : undefined}
      className="flex scroll-mt-4 items-center gap-x-4 py-3 pr-2 pl-4 hover:bg-subtle data-[drop=after]:shadow-[inset_0_-3px_0_var(--color-accent)] data-[drop=before]:shadow-[inset_0_3px_0_var(--color-accent)]"
    >
      {canvasGroups.length > 0 &&
        (movable ? (
          <DragHandle
            courseId={courseId}
            activityId={a.id}
            title={a.title}
            inCanvas={inCanvasHere}
            groupKey={groupKey}
            groupId={groupId}
          />
        ) : (
          <span aria-hidden className="-ml-2 w-[26px] shrink-0" />
        ))}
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
          {module && <span className="font-bold">{module} · </span>}
          {label}
          {" · "}
          {a.dueAt ? <>Due <LocalTime value={a.dueAt} /></> : "No due date"}
          {points(a.points)}
          {published && ` · ${a.submitted} submitted · ${a.graded} graded`}
        </span>
        {tagged.length > 0 && (
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {tags
              .filter((t) => tagged.includes(t.id))
              .map((t) => (
                <span key={t.id} className="rounded-full border border-border bg-subtle px-2 py-0.5 text-[12px] text-text">
                  {t.name}
                </span>
              ))}
          </span>
        )}
        {a.trashedAt && (
          <span className="mt-1 text-[13px] font-bold text-danger">
            In Trash. Students can&apos;t open it. Deleted on{" "}
            <LocalTime value={a.trashedAt.getTime() + TRASH_DAYS * 86_400_000} style="date" />.
          </span>
        )}
        {a.archivedAt && <span className="mt-1 text-[13px] font-bold text-muted">Archived</span>}
        {waiting && (
          <span className="mt-1 flex flex-wrap items-center gap-x-3 text-[13px] font-bold text-danger">
            Not assigned yet. Students can&apos;t see it.
            {assignHref && (
              <Link href={assignHref} className="text-accent-text underline underline-offset-2">
                Assign
              </Link>
            )}
          </span>
        )}
      </div>
      {a.trashedAt ? (
        <>
          <span aria-hidden className="size-9 shrink-0" />
          {/* Its own key, so the menu closes when the row comes back out of Trash. */}
          <RowMenu key="trash" label={`Actions for ${a.title}`}>
            <RestoreButton activityId={a.id} from="trash" label="Restore" />
          </RowMenu>
        </>
      ) : (
        <>
          <PublishToggle
            activityId={a.id}
            courseId={courseId}
            title={a.title}
            published={published}
            ready={whatsMissing(a).length === 0}
            started={a.started}
          />
          <RowMenu key="listed" label={`Actions for ${a.title}`}>
            <EditActivity
              activityId={a.id}
              courseId={courseId}
              title={a.title}
              dueAt={a.dueAt?.toISOString() ?? null}
              points={a.points}
              parts={screensFor(a.tool)?.quickEdit?.parts(a.settings) ?? null}
              linkedByHand={linkedByHand}
              moreHref={editActivityPath(courseId, a)}
            />
            {movable && (
              <MoveActivity
                activityId={a.id}
                courseId={courseId}
                title={a.title}
                groups={canvasGroups}
                current={groupId}
                inCanvas={a.assigned}
                staysInCanvas={STAYS_IN_CANVAS}
              />
            )}
            {published && (
              <Link href={`${base}/results?assignment=${a.id}`} className={rowMenuItem}>
                Open results
              </Link>
            )}
            {assignHref && (!a.assigned || a.canvasAssignmentId) && (
              <Link href={assignHref} className={rowMenuItem}>
                {a.assigned ? "Change due date" : "Assign"}
              </Link>
            )}
            <TagActivity
              activityId={a.id}
              courseId={courseId}
              title={a.title}
              tags={tags}
              on={tagged}
              setupHref={`${setupPath(courseId)}#tags`}
            />
            <CopyButton activityId={a.id} courseId={courseId} label="Copy" menuItem />
            <div className="my-1 border-t border-border" />
            {a.archivedAt ? (
              <RestoreButton activityId={a.id} from="archive" label="Unarchive" />
            ) : (
              <form action={archiveActivityAction}>
                <input type="hidden" name="activityId" value={a.id} />
                <button className={rowMenuItem}>Archive</button>
              </form>
            )}
            <TrashActivity activityId={a.id} title={a.title} started={a.started} />
          </RowMenu>
        </>
      )}
    </li>
  );
}

/** Restore (from Trash) or Unarchive, in a row's ⋮ menu. */
function RestoreButton({ activityId, from, label }: { activityId: string; from: "trash" | "archive"; label: string }) {
  return (
    <form action={restoreActivityAction}>
      <input type="hidden" name="activityId" value={activityId} />
      <input type="hidden" name="from" value={from} />
      <button className={rowMenuItem}>{label}</button>
    </form>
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

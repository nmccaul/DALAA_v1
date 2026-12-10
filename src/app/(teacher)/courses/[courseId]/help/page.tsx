import { ArrowSquareOut } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { PreviewNote } from "@/components/preview-note";
import { can } from "@/auth/access";
import { loadTaughtCourse } from "@/courses/load";
import { db } from "@/db/client";
import { FeedbackFilters } from "@/components/feedback-filters";
import { FeedbackTabPills } from "@/components/feedback-tab-pills";
import { ReleaseNotes } from "@/components/release-notes";
import { feedbackArea, sectionsOf, type Tab } from "@/feedback/area";
import { filterHref, matches, readFilter, type FeedbackFilter } from "@/feedback/filter";
import { listMyReports, standing } from "@/feedback/mine";
import { GiveFeedback } from "./give-feedback";
import { KindsOfActivities } from "./kinds-of-activities";
import { YourFeedback } from "./your-feedback";

export const metadata: Metadata = { title: "Help" };

/** The course's Help tab (D-032): the AI wizard (coming), the kinds of activities, feedback and what became of it, and what's new. */
export default async function HelpTabPage({ params, searchParams }: PageProps<"/courses/[courseId]/help">) {
  // Only the course's teachers see its tabs.
  const { actor, course } = await loadTaughtCourse((await params).courseId);
  const q = await searchParams;
  // Everyone sees only their own reports here, super users too: the inbox of
  // everyone's lives in the superuser portal, not in Canvas (ralph T08, Nathan 2026-12-07).
  const all = (await listMyReports(db(), actor)).map((r) => ({ ...r, place: feedbackArea(r.url) }));
  // Filtered by course tab, then by section, type and priority (D-042).
  const filter = readFilter(q);
  const reports = all.filter((r) => matches(r, filter));
  const openIn = (tab: Tab | null) => all.filter((r) => (tab === null || r.place.tab === tab) && !standing(r).done).length;
  const base = `/courses/${course.id}/help`;
  const href = (f: Partial<FeedbackFilter>) => filterHref(base, { ...filter, ...f }, "#feedback");

  const section = "flex flex-col gap-3 border-t border-border pt-6 first:border-t-0 first:pt-0";
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <section className={section}>
        <h2 className="text-2xl font-normal">Ask the DALAA wizard</h2>
        <PreviewNote>
          Coming later: ask the AI how to do something in DALAA (&ldquo;how do I send grades to Canvas?&rdquo;) and get
          an answer for this course.
        </PreviewNote>
      </section>

      <section id="kinds" className={`${section} scroll-mt-6`}>
        <h3 className="text-lg font-bold">Kinds of activities</h3>
        <p>What you can create with + Activity on the Activities tab, and what students do in each.</p>
        <KindsOfActivities courseId={course.id} />
      </section>

      <section className={section}>
        <h3 className="text-lg font-bold">Give feedback</h3>
        <p>
          Something broken, confusing, or missing? Tell us. A picture of the page goes with your note, and you can mark it
          up or leave it out. The yellow Feedback tab on the right edge of every page does the same.
        </p>
        <GiveFeedback />
      </section>

      <section id="feedback" className={section}>
        <h3 className="text-lg font-bold">Your feedback</h3>
        <p className="text-muted">
          Everything you&apos;ve sent, and where it stands. When one is fixed, it&apos;s crossed off and moves to Done. If one
          looks fixed to you, say so and an admin will check and close it. Pick a tab to see its feedback; each number is
          how many are still open there. Release notes below list every change, whether or not someone asked for it.
        </p>
        {can(actor).superAdmin && (
          <p>
            <a href="/superuser/feedback" target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-accent-text hover:underline">
              Open the feedback inbox
              <ArrowSquareOut size={14} aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </p>
        )}
        {all.length > 0 && (
          <>
            <FeedbackTabPills current={filter.tab} openIn={openIn} href={(tab) => href({ tab, section: null })} />
            <FeedbackFilters
              action={`${base}#feedback`}
              tab={filter.tab}
              sections={filter.tab ? sectionsOf(filter.tab).map((x) => ({ value: x.key, label: x.label })) : []}
              values={{ section: filter.section ?? "", type: filter.type ?? "", priority: filter.priority ?? "" }}
            />
          </>
        )}
        <YourFeedback reports={reports} filtered={reports.length < all.length} />
      </section>

      <section className={section}>
        <h3 className="text-lg font-bold">Latest release notes</h3>
        <ReleaseNotes audiences={["teachers"]} />
      </section>
    </div>
  );
}

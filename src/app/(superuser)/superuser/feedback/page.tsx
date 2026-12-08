import type { Metadata } from "next";
import Link from "next/link";
import { requireSuperUser } from "@/auth/guards";
import { LocalTime } from "@/components/local-time";
import { EmptyState, PageHeader } from "@/components/ui";
import { db } from "@/db/client";
import { PRIORITY_TONE } from "@/components/priority-tone";
import { FeedbackFilters } from "@/components/feedback-filters";
import { FeedbackTabPills } from "@/components/feedback-tab-pills";
import { ReleaseNotes } from "@/components/release-notes";
import { feedbackArea, placeLabel, sectionsOf, type Tab } from "@/feedback/area";
import { filterHref, matches, readFilter, type FeedbackFilter } from "@/feedback/filter";
import { kindLabel, priorityLabel } from "@/feedback/report";
import { listReports } from "@/feedback/store";

export const metadata: Metadata = { title: "Feedback reports" };

const BASE = "/superuser/feedback";

/**
 * Every report from the feedback button, newest first, with the same filters
 * as the course Help tab (course tab, section, type, priority) plus open or
 * resolved; then the release notes (Nathan, 2026-12-08). Super users only
 * (D-057).
 */
export default async function FeedbackReportsPage({ searchParams }: PageProps<"/superuser/feedback">) {
  const actor = await requireSuperUser();
  const filter = readFilter(await searchParams);
  const all = (await listReports(db(), actor)).map((r) => ({ ...r, place: feedbackArea(r.url) }));
  const reports = all.filter((r) => matches(r, filter));
  const open = all.filter((r) => r.status === "open").length;
  const openIn = (tab: Tab | null) => all.filter((r) => (tab === null || r.place.tab === tab) && r.status === "open").length;
  const href = (f: Partial<FeedbackFilter>) => filterHref(BASE, { ...filter, ...f });
  const filtered = reports.length < all.length;

  return (
    <>
      <PageHeader
        title="Feedback reports"
        description={all.length ? `${open} open of ${all.length}. Newest first.` : undefined}
      />
      {all.length > 0 && (
        <div className="flex flex-col gap-3">
          <FeedbackTabPills current={filter.tab} openIn={openIn} href={(tab) => href({ tab, section: null })} />
          <FeedbackFilters
            action={BASE}
            tab={filter.tab}
            sections={filter.tab ? sectionsOf(filter.tab).map((x) => ({ value: x.key, label: x.label })) : []}
            values={{ section: filter.section ?? "", type: filter.type ?? "", priority: filter.priority ?? "", status: filter.status ?? "" }}
            withStatus
          />
          {filtered && (
            <p className="text-sm text-muted">
              Showing {reports.length} of {all.length}.{" "}
              <Link href={BASE} className="text-accent-text hover:underline">Clear filters</Link>
            </p>
          )}
        </div>
      )}
      {all.length === 0 ? (
        <EmptyState title="No reports yet">
          When someone uses the Feedback button on any page, what they wrote and a picture of the page show up here.
        </EmptyState>
      ) : reports.length === 0 ? (
        <EmptyState title="Nothing matches these filters">
          <Link href={BASE} className="text-accent-text hover:underline">Clear filters</Link> to see every report.
        </EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-panel border border-border bg-surface">
          {reports.map((r) => (
            <li key={r.id}>
              <Link href={`/superuser/feedback/${r.id}`} className="flex flex-col gap-1 px-5 py-4 hover:bg-accent-soft">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                  <span className={`rounded-full border px-2 py-0.5 text-[13px] font-bold ${PRIORITY_TONE[r.priority ?? "none"]}`}>{priorityLabel(r.priority)}</span>
                  <span className="font-medium text-text">{kindLabel(r.kind)}</span>
                  <span>{r.reporter}</span>
                  <span>{placeLabel(feedbackArea(r.url))}</span>
                  <span><LocalTime value={r.createdAt} /></span>
                  {r.status === "resolved" && <span className="rounded-control bg-accent-soft px-2 py-0.5">Resolved</span>}
                  {r.status === "open" && r.reporterFixedAt && (
                    <span className="rounded-control bg-warn-soft px-2 py-0.5 font-bold text-warn-text">They think it&apos;s fixed</span>
                  )}
                  {r.hasScreenshot && <span>Has a picture</span>}
                </div>
                <p className="line-clamp-2">{r.note}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="release-notes" className="flex flex-col gap-3 border-t border-border pt-6">
        <h2 id="release-notes" className="text-xl font-bold">Release notes</h2>
        <p className="text-muted">What changed for teachers, as they see it on the Help tab in Canvas.</p>
        <ReleaseNotes />
      </section>
    </>
  );
}

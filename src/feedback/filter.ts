/**
 * The feedback filters (D-042): course tab, then section, type, priority and,
 * in the superuser inbox, open or resolved. One place for both lists that use
 * them: the course Help tab (your own reports) and the superuser portal's
 * Feedback (everyone's, Nathan 2026-12-08). They live in the address, so a
 * filtered list can be bookmarked or shared.
 */

import { isTab, sectionsOf, type Place, type Tab } from "./area";
import { isPriority, KINDS, type Kind, type Priority } from "./report";

export type ReportStatus = "open" | "resolved";

export type FeedbackFilter = {
  tab: Tab | null;
  section: string | null;
  type: Kind | null;
  priority: Priority | "none" | null;
  status: ReportStatus | null;
};

export const NO_FILTER: FeedbackFilter = { tab: null, section: null, type: null, priority: null, status: null };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

/** The filters from the address; anything unknown is ignored. */
export function readFilter(q: Record<string, string | string[] | undefined>): FeedbackFilter {
  const tab = isTab(q.tab) ? q.tab : null;
  const section = one(q.section);
  const type = one(q.type);
  const priority = one(q.priority);
  const status = one(q.status);
  return {
    tab,
    section: tab && section && sectionsOf(tab).some((x) => x.key === section) ? section : null,
    type: KINDS.some((k) => k.value === type) ? (type as Kind) : null,
    priority: priority === "none" || isPriority(priority) ? priority : null,
    status: status === "open" || status === "resolved" ? status : null,
  };
}

/** Whether a report passes the filters. `status` only applies when the report has one. */
export function matches(
  r: { place: Place; kind: Kind; priority: Priority | null; status?: string },
  f: FeedbackFilter,
): boolean {
  if (f.tab && r.place.tab !== f.tab) return false;
  if (f.section && r.place.section !== f.section) return false;
  if (f.type && r.kind !== f.type) return false;
  if (f.priority && (r.priority ?? "none") !== f.priority) return false;
  if (f.status && r.status !== undefined && r.status !== f.status) return false;
  return true;
}

/** The address for these filters on `base`, with an optional `#hash`. */
export function filterHref(base: string, f: FeedbackFilter, hash = ""): string {
  const p = new URLSearchParams();
  if (f.tab) p.set("tab", f.tab);
  if (f.section) p.set("section", f.section);
  if (f.type) p.set("type", f.type);
  if (f.priority) p.set("priority", f.priority);
  if (f.status) p.set("status", f.status);
  const query = p.toString();
  return `${base}${query ? `?${query}` : ""}${hash}`;
}

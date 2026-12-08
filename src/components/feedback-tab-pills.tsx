import Link from "next/link";
import { TABS, type Tab } from "@/feedback/area";

/**
 * The tab pills above a feedback list (D-042): All, then each course tab,
 * each with how many reports are still open there. Used by the course Help
 * tab and the superuser portal's Feedback.
 */
export function FeedbackTabPills({
  current,
  openIn,
  href,
}: {
  current: Tab | null;
  /** Open reports on a tab (null = every tab). */
  openIn: (tab: Tab | null) => number;
  /** The address with this tab picked and its section cleared. */
  href: (tab: Tab | null) => string;
}) {
  const pills: { key: Tab | null; label: string }[] = [{ key: null, label: "All" }, ...TABS];
  return (
    <nav aria-label="Feedback by tab" className="flex flex-wrap gap-1.5 text-sm">
      {pills.map((t) => {
        const on = t.key === current;
        const open = openIn(t.key);
        return (
          <Link
            key={t.label}
            href={href(t.key)}
            aria-current={on ? "page" : undefined}
            className={`rounded-full border px-3 py-1 ${
              on
                ? "border-accent bg-accent text-white"
                : `border-border-strong hover:bg-subtle ${open === 0 ? "text-muted" : "text-accent-text"}`
            }`}
          >
            {t.label} <span className={on ? "" : "text-muted"}>{open}</span>
          </Link>
        );
      })}
    </nav>
  );
}

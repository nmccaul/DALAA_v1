import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import { groupReleaseNotes, noteDate, RELEASE_NOTES, type ReleaseNote } from "@/help/release-notes";

const count = (n: number) => `${n} ${n === 1 ? "change" : "changes"}`;
const summary = "flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-subtle [&::-webkit-details-marker]:hidden";
// Named groups, so opening a month doesn't turn its days' carets too.
const monthCaret = <CaretRight size={14} weight="bold" aria-hidden className="shrink-0 text-muted transition-transform group-open/month:rotate-90" />;
const dayCaret = <CaretRight size={14} weight="bold" aria-hidden className="shrink-0 text-muted transition-transform group-open/day:rotate-90" />;

function Changes({ note }: { note: ReleaseNote }) {
  return (
    <ul className="flex list-disc flex-col gap-1 pr-4 pb-4 pl-12">
      {note.changes.map((change) => (
        <li key={change}>{change}</li>
      ))}
    </ul>
  );
}

/**
 * What's new (Nathan, 2026-11-18 and 2026-12-08): the most recent day open,
 * then every earlier day folded away by month, each month opening to its
 * days. On the course Help tab and the superuser portal's Feedback.
 */
export function ReleaseNotes({ notes = RELEASE_NOTES }: { notes?: readonly ReleaseNote[] }) {
  const { latest, months } = groupReleaseNotes(notes);
  if (!latest) return <p className="text-muted">No release notes yet.</p>;
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-panel border border-border">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="font-bold">{noteDate(latest.date)}</span>
          <span className="ml-auto text-sm text-muted">{count(latest.changes.length)}</span>
        </div>
        <Changes note={latest} />
      </div>

      {months.length > 0 && (
        <ol aria-label="Earlier release notes" className="flex flex-col divide-y divide-border rounded-panel border border-border">
          {months.map((m) => (
            <li key={m.month}>
              <details className="group/month">
                <summary className={summary}>
                  {monthCaret}
                  <span className="font-bold">{m.label}</span>
                  <span className="ml-auto text-sm text-muted">
                    {m.notes.length} {m.notes.length === 1 ? "day" : "days"} · {count(m.changes)}
                  </span>
                </summary>
                <ol className="flex flex-col divide-y divide-border border-t border-border pl-4">
                  {m.notes.map((note) => (
                    <li key={note.date}>
                      <details className="group/day">
                        <summary className={summary}>
                          {dayCaret}
                          <span>{noteDate(note.date)}</span>
                          <span className="ml-auto text-sm text-muted">{count(note.changes.length)}</span>
                        </summary>
                        <Changes note={note} />
                      </details>
                    </li>
                  ))}
                </ol>
              </details>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

import type { Metadata } from "next";
import { listDeletedActivities } from "@/activities/archive";
import { requireSuperUser } from "@/auth/guards";
import { LocalTime } from "@/components/local-time";
import { EmptyState, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { Notices } from "@/components/portal-notices";
import { db } from "@/db/client";
import { restoreActivityAction } from "./actions";

export const metadata: Metadata = { title: "Deleted activities" };

/**
 * Activities teachers deleted, newest first (D-058). Each was copied whole,
 * students' work included, before it was deleted; Restore puts it back in its
 * course exactly as it was. Super users only.
 */
export default async function DeletedActivitiesPage({ searchParams }: PageProps<"/superuser/deleted">) {
  const actor = await requireSuperUser();
  const sp = await searchParams;
  const deleted = await listDeletedActivities(db(), actor);

  return (
    <>
      <PageHeader
        title="Deleted activities"
        description="When a teacher deletes an activity, DALAA keeps a full copy first, with every student's chats and grades. Restore puts it back in its course exactly as it was. Grades already sent to Canvas were never removed there."
      />
      <Notices sp={sp} />
      {deleted.length === 0 ? (
        <EmptyState title="Nothing deleted yet">An activity a teacher deletes shows up here, and can be restored.</EmptyState>
      ) : (
        <div className="relative overflow-x-auto rounded-panel border border-border bg-surface">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead className="border-b border-border text-xs tracking-wide text-muted uppercase">
              <tr>
                <th className="px-3 py-2 font-bold">Activity</th>
                <th className="px-3 py-2 font-bold">Course</th>
                <th className="px-3 py-2 text-right font-bold">Students</th>
                <th className="px-3 py-2 font-bold">Deleted</th>
                <th className="px-3 py-2 font-bold">
                  <span className="sr-only">Restore</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {deleted.map((d) => (
                <tr key={d.id} className="border-b border-border last:border-0">
                  <td className="px-3 py-2 font-bold">{d.title}</td>
                  <td className="px-3 py-2">{d.courseLabel}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{d.attempts}</td>
                  <td className="px-3 py-2">
                    <LocalTime value={d.deletedAt} />
                    {d.deletedBy && <span className="block text-xs text-muted">by {d.deletedBy}</span>}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {d.restoredAt ? (
                      <span className="text-muted">
                        Restored <LocalTime value={d.restoredAt} />
                      </span>
                    ) : (
                      <form action={restoreActivityAction}>
                        <input type="hidden" name="id" value={d.id} />
                        <SubmitButton variant="secondary" pendingLabel="Restoring…">Restore</SubmitButton>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

import Link from "next/link";
import { BudgetBar, budgetWindow } from "@/components/budget-bar";
import type { Department } from "@/departments/departments";
import { Panel } from "@/results/insights-charts";

/** How many departments the Overview lists before "See all". */
export const PANEL_ROWS = 8;

/**
 * The departments the Overview shows: the most spent first, then by name,
 * at most `PANEL_ROWS`. The budgets come with `listDepartments`, which the
 * Overview already runs, so the panel costs no extra query.
 */
export function departmentsBySpend(departments: readonly Department[], rows = PANEL_ROWS): Department[] {
  return [...departments]
    .sort((a, b) => b.budget.spent - a.budget.spent || a.name.localeCompare(b.name))
    .slice(0, rows);
}

/**
 * Each department's spend this period against its budget (T07), linking to
 * its page in the admin portal, so a super user starting on the superuser
 * portal sees where the money goes without switching.
 */
export function DepartmentsPanel({ departments }: { departments: readonly Department[] }) {
  const shown = departmentsBySpend(departments);
  return (
    <Panel
      title="Departments"
      note="What each department's courses have spent in its budget's period, most first."
      className="lg:col-span-2"
    >
      {shown.length === 0 ? (
        <p className="text-muted">No departments yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {shown.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
              <span className="flex min-w-0 flex-col">
                <Link href={`/admin/d/${d.id}`} className="font-bold text-accent-text hover:underline">
                  {d.name}
                </Link>
                <span className="text-xs text-muted">Spent {budgetWindow(d.budget)}</span>
              </span>
              <BudgetBar budget={d.budget} label={`${d.name} budget`} compact />
            </li>
          ))}
        </ul>
      )}
      <Link href="/admin/all" className="text-sm text-accent-text hover:underline">
        See all in the admin portal
      </Link>
    </Panel>
  );
}

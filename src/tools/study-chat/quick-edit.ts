/**
 * Study Chat's part of the Edit Activity popup (D-061): its points are the sum
 * of its rubric criteria, and its title is its scenario's. The chassis scales
 * the criteria (src/activities/scale.ts); this reads and writes them.
 */

import { settingProblems, StudyChatSetupSettings } from "./schema";

/** Each rubric criterion's points, in order; empty when there are none yet (or the settings don't read). */
export function criteriaPoints(settings: Record<string, unknown>): number[] {
  const parsed = StudyChatSetupSettings.safeParse(settings);
  return parsed.success ? parsed.data.rubric.criteria.map((c) => c.points) : [];
}

/**
 * The settings with a new title and criteria points, everything else as it
 * was; or why not, in plain sentences. The result is checked against the
 * schema again: rescaling to a large total can push a criterion past its
 * limit, and settings saved that way would no longer read anywhere.
 */
export function withTitleAndPoints(
  settings: Record<string, unknown>,
  change: { title: string; parts: number[] },
): { settings: Record<string, unknown> } | { reason: string } {
  const parsed = StudyChatSetupSettings.safeParse(settings);
  if (!parsed.success || change.parts.length !== parsed.data.rubric.criteria.length) {
    return { reason: "Open More options to finish its settings first." };
  }
  const next = {
    ...parsed.data,
    scenarios: parsed.data.scenarios.map((s, i) => (i === 0 ? { ...s, title: change.title } : s)),
    rubric: { ...parsed.data.rubric, criteria: parsed.data.rubric.criteria.map((c, i) => ({ ...c, points: change.parts[i] })) },
  };
  const checked = StudyChatSetupSettings.safeParse(next);
  if (!checked.success) return { reason: `Those points don't fit its rubric: ${settingProblems(checked.error).join(" ")}` };
  return { settings: next };
}

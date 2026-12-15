/**
 * Study Chat's part of the Edit Activity popup (D-061): its points are the sum
 * of its rubric criteria, and its title is its scenario's. The chassis scales
 * the criteria (src/activities/scale.ts); this reads and writes them.
 */

import { StudyChatSetupSettings } from "./schema";

/** Each rubric criterion's points, in order; empty when there are none yet (or the settings don't read). */
export function criteriaPoints(settings: Record<string, unknown>): number[] {
  const parsed = StudyChatSetupSettings.safeParse(settings);
  return parsed.success ? parsed.data.rubric.criteria.map((c) => c.points) : [];
}

/** The settings with a new title and criteria points; everything else as it was. Throws if the points don't fit the criteria. */
export function withTitleAndPoints(
  settings: Record<string, unknown>,
  change: { title: string; parts: number[] },
): Record<string, unknown> {
  const parsed = StudyChatSetupSettings.parse(settings);
  if (change.parts.length !== parsed.rubric.criteria.length) throw new Error("One point value per criterion");
  return {
    ...parsed,
    scenarios: parsed.scenarios.map((s, i) => (i === 0 ? { ...s, title: change.title } : s)),
    rubric: { ...parsed.rubric, criteria: parsed.rubric.criteria.map((c, i) => ({ ...c, points: change.parts[i] })) },
  };
}

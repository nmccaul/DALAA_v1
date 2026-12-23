import { LAYOUT_PROBLEM, refreshCanvasLayout } from "@/activities/canvas-layout";
import { db } from "@/db/client";
import type { Actor } from "@/db/scope";
import { RefreshPage } from "./refresh-page";

/**
 * Asks Canvas for the course's layout once the Activities tab is already
 * showing the saved one (src/activities/canvas-layout.ts), in its own Suspense
 * boundary so nothing waits on it. If Canvas changed, the page refreshes: the
 * layout is fresh by then, so that render doesn't ask Canvas again. If Canvas
 * couldn't answer, it says so where the tab says why there's no grouping.
 */
export async function CanvasLayoutCheck({ actor, courseId }: { actor: Actor; courseId: string }) {
  const result = await refreshCanvasLayout(db(), actor, courseId);
  if ("problem" in result) {
    return result.problem === "not-connected" ? null : <p className="text-sm text-muted">{LAYOUT_PROBLEM[result.problem]}</p>;
  }
  return result.changed ? <RefreshPage /> : null;
}

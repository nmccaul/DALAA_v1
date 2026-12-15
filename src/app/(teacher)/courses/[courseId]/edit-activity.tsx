"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { scalePreview, scaleToTotal } from "@/activities/scale";
import { DateTimeField } from "@/components/date-time-field";
import { SubmitButton } from "@/components/submit-button";
import { Button, inputStyles, rowMenuItem } from "@/components/ui";
import { editActivityAction, type EditState } from "./actions";

/**
 * Edit on a row's ⋮ menu: Canvas's Edit Assignment popup (D-061). Name, Due
 * at and Points, with the rubric's new criterion points shown before Save;
 * More options opens the full setup. `parts` null: the tool edits only the
 * due date here. `linkedByHand`: added from Canvas, so its due date and
 * points are Canvas's.
 */
export function EditActivity({
  activityId,
  courseId,
  title,
  dueAt,
  points,
  parts,
  linkedByHand,
  moreHref,
}: {
  activityId: string;
  courseId: string;
  title: string;
  dueAt: string | null;
  points: number | null;
  parts: number[] | null;
  linkedByHand: boolean;
  moreHref: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [state, action] = useActionState<EditState, FormData>(editActivityAction, {});
  const [pointsText, setPointsText] = useState(points === null ? "" : String(points));
  // Close once saved; the list behind it shows the change.
  useEffect(() => {
    if (state.saved) dialog.current?.close();
  }, [state.saved]);

  const typed = Number(pointsText);
  const changed = pointsText.trim() !== "" && typed !== points;
  const scaled = parts && changed ? scaleToTotal(parts, typed) : null;
  const pointsProblem =
    parts && changed && !scaled ? `At least ${parts.length}, a whole number: each rubric criterion needs 1 point.` : null;
  const pointsOff = !parts || parts.length === 0 || linkedByHand;

  return (
    <>
      <button type="button" className={rowMenuItem} onClick={() => dialog.current?.showModal()}>
        Edit
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-panel border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40"
      >
        <form action={action} className="flex flex-col gap-4 p-6">
          <h2 id={titleId} className="font-display text-xl font-semibold">
            Edit Activity
          </h2>
          <input type="hidden" name="activityId" value={activityId} />
          <input type="hidden" name="courseId" value={courseId} />
          <label className="flex flex-col gap-1">
            <span className="font-medium">Name</span>
            <input name="title" defaultValue={title} required maxLength={120} readOnly={!parts} className={inputStyles} />
          </label>
          <DateTimeField
            name="dueAt"
            label="Due at"
            hint={linkedByHand ? "It was added from Canvas: change its due date there." : "Leave it blank for no due date."}
            initial={dueAt}
            disabled={linkedByHand}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor={`${titleId}-points`} className="font-medium">
              Points
            </label>
            <input
              id={`${titleId}-points`}
              name={pointsOff ? undefined : "points"}
              type="number"
              min={parts?.length || 1}
              step={1}
              inputMode="numeric"
              value={pointsText}
              onChange={(e) => setPointsText(e.target.value)}
              disabled={pointsOff}
              aria-invalid={pointsProblem ? true : undefined}
              aria-describedby={`${titleId}-rubric`}
              className={`${inputStyles} max-w-[10rem]`}
            />
            <p id={`${titleId}-rubric`} className={`text-sm ${pointsProblem ? "text-danger" : "text-muted"}`}>
              {!parts
                ? "Change its points under More options."
                : parts.length === 0
                  ? "Add rubric criteria first: its points are theirs added up."
                  : linkedByHand
                    ? "It was added from Canvas: change its points there."
                    : (pointsProblem ?? scalePreview(parts, scaled))}
            </p>
          </div>
          {state.error && (
            <p role="alert" className="text-danger">
              {state.error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href={moreHref} className="text-accent-text underline">
              More options
            </Link>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
                Cancel
              </Button>
              <SubmitButton pendingLabel="Saving…" disabled={Boolean(pointsProblem)}>
                Save
              </SubmitButton>
            </div>
          </div>
        </form>
      </dialog>
    </>
  );
}

"use client";

import { useActionState, useId, useRef, useState } from "react";
import { TRASH_DAYS } from "@/activities/trash-days";
import { useListSearch } from "@/components/list-search";
import { Button, rowMenuItem } from "@/components/ui";
import { restoreActivityAction, trashActivityAction, type TrashState } from "./actions";

/**
 * "Move to trash" in a row's ⋮ menu (D-061). One click when no student has
 * started it; otherwise a dialog asks the teacher to tick that their work is
 * deleted when Trash empties. Either way the list then says where it went.
 */
export function TrashActivity({ activityId, title, started }: { activityId: string; title: string; started: number }) {
  const [state, action, pending] = useActionState<TrashState, FormData>(trashActivityAction, {});
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [ticked, setTicked] = useState(false);
  const students = started === 1 ? "1 student has" : `${started} students have`;

  if (started === 0) {
    return (
      <form action={action}>
        <input type="hidden" name="activityId" value={activityId} />
        <button type="submit" disabled={pending} className={`${rowMenuItem} hover:text-danger disabled:cursor-progress`}>
          Move to trash
        </button>
        {state.error && (
          <p role="alert" className="px-4 pb-2 text-sm text-danger">
            {state.error}
          </p>
        )}
      </form>
    );
  }
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className={`${rowMenuItem} hover:text-danger`}>
        Move to trash…
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={() => setTicked(false)}
        className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-panel border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40"
      >
        <form action={action} className="flex flex-col gap-4 p-6">
          <h2 id={titleId} className="font-display text-xl font-semibold break-words">
            Move &ldquo;{title}&rdquo; to Trash?
          </h2>
          <p>
            {students} started it. Students can&apos;t open it while it&apos;s in Trash. You can restore it, with their
            work, for {TRASH_DAYS} days; after that it&apos;s deleted.
          </p>
          <label className="flex items-start gap-2.5 rounded-control border border-danger/40 bg-danger-soft px-3 py-2.5">
            <input
              type="checkbox"
              name="confirmed"
              value="1"
              checked={ticked}
              onChange={(e) => setTicked(e.target.checked)}
              className="mt-1 size-4 shrink-0 accent-danger"
            />
            <span>Delete their chats and grades in DALAA too when Trash empties.</span>
          </label>
          {state.error && (
            <p role="alert" className="text-danger">
              {state.error}
            </p>
          )}
          <input type="hidden" name="activityId" value={activityId} />
          <div className="flex flex-wrap justify-end gap-2">
            {/* Cancel takes the focus, so Enter right after opening never trashes. */}
            <Button type="button" variant="secondary" onClick={() => dialog.current?.close()} autoFocus>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={pending || !ticked}>
              {pending ? "Moving…" : "Move to trash"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/**
 * After trashing or archiving: says where it went, with Undo, and a button
 * that ticks Status › Trash (or Archived) in the filter to show it there.
 */
export function GoneNotice({ activityId, title, to }: { activityId: string; title: string; to: "trash" | "archived" }) {
  const { chosen, choose } = useListSearch();
  const where = to === "trash" ? "Trash" : "Archived";
  const status = chosen.status ?? [];
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-control bg-accent-soft px-4 py-3 text-accent-text">
      <p className="min-w-0 flex-1">
        {to === "trash" ? "Moved to Trash" : "Archived"}: &ldquo;{title}&rdquo;. Find it under Filters › Status › {where}
        {to === "trash" && ` for ${TRASH_DAYS} days`}.
      </p>
      <form action={restoreActivityAction} className="flex items-center gap-4">
        <input type="hidden" name="activityId" value={activityId} />
        <input type="hidden" name="from" value={to === "trash" ? "trash" : "archive"} />
        <button type="submit" className="font-bold underline underline-offset-2">
          Undo
        </button>
        {!status.includes(to) && (
          <button type="button" className="underline underline-offset-2" onClick={() => choose({ ...chosen, status: [...status, to] })}>
            Show {where.toLowerCase()}
          </button>
        )}
      </form>
    </div>
  );
}

"use client";

import { CheckCircle, Circle, CircleDashed, X } from "@phosphor-icons/react";
import { useActionState, useId, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { publishAction, type PublishState } from "./actions";

/**
 * A row's publish switch, like Canvas's (D-061): a green check when students
 * can see it, a circle when they can't. Shows the stored status, never a
 * guess. A draft that isn't ready shows a dashed circle and can't be clicked.
 * Unpublishing one that students have started asks first.
 */
export function PublishToggle({
  activityId,
  courseId,
  title,
  published,
  ready,
  started,
}: {
  activityId: string;
  courseId: string;
  title: string;
  published: boolean;
  ready: boolean;
  started: number;
}) {
  const [state, action, pending] = useActionState<PublishState, FormData>(publishAction, {});
  const form = useRef<HTMLFormElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // The message stays until dismissed or replaced by the next one.
  const [dismissed, setDismissed] = useState<PublishState | null>(null);

  if (!published && !ready) {
    const text = "Not ready: finish setting it up to publish";
    return (
      <span role="img" aria-label={text} title={text} className="grid size-9 shrink-0 place-items-center">
        <CircleDashed size={24} className="text-muted" aria-hidden />
      </span>
    );
  }
  const label = published ? `Published. Unpublish ${title}` : `Unpublished. Publish ${title}`;
  const message = state === dismissed ? undefined : (state.error ?? state.note);

  return (
    <form ref={form} action={action} className="shrink-0">
      <input type="hidden" name="activityId" value={activityId} />
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="publish" value={published ? "0" : "1"} />
      <button
        type={published && started > 0 ? "button" : "submit"}
        onClick={published && started > 0 ? () => dialog.current?.showModal() : undefined}
        disabled={pending}
        aria-label={label}
        title={published ? "Published: click to unpublish" : "Unpublished: click to publish"}
        className="grid size-9 place-items-center rounded-control hover:bg-subtle disabled:cursor-progress disabled:opacity-50"
      >
        {published ? (
          <CheckCircle size={24} weight="fill" className="text-success" aria-hidden />
        ) : (
          <Circle size={24} className="text-muted" aria-hidden />
        )}
      </button>
      {message && (
        <div
          role={state.error ? "alert" : "status"}
          className={`fixed bottom-4 left-1/2 z-30 flex w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 items-start gap-2 rounded-panel border py-3 pr-2 pl-4 shadow-lg ${
            state.error ? "border-danger/40 bg-danger-soft text-danger" : "border-border bg-surface text-text"
          }`}
        >
          <p className="min-w-0 flex-1">{message}</p>
          <button
            type="button"
            onClick={() => setDismissed(state)}
            aria-label="Dismiss"
            className="grid size-7 shrink-0 place-items-center rounded-control hover:bg-subtle"
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      )}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-panel border border-border bg-surface p-6 text-text shadow-xl backdrop:bg-black/40"
      >
        <h2 id={titleId} className="font-display text-xl font-semibold break-words">
          Unpublish &ldquo;{title}&rdquo;?
        </h2>
        <p className="mt-3">
          {started === 1 ? "1 student has" : `${started} students have`} started it. Until you publish it again, students
          can&apos;t open it, in DALAA or from Canvas. Their work is kept.
        </p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => dialog.current?.close()} autoFocus>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => {
              dialog.current?.close();
              form.current?.requestSubmit();
            }}
          >
            Unpublish
          </Button>
        </div>
      </dialog>
    </form>
  );
}

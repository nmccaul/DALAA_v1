"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Button, ButtonLink, rowMenuItem } from "@/components/ui";
import { moveActivityAction, type MoveState } from "./actions";

const dialogStyles =
  "m-auto w-[min(28rem,calc(100vw-2rem))] rounded-panel border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40";

/**
 * Move to… on a row's ⋮ menu (D-061): the course's Canvas assignment groups,
 * and "Not in Canvas yet" for what isn't in Canvas. What is in Canvas can't
 * move back out; `staysInCanvas` says why, before the teacher tries.
 */
export function MoveActivity({
  activityId,
  courseId,
  title,
  groups,
  current,
  inCanvas,
  staysInCanvas,
}: {
  activityId: string;
  courseId: string;
  title: string;
  groups: { id: string; name: string }[];
  /** The group it's in now; null: "Not in Canvas yet". */
  current: string | null;
  inCanvas: boolean;
  staysInCanvas: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [state, action] = useActionState<MoveState, FormData>(moveActivityAction, {});
  useEffect(() => {
    if (state.moved) dialog.current?.close();
  }, [state.moved]);
  const choices = [...groups, ...(inCanvas ? [] : [{ id: "", name: "Not in Canvas yet" }])];

  return (
    <>
      <button type="button" className={rowMenuItem} onClick={() => dialog.current?.showModal()}>
        Move to…
      </button>
      <dialog ref={dialog} aria-labelledby={titleId} className={dialogStyles}>
        <form action={action} className="flex flex-col gap-4 p-6">
          <h2 id={titleId} className="font-display text-xl font-semibold">
            Move &ldquo;{title}&rdquo;
          </h2>
          <input type="hidden" name="activityId" value={activityId} />
          <input type="hidden" name="courseId" value={courseId} />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-medium">To this group</legend>
            {choices.map((g) => (
              <label key={g.id || "none"} className="flex items-center gap-2">
                <input type="radio" name="groupId" value={g.id} defaultChecked={g.id === (current ?? "")} />
                {g.name}
              </label>
            ))}
          </fieldset>
          {inCanvas && <p className="text-sm text-muted">{staysInCanvas}</p>}
          {state.error && (
            <p role="alert" className="text-danger">
              {state.error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Moving…">Move</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

/**
 * "Assign it now?" after moving one not in Canvas into a Canvas group (D-061):
 * moving doesn't assign. Not now leaves it there, marked "Not assigned yet".
 */
export function AssignNow({ title, group, assignHref, listHref }: { title: string; group: string; assignHref: string; listHref: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  // Closing (Not now, or Escape) drops ?assignnow, so a reload doesn't ask again.
  const closed = () => router.replace(listHref, { scroll: false });
  return (
    <dialog ref={dialog} aria-labelledby={titleId} className={dialogStyles} onClose={closed}>
      <div className="flex flex-col gap-4 p-6">
        <h2 id={titleId} className="font-display text-xl font-semibold">
          Assign it now?
        </h2>
        <p>
          &ldquo;{title}&rdquo; is in {group} here, but students can&apos;t see it until it&apos;s assigned in Canvas.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
            Not now
          </Button>
          <ButtonLink href={assignHref}>Assign</ButtonLink>
        </div>
      </div>
    </dialog>
  );
}

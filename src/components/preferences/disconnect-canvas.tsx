"use client";

import { useId, useRef } from "react";
import { disconnectCanvasAction } from "@/app/(teacher)/canvas/connect/actions";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui";

/**
 * Disconnect asks first (D-061, Dr. Sampson and Lucy: "a warning should pop
 * up in case they didn't mean to disconnect it"): a dialog says what stops
 * working, Cancel has the focus, and only its red Disconnect disconnects.
 */
export function DisconnectCanvas() {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <Button type="button" variant="secondary" onClick={() => dialog.current?.showModal()}>
        Disconnect
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-panel border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40"
      >
        <form action={disconnectCanvasAction} className="flex flex-col gap-4 p-6">
          <h2 id={titleId} className="font-display text-xl font-semibold">
            Disconnect Canvas?
          </h2>
          <div className="flex flex-col gap-2">
            <p>Until you connect again, in all your courses:</p>
            <ul className="list-disc pl-5">
              <li>You can&apos;t add Canvas pages or files as materials.</li>
              <li>Assign can&apos;t add activities to Canvas Assignments or change their due dates there.</li>
              <li>
                For activities in Canvas, the publish check, Edit and Move to… can&apos;t change them, and you can&apos;t
                drag them.
              </li>
              <li>Activities isn&apos;t grouped by your Canvas assignment groups and modules.</li>
            </ul>
            <p className="text-muted">
              Students can still open activities from Canvas, you can still send grades to the gradebook, and materials
              already added stay.
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {/* Cancel takes the focus, so Enter right after opening never disconnects. */}
            <Button type="button" variant="secondary" onClick={() => dialog.current?.close()} autoFocus>
              Cancel
            </Button>
            <SubmitButton variant="danger" pendingLabel="Disconnecting…">
              Disconnect
            </SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

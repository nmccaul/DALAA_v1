"use client";

import { DotsThreeVertical } from "@phosphor-icons/react";
import { useEffect, useRef, type ReactNode } from "react";
import { useDismiss } from "./use-dismiss";

/**
 * A row's ⋮ menu, like Canvas's (D-061): a list of actions for one row.
 * `label` names the row for screen readers ("Actions for Week 1 chat").
 * Items use `rowMenuItem` (`ui.tsx`). A dialog opened from an item keeps the menu open
 * behind it, so the dialog stays on screen, and closing the dialog closes the menu.
 */
export function RowMenu({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useDismiss(ref);
  useEffect(() => {
    const menu = ref.current;
    // A dialog's `close` doesn't bubble; listening in the capture phase still hears it.
    const close = (e: Event) => {
      if (e.target instanceof HTMLDialogElement && menu) menu.open = false;
    };
    menu?.addEventListener("close", close, true);
    return () => menu?.removeEventListener("close", close, true);
  }, []);

  return (
    <details ref={ref} className="relative">
      <summary
        aria-label={label}
        title="Actions"
        className="grid size-9 cursor-pointer list-none place-items-center rounded-control text-muted hover:bg-subtle hover:text-text [&::-webkit-details-marker]:hidden"
      >
        <DotsThreeVertical size={22} weight="bold" aria-hidden />
      </summary>
      <div className="absolute right-0 z-20 mt-1 w-56 rounded-panel border border-border-strong bg-surface py-1 shadow-lg">
        {children}
      </div>
    </details>
  );
}

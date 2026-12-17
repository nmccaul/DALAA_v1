"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { localInputValue } from "@/components/time";
import { inputStyles } from "@/components/ui";

const noChange = () => () => {};

/**
 * A date and time in the teacher's own zone, sent as an ISO string so the
 * server never guesses the zone. The visible field fills in after hydration
 * (the server can't know the zone).
 */
export function DateTimeField({
  name,
  label,
  hint,
  initial,
  disabled = false,
}: {
  name: string;
  label: string;
  hint: string;
  initial: string | null;
  disabled?: boolean;
}) {
  const inBrowser = useSyncExternalStore(noChange, () => true, () => false);
  const [iso, setIso] = useState(initial ?? "");
  // Its own id: a page can hold several (one per row's Edit popup).
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input
        key={String(inBrowser)}
        id={id}
        type="datetime-local"
        defaultValue={inBrowser && initial ? localInputValue(new Date(initial)) : ""}
        onChange={(e) => setIso(e.target.value ? new Date(e.target.value).toISOString() : "")}
        disabled={disabled}
        aria-describedby={`${id}-hint`}
        className={`${inputStyles} max-w-xs`}
      />
      <input type="hidden" name={name} value={iso} />
      <p id={`${id}-hint`} className="text-sm text-muted">
        {hint}
      </p>
    </div>
  );
}

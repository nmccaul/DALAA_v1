"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps } from "react";
import { Button } from "./ui";

/**
 * A form's submit button that shows it was heard (portals polish, problem 5):
 * while the form's action runs it's disabled, changes color and says
 * `pendingLabel` ("Signing in…"). Use it for every button that sends a form
 * to a server action. Forms that only change the URL (search, filters) can
 * keep `Button`: the page's loading state covers them.
 */
export function SubmitButton(props: Omit<ComponentProps<typeof Button>, "pending" | "type">) {
  const { pending } = useFormStatus();
  return <Button type="submit" pending={pending} {...props} />;
}

/** The small red "Remove" text button in a list row, with the same heard-it state. */
export function SubmitRemoveButton({ label, pendingLabel = "Removing…" }: { label: string; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      className={pending ? "cursor-progress text-sm text-muted" : "text-sm text-danger hover:underline"}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

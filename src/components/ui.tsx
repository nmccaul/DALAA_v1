/**
 * Shared building blocks for every screen and every tool (CLAUDE.md: "every
 * tool uses the shared shell"). Styling lives here so screens stay consistent.
 */

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const shape =
  "inline-flex min-h-[41px] items-center justify-center gap-1.5 rounded-control border px-3.5 py-2 text-base transition-colors";
const base = `${shape} disabled:opacity-50`;

export const buttonStyles = {
  primary: `${base} border-accent-hover bg-accent text-white hover:bg-accent-hover`,
  secondary: `${base} border-border-strong bg-subtle text-text hover:bg-border`,
  /** Only for the final step of deleting something, after the teacher has been asked. */
  danger: `${base} border-danger bg-danger text-white hover:bg-danger/90`,
} as const;

/** How every item in a row's ⋮ menu (`row-menu.tsx`) looks: links, buttons and forms' buttons alike. */
export const rowMenuItem = "block w-full px-4 py-2.5 text-left text-base text-text hover:bg-subtle";

/** A clicked button while its form is sent: one look for every variant, so the click visibly landed. */
export const pendingButtonStyles = `${shape} cursor-progress border-accent bg-accent-soft text-accent-text`;

type Variant = keyof typeof buttonStyles;

/**
 * `pending`: the form is on its way. The button is disabled, changes color,
 * spins, and shows `pendingLabel` if given. Forms get it from
 * `SubmitButton` (src/components/submit-button.tsx), which reads the form's status.
 */
export function Button({
  variant = "primary",
  className = "",
  pending = false,
  pendingLabel,
  disabled,
  children,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; pending?: boolean; pendingLabel?: ReactNode }) {
  if (!pending) {
    return (
      <button className={`${buttonStyles[variant]} ${className}`} disabled={disabled} {...props}>
        {children}
      </button>
    );
  }
  return (
    <button className={`${pendingButtonStyles} ${className}`} disabled aria-busy="true" {...props}>
      <span
        aria-hidden
        className="size-4 shrink-0 rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin"
      />
      {pendingLabel ?? children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${buttonStyles[variant]} ${className}`} {...props} />;
}

/** One per screen: the title, an optional line under it, and the screen's primary action. */
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1">
        <h1 className="text-[1.75rem] font-normal text-balance">{title}</h1>
        {description && <p className="max-w-[65ch] text-muted">{description}</p>}
      </div>
      {action}
    </header>
  );
}

/** What a screen shows before there's anything in it: what goes here, and how to add it. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="flex flex-col items-start gap-3 rounded-panel border border-dashed border-border-strong/60 bg-surface px-6 py-10 sm:px-10">
      <h2 className="text-xl font-bold text-balance">{title}</h2>
      <div className="max-w-[60ch] text-muted">{children}</div>
      {action && <div className="mt-2 flex flex-wrap gap-3">{action}</div>}
    </section>
  );
}

/** A file picker whose button looks like a button, not plain text (feedback 2ddd8e96). */
export const fileInputStyles =
  "text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-control file:border file:border-border-strong file:bg-surface file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-text hover:file:bg-accent-soft";

export const inputStyles =
  "w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-text placeholder:text-muted";

import Link from "next/link";

/**
 * What the admin and superuser portals show for an address that isn't a page
 * (or a department or person that isn't there), inside the portal's shell, so
 * the Feedback tab and the way back stay on screen.
 */
export function PortalNotFound({ home, label }: { home: string; label: string }) {
  return (
    <section className="flex flex-col items-start gap-3 rounded-panel border border-border-strong bg-surface px-6 py-10 sm:px-10">
      <h1 className="text-[1.75rem] font-normal text-balance">There&apos;s no page here</h1>
      <p className="max-w-[60ch] text-muted">The link may be old, or what it pointed to was removed.</p>
      <Link href={home} className="font-medium text-accent-text hover:underline">
        Back to the {label}
      </Link>
    </section>
  );
}

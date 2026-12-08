import { FeedbackButton } from "./feedback";
import { Logo } from "./logo";

/**
 * What the admin and superuser portals show the moment a link is clicked,
 * while the page loads (`loading.tsx`). A click that changed nothing on
 * screen for seconds read as "nothing happens" (feedback 2026-12-07). Grey
 * blocks the shape of a portal page; screen readers hear "Loading…".
 */
export function PortalSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Loading…</span>
      <div aria-hidden className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Bone className="h-8 w-56" />
          <Bone className="h-4 w-full max-w-md" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-2 rounded-panel border border-border bg-surface p-4">
              <Bone className="h-3 w-24" />
              <Bone className="h-7 w-20" />
            </div>
          ))}
        </div>
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col gap-3 rounded-panel border border-border bg-surface p-4">
            <Bone className="h-4 w-40" />
            <Bone className="h-3 w-full" />
            <Bone className="h-3 w-11/12" />
            <Bone className="h-3 w-3/4" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The same while a portal's own layout loads (crossing from one portal to
 * the other, or the first visit), when there's no shell around it yet: a
 * plain top bar with the logo, and the Feedback tab, which is on every
 * portal page while we develop.
 */
export function PortalLayoutSkeleton() {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-border-strong bg-surface">
        <div className="flex min-h-14 items-center px-4 py-2.5">
          <Logo height={24} />
        </div>
      </header>
      <main id="main" className="min-w-0 flex-1 px-4 pt-6 pb-24 sm:px-8">
        <div className="mx-auto w-full max-w-6xl">
          <PortalSkeleton />
        </div>
      </main>
      <FeedbackButton />
    </>
  );
}

function Bone({ className }: { className: string }) {
  return <div className={`rounded-control bg-border motion-safe:animate-pulse ${className}`} />;
}

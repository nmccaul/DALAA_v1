"use client";

import { useEffect } from "react";
import { QUERY_TIMEOUT_DIGEST } from "@/db/errors";
import { FeedbackButton } from "./feedback";
import { Button } from "./ui";

/**
 * What the admin and superuser portals show when a page fails, instead of
 * Next's black "This page couldn't load" screen (feedback 2026-12-07). Says
 * whether the page ran out of time, offers one way forward, and shows the
 * error's reference in small text so it can be matched to the server log.
 */
export function PortalError({ error, retry }: { error: unknown; retry: () => void }) {
  return <PortalErrorPanel error={error} retry={retry} />;
}

/**
 * The same, for when the portal's own layout failed: there's no shell around
 * it, so this page brings its own Feedback tab (the shell's isn't there).
 */
export function PortalLayoutError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <PortalErrorPanel error={error} retry={retry} />
      <FeedbackButton />
    </main>
  );
}

function PortalErrorPanel({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  const timedOut = digest === QUERY_TIMEOUT_DIGEST;

  return (
    <section role="alert" className="flex flex-col items-start gap-3 rounded-panel border border-border-strong bg-surface px-6 py-10 sm:px-10">
      <h1 className="text-[1.75rem] font-normal text-balance">{timedOut ? "This page took too long to load" : "Something went wrong"}</h1>
      <p className="max-w-[60ch] text-muted">
        {timedOut
          ? "The database was slow to answer. Nothing was lost. Try again in a moment."
          : "This page couldn't load. Nothing was lost. Try again, and if it keeps happening, tell the DALAA team."}
      </p>
      <Button onClick={() => retry()}>Try again</Button>
      {digest && <p className="text-xs text-muted">Reference: {digest}</p>}
    </section>
  );
}

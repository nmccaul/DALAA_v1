import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/sign-in/actions";
import type { Actor } from "@/db/scope";
import { FeedbackButton } from "./feedback";
import { Logo } from "./logo";
import type { PortalGroup } from "./portal-nav";
import { PortalSidebar } from "./portal-sidebar";
import { ViewAsBar } from "./view-as-bar";

/**
 * The shell of DALAA's portals outside Canvas (the admin portal and the
 * superuser portal, D-057), laid out like OpenRouter's dashboard: a top bar
 * (logo, a switcher top left, the person's name and Sign out top right), a
 * left sidebar of grouped links, and a wide main column. The layout using it
 * still checks who may see the portal; the sidebar's links are never the
 * protection.
 */
export function PortalShell({
  actor,
  title,
  home,
  groups,
  switcher,
  topLinks,
  sidebar,
  children,
}: {
  actor: Actor;
  /** shown next to the logo, e.g. "Admin · DALAA team" */
  title: string;
  /** where the logo goes */
  home: string;
  groups: readonly PortalGroup[];
  /** top left, after the title (the department switcher) */
  switcher?: ReactNode;
  /** small links top right, before the person's name */
  topLinks?: ReactNode;
  /** in place of the sidebar drawn from `groups`, when a portal adds links from the address */
  sidebar?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <ViewAsBar actor={actor} />
      <a
        href="#main"
        className="sr-only rounded-control bg-surface px-3 py-2 focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-10 border-b border-border-strong bg-surface">
        {/* On a phone the switcher takes its own row under the logo and links; there's no room beside them. */}
        <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:flex-nowrap">
          <Link href={home} aria-label={`${title} home`} className="shrink-0">
            <Logo height={24} />
          </Link>
          <span className="hidden truncate text-sm text-muted sm:block">{title}</span>
          {switcher && <div className="order-last flex w-full min-w-0 sm:order-none sm:w-auto">{switcher}</div>}
          <div className="ml-auto flex items-center gap-3 text-sm">
            {topLinks}
            <span className="hidden max-w-48 truncate text-muted sm:block" title={actor.displayName}>
              {actor.displayName}
            </span>
            <form action={signOut}>
              <button className="whitespace-nowrap text-accent-text hover:underline">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        {sidebar ?? <PortalSidebar groups={groups} label={title} />}
        <main id="main" className="min-w-0 flex-1 px-4 pt-6 pb-24 sm:px-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">{children}</div>
        </main>
      </div>
      <FeedbackButton />
    </>
  );
}

const PORTALS = [
  { key: "admin", href: "/admin", label: "Admin portal", short: "Admin" },
  { key: "superuser", href: "/superuser", label: "Superuser portal", short: "Superuser" },
] as const;

/**
 * The two portals as one two-part switch in the top bar, the current one
 * highlighted (Nathan, 2026-12-07: "I'm still confused about the interaction
 * between Super User Portal and Admin Portal"). Only for super users: the
 * layout decides whether to show it, and the other portal checks again.
 */
export function PortalSwitch({ current }: { current: "admin" | "superuser" }) {
  return (
    <nav aria-label="Portals" className="flex shrink-0 rounded-control border border-border-strong p-0.5 text-sm">
      {PORTALS.map((p) => {
        const here = p.key === current;
        return (
          <Link
            key={p.key}
            href={p.href}
            aria-current={here ? "true" : undefined}
            className={`rounded-control px-2.5 py-1 whitespace-nowrap ${
              here ? "bg-accent font-bold text-white" : "text-accent-text hover:bg-subtle"
            }`}
          >
            <span className="sm:hidden">{p.short}</span>
            <span className="hidden sm:inline">{p.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

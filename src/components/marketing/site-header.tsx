"use client";

import { ArrowUpRight, CaretDown, List } from "@phosphor-icons/react";
import Link from "next/link";
import { useRef } from "react";
import { Logo } from "@/components/logo";
import { buttonStyles } from "@/components/ui";
import { useDismiss } from "@/components/use-dismiss";
import { groupItems, isGroup, MENU, WALKTHROUGH_URL, type Cta, type NavGroup, type NavItem } from "./nav";

/** Closes the panel a link sits in: the header stays mounted across pages. */
function closeMenu(e: React.MouseEvent) {
  const menu = (e.currentTarget as HTMLElement).closest("details");
  if (menu) menu.open = false;
}

function Soon() {
  return <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-normal whitespace-nowrap text-muted">Coming soon</span>;
}

function CtaLink({ cta, className }: { cta: Cta; className: string }) {
  return cta.external ? (
    <a href={cta.href} target="_blank" rel="noreferrer" className={className}>
      {cta.label}
    </a>
  ) : (
    <Link href={cta.href} onClick={closeMenu} className={className}>
      {cta.label}
    </Link>
  );
}

/** The panels' full-width ink button, and the header's outlined one (LearnWise's layout, dala's colors). */
const panelButton =
  "flex min-h-12 w-full items-center justify-center rounded-control bg-text px-5 text-base font-medium text-surface transition-colors hover:bg-text/85";
const outlineButton =
  "inline-flex min-h-[41px] items-center justify-center rounded-control border border-text bg-surface px-4 py-2 font-medium whitespace-nowrap text-text transition-colors hover:bg-subtle";

/** A big text link, as in a panel's list. */
function BigLink({ item }: { item: NavItem }) {
  return (
    <Link href={item.href} onClick={closeMenu} className="flex flex-wrap items-center gap-2 py-1.5 text-xl text-text hover:text-accent-text">
      {item.label}
      {item.soon && <Soon />}
    </Link>
  );
}

/** Logo and name, as in the platforms grid. */
function LogoLink({ item }: { item: NavItem }) {
  return (
    <Link href={item.href} onClick={closeMenu} className="flex items-center gap-3 rounded-control py-2 text-base text-text hover:text-accent-text">
      {/* eslint-disable-next-line @next/next/no-img-element -- small static SVGs */}
      {item.logo && <img src={item.logo} alt="" width={24} height={24} className="size-6 shrink-0 object-contain" />}
      <span className="flex flex-col leading-tight">
        {item.label}
        {item.soon && <span className="text-xs text-muted">Coming soon</span>}
      </span>
    </Link>
  );
}

function PanelBody({ group }: { group: NavGroup }) {
  const lists = (
    <div className="flex min-w-0 flex-col gap-6">
      {group.sections.map((s) => (
        <div key={s.label} className="flex flex-col gap-2">
          <p className="text-sm text-muted">{s.label}</p>
          {group.layout === "logos" ? (
            <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              {s.items.map((item) => (
                <LogoLink key={item.href} item={item} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col">
              {s.items.map((item) => (
                <BigLink key={item.href} item={item} />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
  return (
    <div className="flex flex-col gap-8">
      {group.intro ? (
        <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-5">
            <p className="font-display text-3xl font-semibold tracking-tight text-text">{group.intro.title}</p>
            <p className="text-base text-muted">{group.intro.body}</p>
            <CtaLink cta={group.intro.cta} className={panelButton} />
          </div>
          <div className="md:border-l md:border-border md:pl-10">{lists}</div>
        </div>
      ) : (
        lists
      )}
      {group.footerCta && <CtaLink cta={group.footerCta} className={panelButton} />}
    </div>
  );
}

function Dropdown({ group }: { group: NavGroup }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useDismiss(ref);
  const wide = group.intro ? "w-[min(56rem,calc(100vw-12rem))]" : "w-[min(52rem,calc(100vw-12rem))]";
  return (
    <details ref={ref} className="group">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-control px-3 py-2 hover:text-accent-text group-open:text-accent-text [&::-webkit-details-marker]:hidden">
        {group.label}
        <CaretDown size={14} weight="regular" aria-hidden className="transition-transform group-open:rotate-180" />
      </summary>
      <div
        className={`absolute top-full left-0 z-20 mt-3 ${wide} rounded-2xl border border-border bg-surface p-10 shadow-[0_32px_80px_-24px_rgb(16_26_51/0.28)]`}
      >
        <PanelBody group={group} />
      </div>
    </details>
  );
}

function MobileMenu() {
  const ref = useRef<HTMLDetailsElement>(null);
  useDismiss(ref);
  return (
    <details ref={ref} className="md:hidden">
      <summary
        aria-label="Menu"
        className="flex cursor-pointer list-none items-center rounded-control p-2 text-text hover:bg-subtle [&::-webkit-details-marker]:hidden"
      >
        <List size={24} aria-hidden />
      </summary>
      <div className="absolute inset-x-0 top-[4.5rem] z-20 max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-b border-border bg-surface px-5 pb-6">
        {MENU.map((entry) =>
          isGroup(entry) ? (
            <div key={entry.label} className="flex flex-col gap-1 border-b border-border py-4">
              <p className="text-sm font-medium text-muted">{entry.label}</p>
              {groupItems(entry).map((item) =>
                item.logo ? <LogoLink key={item.href} item={item} /> : <BigLink key={item.href} item={item} />,
              )}
            </div>
          ) : (
            <div key={entry.href} className="border-b border-border py-4">
              <BigLink item={entry} />
            </div>
          ),
        )}
        <div className="flex flex-col gap-3 pt-5">
          <a href={WALKTHROUGH_URL} target="_blank" rel="noreferrer" className={buttonStyles.primary}>
            Book a walkthrough
          </a>
          <Link href="/tour" onClick={closeMenu} className={buttonStyles.secondary}>
            Product tour
          </Link>
          <Link href="/sign-in" onClick={closeMenu} className="px-3 py-2 text-center text-sm text-muted hover:text-text">
            Sign in
          </Link>
        </div>
      </div>
    </details>
  );
}

/** The public site's header (D-059, D-060): the menu from nav.ts, the walkthrough, and the quiet sign-in. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="dala home" className="shrink-0">
          <Logo height={34} />
        </Link>
        <nav aria-label="Site" className="relative hidden h-full items-center text-base text-text md:flex">
          {MENU.map((entry) =>
            isGroup(entry) ? (
              <Dropdown key={entry.label} group={entry} />
            ) : (
              <Link key={entry.href} href={entry.href} className="rounded-control px-3 py-2 whitespace-nowrap hover:text-accent-text">
                {entry.label}
              </Link>
            ),
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/sign-in" className="hidden rounded-control px-3 py-2 text-sm font-medium whitespace-nowrap text-muted hover:text-text xl:block">
            Sign in
          </Link>
          <span className="hidden lg:block">
            <Link href="/tour" className={outlineButton}>
              Product tour
            </Link>
          </span>
          <span className="hidden sm:block">
            <a href={WALKTHROUGH_URL} target="_blank" rel="noreferrer" className={buttonStyles.primary}>
              Book a walkthrough
              <ArrowUpRight size={16} weight="regular" aria-hidden />
            </a>
          </span>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}

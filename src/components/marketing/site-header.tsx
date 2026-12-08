"use client";

import { CaretDown, List } from "@phosphor-icons/react";
import Link from "next/link";
import { useRef } from "react";
import { Logo } from "@/components/logo";
import { buttonStyles } from "@/components/ui";
import { useDismiss } from "@/components/use-dismiss";
import { isGroup, MENU, WALKTHROUGH_URL, type NavGroup, type NavItem } from "./nav";

/** Closes the menu a link sits in: the header stays mounted across pages. */
function closeMenu(e: React.MouseEvent) {
  const menu = (e.currentTarget as HTMLElement).closest("details");
  if (menu) menu.open = false;
}

function ItemLink({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} onClick={closeMenu} className="flex items-start gap-3 rounded-control px-3 py-2.5 hover:bg-subtle">
      {Icon && (
        <span className="mt-0.5 text-accent-text">
          <Icon size={20} weight="duotone" aria-hidden />
        </span>
      )}
      <span className="flex min-w-0 flex-col">
        <span className="flex flex-wrap items-center gap-2 font-medium text-text">
          {item.label}
          {item.soon && (
            <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-normal text-muted">Coming soon</span>
          )}
        </span>
        {item.description && <span className="text-sm text-muted">{item.description}</span>}
      </span>
    </Link>
  );
}

function Dropdown({ group }: { group: NavGroup }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useDismiss(ref);
  return (
    <details ref={ref} className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-1 rounded-control px-2 py-2 hover:text-text group-open:text-text [&::-webkit-details-marker]:hidden">
        {group.label}
        <CaretDown size={14} weight="regular" aria-hidden className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="absolute top-full left-0 z-20 mt-2 w-80 rounded-panel border border-border bg-surface p-2 shadow-[0_24px_60px_-24px_rgb(13_16_42/0.25)]">
        {group.items.map((item) => (
          <ItemLink key={item.href} item={item} />
        ))}
        {group.note && <p className="border-t border-border px-3 pt-3 pb-1 text-sm text-muted">{group.note}</p>}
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
      <div className="absolute inset-x-0 top-16 z-20 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-surface px-4 pb-6">
        {MENU.map((entry) =>
          isGroup(entry) ? (
            <div key={entry.label} className="border-b border-border py-3">
              <p className="px-3 pb-1 text-xs font-medium tracking-wide text-muted uppercase">{entry.label}</p>
              {entry.items.map((item) => (
                <ItemLink key={item.href} item={item} />
              ))}
            </div>
          ) : (
            <div key={entry.href} className="border-b border-border py-3">
              <ItemLink item={entry} />
            </div>
          ),
        )}
        <div className="flex flex-col gap-3 pt-4">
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

/** The public site's header (D-059): the menu from nav.ts, the walkthrough, and the quiet sign-in. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="DALAA home" className="shrink-0">
          <Logo />
        </Link>
        <nav aria-label="Site" className="hidden items-center gap-2 text-sm text-muted md:flex">
          {MENU.map((entry) =>
            isGroup(entry) ? (
              <Dropdown key={entry.label} group={entry} />
            ) : (
              <Link key={entry.href} href={entry.href} className="whitespace-nowrap rounded-control px-2 py-2 hover:text-text">
                {entry.label}
              </Link>
            ),
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/sign-in" className="hidden whitespace-nowrap rounded-control px-3 py-2 text-sm font-medium text-muted hover:text-text md:block">
            Sign in
          </Link>
          <span className="hidden lg:block">
            <Link href="/tour" className={buttonStyles.secondary}>
              Product tour
            </Link>
          </span>
          <span className="hidden sm:block">
            <a href={WALKTHROUGH_URL} target="_blank" rel="noreferrer" className={buttonStyles.primary}>
              Book a walkthrough
            </a>
          </span>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}

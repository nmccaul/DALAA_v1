/**
 * Building blocks for the public site's pages (D-059, D-060). Copy rules from
 * D-051 hold on every page: no statistics we can't cite, no claim of BYU
 * approval, real screenshots only (public/landing), and "Coming soon" on
 * anything unbuilt. Only the hero carries a small label above its heading.
 */

import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { buttonStyles } from "@/components/ui";
import { WALKTHROUGH_URL } from "./nav";

/** The outlined button (Product tour) and the ink button used in panels and on dark bands. */
export const outlineButton =
  "inline-flex min-h-[41px] items-center justify-center rounded-control border border-text bg-surface px-4 py-2 font-medium whitespace-nowrap text-text transition-colors hover:bg-subtle";
export const inkButton =
  "flex min-h-12 w-full items-center justify-center rounded-control bg-text px-5 text-base font-medium text-surface transition-colors hover:bg-text/85";

export function Walkthrough({ label = "Book a walkthrough", onDark = false }: { label?: string; onDark?: boolean }) {
  const look = onDark
    ? "inline-flex min-h-[41px] items-center justify-center gap-1.5 rounded-control bg-surface px-4 py-2 font-medium whitespace-nowrap text-text transition-colors hover:bg-accent-soft"
    : buttonStyles.primary;
  return (
    <a href={WALKTHROUGH_URL} target="_blank" rel="noreferrer" className={look}>
      {label}
      <ArrowUpRight size={16} aria-hidden />
    </a>
  );
}

export function TourLink() {
  return (
    <Link href="/tour" className={outlineButton}>
      Product tour
    </Link>
  );
}

/** A real screenshot of the app (public/landing). */
export function Shot({ name, alt, width = 1200, height = 750, priority = false }: { name: string; alt: string; width?: number; height?: number; priority?: boolean }) {
  return (
    <Image
      src={`/landing/${name}.png`}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      sizes="(min-width: 1024px) 40rem, 100vw"
      className="w-full rounded-panel border border-border shadow-[0_24px_60px_-28px_rgb(16_26_51/0.35)]"
    />
  );
}

/** A screenshot set on a soft brand panel, as the visual of a hero or a feature. */
export function ShotPanel({ name, alt, priority = false }: { name: string; alt: string; priority?: boolean }) {
  return (
    <div className="relative min-w-0 overflow-hidden rounded-3xl bg-gradient-to-br from-accent-soft to-subtle p-5 sm:p-8 lg:p-10">
      <Shot name={name} alt={alt} priority={priority} />
    </div>
  );
}

/** Section heading: the message, then one short line under it. */
export function Heading({ title, children, center = false }: { title: string; children?: ReactNode; center?: boolean }) {
  return (
    <div className={`flex max-w-2xl flex-col gap-4 ${center ? "mx-auto items-center text-center" : ""}`}>
      <h2 className="font-display text-3xl leading-tight font-semibold tracking-tight text-balance md:text-[2.5rem]">{title}</h2>
      {children && <p className="text-lg text-muted">{children}</p>}
    </div>
  );
}

export function Hero({ eyebrow, title, children, aside }: { eyebrow?: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className={`mx-auto grid max-w-7xl items-center gap-12 px-4 pt-14 pb-16 sm:px-6 md:pt-20 lg:pb-24 ${aside ? "lg:grid-cols-[5fr_6fr]" : ""}`}>
      <div className="flex min-w-0 flex-col gap-6">
        {eyebrow && <p className="text-sm font-medium text-accent-text">{eyebrow}</p>}
        <h1 className="max-w-[20ch] font-display text-4xl leading-[1.06] font-semibold tracking-tight text-balance md:text-5xl lg:text-[3.5rem]">
          {title}
        </h1>
        <div className="flex max-w-[48ch] flex-col gap-4 text-lg text-muted">{children}</div>
        <div className="flex flex-wrap gap-3 pt-2">
          <Walkthrough />
          <TourLink />
        </div>
      </div>
      {aside}
    </section>
  );
}

export type Feature = { title: string; body: string; icon?: ReactNode };

/** Icon-led points under a heading. */
export function Features({ title, intro, items }: { title: string; intro?: string; items: Feature[] }) {
  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6">
      <Heading title={title}>{intro}</Heading>
      <ul className={`grid gap-x-10 gap-y-10 sm:grid-cols-2 ${items.length % 3 === 0 ? "lg:grid-cols-3" : ""}`}>
        {items.map((f) => (
          <li key={f.title} className="flex flex-col gap-3">
            {f.icon && <span className="flex size-11 items-center justify-center rounded-control bg-accent-soft text-accent-text">{f.icon}</span>}
            <h3 className="font-display text-lg font-semibold">{f.title}</h3>
            <p className="text-muted">{f.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The closing band: ink background, the sparkles, one action. */
export function CallToAction({ title = "Want dala in your class?", children }: { title?: string; children?: ReactNode }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <div className="relative isolate overflow-hidden rounded-3xl bg-text px-6 py-16 text-surface sm:px-14 md:py-20">
        {/* eslint-disable-next-line @next/next/no-img-element -- the brand mark as decoration */}
        <img src="/brand/dala-mark.svg" alt="" aria-hidden className="pointer-events-none absolute top-1/2 right-10 -z-10 hidden w-40 -translate-y-1/2 opacity-90 md:block lg:right-20 lg:w-48" />
        <div className="flex max-w-xl flex-col items-start gap-6">
          <h2 className="font-display text-3xl leading-tight font-semibold tracking-tight text-balance md:text-[2.5rem]">{title}</h2>
          <p className="text-lg text-surface/75">
            {children ??
              "We're working with a small group of instructors for Winter 2027. Book a walkthrough and we'll set up a course with you."}
          </p>
          <Walkthrough onDark />
        </div>
      </div>
    </section>
  );
}

/**
 * Building blocks for the public site's pages (D-059, D-060). Copy rules from
 * D-051 hold on every page: no statistics we can't cite, no claim of BYU
 * approval, real screenshots only (public/landing), and "Coming soon" on
 * anything unbuilt. Only the hero carries a small label above its heading.
 */

import { ArrowRight, ArrowUpRight, Check, Cpu, Gauge, Wallet } from "@phosphor-icons/react/dist/ssr";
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

export function Hero({ eyebrow, title, children, aside, sparkle = false }: { eyebrow?: string; title: ReactNode; children: ReactNode; aside?: ReactNode; sparkle?: boolean }) {
  return (
    <div className="hero-band relative isolate overflow-hidden">
      <div aria-hidden className="hero-dots pointer-events-none absolute inset-y-0 left-0 -z-10 w-2/3" />
      {sparkle && (
        /* eslint-disable-next-line @next/next/no-img-element -- the brand mark as decoration */
        <img src="/brand/dala-mark.svg" alt="" aria-hidden className="pointer-events-none absolute -top-16 -right-40 -z-10 hidden w-[34rem] opacity-[0.07] lg:block" />
      )}
      <section className={`mx-auto grid max-w-7xl items-center gap-12 px-4 pt-14 pb-16 sm:px-6 md:pt-20 lg:pb-24 ${aside ? "lg:grid-cols-[5fr_6fr]" : ""}`}>
        <div className="hero-rise flex min-w-0 flex-col gap-6">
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
    </div>
  );
}

/**
 * The home hero's visual: the student's chat in a window, the teacher's
 * gradebook floating over it, and where it runs. Every layer is a real
 * screenshot (D-051); the gradebook is a crop of results.png.
 */
export function HeroCollage() {
  return (
    <div className="relative min-w-0 pt-6 lg:pt-0 lg:pb-10 lg:pl-8">
      <div className="hero-rise [animation-delay:120ms]">
        <div className="rounded-2xl border border-border bg-surface shadow-[0_40px_80px_-40px_rgb(29_78_216/0.45)] transition-transform duration-500 ease-out lg:[transform:perspective(1800px)_rotateY(-7deg)] lg:hover:[transform:perspective(1800px)_rotateY(-3deg)_translateY(-4px)]">
          <div aria-hidden className="flex gap-1.5 border-b border-border px-4 py-3">
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-2.5 rounded-full bg-border-strong" />
            ))}
          </div>
          <Image
            src="/landing/chat.png"
            alt="A student in a Study Chat, explaining a reading to the AI"
            width={1200}
            height={750}
            priority
            sizes="(min-width: 1024px) 40rem, 100vw"
            className="w-full rounded-b-2xl"
          />
        </div>
      </div>

      <div className="hero-rise absolute top-0 left-4 [animation-delay:320ms] lg:-top-5 lg:left-0">
        <span className="flex items-center gap-2 rounded-full border border-border bg-surface py-1.5 pr-4 pl-2 text-sm font-medium shadow-[0_12px_32px_-16px_rgb(16_26_51/0.35)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
          <img src="/integrations/canvas.svg" alt="" className="size-5" />
          Runs inside Canvas
        </span>
      </div>

      <div className="hero-rise relative z-10 mx-auto -mt-10 w-[88%] [animation-delay:480ms] sm:w-[22rem] lg:absolute lg:bottom-0 lg:-left-10 lg:mt-0">
        <figure className="hero-drift overflow-hidden rounded-panel border border-border bg-surface shadow-[0_30px_60px_-30px_rgb(16_26_51/0.5)]">
          <figcaption className="flex items-center gap-2 border-b border-border px-4 py-2.5 text-sm font-medium">
            <Check size={16} weight="bold" aria-hidden className="text-accent-text" />
            Grades with evidence, in your gradebook
          </figcaption>
          <div className="relative aspect-[700/335] overflow-hidden">
            <Image
              src="/landing/results.png"
              alt="The teacher's gradebook: each student's score for the activity"
              width={1200}
              height={750}
              sizes="40rem"
              className="absolute top-[-91%] left-[-16.6%] w-[171.4%] max-w-none"
            />
          </div>
        </figure>
      </div>
    </div>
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

/** A message beside its visual, with a few checked points. */
export function Explainer({ title, body, points, visual, flip = false }: { title: string; body?: string; points?: string[]; visual: ReactNode; flip?: boolean }) {
  return (
    <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
      <div className={`flex min-w-0 flex-col gap-6 ${flip ? "lg:order-2" : ""}`}>
        <Heading title={title}>{body}</Heading>
        {points && (
          <ul className="flex flex-col gap-4">
            {points.map((p) => (
              <li key={p} className="flex gap-3 text-muted">
                <Check size={20} aria-hidden className="mt-0.5 shrink-0 text-accent-text" />
                {p}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="min-w-0">{visual}</div>
    </section>
  );
}

/** What departments control, shown as three plain statements (no mock UI). */
export function BudgetVisual() {
  const rows: [ReactNode, string, string][] = [
    [<Wallet key="w" size={26} weight="duotone" aria-hidden />, "A budget per department", "With a different limit for any course"],
    [<Cpu key="c" size={26} weight="duotone" aria-hidden />, "Your choice of models", "Picked from the list the dala team maintains"],
    [<Gauge key="g" size={26} weight="duotone" aria-hidden />, "Spend as it happens", "By course and activity, with warnings before the limit"],
  ];
  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-gradient-to-br from-accent-soft to-subtle p-6 sm:p-10">
      {rows.map(([icon, title, body]) => (
        <div key={title} className="flex items-center gap-4 rounded-panel bg-surface p-5 shadow-[0_12px_32px_-20px_rgb(16_26_51/0.3)]">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent-text">{icon}</span>
          <span className="flex flex-col">
            <span className="font-medium">{title}</span>
            <span className="text-sm text-muted">{body}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export type More = { title: string; body: string; href: string };

/** Links to the neighbouring pages, at the foot of a page. */
export function MoreFromDala({ items, title = "More from dala" }: { items: More[]; title?: string }) {
  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-8 px-4 pt-8 pb-20 sm:px-6">
      <h2 className="font-display text-2xl font-semibold tracking-tight">{title}</h2>
      <ul className="grid gap-4 md:grid-cols-3">
        {items.map((m) => (
          <li key={m.href}>
            <Link href={m.href} className="group flex h-full flex-col gap-2 rounded-3xl border border-border bg-surface p-7 transition-colors hover:border-accent hover:bg-accent-soft/40">
              <span className="flex items-center justify-between gap-3 font-display text-xl font-semibold">
                {m.title}
                <ArrowRight size={18} aria-hidden className="text-accent-text transition-transform group-hover:translate-x-1" />
              </span>
              <span className="text-muted">{m.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The product pages, for MoreFromDala: every one except the page it's on. */
export const PRODUCT_PAGES: More[] = [
  { title: "Activities", body: "Study Chat now; Oral Assessment and Defend Your Work next.", href: "/product/activities" },
  { title: "Autograder", body: "Grades against your rubric, with the evidence.", href: "/product/autograder" },
  { title: "Class Insights", body: "What your class understood and where it got stuck.", href: "/product/insights" },
  { title: "Cost tracking", body: "Budgets and models, decided by departments.", href: "/product/costs" },
];
export const USE_CASE_PAGES: More[] = [
  { title: "For students", body: "AI as a sparring partner, not a shortcut.", href: "/use-cases/students" },
  { title: "For teachers", body: "See how each student thinks, inside Canvas.", href: "/use-cases/teachers" },
  { title: "For departments", body: "AI on your budget and your terms.", href: "/use-cases/departments" },
];
export const others = (pages: More[], here: string) => pages.filter((p) => p.href !== here).slice(0, 3);

/** One sentence as the visual of an Explainer, on ink. */
export function Statement({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex aspect-[4/3] flex-col justify-end gap-4 rounded-3xl bg-text p-10 text-surface">
      {icon}
      <p className="max-w-[18ch] font-display text-3xl leading-tight font-semibold tracking-tight md:text-4xl">{children}</p>
    </div>
  );
}

/** A close-up of one side of a real screenshot (public/landing), on the brand panel. */
export function ShotCrop({ name, alt, side = "right" }: { name: string; alt: string; side?: "left" | "right" }) {
  return (
    <div className="rounded-3xl bg-gradient-to-br from-accent-soft to-subtle p-5 sm:p-8">
      <div className="relative aspect-[4/3] overflow-hidden rounded-panel border border-border bg-surface shadow-[0_24px_60px_-28px_rgb(16_26_51/0.35)]">
        <Image
          src={`/landing/${name}.png`}
          alt={alt}
          fill
          sizes="(min-width: 1024px) 36rem, 100vw"
          className={`object-cover ${side === "right" ? "object-right-top" : "object-left-top"} scale-[1.6] ${side === "right" ? "origin-top-right" : "origin-top-left"}`}
        />
      </div>
    </div>
  );
}

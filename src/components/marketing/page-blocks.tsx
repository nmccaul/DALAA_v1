/**
 * Building blocks for the public site's pages (D-059). Copy rules from D-051
 * hold on every page: no statistics we can't cite, no claim of BYU approval,
 * real screenshots only (public/landing), and "Coming soon" on anything unbuilt.
 */

import Image from "next/image";
import type { ReactNode } from "react";
import { buttonStyles } from "@/components/ui";
import { WALKTHROUGH_URL } from "./nav";

export function Walkthrough({ label = "Book a walkthrough" }: { label?: string }) {
  return (
    <a href={WALKTHROUGH_URL} target="_blank" rel="noreferrer" className={buttonStyles.primary}>
      {label}
    </a>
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
      sizes="(min-width: 1024px) 36rem, 100vw"
      className="w-full rounded-panel border border-border shadow-[0_24px_60px_-24px_rgb(13_16_42/0.25)]"
    />
  );
}

export function Hero({ eyebrow, title, children, aside }: { eyebrow: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className={`mx-auto grid max-w-6xl items-center gap-12 px-4 pt-16 pb-16 sm:px-6 md:pt-20 ${aside ? "lg:grid-cols-2" : ""}`}>
      <div className="flex min-w-0 flex-col gap-6">
        <p className="text-sm font-medium text-accent-text">{eyebrow}</p>
        <h1 className="max-w-[22ch] font-display text-4xl leading-[1.08] font-semibold tracking-tight text-balance md:text-5xl">{title}</h1>
        <div className="flex max-w-[52ch] flex-col gap-4 text-lg text-muted">{children}</div>
        <div className="flex flex-wrap gap-3">
          <Walkthrough />
        </div>
      </div>
      {aside}
    </section>
  );
}

export type Feature = { title: string; body: string };

/** A band of features, two or three across. */
export function Features({ title, intro, items }: { title: string; intro?: string; items: Feature[] }) {
  return (
    <section className="border-y border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6">
        <div className="flex max-w-2xl flex-col gap-3">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-balance">{title}</h2>
          {intro && <p className="text-muted">{intro}</p>}
        </div>
        <ul className={`grid gap-8 ${items.length % 3 === 0 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {items.map((f) => (
            <li key={f.title} className="flex flex-col gap-2 border-t-2 border-accent pt-4">
              <h3 className="font-display text-lg font-semibold">{f.title}</h3>
              <p className="text-muted">{f.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function CallToAction({ title = "Want DALAA in your class?", children }: { title?: string; children?: ReactNode }) {
  return (
    <section className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-20 sm:px-6">
      <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">{title}</h2>
      <p className="max-w-[55ch] text-muted">
        {children ??
          "We're working with a small group of instructors for Winter 2027. Book a walkthrough and we'll set up a course with you."}
      </p>
      <Walkthrough />
    </section>
  );
}

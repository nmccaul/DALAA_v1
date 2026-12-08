import type { Metadata } from "next";
import { CallToAction, Hero } from "@/components/marketing/page-blocks";
import { LMSES, lmsLogo } from "@/components/marketing/nav";

export const metadata: Metadata = { title: "Integrations" };

const LTI_POINTS: [string, string][] = [
  ["Sign-in", "Students and teachers open dala from their course. No new accounts or passwords."],
  ["Assignments", "Teachers add a dala activity as an assignment, the same way they add any other tool."],
  ["Roster", "The class list comes from the course, and stays in step on its own."],
  ["Grades", "Scores go to the course gradebook when the teacher sends them."],
];

export default function IntegrationsPage() {
  return (
    <>
      <Hero eyebrow="Integrations" title="Inside the learning platform you already use.">
        <p>
          dala is built on LTI 1.3 Advantage, the standard way learning platforms connect to tools. It works inside
          Canvas today, and the same standard is supported by every major LMS.
        </p>
      </Hero>
      <section className="border-y border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-16 sm:px-6">
          <h2 className="font-display text-3xl font-semibold tracking-tight">Platforms</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {LMSES.map((l) => (
              <li
                key={l.slug}
                id={l.slug}
                className={`flex scroll-mt-24 flex-col gap-2 rounded-panel p-5 ${
                  l.live ? "border-2 border-accent bg-accent-soft" : "border border-border bg-bg"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- small static SVGs */}
                <img src={lmsLogo(l)} alt="" width={36} height={36} className="size-9 object-contain" />
                <span className="font-display text-lg font-semibold">{l.name}</span>
                <span className={`text-sm ${l.live ? "font-medium text-accent-text" : "text-muted"}`}>
                  {l.live ? "Available now" : "Coming soon"}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted">
            Using another platform? If it supports LTI 1.3, we&apos;d like to hear from you.
          </p>
          <p className="text-xs text-muted">Product names and logos belong to their owners. Listing a platform doesn&apos;t mean it endorses dala.</p>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[5fr_7fr]">
        <div className="flex flex-col gap-3">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-balance">What LTI 1.3 gives you</h2>
          <p className="text-muted">
            Your LMS admin installs dala once. After that, it&apos;s part of every course that wants it.
          </p>
        </div>
        <dl className="grid gap-6 sm:grid-cols-2">
          {LTI_POINTS.map(([term, body]) => (
            <div key={term} className="flex flex-col gap-1">
              <dt className="font-display text-lg font-semibold">{term}</dt>
              <dd className="text-muted">{body}</dd>
            </div>
          ))}
        </dl>
      </section>
      <CallToAction title="Bring dala to your platform." />
    </>
  );
}

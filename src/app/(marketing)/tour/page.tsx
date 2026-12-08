import type { Metadata } from "next";
import { CallToAction, Shot } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Product tour" };

/** Real screenshots only (public/landing), in the order a class meets them. Add steps as screenshots are taken. */
const STEPS = [
  {
    shot: "chat",
    alt: "A student in a Study Chat, explaining a reading to the AI",
    title: "A student works through the activity",
    body: "In a Study Chat, the student explains the reading to the AI, which questions them and pushes back until their understanding shows.",
  },
  {
    shot: "results",
    alt: "A teacher's results for a Study Chat, with each student's grade",
    title: "You see what each student understood",
    body: "Every student gets a grade against your rubric, with the parts of their chat that earned it. Change any score, then send grades to Canvas.",
  },
];

export default function TourPage() {
  return (
    <>
      <section className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pt-16 sm:px-6 md:pt-20">
        <p className="text-sm font-medium text-accent-text">Product tour</p>
        <h1 className="max-w-[22ch] font-display text-4xl leading-[1.08] font-semibold tracking-tight text-balance md:text-5xl">
          One activity, from student to gradebook.
        </h1>
      </section>
      <ol className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-16 sm:px-6">
        {STEPS.map((s, i) => (
          <li key={s.shot} className="grid items-center gap-8 lg:grid-cols-[2fr_3fr]">
            <div className="flex flex-col gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-accent-soft font-display font-semibold text-accent-text">
                {i + 1}
              </span>
              <h2 className="font-display text-2xl font-semibold">{s.title}</h2>
              <p className="text-muted">{s.body}</p>
            </div>
            <Shot name={s.shot} alt={s.alt} priority={i === 0} />
          </li>
        ))}
      </ol>
      <CallToAction title="See the rest live.">
        A walkthrough shows the whole thing in your own course: setting up an activity, the student&apos;s side, and grades in Canvas.
      </CallToAction>
    </>
  );
}

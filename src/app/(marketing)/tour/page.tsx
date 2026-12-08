import type { Metadata } from "next";
import { CallToAction, Heading, ShotPanel } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Product tour" };

/** Real screenshots only (public/landing), in the order a class meets them. Add steps as screenshots are taken. */
const STEPS = [
  {
    shot: "chat",
    alt: "A student in a Study Chat, explaining a reading to the AI",
    title: "A student works through the activity",
    body: "In a Study Chat, the student explains the reading to the AI, which questions them and pushes back. The panel beside the chat shows time left and the key points they've made.",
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
      <section className="mx-auto flex max-w-7xl flex-col gap-4 px-4 pt-14 sm:px-6 md:pt-20">
        <p className="text-sm font-medium text-accent-text">Product tour</p>
        <h1 className="max-w-[20ch] font-display text-4xl leading-[1.06] font-semibold tracking-tight text-balance md:text-5xl lg:text-[3.5rem]">
          One activity, from student to gradebook.
        </h1>
      </section>
      <ol className="mx-auto flex max-w-7xl flex-col gap-20 px-4 py-16 sm:px-6 md:py-20">
        {STEPS.map((s, i) => (
          <li key={s.shot} className="grid items-center gap-10 lg:grid-cols-[2fr_3fr]">
            <div className={`flex flex-col gap-4 ${i % 2 ? "lg:order-2" : ""}`}>
              <span className="font-display text-sm font-semibold text-accent-text">{i + 1}</span>
              <Heading title={s.title}>{s.body}</Heading>
            </div>
            <ShotPanel name={s.shot} alt={s.alt} priority={i === 0} />
          </li>
        ))}
      </ol>
      <CallToAction title="See the rest live.">
        A walkthrough shows the whole thing in your own course: setting up an activity, the student&apos;s side, and grades in Canvas.
      </CallToAction>
    </>
  );
}

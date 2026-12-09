import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { CallToAction, Explainer, Heading, Hero, Statement } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Our approach" };

/**
 * What dala believes (D-060). Every privacy line here is something the code
 * enforces today; no AI-provider retention or FERPA claim until those are settled.
 */
const BELIEFS: [string, string][] = [
  [
    "AI is a powerful learning tool, with the right infrastructure.",
    "Used well, AI is a tutor that never runs out of questions. Used carelessly, it becomes a way to outsource thinking: a polished answer with no understanding behind it. The difference is the assignment around it, so we build the assignment, not just the chat.",
  ],
  [
    "Grounded in how people learn.",
    "dala's activities build on long-standing ideas from learning science: explaining an idea in your own words, being questioned on your reasoning, and recalling what you know rather than rereading it. The AI asks and the student explains. Teachers see the evidence, not just a score.",
  ],
  [
    "Student work is private by design.",
    "Students sign in through Canvas, with no separate accounts. When AI reads a class's conversations for insights, students are S1, S2 and so on, never their names. Teaching notes and answer keys never reach a student's browser.",
  ],
];

export default function ApproachPage() {
  return (
    <>
      <Hero eyebrow="Our approach" title="AI should make students think more, not less.">
        <p>
          dala stands for Dynamic AI Learning Activities. We build assignments where the AI does the questioning and
          students do the thinking, inside the Canvas courses teachers already run.
        </p>
      </Hero>

      <section className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6">
        <Heading title="What we believe" />
        <ol className="flex flex-col">
          {BELIEFS.map(([title, body], i) => (
            <li key={title} className="grid gap-4 border-t border-border py-10 md:grid-cols-[3rem_5fr_6fr] md:gap-8">
              <span className="font-display text-lg font-semibold text-accent-text">{i + 1}</span>
              <h3 className="font-display text-2xl leading-tight font-semibold tracking-tight text-balance md:text-3xl">{title}</h3>
              <p className="text-lg text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="bg-bg">
        <Explainer
          title="Teachers stay in charge"
          body="dala works from the teacher's own material and rubric. It proposes; people decide."
          points={[
            "Teachers choose the material, the activity and the rubric.",
            "Every grade comes with its evidence, and nothing reaches Canvas until the teacher sends it.",
            "Departments set the budget and choose which AI models their courses use.",
          ]}
          visual={<Statement>The AI asks. The student explains. The teacher decides.</Statement>}
        />
      </div>

      <section className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-4 py-20 sm:px-6">
        <Heading title="Who we are">
          dala started at BYU, where we&rsquo;re piloting with instructors in Winter 2027. We&rsquo;re a small team, building with
          teachers rather than around them.
        </Heading>
        <Link href="/stories" className="group inline-flex items-center gap-2 font-medium text-accent-text">
          About the pilot
          <ArrowRight size={16} aria-hidden className="transition-transform group-hover:translate-x-1" />
        </Link>
      </section>

      <CallToAction />
    </>
  );
}

import type { Metadata } from "next";
import { CallToAction, Features, Hero, Shot } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Autograder" };

export default function AutograderPage() {
  return (
    <>
      <Hero
        eyebrow="Autograder"
        title="Every grade comes with its evidence."
        aside={<Shot name="results" alt="A teacher's results for a Study Chat, with each student's grade" priority />}
      >
        <p>
          DALAA grades each finished activity against your rubric, criterion by criterion, and quotes the parts of the
          student&apos;s own work that earned each score.
        </p>
      </Hero>
      <Features
        title="You stay in charge of grades."
        items={[
          {
            title: "Graded against your rubric",
            body: "Each criterion gets a score and the student's words behind it. Quotes are checked against what the student actually wrote.",
          },
          {
            title: "Change any score",
            body: "Override a score or add a note. Every change is kept, so you can see what a grade was before and who changed it.",
          },
          {
            title: "Students can ask for a review",
            body: "A student who disagrees can dispute a grade with a reason. You see it next to their work and decide.",
          },
          {
            title: "Grades go to Canvas when you say so",
            body: "Preview first, then send to the Canvas gradebook. Nothing is sent automatically, and a grade you changed in Canvas is never overwritten.",
          },
        ]}
      />
      <CallToAction />
    </>
  );
}

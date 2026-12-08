import { ArrowsClockwise, ChatCenteredText, ListChecks, PaperPlaneTilt } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { Faq } from "@/components/marketing/faq";
import { CallToAction, Explainer, Features, Hero, MoreFromDala, PRODUCT_PAGES, ShotPanel, others, Statement } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Autograder" };

export default function AutograderPage() {
  return (
    <>
      <Hero
        eyebrow="Autograder"
        title="Every grade comes with its evidence."
        aside={<ShotPanel name="results" alt="A teacher's results for a Study Chat, with each student's grade" priority />}
      >
        <p>dala grades each finished activity against your rubric and quotes the student&apos;s own words behind every score.</p>
      </Hero>

      <div className="bg-bg">
        <Features
          title="You stay in charge of grades"
          items={[
            {
              icon: <ListChecks size={24} weight="duotone" aria-hidden />,
              title: "Graded against your rubric",
              body: "Each criterion gets a score and the evidence for it. Quotes are checked against what the student actually wrote.",
            },
            {
              icon: <ArrowsClockwise size={24} weight="duotone" aria-hidden />,
              title: "Change any score",
              body: "Override a score or add a note. Every change is kept, so you can see what a grade was and who changed it.",
            },
            {
              icon: <ChatCenteredText size={24} weight="duotone" aria-hidden />,
              title: "Students can ask for a review",
              body: "A student who disagrees can dispute a grade with a reason. You see it next to their work and decide.",
            },
            {
              icon: <PaperPlaneTilt size={24} weight="duotone" aria-hidden />,
              title: "Sent when you say so",
              body: "Preview first, then send grades to the Canvas gradebook. Nothing is sent automatically.",
            },
          ]}
        />
      </div>

      <Explainer
        title="Grades in Canvas, without surprises"
        body="Sending grades is one click when everything matches, and a question only when something needs you."
        points={[
          "A grade you changed in Canvas is never overwritten; dala tells you instead.",
          "If the points in Canvas don't match the activity, dala stops and asks rather than rescaling.",
          "Unscored, in progress and never attempted stay different, never a silent zero.",
        ]}
        visual={
          <Statement icon={<PaperPlaneTilt size={36} weight="duotone" aria-hidden />}>Nothing reaches Canvas until you send it.</Statement>
        }
      />

      <Faq
        items={[
          {
            q: "Does dala grade without me?",
            a: "dala proposes a grade as soon as a student finishes. It's yours to review, change or send; nothing reaches Canvas until you send it.",
          },
          {
            q: "What does a student see?",
            a: "Their score for each criterion, with the parts of their work that earned it, and a way to ask you for a review.",
          },
          {
            q: "Where does the rubric come from?",
            a: "dala drafts one from your material when you set up the activity. You edit it before students start.",
          },
        ]}
      />
      <CallToAction />
      <MoreFromDala items={others(PRODUCT_PAGES, "/product/autograder")} />
    </>
  );
}

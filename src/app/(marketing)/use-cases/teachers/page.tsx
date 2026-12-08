import { ChartBar, FileText, ListChecks } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { CallToAction, Explainer, Features, Hero, MoreFromDala, ShotPanel, USE_CASE_PAGES, others, Statement } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "For teachers" };

export default function TeachersPage() {
  return (
    <>
      <Hero
        eyebrow="For teachers"
        title="See how each student thinks, inside your Canvas course."
        aside={<ShotPanel name="results" alt="A teacher's results for a Study Chat, with each student's grade" priority />}
      >
        <p>A polished essay no longer proves understanding. dala activities show you what each student understood, in their own words.</p>
      </Hero>

      <div className="bg-bg">
        <Features
          title="Quick to set up, quick to grade"
          items={[
            {
              icon: <FileText size={24} weight="duotone" aria-hidden />,
              title: "Start from your material",
              body: "Give dala your reading or case. It drafts the activity for you to edit.",
            },
            {
              icon: <ListChecks size={24} weight="duotone" aria-hidden />,
              title: "Grade with evidence",
              body: "Every grade comes with the parts of the student's chat that earned it. Change any score.",
            },
            {
              icon: <ChartBar size={24} weight="duotone" aria-hidden />,
              title: "Prepare for class",
              body: "A brief on where the class got stuck and what to raise next time.",
            },
          ]}
        />
      </div>

      <Explainer
        title="It lives in your course"
        body="dala is part of Canvas, so there's nothing separate to run."
        points={[
          "Add an activity as a Canvas assignment, the way you add any tool.",
          "The class list stays in step on its own when you open dala.",
          "Grades go to the Canvas gradebook when you send them.",
        ]}
        visual={
          <Statement>No new accounts, no rosters to keep in sync.</Statement>
        }
      />

      <CallToAction />
      <MoreFromDala items={others(USE_CASE_PAGES, "/use-cases/teachers")} />
    </>
  );
}

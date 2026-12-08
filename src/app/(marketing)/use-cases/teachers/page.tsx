import type { Metadata } from "next";
import { CallToAction, Features, Hero, Shot } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "For teachers" };

export default function TeachersPage() {
  return (
    <>
      <Hero
        eyebrow="For teachers"
        title="See how each student thinks, inside your Canvas course."
        aside={<Shot name="results" alt="A teacher's results for a Study Chat, with each student's grade" priority />}
      >
        <p>
          A polished essay no longer proves understanding. DALAA activities make thinking visible: you see what each
          student understood, in their own words.
        </p>
      </Hero>
      <Features
        title="Quick to set up, quick to grade."
        items={[
          { title: "Start from your material", body: "Give DALAA your reading or case. It drafts the activity for you to edit." },
          { title: "Grade with evidence", body: "Every grade comes with the parts of the student's chat that earned it. Change any score." },
          { title: "Prepare for class", body: "A brief on where the class got stuck and what to raise next time." },
        ]}
      />
      <CallToAction />
    </>
  );
}

import type { Metadata } from "next";
import { CallToAction, Features, Hero } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "For departments" };

export default function DepartmentsPage() {
  return (
    <>
      <Hero eyebrow="For departments" title="AI in your courses, on your budget and your terms.">
        <p>
          DALAA gives departments one place to fund AI for their courses, choose the models, and see what&apos;s being
          used, without every teacher managing their own keys and bills.
        </p>
      </Hero>
      <Features
        title="Oversight without overhead."
        items={[
          { title: "One budget, your rules", body: "Set a department budget, with a different one for any course that needs it." },
          { title: "Choose the models", body: "Pick which AI models your courses use, trading cost against quality." },
          { title: "See every course", body: "Spend by course and activity, and the teachers using DALAA in your department." },
        ]}
      />
      <CallToAction title="Talk to us about your department." />
    </>
  );
}

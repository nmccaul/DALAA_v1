import type { Metadata } from "next";
import { CallToAction, Features, Hero } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Cost Tracking & Models" };

export default function CostsPage() {
  return (
    <>
      <Hero eyebrow="Cost Tracking & Model Management" title="AI costs in plain view, decided by the people who pay.">
        <p>
          DALAA runs the AI and holds the keys. Each department sets its own budget and chooses which models its courses
          use. Teachers see what their course has used; nobody gets a surprise bill.
        </p>
      </Hero>
      <Features
        title="Budgets that fit how a university runs."
        items={[
          {
            title: "Department budgets",
            body: "A department admin sets a budget for the department and, where needed, a different one for a single course.",
          },
          {
            title: "Every AI call counted",
            body: "Each call is logged with its cost, by course and by activity. Spend shows against the budget as it happens.",
          },
          {
            title: "Warnings, not shut-offs",
            body: "Admins and teachers are warned as a budget runs low, so a class is never cut off in the middle of an activity.",
          },
          {
            title: "Choose the models",
            body: "Departments pick from a ranked list of models, so they can trade cost against quality for their courses.",
          },
          {
            title: "Limits per student",
            body: "Teachers set a daily message limit per student for each course.",
          },
          {
            title: "Separate from teaching",
            body: "Budgets live in an admin portal outside Canvas. Teachers who aren't department admins never need to see it.",
          },
        ]}
      />
      <CallToAction title="Talk to us about your department." />
    </>
  );
}

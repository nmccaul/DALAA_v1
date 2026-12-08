import { Cpu, Eye, Wallet } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { BudgetVisual, CallToAction, Features, Hero, MoreFromDala, USE_CASE_PAGES, others } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "For departments" };

export default function DepartmentsPage() {
  return (
    <>
      <Hero eyebrow="For departments" title="AI in your courses, on your budget and your terms." aside={<BudgetVisual />}>
        <p>One place to fund AI for your courses, choose the models and see what&apos;s used, without teachers managing keys or bills.</p>
      </Hero>

      <div className="bg-bg">
        <Features
          title="Oversight without overhead"
          items={[
            {
              icon: <Wallet size={24} weight="duotone" aria-hidden />,
              title: "One budget, your rules",
              body: "Set a department budget, with a different limit for any course that needs it.",
            },
            {
              icon: <Cpu size={24} weight="duotone" aria-hidden />,
              title: "Choose the models",
              body: "Pick which AI models your courses use, trading cost against quality.",
            },
            {
              icon: <Eye size={24} weight="duotone" aria-hidden />,
              title: "See every course",
              body: "Spend by course and activity, and the teachers using dala in your department.",
            },
          ]}
        />
      </div>

      <CallToAction title="Talk to us about your department." />
      <MoreFromDala items={others(USE_CASE_PAGES, "/use-cases/departments")} />
    </>
  );
}

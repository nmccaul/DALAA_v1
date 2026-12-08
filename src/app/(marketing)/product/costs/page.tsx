import { Bell, Buildings, Cpu, Receipt, UserCircleGear, UsersThree } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { Faq } from "@/components/marketing/faq";
import { BudgetVisual, CallToAction, Features, Hero, MoreFromDala, PRODUCT_PAGES, others } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Cost Tracking & Models" };

export default function CostsPage() {
  return (
    <>
      <Hero eyebrow="Cost tracking and models" title="AI costs in plain view, decided by the people who pay." aside={<BudgetVisual />}>
        <p>dala runs the AI and holds the keys. Each department sets its budget and chooses its models.</p>
      </Hero>

      <div className="bg-bg">
        <Features
          title="Budgets that fit how a university runs"
          items={[
            {
              icon: <Buildings size={24} weight="duotone" aria-hidden />,
              title: "Department budgets",
              body: "A department sets a budget for a week, a month or a term, and a different limit for any course.",
            },
            {
              icon: <Receipt size={24} weight="duotone" aria-hidden />,
              title: "Every AI call counted",
              body: "Each call is logged with its cost, by course and activity, and shows against the budget as it happens.",
            },
            {
              icon: <Bell size={24} weight="duotone" aria-hidden />,
              title: "Warnings first",
              body: "Admins and teachers are warned as a budget runs low. A hard stop is the department's choice, never a surprise.",
            },
            {
              icon: <Cpu size={24} weight="duotone" aria-hidden />,
              title: "Choose the models",
              body: "Each department picks its models from the list the dala team maintains, trading cost against quality.",
            },
            {
              icon: <UsersThree size={24} weight="duotone" aria-hidden />,
              title: "Limits per student",
              body: "Teachers set a daily message limit per student for their course.",
            },
            {
              icon: <UserCircleGear size={24} weight="duotone" aria-hidden />,
              title: "Separate from teaching",
              body: "Budgets live in an admin portal outside Canvas. Teachers see their course's usage and nothing more.",
            },
          ]}
        />
      </div>

      <Faq
        items={[
          {
            q: "Do teachers need their own AI keys?",
            a: "No. dala holds the keys and runs the AI. Departments fund it; teachers never handle keys or bills.",
          },
          {
            q: "What happens when a budget runs out?",
            a: "By default, admins and teachers are warned and AI keeps working. A department can turn on a hard stop instead, and the setting says plainly what students will see.",
          },
        ]}
      />
      <CallToAction title="Talk to us about your department." />
      <MoreFromDala items={others(PRODUCT_PAGES, "/product/costs")} />
    </>
  );
}

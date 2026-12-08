import type { Metadata } from "next";
import { CallToAction, Hero, Shot } from "@/components/marketing/page-blocks";
import { isLive, TOOLS } from "@/tools/catalog";

export const metadata: Metadata = { title: "Activities" };

export default function ActivitiesPage() {
  return (
    <>
      <Hero
        eyebrow="Activities"
        title="Focused tools, not a prompt box."
        aside={<Shot name="chat" alt="A student in a Study Chat, explaining a reading to the AI" priority />}
      >
        <p>
          Each activity is built around how that kind of learning works. Students question, explain and defend; the AI
          pushes back the way a good teacher would.
        </p>
        <p>You bring the reading, case or assignment. dala drafts the activity for you to edit.</p>
      </Hero>
      <section className="border-y border-border bg-surface">
        <ul className="mx-auto flex max-w-6xl flex-col divide-y divide-border px-4 sm:px-6">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <li key={tool.slug} id={tool.slug} className="grid scroll-mt-24 gap-4 py-10 md:grid-cols-[14rem_1fr_1fr] md:gap-10">
                <span className="flex items-center gap-3 self-start">
                  <span style={{ color: tool.accent }}>
                    <Icon size={30} weight="duotone" aria-hidden />
                  </span>
                  <span className="flex flex-col">
                    <span className="font-display text-xl font-semibold">{tool.name}</span>
                    <span className="text-sm text-muted">{isLive(tool) ? "Available now" : "Coming soon"}</span>
                  </span>
                </span>
                <p className="text-lg">{tool.students}</p>
                <p className="text-muted">
                  <span className="block text-sm font-medium text-text">You get</span>
                  {tool.teacher}
                </p>
              </li>
            );
          })}
        </ul>
      </section>
      <CallToAction />
    </>
  );
}

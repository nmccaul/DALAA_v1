import type { Metadata } from "next";
import { Faq } from "@/components/marketing/faq";
import { CallToAction, Heading, Hero, MoreFromDala, PRODUCT_PAGES, ShotPanel, others } from "@/components/marketing/page-blocks";
import { isLive, TOOLS } from "@/tools/catalog";

export const metadata: Metadata = { title: "Activities" };

export default function ActivitiesPage() {
  return (
    <>
      <Hero
        eyebrow="Activities"
        title="Focused tools, not a prompt box."
        aside={<ShotPanel name="chat" alt="A student in a Study Chat, explaining a reading to the AI" priority />}
      >
        <p>Each activity is built around one kind of learning. You bring the material; dala drafts the activity for you to edit.</p>
      </Hero>

      <section className="bg-bg">
        <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6">
          <Heading title="Students do the thinking">The AI questions, pushes back and asks for explanations, the way a good teacher would.</Heading>
          <ul className="grid gap-5 md:grid-cols-2">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const live = isLive(tool);
              return (
                <li
                  key={tool.slug}
                  id={tool.slug}
                  className={`flex scroll-mt-24 flex-col gap-5 rounded-3xl p-8 ${live ? "bg-text text-surface" : "border border-border bg-surface"}`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <span className="flex items-center gap-3">
                      <span style={live ? undefined : { color: tool.accent }}>
                        <Icon size={30} weight="duotone" aria-hidden />
                      </span>
                      <span className="font-display text-2xl font-semibold">{tool.name}</span>
                    </span>
                    <span className={`rounded-full px-3 py-1 text-sm ${live ? "bg-surface/15" : "bg-subtle text-muted"}`}>
                      {live ? "Available now" : "Coming soon"}
                    </span>
                  </div>
                  <p className="text-lg">{tool.students}</p>
                  <p className={live ? "text-surface/75" : "text-muted"}>
                    <span className={`block text-sm font-medium ${live ? "text-surface" : "text-text"}`}>You get</span>
                    {tool.teacher}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <Faq
        items={[
          {
            q: "How long does an activity take to set up?",
            a: "Give dala the reading, case or assignment you already use. It drafts the activity, the instructions and the rubric; you edit what you like and add it to a Canvas assignment.",
          },
          {
            q: "Can I see what students said?",
            a: "Yes. Every conversation is kept with the student's work, and each grade points to the parts that earned it.",
          },
          {
            q: "When do the other activities arrive?",
            a: "Study Chat is available now. Oral Assessment and Defend Your Work are being built next, and pilot partners get them first.",
          },
        ]}
      />
      <CallToAction />
      <MoreFromDala items={others(PRODUCT_PAGES, "/product/activities")} />
    </>
  );
}

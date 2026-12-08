import { ChatCircleDots, Rocket, Wrench } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { CallToAction, Features, Hero } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Institution Stories" };

/** No stories until a pilot instructor gives us a real one (D-059): no invented quotes. */
export default function StoriesPage() {
  return (
    <>
      <Hero eyebrow="Institution Stories" title="Our first stories are being written now.">
        <p>dala is piloting with BYU instructors in Winter 2027. Their stories will be here, in their own words.</p>
      </Hero>

      <div className="bg-bg">
        <Features
          title="What pilot partners get"
          items={[
            {
              icon: <Wrench size={24} weight="duotone" aria-hidden />,
              title: "Setup with us",
              body: "We set up your first course and activity with you, using material you already have.",
            },
            {
              icon: <ChatCircleDots size={24} weight="duotone" aria-hidden />,
              title: "A direct line",
              body: "Feedback goes straight to the people building dala and shapes what comes next.",
            },
            {
              icon: <Rocket size={24} weight="duotone" aria-hidden />,
              title: "Early tools",
              body: "First access to new activities, like Oral Assessment and Defend Your Work, as they're ready.",
            },
          ]}
        />
      </div>

      <CallToAction title="Become a pilot partner.">
        We&apos;re working with a small group of instructors and departments. Book a walkthrough and we&apos;ll set up a course with you.
      </CallToAction>
    </>
  );
}

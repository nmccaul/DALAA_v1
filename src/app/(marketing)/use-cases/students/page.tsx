import { ChatCenteredText, Key, Scales } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { CallToAction, Explainer, Features, Hero, MoreFromDala, ShotCrop, ShotPanel, USE_CASE_PAGES, others } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "For students" };

export default function StudentsPage() {
  return (
    <>
      <Hero
        eyebrow="For students"
        title="AI as a sparring partner, not a shortcut."
        aside={<ShotPanel name="chat" alt="A student in a Study Chat, explaining a reading to the AI" priority />}
      >
        <p>Students question the AI, defend positions to it and explain ideas to it, and practise using AI the way they will at work.</p>
      </Hero>

      <div className="bg-bg">
        <Features
          title="Built for learning, not for answers"
          items={[
            {
              icon: <ChatCenteredText size={24} weight="duotone" aria-hidden />,
              title: "It asks back",
              body: "The AI questions, pushes back and asks students to explain, instead of handing over answers.",
            },
            {
              icon: <Key size={24} weight="duotone" aria-hidden />,
              title: "Nothing new to learn",
              body: "Students open dala from their Canvas course. No new account or password.",
            },
            {
              icon: <Scales size={24} weight="duotone" aria-hidden />,
              title: "Fair, visible grading",
              body: "Students see how they were graded, with the parts of their work that counted, and can ask for a review.",
            },
          ]}
        />
      </div>

      <Explainer
        title="They always know where they stand"
        body="While they work, students see what's expected of them and how far they've come."
        points={[
          "How many messages and how much time they have left.",
          "Which key points they've made so far.",
          "When they've done enough to finish.",
        ]}
        visual={<ShotCrop name="chat" alt="The progress panel beside a Study Chat: messages left, time left and key points made" />}
      />

      <CallToAction />
      <MoreFromDala items={others(USE_CASE_PAGES, "/use-cases/students")} />
    </>
  );
}

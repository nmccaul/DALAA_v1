import type { Metadata } from "next";
import { CallToAction, Features, Hero, Shot } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "For students" };

export default function StudentsPage() {
  return (
    <>
      <Hero
        eyebrow="For students"
        title="AI as a sparring partner, not a shortcut."
        aside={<Shot name="chat" alt="A student in a Study Chat, explaining a reading to the AI" priority />}
      >
        <p>
          Students question the AI, defend a position to it and explain ideas to it. They learn the material more deeply,
          and practice using AI the way they will at work.
        </p>
      </Hero>
      <Features
        title="Built for learning, not for answers."
        items={[
          { title: "It asks back", body: "The AI questions, pushes back and asks students to explain, instead of handing over answers." },
          { title: "Nothing new to learn", body: "Students open DALAA from their course. No new account or password." },
          { title: "Fair, visible grading", body: "Students see how they were graded, with the parts of their work that counted, and can ask for a review." },
        ]}
      />
      <CallToAction />
    </>
  );
}

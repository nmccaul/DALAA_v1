import type { Metadata } from "next";
import { CallToAction, Features, Hero } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Class Insights" };

export default function InsightsPage() {
  return (
    <>
      <Hero eyebrow="Class Insights" title="Walk into class knowing where students got stuck.">
        <p>
          DALAA reads every finished conversation on an activity and tells you what the class found confusing, what it
          did well, what it asked, and what to raise in your next class.
        </p>
      </Hero>
      <Features
        title="A class-prep brief, on request."
        items={[
          {
            title: "What the class understood",
            body: "Common misconceptions and strong reasoning, with short quotes from students' own words.",
          },
          {
            title: "Ask your own questions",
            body: "“Who struggled, and why?” “What positions did students take?” Answers point to the students behind them.",
          },
          {
            title: "Private by design",
            body: "Students reach the AI as S1, S2 and so on, never by name. Only you see who is who.",
          },
        ]}
      />
      <CallToAction />
    </>
  );
}

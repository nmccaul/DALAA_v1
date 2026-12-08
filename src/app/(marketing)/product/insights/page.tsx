import { ChatsTeardrop, Lightbulb, MagnifyingGlass, UserFocus } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { Faq } from "@/components/marketing/faq";
import { CallToAction, Features, Hero, MoreFromDala, PRODUCT_PAGES, others } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Class Insights" };

export default function InsightsPage() {
  return (
    <>
      <Hero eyebrow="Class Insights" title="Walk into class knowing where students got stuck.">
        <p>dala reads every finished conversation on an activity and tells you what to raise in your next class.</p>
      </Hero>

      <div className="bg-bg">
        <Features
          title="A class-prep brief, on request"
          intro="It runs when you ask for it and stays until you refresh it."
          items={[
            {
              icon: <Lightbulb size={24} weight="duotone" aria-hidden />,
              title: "What the class understood",
              body: "Common misconceptions and strong reasoning, with short quotes in students' own words.",
            },
            {
              icon: <ChatsTeardrop size={24} weight="duotone" aria-hidden />,
              title: "What to raise next time",
              body: "The questions students asked and the points worth picking up in class.",
            },
            {
              icon: <MagnifyingGlass size={24} weight="duotone" aria-hidden />,
              title: "Ask your own questions",
              body: "“Who struggled, and why?” Answers link to the students behind them.",
            },
            {
              icon: <UserFocus size={24} weight="duotone" aria-hidden />,
              title: "Private by design",
              body: "Students reach the AI as S1, S2 and so on, never by name. Only you see who is who.",
            },
          ]}
        />
      </div>

      <Faq
        items={[
          {
            q: "Can a quote be made up?",
            a: "Every quote is checked against what that student actually wrote, and dropped if it doesn't match.",
          },
          {
            q: "Does it know what I was teaching?",
            a: "Yes. Your guides for the activity go with the conversations, so dala can tell a misconception from a fair reading.",
          },
        ]}
      />
      <CallToAction />
      <MoreFromDala items={others(PRODUCT_PAGES, "/product/insights")} />
    </>
  );
}

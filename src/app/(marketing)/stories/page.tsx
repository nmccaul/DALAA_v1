import type { Metadata } from "next";
import { Features, Hero, Walkthrough } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Institution Stories" };

/** No stories until a pilot instructor gives us a real one (D-059): no invented quotes. */
export default function StoriesPage() {
  return (
    <>
      <Hero eyebrow="Institution Stories" title="Our first stories are being written now.">
        <p>
          DALAA is piloting with BYU instructors in Winter 2027. When they&apos;ve taught with it, their stories will be
          here, in their own words.
        </p>
      </Hero>
      <Features
        title="Become a pilot partner."
        intro="We're working with a small group of instructors and departments. Pilot partners get:"
        items={[
          { title: "Setup with us", body: "We set up your first course and activity with you, using material you already have." },
          { title: "A direct line", body: "Feedback goes straight to the people building DALAA, and shapes what comes next." },
          { title: "Early tools", body: "First access to new activities, like Oral Assessment and Defend Your Work, as they're ready." },
        ]}
      />
      <section className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-20 sm:px-6">
        <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">Interested?</h2>
        <Walkthrough label="Become a pilot partner" />
      </section>
    </>
  );
}

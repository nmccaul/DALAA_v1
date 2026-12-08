import { ClipboardText, Exam, Key, UsersThree } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { Faq } from "@/components/marketing/faq";
import { LMSES, lmsLogo } from "@/components/marketing/nav";
import { CallToAction, Features, Heading, Hero } from "@/components/marketing/page-blocks";

export const metadata: Metadata = { title: "Integrations" };

export default function IntegrationsPage() {
  const live = LMSES.filter((l) => l.live);
  const soon = LMSES.filter((l) => !l.live);
  return (
    <>
      <Hero eyebrow="Integrations" title="Inside the learning platform you already use.">
        <p>dala is built on LTI 1.3 Advantage, the standard way learning platforms connect to tools. It works in Canvas today.</p>
      </Hero>

      <section className="bg-bg">
        <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-20 sm:px-6">
          <Heading title="Platforms" />
          {live.map((l) => (
            <div
              key={l.slug}
              id={l.slug}
              className="flex scroll-mt-24 flex-col gap-6 rounded-3xl bg-surface p-8 shadow-[0_24px_60px_-36px_rgb(16_26_51/0.35)] sm:flex-row sm:items-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
              <img src={lmsLogo(l)} alt="" className="size-16 object-contain" />
              <div className="flex flex-1 flex-col gap-1">
                <span className="font-display text-2xl font-semibold">{l.name}</span>
                <span className="text-muted">Launch, assignments, class lists and grades, all through LTI 1.3.</span>
              </div>
              <span className="w-fit rounded-full bg-accent-soft px-4 py-1.5 text-sm font-medium text-accent-text">Available now</span>
            </div>
          ))}
          <div className="flex flex-col gap-4">
            <h3 className="font-display text-lg font-semibold">Coming soon</h3>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {soon.map((l) => (
                <li key={l.slug} id={l.slug} className="flex scroll-mt-24 items-center gap-4 rounded-panel border border-border bg-surface p-5">
                  {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
                  <img src={lmsLogo(l)} alt="" className="h-9 w-12 object-contain" />
                  <span className="font-medium">{l.name}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-muted">Product names and logos belong to their owners. Listing a platform doesn&apos;t mean it endorses dala.</p>
        </div>
      </section>

      <Features
        title="What LTI 1.3 gives you"
        intro="Your LMS admin installs dala once. After that, it's part of every course that wants it."
        items={[
          {
            icon: <Key size={24} weight="duotone" aria-hidden />,
            title: "Sign-in",
            body: "Students and teachers open dala from their course. No new accounts or passwords.",
          },
          {
            icon: <ClipboardText size={24} weight="duotone" aria-hidden />,
            title: "Assignments",
            body: "Teachers add a dala activity as an assignment, the same way they add any other tool.",
          },
          {
            icon: <UsersThree size={24} weight="duotone" aria-hidden />,
            title: "Class lists",
            body: "The class list comes from the course and stays in step on its own.",
          },
          {
            icon: <Exam size={24} weight="duotone" aria-hidden />,
            title: "Grades",
            body: "Scores go to the course gradebook when the teacher sends them.",
          },
        ]}
      />

      <div className="bg-bg">
        <Faq
          items={[
            {
              q: "We use a different LMS. Can we still pilot dala?",
              a: "Talk to us. Every major LMS supports LTI 1.3, and a pilot partner on another platform helps us decide which one comes next.",
            },
            {
              q: "What does our LMS admin need to do?",
              a: "Install dala once as an LTI 1.3 tool. We walk through it with you, and it then appears in each course that uses it.",
            },
          ]}
        />
      </div>
      <CallToAction title="Bring dala to your platform." />
    </>
  );
}

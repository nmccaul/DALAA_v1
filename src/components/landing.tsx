/**
 * The public home page, for anyone not signed in (D-051, D-059, D-060).
 * Teachers and students never need it: they arrive through Canvas (D-047).
 * It says what dala is and books a walkthrough; the header, footer and the
 * pages behind the menu are the public site (src/components/marketing).
 *
 * Copy comes from docs/strategy/positioning.md. Rules for this page: no
 * statistics we can't cite, no claim of BYU approval, no invented quotes or
 * customer logos, and real product screenshots only (public/landing; retake
 * them when the UI changes).
 */

import {
  ArrowRight,
  ChartBar,
  ChatsCircle,
  CheckSquareOffset,
  CurrencyDollar,
  Cpu,
  EyeSlash,
  Gauge,
  IdentificationBadge,
  LockKey,
  UserFocus,
  Wallet,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { ReactNode } from "react";
import { Faq, type Qa } from "@/components/marketing/faq";
import { LMSES, lmsLogo } from "@/components/marketing/nav";
import { CallToAction, Heading, Hero, ShotPanel, outlineButton } from "@/components/marketing/page-blocks";
import { RoleTabs, type Role } from "@/components/marketing/role-tabs";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { isLive, TOOLS } from "@/tools/catalog";

const QUADRANTS = [
  { row: "Non-technical classes", col: "Prohibit AI", text: "AI detectors and proctoring. An arms race that treats AI only as cheating." },
  { row: "Non-technical classes", col: "Allow AI", text: "Structured activities where using AI well is the assignment.", dala: true },
  { row: "Technical classes", col: "Prohibit AI", text: "Proctoring plus code-recording plugins to prove the work is the student's own." },
  { row: "Technical classes", col: "Allow AI", text: "Students build with AI coding tools. Using them well is the skill." },
];

function CardLink({ href, children, light = false }: { href: string; children: ReactNode; light?: boolean }) {
  return (
    <Link
      href={href}
      className={`mt-auto inline-flex w-fit items-center gap-1.5 font-medium underline-offset-4 hover:underline ${light ? "text-surface" : "text-accent-text"}`}
    >
      {children}
      <ArrowRight size={16} aria-hidden />
    </Link>
  );
}

/** Four parts of dala, as tiles of different weight. */
function ProductGrid() {
  const activities = TOOLS.filter((t) => t.slug !== "quizzer");
  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-20 sm:px-6">
      <Heading title="One home for AI in your courses">
        Activities, grading, insights and budgets, built to work together inside the course you already teach.
      </Heading>
      <div className="grid gap-5 lg:grid-cols-6">
        <article className="flex flex-col gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-accent-soft to-subtle p-8 lg:col-span-4">
          <div className="flex max-w-md flex-col gap-3">
            <CheckSquareOffset size={28} weight="duotone" aria-hidden className="text-accent-text" />
            <h3 className="font-display text-2xl font-semibold">Autograder</h3>
            <p className="text-muted">Grades every student against your rubric, quoting the parts of their work that earned each score.</p>
          </div>
          <Link href="/product/autograder" className="-mt-2 inline-flex w-fit items-center gap-1.5 font-medium text-accent-text underline-offset-4 hover:underline">
            How grading works
            <ArrowRight size={16} aria-hidden />
          </Link>
          {/* eslint-disable-next-line @next/next/no-img-element -- a cropped view of the real results screenshot */}
          <img
            src="/landing/results.png"
            alt="A teacher's results for a Study Chat, with each student's grade"
            className="mt-auto -mb-8 w-full rounded-t-panel border border-b-0 border-border object-cover object-top shadow-[0_24px_60px_-28px_rgb(16_26_51/0.35)] lg:h-64"
          />
        </article>
        <article className="flex flex-col gap-4 rounded-3xl bg-text p-8 text-surface lg:col-span-2">
          <ChatsCircle size={28} weight="duotone" aria-hidden />
          <h3 className="font-display text-2xl font-semibold">Activities</h3>
          <ul className="flex flex-col gap-3">
            {activities.map((t) => (
              <li key={t.slug} className="flex items-baseline justify-between gap-3 border-b border-surface/15 pb-3">
                <span className="text-lg">{t.name}</span>
                <span className="text-sm text-surface/65">{isLive(t) ? "Available" : "Coming soon"}</span>
              </li>
            ))}
          </ul>
          <CardLink href="/product/activities" light>
            See the activities
          </CardLink>
        </article>
        <article className="flex flex-col gap-4 rounded-3xl border border-border bg-surface p-8 lg:col-span-3">
          <ChartBar size={28} weight="duotone" aria-hidden className="text-accent-text" />
          <h3 className="font-display text-2xl font-semibold">Class Insights</h3>
          <p className="text-muted">
            A brief on what the class found confusing, what it did well and what to raise next time. Ask your own
            questions about the conversations, too.
          </p>
          <CardLink href="/product/insights">About insights</CardLink>
        </article>
        <article className="flex flex-col gap-4 rounded-3xl bg-subtle p-8 lg:col-span-3">
          <CurrencyDollar size={28} weight="duotone" aria-hidden className="text-accent-text" />
          <h3 className="font-display text-2xl font-semibold">Cost tracking and models</h3>
          <p className="text-muted">
            Departments set the AI budget and choose the models. Every AI call is counted against it, by course.
          </p>
          <CardLink href="/product/costs">About costs</CardLink>
        </article>
      </div>
    </section>
  );
}

function DepartmentVisual() {
  const rows: [ReactNode, string, string][] = [
    [<Wallet key="w" size={26} weight="duotone" aria-hidden />, "A budget per department", "With a different limit for any course"],
    [<Cpu key="c" size={26} weight="duotone" aria-hidden />, "Your choice of models", "Picked from the list the dala team maintains"],
    [<Gauge key="g" size={26} weight="duotone" aria-hidden />, "Spend as it happens", "By course and activity, with warnings before the limit"],
  ];
  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-gradient-to-br from-accent-soft to-subtle p-6 sm:p-10">
      {rows.map(([icon, title, body]) => (
        <div key={title} className="flex items-center gap-4 rounded-panel bg-surface p-5 shadow-[0_12px_32px_-20px_rgb(16_26_51/0.3)]">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent-text">{icon}</span>
          <span className="flex flex-col">
            <span className="font-medium">{title}</span>
            <span className="text-sm text-muted">{body}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

const ROLES: Role[] = [
  {
    label: "Students",
    title: "AI as a sparring partner, not a shortcut.",
    points: [
      "They explain ideas, defend positions and answer follow-ups, instead of being handed answers.",
      "They open it from their course, with no new account or password.",
      "They see how they were graded and can ask for a review.",
    ],
    href: "/use-cases/students",
    visual: <ShotPanel name="chat" alt="A student in a Study Chat, explaining a reading to the AI" />,
  },
  {
    label: "Teachers",
    title: "See how each student thinks, without reading every transcript.",
    points: [
      "Start from your own reading or case; dala drafts the activity for you to edit.",
      "Every grade comes with the student's words that earned it. Change any score.",
      "Grades reach the Canvas gradebook only when you send them.",
    ],
    href: "/use-cases/teachers",
    visual: <ShotPanel name="results" alt="A teacher's results for a Study Chat, with each student's grade" />,
  },
  {
    label: "Departments",
    title: "AI in your courses, on your budget and your terms.",
    points: [
      "One place to fund AI for the department's courses, without teachers managing keys or bills.",
      "Choose the models your courses use, trading cost against quality.",
      "See which courses and teachers use dala, and what it costs.",
    ],
    href: "/use-cases/departments",
    visual: <DepartmentVisual />,
  },
];

const STEPS: [string, string][] = [
  ["Add dala to Canvas", "Your Canvas admin installs it once. It appears in each course, and Canvas signs teachers and students in."],
  ["Make an activity", "Pick a tool and give it your reading or case. dala drafts the activity; you edit it and add it as an assignment."],
  ["Grade with evidence", "Review each grade with the evidence behind it, adjust what you like, then send grades to Canvas."],
];

const TRUST: [ReactNode, string, string][] = [
  [<UserFocus key="u" size={24} weight="duotone" aria-hidden />, "Students stay anonymous to the AI", "When the AI reads a class's conversations for insights, students are S1, S2 and so on, never their names."],
  [<EyeSlash key="e" size={24} weight="duotone" aria-hidden />, "Teaching notes stay hidden", "Answer keys and notes for the AI are never sent to a student's browser."],
  [<IdentificationBadge key="i" size={24} weight="duotone" aria-hidden />, "Teachers decide every grade", "Nothing reaches the gradebook until the teacher sends it, and a grade changed in Canvas is never overwritten."],
  [<LockKey key="l" size={24} weight="duotone" aria-hidden />, "Sign-in through Canvas", "LTI 1.3 identifies everyone. There are no separate student accounts or passwords to manage."],
];

const FAQ: Qa[] = [
  {
    q: "Which learning platforms does dala work with?",
    a: "Canvas, today. dala is built on LTI 1.3 Advantage, the standard Blackboard, Moodle, Brightspace and others also support, and those are next. If your platform supports LTI 1.3, talk to us.",
  },
  {
    q: "Do students need a new account?",
    a: "No. Students and teachers open dala from their Canvas course, and Canvas signs them in.",
  },
  {
    q: "Does the AI just give students the answers?",
    a: "No. Each activity is built to make students do the thinking: the AI questions them, pushes back and asks them to explain. Your teaching notes guide it and are never shown to students.",
  },
  {
    q: "Who decides the grades?",
    a: "You do. dala proposes a score for each rubric criterion with the evidence behind it. You can change any of it, and nothing goes to Canvas until you send it.",
  },
  {
    q: "Who pays for the AI?",
    a: "The department. dala runs the AI; each department sets a budget, chooses its models and sees what every course uses. Teachers see their course's usage and never handle keys or bills.",
  },
];

export function Landing() {
  return (
    <div className="site flex flex-1 flex-col">
      <SiteHeader />

      <main id="main">
        <Hero
          eyebrow="Piloting with BYU instructors, Winter 2027"
          title="AI learning activities that show how students think."
          aside={<ShotPanel name="chat" alt="A student in a Study Chat, explaining a reading to the AI" priority />}
        >
          <p>Students talk your material through with an AI that questions them. You see what each one understood, inside Canvas.</p>
        </Hero>

        {/* The gap dala fills */}
        <section className="bg-bg">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[5fr_6fr]">
            <div className="flex min-w-0 flex-col gap-5">
              <Heading title="Students adapted to AI. Most assignments haven't." />
              <p className="max-w-[58ch] text-muted">
                A polished essay no longer proves understanding. Classes that ban AI have detectors and proctoring;
                technical classes that allow it have real tools. A history, business or writing class that allows AI
                has had little more than &ldquo;tell us how you used it.&rdquo;
              </p>
            </div>
            <div role="table" aria-label="Where AI tools exist today" className="grid min-w-0 grid-cols-[auto_1fr_1fr] gap-3 text-sm">
              <span role="columnheader" />
              {["Prohibit AI", "Allow AI"].map((c) => (
                <span key={c} role="columnheader" className="px-4 pb-1 font-medium text-muted">{c}</span>
              ))}
              {["Non-technical classes", "Technical classes"].map((row) => (
                <div key={row} role="row" className="contents">
                  <span role="rowheader" className="flex rotate-180 items-center pr-2 font-medium text-muted [writing-mode:vertical-rl] sm:rotate-0 sm:[writing-mode:horizontal-tb]">
                    {row.replace(" classes", "")}
                  </span>
                  {QUADRANTS.filter((q) => q.row === row).map((q) => (
                    <div
                      key={q.col}
                      role="cell"
                      className={`flex flex-col gap-2 rounded-panel p-5 ${
                        q.dala ? "bg-text text-surface shadow-[0_24px_48px_-24px_rgb(16_26_51/0.5)]" : "border border-border bg-surface text-muted"
                      }`}
                    >
                      {q.dala && <span className="font-display text-base font-semibold">dala</span>}
                      <span>{q.text}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        <ProductGrid />

        {/* Who it's for */}
        <section className="bg-bg">
          <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-20 sm:px-6">
            <Heading title="Built for everyone in the course" />
            <RoleTabs roles={ROLES} />
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto flex max-w-7xl scroll-mt-24 flex-col gap-12 px-4 py-20 sm:px-6">
          <Heading title="Inside the course you already teach">Nothing separate for students to sign up for, or for you to keep in sync.</Heading>
          <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="flex flex-col gap-4 border-t-2 border-text pt-6">
                <span className="font-display text-sm font-semibold text-accent-text">{i + 1}</span>
                <h3 className="font-display text-xl font-semibold">{title}</h3>
                <p className="text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Integrations */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-10 rounded-3xl border border-border bg-bg p-8 sm:p-12 lg:grid-cols-[5fr_6fr]">
            <div className="flex flex-col items-start gap-5">
              <Heading title="Works inside Canvas. Built for every LMS.">
                dala runs on LTI 1.3 Advantage, the standard every major learning platform supports.
              </Heading>
              <Link href="/integrations" className={outlineButton}>
                See integrations
              </Link>
            </div>
            <div className="flex flex-col gap-4">
              {LMSES.filter((l) => l.live).map((l) => (
                <div key={l.slug} className="flex items-center gap-4 rounded-panel bg-surface p-5 shadow-[0_12px_32px_-20px_rgb(16_26_51/0.3)]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
                  <img src={lmsLogo(l)} alt="" className="size-10 object-contain" />
                  <span className="flex flex-col">
                    <span className="font-medium">{l.name}</span>
                    <span className="text-sm text-accent-text">Available now</span>
                  </span>
                </div>
              ))}
              <p className="pt-2 text-sm text-muted">Coming soon</p>
              <ul className="grid grid-cols-3 gap-3">
                {LMSES.filter((l) => !l.live).map((l) => (
                  <li key={l.slug} className="flex h-16 items-center justify-center rounded-panel bg-surface p-3" title={l.name}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
                    <img src={lmsLogo(l)} alt={l.name} className="max-h-8 max-w-full object-contain opacity-70 grayscale" />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Trust */}
        <section className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[4fr_7fr]">
          <Heading title="Built for student work">The rules that protect students and teachers are part of how dala is built, not settings to remember.</Heading>
          <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2">
            {TRUST.map(([icon, title, body]) => (
              <li key={title} className="flex flex-col gap-3">
                <span className="flex size-11 items-center justify-center rounded-control bg-accent-soft text-accent-text">{icon}</span>
                <h3 className="font-display text-lg font-semibold">{title}</h3>
                <p className="text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="bg-bg">
          <Faq items={FAQ} />
        </div>

        <CallToAction />
      </main>

      <SiteFooter />
    </div>
  );
}

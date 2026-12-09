/**
 * The public site's menu (D-059, D-060): the header's panels, the footer's
 * link columns and the tests all read it from here. Anything not built yet
 * says "Coming soon"; Canvas is the one LMS dala works in today.
 */

import {
  BookOpenText,
  Buildings,
  ChalkboardTeacher,
  ChartBar,
  CheckSquareOffset,
  Compass,
  CurrencyDollar,
  Student,
} from "@phosphor-icons/react/dist/ssr";
import type { ComponentType } from "react";
import { isLive, TOOLS } from "@/tools/catalog";

export const WALKTHROUGH_URL = "https://calendly.com/nathanmccauley10/30min";

type Icon = ComponentType<{ size?: number; weight?: "regular" | "duotone"; "aria-hidden"?: boolean; className?: string }>;

export type NavItem = {
  label: string;
  href: string;
  description?: string;
  icon?: Icon;
  /** A file in public/integrations, shown instead of an icon. */
  logo?: string;
  soon?: boolean;
};
export type Cta = { label: string; href: string; external?: boolean };
export type NavSection = { label: string; items: NavItem[] };
export type NavGroup = {
  label: string;
  /** The panel's left column: what this part of dala is, with one button. */
  intro?: { title: string; body: string; cta: Cta };
  sections: NavSection[];
  /** "logos": a grid of logo + name, like a wall of platforms. */
  layout?: "list" | "logos";
  /** A full-width button under the panel. */
  footerCta?: Cta;
};
export type NavEntry = NavGroup | NavItem;

export const isGroup = (e: NavEntry): e is NavGroup => "sections" in e;
export const groupItems = (g: NavGroup): NavItem[] => g.sections.flatMap((s) => s.items);

export const PRODUCT: NavGroup = {
  label: "Product",
  intro: {
    title: "AI activities for every course",
    body: "Activities, grading, class insights and AI budgets in one home inside the course you already teach, so nothing new is bolted onto your day.",
    cta: { label: "How it works", href: "/tour" },
  },
  sections: [
    {
      label: "Activities",
      items: TOOLS.filter((t) => t.slug !== "quizzer").map((t) => ({
        label: t.name,
        href: `/product/activities#${t.slug}`,
        soon: !isLive(t),
      })),
    },
    {
      label: "Features",
      items: [
        { label: "Autograder", href: "/product/autograder", icon: CheckSquareOffset },
        { label: "Class Insights", href: "/product/insights", icon: ChartBar },
        { label: "Cost Tracking & Models", href: "/product/costs", icon: CurrencyDollar },
      ],
    },
  ],
};

/** `logo`: a file in public/integrations. Canvas and Moodle from Simple Icons (CC0); Blackboard, D2L and Sakai from their own sites; Schoology and Open LMS are lettered tiles until we have theirs. */
export type Lms = { name: string; slug: string; live: boolean; logo?: string };

/** Canvas works today; the rest speak LTI 1.3 Advantage too and are next (docs/ROADMAP.md). */
export const LMSES: readonly Lms[] = [
  { name: "Canvas by Instructure", slug: "canvas", live: true },
  { name: "D2L Brightspace", slug: "brightspace", live: false },
  { name: "Moodle", slug: "moodle", live: false },
  { name: "Blackboard", slug: "blackboard", live: false },
  { name: "Schoology", slug: "schoology", live: false },
  { name: "Sakai", slug: "sakai", live: false, logo: "sakai.png" },
  { name: "Open LMS", slug: "open-lms", live: false },
];

export const lmsLogo = (l: Lms) => `/integrations/${l.logo ?? `${l.slug}.svg`}`;

export const INTEGRATIONS: NavGroup = {
  label: "Integrations",
  layout: "logos",
  sections: [
    {
      label: "Featured",
      items: LMSES.map((l) => ({ label: l.name, href: `/integrations#${l.slug}`, logo: lmsLogo(l), soon: !l.live })),
    },
  ],
  footerCta: { label: "See all integrations", href: "/integrations" },
};

export const USE_CASES: NavGroup = {
  label: "Use Cases",
  intro: {
    title: "Who dala is for",
    body: "Students practise thinking with AI, teachers see how each one thinks, and departments keep AI costs in hand.",
    cta: { label: "Book a walkthrough", href: WALKTHROUGH_URL, external: true },
  },
  sections: [
    {
      label: "Use cases",
      items: [
        { label: "For students", href: "/use-cases/students", icon: Student },
        { label: "For teachers", href: "/use-cases/teachers", icon: ChalkboardTeacher },
        { label: "For departments", href: "/use-cases/departments", icon: Buildings },
      ],
    },
  ],
};

export const STORIES: NavItem = { label: "Institution Stories", href: "/stories", icon: BookOpenText };

export const APPROACH: NavItem = { label: "Our approach", href: "/approach", icon: Compass };

export const MENU: readonly NavEntry[] = [PRODUCT, INTEGRATIONS, STORIES, USE_CASES, APPROACH];

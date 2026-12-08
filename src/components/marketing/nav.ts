/**
 * The public site's menu (D-059): the header's dropdowns, the footer's link
 * columns and the tests all read it from here. Anything not built yet says
 * "Coming soon"; Canvas is the one LMS DALAA works in today.
 */

import {
  BookOpenText,
  Buildings,
  ChalkboardTeacher,
  ChartBar,
  ChatsCircle,
  CheckSquareOffset,
  CurrencyDollar,
  Student,
} from "@phosphor-icons/react/dist/ssr";
import type { ComponentType } from "react";

export const WALKTHROUGH_URL = "https://calendly.com/nathanmccauley10/30min";

type Icon = ComponentType<{ size?: number; weight?: "regular" | "duotone"; "aria-hidden"?: boolean; className?: string }>;

export type NavItem = { label: string; href: string; description?: string; icon?: Icon; soon?: boolean };
export type NavGroup = { label: string; items: NavItem[]; note?: string };
export type NavEntry = NavGroup | NavItem;

export const isGroup = (e: NavEntry): e is NavGroup => "items" in e;

export const PRODUCT: NavGroup = {
  label: "Product",
  items: [
    {
      label: "Activities",
      href: "/product/activities",
      description: "Study Chat, Oral Assessment and Defend Your Work",
      icon: ChatsCircle,
    },
    {
      label: "Autograder",
      href: "/product/autograder",
      description: "Grades against your rubric, with the evidence",
      icon: CheckSquareOffset,
    },
    {
      label: "Class Insights",
      href: "/product/insights",
      description: "What your class understood and where it got stuck",
      icon: ChartBar,
    },
    {
      label: "Cost Tracking & Models",
      href: "/product/costs",
      description: "AI budgets per department and course, and which models run",
      icon: CurrencyDollar,
    },
  ],
};

export type Lms = { name: string; slug: string; live: boolean };

/** Canvas works today; the rest speak LTI 1.3 Advantage too and are next (docs/ROADMAP.md). */
export const LMSES: readonly Lms[] = [
  { name: "Canvas", slug: "canvas", live: true },
  { name: "Blackboard Learn", slug: "blackboard", live: false },
  { name: "Moodle", slug: "moodle", live: false },
  { name: "D2L Brightspace", slug: "brightspace", live: false },
  { name: "Schoology", slug: "schoology", live: false },
  { name: "Sakai", slug: "sakai", live: false },
  { name: "Open LMS", slug: "open-lms", live: false },
];

export const INTEGRATIONS: NavGroup = {
  label: "Integrations",
  items: LMSES.map((l) => ({
    label: l.name,
    href: `/integrations#${l.slug}`,
    description: l.live ? "Works inside your Canvas courses" : undefined,
    soon: !l.live,
  })),
  note: "Built on LTI 1.3 Advantage. Using another LMS? Talk to us.",
};

export const USE_CASES: NavGroup = {
  label: "Use Cases",
  items: [
    { label: "For students", href: "/use-cases/students", description: "AI as a sparring partner, not a shortcut", icon: Student },
    { label: "For teachers", href: "/use-cases/teachers", description: "See how each student thinks, inside Canvas", icon: ChalkboardTeacher },
    { label: "For departments", href: "/use-cases/departments", description: "Budgets, models and oversight in one place", icon: Buildings },
  ],
};

export const STORIES: NavItem = {
  label: "Institution Stories",
  href: "/stories",
  description: "Who's using DALAA",
  icon: BookOpenText,
};

export const MENU: readonly NavEntry[] = [PRODUCT, INTEGRATIONS, STORIES, USE_CASES];

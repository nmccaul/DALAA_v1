/**
 * The screens each live tool brings (CLAUDE.md: tools register behavior; the
 * chassis doesn't ask who they are). The chassis routes
 * `/courses/[id]/activities/new/[tool]`, `/courses/[id]/activities/[activityId]`,
 * its `setup/[step]` wizard pages
 * and the student's `/activities/[activityId]` look a tool's screens up here. Server-only: catalog.ts stays light
 * enough for client components.
 */

import type { ReactNode } from "react";
import type { TaughtActivity } from "@/activities/store";
import type { TakenActivity } from "@/attempts/store";
import type { CourseCard } from "@/courses/queries";
import type { Db } from "@/db/types";
import type { Actor } from "@/db/scope";
import type { TaughtAttempt } from "@/results/attempt";
import { findTool } from "./catalog";
import type { ActivityKind, KindGuide } from "./kind";
import { studyChatConversation } from "./study-chat/conversation";
import { STUDY_CHAT, unfinished } from "./study-chat/create";
import { StudyChatCreate } from "./study-chat/create-screen";
import { criteriaPoints, withTitleAndPoints } from "./study-chat/quick-edit";
import { studyChatKind, studyChatKinds } from "./study-chat/kind";
import { defaultsFromForm } from "./study-chat/defaults";
import { StudyChatDefaultsFields } from "./study-chat/defaults-form";
import { StudyChatReview } from "./study-chat/review-screen";
import { StudyChatTake } from "./study-chat/take-screen";
import { StudyChatTranscript } from "./study-chat/transcript";
import { StudyChatSetup } from "./study-chat/wizard/setup-step";

export type CreateScreenProps = {
  actor: Actor;
  course: CourseCard;
  searchParams: Record<string, string | string[] | undefined>;
};

/** `addToCanvas`: the open "Add to Canvas" picker's request, so Publish returns to it (src/lti/picker.ts). */
export type ReviewScreenProps = { actor: Actor; activity: TaughtActivity; addToCanvas: string | null };

/** A step of the tool's setup wizard on a drafted activity; `step` and `searchParams` are the URL's, unchecked. */
export type SetupScreenProps = ReviewScreenProps & { step: string; searchParams: Record<string, string | string[] | undefined> };

/** A student doing the activity. The screen passes the browser only what the tool's student view allows. */
export type TakeScreenProps = { actor: Actor; activity: TakenActivity };

/**
 * An attempt as plain text for an AI to read (the class-prep brief): the
 * whole exchange, and everything the student wrote, to check quotes against.
 */
export type ConversationText = { text: string; studentWords: string };

/** One student's attempt, for their teacher's transcript page on the Results tab. */
export type TranscriptProps = { attempt: TaughtAttempt };

type ToolScreens = {
  create: (props: CreateScreenProps) => ReactNode | Promise<ReactNode>;
  review: (props: ReviewScreenProps) => ReactNode | Promise<ReactNode>;
  /** Calls `notFound()` for a step it doesn't have. */
  setup?: (props: SetupScreenProps) => ReactNode | Promise<ReactNode>;
  take: (props: TakeScreenProps) => ReactNode | Promise<ReactNode>;
  /** What the student did, as their teacher reads it. */
  transcript?: (props: TranscriptProps) => ReactNode | Promise<ReactNode>;
  /** The attempt as text, for the class-prep brief. */
  conversation?: (db: Db, attemptId: string) => Promise<ConversationText>;
  /**
   * The Edit Activity popup's name and points (D-061): `parts` are the
   * numbers its points add up from (rubric criteria), and `apply` gives the
   * settings a new title and parts, or why it can't (settings it can't read,
   * or parts its own limits refuse). Without it the popup edits the due date only.
   */
  quickEdit?: {
    parts: (settings: Record<string, unknown>) => number[];
    apply: (
      settings: Record<string, unknown>,
      change: { title: string; parts: number[] },
    ) => { settings: Record<string, unknown> } | { reason: string };
  };
  /** What's still missing before students can take it, in plain sentences; empty when its settings are complete. */
  unfinished?: (settings: unknown) => string[];
  /** The kind of activity its settings make it, for lists; NULL when it has none yet. */
  kind?: (settings: Record<string, unknown>) => ActivityKind | null;
  /** Every kind a new activity of this tool can be, for the Help tab's "Kinds of activities" in a course. */
  kinds?: (courseId: string) => readonly KindGuide[];
  /**
   * What every new activity of this tool in a course starts with (Setup →
   * Activity defaults, D-050): the form's fields for the stored part, and
   * reading the submitted form back into a part to store (throws on a bad value).
   */
  defaults?: {
    Fields: (props: { stored: unknown }) => ReactNode;
    fromForm: (form: FormData) => Record<string, unknown>;
  };
};

const SCREENS: Readonly<Record<string, ToolScreens>> = {
  [STUDY_CHAT]: {
    create: StudyChatCreate,
    review: StudyChatReview,
    setup: StudyChatSetup,
    take: StudyChatTake,
    transcript: StudyChatTranscript,
    conversation: studyChatConversation,
    unfinished,
    quickEdit: { parts: criteriaPoints, apply: withTitleAndPoints },
    kind: studyChatKind,
    kinds: studyChatKinds,
    defaults: { Fields: StudyChatDefaultsFields, fromForm: defaultsFromForm },
  },
};

export function screensFor(tool: string): ToolScreens | undefined {
  return Object.hasOwn(SCREENS, tool) ? SCREENS[tool] : undefined;
}

/**
 * What stops an activity from being Ready (D-061): the tool's own list of
 * what its settings lack, then points. Empty means it can be published.
 */
export function whatsMissing(a: { tool: string; settings: Record<string, unknown>; points: number | null }): string[] {
  const missing = screensFor(a.tool)?.unfinished?.(a.settings) ?? [];
  return a.points === null ? [...missing, "Give it points."] : missing;
}

/**
 * How a list row names an activity: its kind when the tool has one ("Argue",
 * with the kind's icon), else the tool's name and icon (Nathan 2026-12-01,
 * feedback b5183e5f: just the kind, no repeats).
 */
export function describeActivity(a: { tool: string; settings: Record<string, unknown> }): {
  label: string;
  icon: ActivityKind["icon"] | undefined;
} {
  const tool = findTool(a.tool);
  const kind = screensFor(a.tool)?.kind?.(a.settings) ?? null;
  return { label: kind?.label ?? tool?.name ?? a.tool, icon: kind?.icon ?? tool?.icon };
}

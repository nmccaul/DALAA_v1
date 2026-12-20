/**
 * Feedback reports (db/migrations/*_feedback_reports.sql): saved from the
 * feedback button on any page, read in the admin list and by /fix-bug.
 */

import { feedbackReadableBy, type Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import type { Fix } from "./fixes";
import { isPriority, ReportInput, SCREENSHOT_MAX_BYTES, type Kind, type Priority, type ReportContext } from "./report";

/** More reports than this from one person in the window are dropped quietly. */
const RATE_LIMIT = 6;
const RATE_WINDOW_SECONDS = 120;

export type SaveOutcome =
  | { ok: true; id: string }
  | { ok: true; throttled: true }
  | { ok: false; reason: string };

/** The screenshot's bytes from a data URL, or NULL when it's missing, not an image we take, or too big. */
export function decodeScreenshot(dataUrl: string | null): { bytes: Buffer; type: "image/png" | "image/jpeg" } | null {
  const match = dataUrl?.match(/^data:(image\/png|image\/jpeg);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length === 0 || bytes.length > SCREENSHOT_MAX_BYTES) return null;
  return { bytes, type: match[1] as "image/png" | "image/jpeg" };
}

/**
 * Files a report for the signed-in actor. A screenshot that can't be read is
 * dropped, never a reason to lose the report. The same client key returns the
 * first report. `appCommit` is the deployed commit, from the server's env.
 */
export async function saveReport(db: Db, actor: Actor, input: unknown, appCommit: string | null): Promise<SaveOutcome> {
  const parsed = ReportInput.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "That report didn't arrive whole. Try sending it again." };
  const report = parsed.data;

  const [existing] = await db.query<{ id: string }>(
    "select id from feedback_reports where user_id = $1 and client_key = $2",
    [actor.userId, report.clientKey],
  );
  if (existing) return { ok: true, id: existing.id };

  const [{ recent }] = await db.query<{ recent: number }>(
    `select count(*)::int as recent from feedback_reports
      where user_id = $1 and created_at > now() - make_interval(secs => $2)`,
    [actor.userId, RATE_WINDOW_SECONDS],
  );
  if (recent >= RATE_LIMIT) return { ok: true, throttled: true };

  const shot = decodeScreenshot(report.screenshot);
  const [row] = await db.query<{ id: string }>(
    `insert into feedback_reports
       (user_id, client_key, kind, note, url, context, screenshot, screenshot_type, app_commit, priority)
     values ($1, $2, $3, $4, $5, $6::text::jsonb, $7, $8, $9, $10)
     on conflict (user_id, client_key) do nothing
     returning id`,
    [
      actor.userId,
      report.clientKey,
      report.kind,
      report.note,
      report.url,
      JSON.stringify(report.context),
      shot?.bytes ?? null,
      shot?.type ?? null,
      appCommit,
      report.priority ?? null,
    ],
  );
  if (row) return { ok: true, id: row.id };
  // A retry raced the first send between the check and the insert.
  const [first] = await db.query<{ id: string }>(
    "select id from feedback_reports where user_id = $1 and client_key = $2",
    [actor.userId, report.clientKey],
  );
  return { ok: true, id: first.id };
}

export type ReportSummary = {
  id: string;
  kind: Kind;
  note: string;
  url: string;
  status: "open" | "resolved";
  priority: Priority | null;
  reporter: string;
  fixedCommit: string | null;
  hasScreenshot: boolean;
  createdAt: Date;
  /** When the sender said they think it's fixed (mine.ts `sayFixed`); NULL: they haven't. */
  reporterFixedAt: Date | null;
};

/** Every report the actor may read, newest first; nothing for anyone but an admin. */
export async function listReports(db: Db, actor: Actor): Promise<ReportSummary[]> {
  const scope = feedbackReadableBy(actor);
  return db.query<ReportSummary>(
    `select f.id, f.kind, f.note, f.url, f.status, f.priority, u.display_name as reporter, f.fixed_commit as "fixedCommit",
            f.screenshot is not null as "hasScreenshot", f.created_at as "createdAt", f.reporter_fixed_at as "reporterFixedAt"
       from feedback_reports f
       join users u on u.id = f.user_id
      where ${scope.text}
      order by f.created_at desc`,
    scope.values,
  );
}

export type ReportDetail = ReportSummary & {
  context: ReportContext;
  appCommit: string | null;
  fix: Fix | null;
  /** The report this one was combined into (fixes.ts `combineReports`), and the ones combined into it. */
  combinedInto: string | null;
  combinedHere: string[];
};

/** One report with its captured context and what the bug loop did about it, or NULL when it's not there or not the actor's to read. */
export async function getReport(db: Db, actor: Actor, id: string): Promise<ReportDetail | null> {
  const scope = feedbackReadableBy(actor);
  const [row] = await db.query<ReportDetail>(
    `select f.id, f.kind, f.note, f.url, f.status, f.priority, u.display_name as reporter, f.fixed_commit as "fixedCommit",
            f.screenshot is not null as "hasScreenshot", f.created_at as "createdAt", f.reporter_fixed_at as "reporterFixedAt",
            f.context, f.app_commit as "appCommit", f.combined_into as "combinedInto",
            array(select c.id::text from feedback_reports c where c.combined_into = f.id order by c.created_at) as "combinedHere",
            case when x.report_id is null then null else json_build_object(
              'status', x.status, 'branch', x.branch, 'prUrl', x.pr_url, 'note', x.note, 'commit', x.commit_sha
            ) end as fix
       from feedback_reports f
       join users u on u.id = f.user_id
       left join feedback_fixes x on x.report_id = f.id
      where f.id::text = $${scope.values.length + 1} and (${scope.text})`,
    [...scope.values, id],
  );
  return row ?? null;
}

/** A report's screenshot, or NULL when there's none or it's not the actor's to read. */
export async function getScreenshot(db: Db, actor: Actor, id: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  const scope = feedbackReadableBy(actor);
  const [row] = await db.query<{ bytes: Uint8Array; type: string }>(
    `select f.screenshot as bytes, f.screenshot_type as type
       from feedback_reports f
      where f.id::text = $${scope.values.length + 1} and f.screenshot is not null and (${scope.text})`,
    [...scope.values, id],
  );
  return row ?? null;
}

/**
 * Marks a report resolved, with the short SHA of the fix when there was one,
 * and the open reports combined into it with it. Admin only; resolving twice
 * keeps the first time and commit.
 */
export async function resolveReport(db: Db, actor: Actor, id: string, fixedCommit: string | null): Promise<boolean> {
  const commit = fixedCommit?.trim().toLowerCase() || null;
  if (commit !== null && !/^[0-9a-f]{7,40}$/.test(commit)) return false;
  const scope = feedbackReadableBy(actor);
  const n = scope.values.length;
  const rows = await db.query<{ id: string }>(
    `update feedback_reports f
        set status = 'resolved', resolved_at = now(), fixed_commit = $${n + 2}
      where f.id::text = $${n + 1} and f.status = 'open' and (${scope.text})
      returning f.id`,
    [...scope.values, id, commit],
  );
  if (rows.length !== 1) return false;
  await db.query(
    `update feedback_reports f
        set status = 'resolved', resolved_at = now(), fixed_commit = $${n + 2}
      where f.combined_into::text = $${n + 1} and f.status = 'open' and (${scope.text})`,
    [...scope.values, id, commit],
  );
  return true;
}

/** Changes a report's priority (D-042). Admin only; NULL clears it. */
export async function setReportPriority(db: Db, actor: Actor, id: string, priority: Priority | null): Promise<boolean> {
  if (priority !== null && !isPriority(priority)) return false;
  const scope = feedbackReadableBy(actor);
  const n = scope.values.length;
  const rows = await db.query<{ id: string }>(
    `update feedback_reports f set priority = $${n + 2}
      where f.id::text = $${n + 1} and (${scope.text})
      returning f.id`,
    [...scope.values, id, priority],
  );
  return rows.length === 1;
}

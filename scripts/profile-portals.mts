/**
 * Times every query the portal pages run (ralph/PLAN.md, T02a-b), read-only.
 *   npm run profile-portals            against the local database
 *   npm run profile-portals -- --prod  against production
 * Everything runs in one `begin transaction read only` that is rolled back.
 * Each query is first run as `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)`, then
 * for real so the page's code can carry on; anything that isn't a SELECT is
 * refused before it reaches the database. Prints each query's execution time
 * and its slowest plan node. With --prod the URL is pulled from Vercel into a
 * temp dir that's deleted at once, and never printed.
 */

import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import postgres from "postgres";
import { weekWindow } from "../src/ai/billing";
import { latencyByModel, loggedModels, recentCalls } from "../src/ai/logs";
import { listModels } from "../src/ai/model-list";
import { currentDefaultModels } from "../src/ai/models";
import { lastDays, periodWindow, readPeriod, spendSummary } from "../src/ai/usage";
import { dailyAlertUsd, listTeachers } from "../src/admin/accounts";
import { listSuperAdmins } from "../src/admin/team";
import { wrap } from "../src/db/client";
import type { Actor } from "../src/db/scope";
import type { Db } from "../src/db/types";
import { databaseUrl } from "../src/db/url";
import { departmentChoices, listAdmins } from "../src/departments/admins";
import { departmentBudgets, departmentChanges } from "../src/departments/budget";
import { getDepartment, listDepartments } from "../src/departments/departments";
import { pickableModels } from "../src/departments/models";
import { sampleCounts } from "../src/departments/samples";
import { listReports } from "../src/feedback/store";

const { values: opts } = parseArgs({ options: { prod: { type: "boolean" } } });

async function productionUrl(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "dalaa-profile-"));
  try {
    const file = join(dir, "p.env");
    execFileSync("vercel", ["-Q", join(homedir(), ".vercel-dalaa"), "env", "pull", file, "--environment=production", "--yes"], {
      stdio: ["ignore", "ignore", "ignore"],
    });
    const line = (await readFile(file, "utf8")).split("\n").find((l) => l.startsWith("POSTGRES_URL_NON_POOLING="));
    const url = line?.slice("POSTGRES_URL_NON_POOLING=".length).trim().replace(/^"(.*)"$/, "$1");
    if (!url) throw new Error("Production has no POSTGRES_URL_NON_POOLING.");
    return url;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

type Plan = { "Node Type": string; "Relation Name"?: string; "Actual Total Time": number; "Actual Loops": number; Plans?: Plan[] };

/** The plan node with the most time of its own (total minus children), times loops. */
function slowestNode(plan: Plan): string {
  let best = { label: "", ms: -1 };
  const walk = (p: Plan) => {
    const kids = (p.Plans ?? []).reduce((n, c) => n + c["Actual Total Time"] * c["Actual Loops"], 0);
    const own = p["Actual Total Time"] * p["Actual Loops"] - kids;
    if (own > best.ms) best = { label: `${p["Node Type"]}${p["Relation Name"] ? ` on ${p["Relation Name"]}` : ""} ×${p["Actual Loops"]}`, ms: own };
    p.Plans?.forEach(walk);
  };
  walk(plan);
  return `${best.label} (${best.ms.toFixed(1)} ms own)`;
}

/** Thrown at the end so the read-only transaction rolls back rather than commits. */
const ROLLBACK = Symbol("rollback");

const SELECT = /^\s*(\(\s*)*(select|with)\b/i;

function profiling(tx: Db, page: { name: string }, out: string[]): Db {
  return {
    query: async <T,>(text: string, values: readonly unknown[] = []) => {
      if (!SELECT.test(text) || /\b(insert|update|delete|truncate|alter|drop|create)\b/i.test(text.replace(/'[^']*'/g, ""))) {
        throw new Error(`Refused a statement that isn't a plain SELECT: ${text.slice(0, 80)}`);
      }
      const [row] = await tx.query<{ "QUERY PLAN": [{ Plan: Plan; "Execution Time": number; "Planning Time": number }] }>(
        `explain (analyze, buffers, format json) ${text}`,
        values,
      );
      const [result] = row["QUERY PLAN"];
      const first = text.replace(/\s+/g, " ").trim().slice(0, 90);
      out.push(`${page.name}\t${result["Execution Time"].toFixed(1)} ms\t${slowestNode(result.Plan)}\t${first}`);
      return tx.query<T>(text, values);
    },
    transaction: async (fn) => fn(profiling(tx, page, out)),
  };
}

async function main() {
  const url = opts.prod ? await productionUrl() : databaseUrl();
  const conn = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  const base = wrap(conn);
  const out: string[] = [];
  try {
    await base.transaction(async (tx) => {
      await tx.query("set transaction read only");
      const [su] = await tx.query<{ id: string; institution_id: string; external_id: string; display_name: string }>(
        `select u.id, u.institution_id, u.external_id, u.display_name
           from users u join staff_allowlist s on s.institution_id = u.institution_id and s.external_id = u.external_id and s.is_admin
          limit 1`,
      );
      if (!su) throw new Error("No super user to profile as.");
      const actor: Actor = {
        userId: su.id, institutionId: su.institution_id, netId: su.external_id, displayName: su.display_name, isStaff: true, isAdmin: true,
      };
      const now = new Date();
      const dayAgo = new Date(now.getTime() - 86_400_000);
      const time = async (name: string, fn: (db: Db) => Promise<unknown>) => {
        const page = { name };
        const started = performance.now();
        await fn(profiling(tx, page, out));
        out.push(`${name}\tTOTAL ${(performance.now() - started).toFixed(0)} ms (sequential, with EXPLAIN)`);
      };

      await time("/superuser", async (db) => {
        const window = periodWindow(readPeriod(undefined), now, (d) => weekWindow(d));
        const recent = lastDays(14, now);
        await spendSummary(db, { billedTo: "dalaa" }, dayAgo, now);
        await spendSummary(db, { billedTo: "dalaa" }, window.from, window.to);
        await spendSummary(db, { billedTo: "dalaa" }, recent.from, recent.to);
        await dailyAlertUsd(db);
        await listTeachers(db, actor, weekWindow(now));
        await listDepartments(db, actor);
        await listReports(db, actor);
        await latencyByModel(db, dayAgo, now);
      });
      let departmentId: string | undefined;
      await time("/admin/all", async (db) => {
        const departments = await listDepartments(db, actor);
        departmentId = departments[0]?.id;
        for (const d of departments) await getDepartment(db, actor, d.id);
        await sampleCounts(db);
        await listModels(db);
      });
      await time("/superuser/logs", async (db) => {
        await recentCalls(db, {});
        await recentCalls(db, { failedOnly: true });
        await loggedModels(db);
        await listDepartments(db, actor);
      });
      await time("/superuser/people", async (db) => {
        await listSuperAdmins(db, actor);
        await listAdmins(db, actor);
        await departmentChoices(db, actor);
      });
      await time("/superuser/feedback", async (db) => {
        await listReports(db, actor);
      });
      if (departmentId) {
        const id = departmentId;
        // Every department page: the admin layout's switcher, then the department once (layout and page share it).
        const shell = async (db: Db) => {
          await listDepartments(db, actor);
          await getDepartment(db, actor, id);
        };
        await time("/admin/d/[id]", async (db) => {
          await shell(db);
          await departmentBudgets(db, [id]);
        });
        await time("/admin/d/[id]/budget", async (db) => {
          await shell(db);
          await departmentBudgets(db, [id]);
        });
        await time("/admin/d/[id]/models", async (db) => {
          await shell(db);
          const month = lastDays(30, now);
          const defaults = await currentDefaultModels(db);
          await pickableModels(db, "chat", defaults);
          await pickableModels(db, "grader", defaults);
          await spendSummary(db, { departmentId: id }, month.from, month.to);
        });
        await time("/admin/d/[id]/changes", async (db) => {
          await shell(db);
          await departmentChanges(db, actor, id);
        });
        await time("/admin/d/[id]/teachers and /admins", shell);
      }
      throw ROLLBACK;
    }).catch((e: unknown) => {
      if (e !== ROLLBACK) throw e;
    });
  } finally {
    await conn.end({ timeout: 5 });
  }
  console.log(out.join("\n"));
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

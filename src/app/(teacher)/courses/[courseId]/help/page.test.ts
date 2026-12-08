import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/db/scope";
import type { Db } from "@/db/types";
import { saveReport } from "@/feedback/store";
import { testDb } from "@/test/db";

// The Help tab's feedback in Canvas is the person's own, super users too; the
// inbox of everyone's lives in the superuser portal (ralph T08).
const h = vi.hoisted(() => ({ db: null as unknown as Db, actor: null as unknown as Actor }));
vi.mock("@/db/client", () => ({ db: () => h.db }));
vi.mock("@/courses/load", () => ({ loadTaughtCourse: async () => ({ actor: h.actor, course: { id: "c1805aab-d8d5-4f0f-b611-581a1d15936b" } }) }));

const { default: HelpTabPage } = await import("./page");

let teacher: Actor;
let superUser: Actor;
let n = 0;

const send = async (who: Actor, note: string) => {
  n += 1;
  const saved = await saveReport(
    h.db,
    who,
    {
      clientKey: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
      kind: "bug",
      note,
      url: "http://localhost:3000/courses",
      context: { title: "Courses", userAgent: "test", viewport: { w: 1280, h: 800, dpr: 1 }, colorScheme: "light", console: [], errors: [] },
      screenshot: null,
    },
    null,
  );
  if (!saved.ok) throw new Error("setup");
};

// Every way the old page could be asked for everyone's list.
const render = async (actor: Actor, query: Record<string, string> = {}) => {
  h.actor = actor;
  const page = await HelpTabPage({ params: Promise.resolve({ courseId: "x" }), searchParams: Promise.resolve(query) } as never);
  return renderToStaticMarkup(page);
};

beforeEach(async () => {
  h.db = await testDb();
  const [{ id: inst }] = await h.db.query<{ id: string }>("select id from institutions");
  const actorFor = async (netId: string, isAdmin: boolean): Promise<Actor> => {
    const [{ id }] = await h.db.query<{ id: string }>(
      "insert into users (institution_id, external_id, display_name) values ($1, $2, $2) returning id",
      [inst, netId],
    );
    return { userId: id, institutionId: inst, netId, displayName: netId, isStaff: isAdmin, isAdmin };
  };
  teacher = await actorFor("lucy", false);
  superUser = await actorFor("natetest", true);
  await send(teacher, "Lucy's broken button");
  await send(superUser, "Nate's own note");
});

describe("Help tab feedback", () => {
  it("shows a super user only their own reports, and a link to the inbox in a new tab", async () => {
    for (const query of [{}, { feedback: "everyone" }, { feedback: "mine" }] as Record<string, string>[]) {
      const html = await render(superUser, query);
      expect(html).toContain("Your feedback");
      expect(html).toContain("Nate&#x27;s own note");
      expect(html).not.toContain("Lucy");
      expect(html).not.toContain("Everyone");
      expect(html).toMatch(/<a href="\/superuser\/feedback" target="_blank" rel="noopener"[^>]*>Open the feedback inbox/);
    }
  });

  it("shows a teacher their own reports and no inbox link", async () => {
    const html = await render(teacher);
    expect(html).toContain("Lucy&#x27;s broken button");
    expect(html).not.toContain("Nate&#x27;s own note");
    expect(html).not.toContain("feedback inbox");
    expect(html).not.toContain("/superuser");
  });
});

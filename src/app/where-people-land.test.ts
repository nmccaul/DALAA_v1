import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/db/scope";

// Course views are Canvas-only; the website lands in the portal (ralph T05).
// The pages and layouts with a stubbed session; `redirect` throws, as Next's does.
const h = vi.hoisted(() => ({ actor: null as Actor | null, framed: false }));
vi.mock("@/auth/current", () => ({
  currentActor: async () => h.actor,
  requireActor: async () => {
    if (!h.actor) throw new Error("redirect /sign-in");
    return h.actor;
  },
}));
vi.mock("@/components/embed", () => ({ inFrame: async () => h.framed }));
vi.mock("@/app/sign-in/actions", () => ({ signOut: async () => {}, passwordSignIn: async () => {}, devSignIn: async () => {} }));
vi.mock("@/db/client", () => ({ db: () => ({ query: async () => [] }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
  usePathname: () => "/courses",
}));

const { default: SignInPage } = await import("./sign-in/page");
const { default: Home } = await import("./page");
const { default: TeacherLayout } = await import("./(teacher)/layout");
const { default: StudentLayout } = await import("./activities/layout");

const base: Actor = { userId: "u", institutionId: "i", netId: "natetest", displayName: "Nate", isStaff: true, isAdmin: true };
const superUser = (origin: Actor["origin"]): Actor => ({ ...base, origin });
const deptAdmin: Actor = { ...base, isStaff: false, isAdmin: false, departmentAdminOf: ["d1"], origin: "website" };

const params = { searchParams: Promise.resolve({}) } as never;
const layoutProps = { children: null, params: Promise.resolve({}) } as never;
const html = async (page: Promise<ReactElement>) => renderToStaticMarkup(await page);
const CANVAS_LINE = "signed in from Canvas";
const FEEDBACK_TAB = "data-feedback";

beforeEach(() => {
  h.actor = null;
  h.framed = false;
});

describe("a website session", () => {
  it("on a course page goes to the portal home", async () => {
    h.actor = superUser("website");
    await expect(TeacherLayout(layoutProps)).rejects.toThrow("redirect /superuser");
    await expect(StudentLayout(layoutProps)).rejects.toThrow("redirect /superuser");
    h.actor = deptAdmin;
    await expect(TeacherLayout(layoutProps)).rejects.toThrow("redirect /admin");
  });

  it("on / goes to the portal home", async () => {
    h.actor = superUser("website");
    await expect(Home(params)).rejects.toThrow("redirect /superuser");
    h.actor = deptAdmin;
    await expect(Home(params)).rejects.toThrow("redirect /admin");
  });

  it("on /sign-in goes to the portal home", async () => {
    h.actor = superUser("website");
    await expect(SignInPage(params)).rejects.toThrow("redirect /superuser");
    h.actor = deptAdmin;
    await expect(SignInPage(params)).rejects.toThrow("redirect /admin");
  });

  it("inside the Canvas frame still sees the course page", async () => {
    h.actor = superUser("website");
    h.framed = true;
    await expect(html(TeacherLayout(layoutProps))).resolves.toContain('id="main"');
  });
});

describe("a Canvas session", () => {
  it("on /sign-in sees the form, with a line saying why", async () => {
    h.actor = superUser("canvas");
    const page = await html(SignInPage(params));
    expect(page).toContain("DALAA team sign-in");
    expect(page).toContain(CANVAS_LINE);
    // Signed in, so a report has a sender: the Feedback tab is there (T08b).
    expect(page).toContain(FEEDBACK_TAB);
  });

  it("on / still goes to the courses", async () => {
    h.actor = superUser("canvas");
    await expect(Home(params)).rejects.toThrow("redirect /courses");
  });

  it("sees the course page outside the frame (the new-tab fallback)", async () => {
    h.actor = superUser("canvas");
    await expect(html(TeacherLayout(layoutProps))).resolves.toContain('id="main"');
  });
});

describe("no session", () => {
  it("on /sign-in sees the form, without the Canvas line", async () => {
    const page = await html(SignInPage(params));
    expect(page).toContain("DALAA team sign-in");
    expect(page).not.toContain(CANVAS_LINE);
    // The feedback API refuses anyone signed out, so there's no tab to click.
    expect(page).not.toContain(FEEDBACK_TAB);
  });
});

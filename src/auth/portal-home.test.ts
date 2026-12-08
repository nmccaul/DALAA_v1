import { describe, expect, it } from "vitest";
import type { Actor } from "@/db/scope";
import type { Viewing } from "./view-as";
import { courseViewRedirect, portalHome } from "./portal-home";

const base: Actor = { userId: "u", institutionId: "i", netId: "n", displayName: "N", isStaff: true, isAdmin: false };
const superUser: Actor = { ...base, isAdmin: true };
const deptAdmin: Actor = { ...base, isStaff: false, departmentAdminOf: ["d1"] };
const teacher: Actor = base;

describe("portalHome", () => {
  it("is the superuser portal for a super user, the admin portal for a department admin, none for a teacher", () => {
    expect(portalHome(superUser)).toBe("/superuser");
    expect(portalHome({ ...superUser, departmentAdminOf: ["d1"] })).toBe("/superuser");
    expect(portalHome(deptAdmin)).toBe("/admin");
    expect(portalHome(teacher)).toBeNull();
  });
});

describe("courseViewRedirect: course views are Canvas-only (ralph T05)", () => {
  it("sends a website session to its portal", () => {
    expect(courseViewRedirect({ ...superUser, origin: "website" }, false)).toBe("/superuser");
    expect(courseViewRedirect({ ...deptAdmin, origin: "website" }, false)).toBe("/admin");
  });

  it("sends a website session with no portal to the sign-in page", () => {
    expect(courseViewRedirect({ ...teacher, origin: "website" }, false)).toBe("/sign-in");
  });

  it("shows the course view to a Canvas session, or one from no cookie", () => {
    expect(courseViewRedirect({ ...superUser, origin: "canvas" }, false)).toBeNull();
    expect(courseViewRedirect(superUser, false)).toBeNull();
  });

  it("shows it inside the Canvas frame, whatever the cookie says", () => {
    expect(courseViewRedirect({ ...superUser, origin: "website" }, true)).toBeNull();
  });

  it("shows it while viewing as someone", () => {
    const viewing = {} as Viewing;
    expect(courseViewRedirect({ ...teacher, origin: "website", viewing }, false)).toBeNull();
  });
});

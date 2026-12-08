import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Budget } from "@/departments/budget";
import type { Department } from "@/departments/departments";
import { DepartmentsPanel, departmentsBySpend } from "./departments-panel";

const budget = (spent: number, limit: number | null): Budget => ({
  limit,
  spent,
  pct: limit ? spent / limit : null,
  state: limit === null ? "none" : spent >= limit ? "over" : "ok",
  warnPct: 80,
  period: "term",
  hardStop: false,
  from: null,
  to: null,
  termStarts: null,
  termEnds: null,
  unknownCostCalls: 0,
});

const dept = (id: string, name: string, spent: number, limit: number | null = null): Department => ({
  id,
  name,
  kind: "standard",
  canvasAccountId: null,
  teachers: 0,
  admins: 0,
  courses: 0,
  adminNames: [],
  sample: false,
  budget: budget(spent, limit),
  chatModel: null,
  graderModel: null,
});

describe("the superuser Overview's Departments panel (T07)", () => {
  it("lists the most spent first, then by name, at most the panel's rows", () => {
    const list = [dept("a", "Law", 2), dept("b", "Business", 9), dept("c", "Art", 2), dept("d", "DALAA", 0)];
    expect(departmentsBySpend(list).map((d) => d.name)).toEqual(["Business", "Art", "Law", "DALAA"]);
    expect(departmentsBySpend(list, 2).map((d) => d.name)).toEqual(["Business", "Art"]);
  });

  it("links each department to its admin page, shows its budget bar, and links to all of them", () => {
    const html = renderToStaticMarkup(createElement(DepartmentsPanel, { departments: [dept("b1", "Business", 30, 100)] }));
    expect(html).toContain('href="/admin/d/b1"');
    expect(html).toContain('role="meter"');
    expect(html).toContain('href="/admin/all"');
    expect(html).toContain("See all in the admin portal");
  });

  it("says so when there are no departments", () => {
    expect(renderToStaticMarkup(createElement(DepartmentsPanel, { departments: [] }))).toContain("No departments yet.");
  });
});

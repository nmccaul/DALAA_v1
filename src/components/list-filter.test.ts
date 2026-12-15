import { describe, expect, it } from "vitest";
import { chosenCount, chosenFrom, matchesFilter, toggled, withChosen, type FilterSection } from "./list-filter";

const sections: FilterSection[] = [
  { key: "status", title: "Status", options: [{ value: "draft", label: "Draft" }, { value: "ready", label: "Ready" }] },
  { key: "tag", title: "Tags", options: [{ value: "t1", label: "Exam" }, { value: "t2", label: "Week 3" }] },
];

describe("list filter", () => {
  const draftExam = { status: ["draft"], tag: ["t1"] };
  const readyUntagged = { status: ["ready"], tag: [] };

  it("passes everything with nothing ticked, or a section ticked empty", () => {
    expect(matchesFilter({}, draftExam)).toBe(true);
    expect(matchesFilter({ status: [] }, readyUntagged)).toBe(true);
  });

  it("combines choices within a section with OR", () => {
    const chosen = { status: ["draft", "ready"] };
    expect(matchesFilter(chosen, draftExam)).toBe(true);
    expect(matchesFilter(chosen, readyUntagged)).toBe(true);
    expect(matchesFilter({ tag: ["t1", "t2"] }, readyUntagged)).toBe(false);
  });

  it("combines sections with AND", () => {
    expect(matchesFilter({ status: ["draft"], tag: ["t1"] }, draftExam)).toBe(true);
    expect(matchesFilter({ status: ["ready"], tag: ["t1"] }, draftExam)).toBe(false);
    expect(matchesFilter({ status: ["draft"], tag: ["t2"] }, draftExam)).toBe(false);
    expect(matchesFilter({ status: ["draft"] }, undefined)).toBe(false);
  });

  it("reads the address, keeping only what the list offers, and writes it back leaving other parameters", () => {
    const params = new URLSearchParams("status=draft,bogus,draft&tag=t2&show=other&kind=x");
    const chosen = chosenFrom(params, sections);
    expect(chosen).toEqual({ status: ["draft"], tag: ["t2"] });
    expect(chosenCount(chosen)).toBe(2);
    const next = withChosen(params, sections, toggled(toggled(chosen, "tag", "t2"), "status", "ready"));
    expect(next.toString()).toBe("status=draft%2Cready&show=other&kind=x");
    expect(chosenFrom(next, sections)).toEqual({ status: ["draft", "ready"] });
  });
});

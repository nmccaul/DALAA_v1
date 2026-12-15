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
    expect(matchesFilter(sections, {}, draftExam)).toBe(true);
    expect(matchesFilter(sections, { status: [] }, readyUntagged)).toBe(true);
  });

  it("combines choices within a section with OR", () => {
    const chosen = { status: ["draft", "ready"] };
    expect(matchesFilter(sections, chosen, draftExam)).toBe(true);
    expect(matchesFilter(sections, chosen, readyUntagged)).toBe(true);
    expect(matchesFilter(sections, { tag: ["t1", "t2"] }, readyUntagged)).toBe(false);
  });

  it("combines sections with AND", () => {
    expect(matchesFilter(sections, { status: ["draft"], tag: ["t1"] }, draftExam)).toBe(true);
    expect(matchesFilter(sections, { status: ["ready"], tag: ["t1"] }, draftExam)).toBe(false);
    expect(matchesFilter(sections, { status: ["draft"], tag: ["t2"] }, draftExam)).toBe(false);
    expect(matchesFilter(sections, { status: ["draft"] }, undefined)).toBe(false);
  });

  it("hides a row with a hidden value (Trash) until that value is ticked", () => {
    const withTrash: FilterSection[] = [
      { ...sections[0], options: [...sections[0].options, { value: "trash", label: "Trash", hidden: true }] },
      sections[1],
    ];
    const trashedExam = { status: ["trash"], tag: ["t1"] };
    expect(matchesFilter(withTrash, {}, trashedExam)).toBe(false);
    expect(matchesFilter(withTrash, { tag: ["t1"] }, trashedExam)).toBe(false);
    expect(matchesFilter(withTrash, { status: ["trash"] }, trashedExam)).toBe(true);
    expect(matchesFilter(withTrash, { status: ["trash", "draft"] }, draftExam)).toBe(true);
    expect(matchesFilter(withTrash, { status: ["trash"], tag: ["t2"] }, trashedExam)).toBe(false);
    expect(matchesFilter(withTrash, {}, draftExam)).toBe(true);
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

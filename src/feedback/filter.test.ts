import { describe, expect, it } from "vitest";
import { sectionsOf, TABS } from "./area";
import { filterHref, matches, NO_FILTER, readFilter } from "./filter";

const tab = TABS[0].key;
const section = sectionsOf(tab)[0].key;

describe("feedback filters (the Help tab and the superuser inbox)", () => {
  it("reads known filters from the address and ignores the rest", () => {
    expect(readFilter({ tab, section, type: "bug", priority: "none", status: "resolved" })).toEqual({
      tab,
      section,
      type: "bug",
      priority: "none",
      status: "resolved",
    });
    expect(readFilter({ tab: "nope", section, type: "nope", priority: "urgent!", status: "closed" })).toEqual(NO_FILTER);
    // A section only counts under its own tab.
    expect(readFilter({ section }).section).toBeNull();
    expect(readFilter({ tab: ["a", "b"] })).toEqual(NO_FILTER);
  });

  it("matches on each filter, and treats no priority as 'none'", () => {
    const r = { place: { tab, section }, kind: "bug" as const, priority: null, status: "open" };
    expect(matches(r, NO_FILTER)).toBe(true);
    expect(matches(r, { ...NO_FILTER, tab, section })).toBe(true);
    expect(matches(r, { ...NO_FILTER, priority: "none" })).toBe(true);
    expect(matches(r, { ...NO_FILTER, type: "idea" })).toBe(false);
    expect(matches(r, { ...NO_FILTER, status: "open" })).toBe(true);
    expect(matches(r, { ...NO_FILTER, status: "resolved" })).toBe(false);
    // A list without statuses (your own reports) ignores the status filter.
    const mine = { place: r.place, kind: r.kind, priority: r.priority };
    expect(matches(mine,{ ...NO_FILTER, status: "resolved" })).toBe(true);
  });

  it("writes the address back, leaving unset filters out", () => {
    expect(filterHref("/superuser/feedback", NO_FILTER)).toBe("/superuser/feedback");
    expect(filterHref("/superuser/feedback", { ...NO_FILTER, tab, status: "open" })).toBe(`/superuser/feedback?tab=${tab}&status=open`);
    expect(filterHref("/courses/c/help", { ...NO_FILTER, type: "bug" }, "#feedback")).toBe("/courses/c/help?type=bug#feedback");
  });
});

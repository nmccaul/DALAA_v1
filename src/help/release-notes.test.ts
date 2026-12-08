import { describe, expect, it } from "vitest";
import { groupReleaseNotes, noteDate, noteMonth, RELEASE_NOTES } from "./release-notes";

describe("release notes", () => {
  it("are dated YYYY-MM-DD, newest first, one entry per day, none empty", () => {
    const dates = RELEASE_NOTES.map((n) => n.date);
    for (const d of dates) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(dates).toEqual([...new Set(dates)].sort().reverse());
    for (const n of RELEASE_NOTES) expect(n.changes.length, n.date).toBeGreaterThan(0);
  });

  it("show the date as written, whatever the time zone", () => {
    expect(noteDate("2026-11-12")).toBe("November 12, 2026");
  });

  it("show the most recent day alone, then earlier days by month, newest first (Nathan, 2026-12-08)", () => {
    const { latest, months } = groupReleaseNotes([
      { date: "2026-12-07", changes: ["a", "b"] },
      { date: "2026-12-04", changes: ["c"] },
      { date: "2026-12-01", changes: ["d", "e"] },
      { date: "2026-11-30", changes: ["f"] },
      { date: "2026-10-29", changes: ["g"] },
    ]);
    expect(latest?.date).toBe("2026-12-07");
    expect(months.map((m) => [m.label, m.notes.map((n) => n.date), m.changes])).toEqual([
      ["December 2026", ["2026-12-04", "2026-12-01"], 3],
      ["November 2026", ["2026-11-30"], 1],
      ["October 2026", ["2026-10-29"], 1],
    ]);
  });

  it("handle one day, or none", () => {
    expect(groupReleaseNotes([{ date: "2026-12-07", changes: ["a"] }])).toEqual({ latest: { date: "2026-12-07", changes: ["a"] }, months: [] });
    expect(groupReleaseNotes([])).toEqual({ latest: null, months: [] });
    expect(noteMonth("2026-11-01")).toBe("November 2026");
  });

  it("put every note somewhere exactly once", () => {
    const { latest, months } = groupReleaseNotes(RELEASE_NOTES);
    expect([latest!, ...months.flatMap((m) => m.notes)]).toEqual([...RELEASE_NOTES]);
  });
});

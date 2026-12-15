import { describe, expect, it } from "vitest";
import { activitiesView } from "./view";

describe("activitiesView", () => {
  it("shows the other courses only when asked", () => {
    expect(activitiesView("other")).toBe("other");
  });

  it("otherwise shows the one list, old addresses included (D-061)", () => {
    expect(activitiesView(undefined)).toBe("list");
    expect(activitiesView("assigned")).toBe("list");
    expect(activitiesView("unassigned")).toBe("list");
    expect(activitiesView(["other", "x"])).toBe("list");
  });
});

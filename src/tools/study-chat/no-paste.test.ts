import { describe, expect, it, vi } from "vitest";
import { refusePaste } from "./no-paste";
import { pasteRefused } from "./student-messages";

describe("refusePaste (D-063)", () => {
  it("stops the paste and tells the student", () => {
    const event = { preventDefault: vi.fn() };
    const onRefused = vi.fn();
    refusePaste(event, onRefused);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(onRefused).toHaveBeenCalledOnce();
  });
});

describe("pasteRefused", () => {
  it("offers the microphone only when the teacher allows speaking", () => {
    expect(pasteRefused(true)).toContain("microphone");
    expect(pasteRefused(false)).not.toContain("microphone");
  });
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const status = vi.hoisted(() => ({ pending: false }));
vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  useFormStatus: () => ({ pending: status.pending, data: null, method: null, action: null }),
}));

const { SubmitButton } = await import("./submit-button");
const { buttonStyles, pendingButtonStyles } = await import("./ui");

const render = () =>
  renderToStaticMarkup(createElement(SubmitButton, { pendingLabel: "Signing in…" }, "Sign in"));

describe("SubmitButton", () => {
  beforeEach(() => {
    status.pending = false;
  });

  it("is an ordinary enabled submit button until the form is sent", () => {
    const html = render();
    expect(html).toContain('type="submit"');
    expect(html).toContain("Sign in");
    expect(html).not.toContain(" disabled=\"\"");
    expect(html).not.toContain("aria-busy");
    expect(html).toContain(buttonStyles.primary);
  });

  it("while the form is sent: disabled, a different color, and says what's happening", () => {
    status.pending = true;
    const html = render();
    expect(html).toContain(" disabled=\"\"");
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Signing in…");
    expect(html).not.toContain(">Sign in<");
    expect(html).toContain(pendingButtonStyles);
    expect(html).not.toContain(buttonStyles.primary);
  });

  it("keeps its own label while pending when it has no pending label", () => {
    status.pending = true;
    const html = renderToStaticMarkup(createElement(SubmitButton, { variant: "secondary" }, "Save"));
    expect(html).toContain("Save");
    expect(html).toContain(" disabled=\"\"");
  });
});

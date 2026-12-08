import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PortalLayoutSkeleton, PortalSkeleton } from "./portal-skeleton";

describe("portal loading skeletons (T02c)", () => {
  it("tells screen readers the page is loading, and hides the grey blocks from them", () => {
    const html = renderToStaticMarkup(createElement(PortalSkeleton));
    expect(html).toContain('role="status"');
    expect(html).toContain("Loading…");
    expect(html).toContain('aria-hidden="true"');
  });

  it("outside the shell, still has the Feedback tab", () => {
    const html = renderToStaticMarkup(createElement(PortalLayoutSkeleton));
    expect(html).toContain("Loading…");
    expect(html).toContain("Feedback");
  });
});

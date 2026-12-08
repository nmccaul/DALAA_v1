import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PortalNotFound } from "./portal-not-found";

describe("PortalNotFound", () => {
  it("says there's no page and links back to the portal's home", () => {
    const html = renderToStaticMarkup(createElement(PortalNotFound, { home: "/superuser", label: "superuser portal" }));
    expect(html).toContain("There&#x27;s no page here");
    expect(html).toContain('href="/superuser"');
    expect(html).toContain("Back to the superuser portal");
  });
});

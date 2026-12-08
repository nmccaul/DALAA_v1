import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PortalSwitch } from "./portal-shell";

describe("the two-portal switch (T07)", () => {
  it("links both portals and marks only the current one", () => {
    for (const current of ["admin", "superuser"] as const) {
      const html = renderToStaticMarkup(createElement(PortalSwitch, { current }));
      expect(html).toContain('href="/admin"');
      expect(html).toContain('href="/superuser"');
      expect(html.match(/aria-current="true"/g)).toHaveLength(1);
      const marked = html.match(/<a [^>]*aria-current="true"[^>]*>/)![0];
      expect(marked).toContain(`href="/${current}"`);
    }
  });
});

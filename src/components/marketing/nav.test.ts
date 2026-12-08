import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isGroup, LMSES, MENU, type NavItem } from "./nav";

const items: NavItem[] = MENU.flatMap((e) => (isGroup(e) ? e.items : [e]));

/** The page file a public path is served from: `/` is src/app/page.tsx, the rest live in the (marketing) group. */
function pageFile(href: string): string {
  const path = href.split("#")[0];
  return path === "/" ? "src/app/page.tsx" : join("src/app/(marketing)", path, "page.tsx");
}

describe("the public site's menu", () => {
  it("links only to pages that exist", () => {
    for (const href of [...items.map((i) => i.href), "/tour"]) {
      expect(existsSync(pageFile(href)), href).toBe(true);
    }
  });

  it("says Coming soon on every LMS except Canvas", () => {
    expect(LMSES.filter((l) => l.live).map((l) => l.name)).toEqual(["Canvas"]);
    const integrations = MENU.find((e) => isGroup(e) && e.label === "Integrations");
    expect(integrations && isGroup(integrations) && integrations.items.filter((i) => !i.soon).map((i) => i.label)).toEqual(["Canvas"]);
  });

  it("anchors each LMS on the integrations page", () => {
    for (const l of LMSES) expect(items.some((i) => i.href === `/integrations#${l.slug}`)).toBe(true);
  });
});

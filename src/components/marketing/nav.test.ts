import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isLive, TOOLS } from "@/tools/catalog";
import { groupItems, INTEGRATIONS, isGroup, LMSES, MENU, PRODUCT, type NavItem } from "./nav";

const items: NavItem[] = MENU.flatMap((e) => (isGroup(e) ? groupItems(e) : [e]));
const ctas = MENU.filter(isGroup).flatMap((g) => [g.intro?.cta, g.footerCta]).filter((c) => c && !c.external);

/** The page file a public path is served from: `/` is src/app/page.tsx, the rest live in the (marketing) group. */
function pageFile(href: string): string {
  const path = href.split("#")[0];
  return path === "/" ? "src/app/page.tsx" : join("src/app/(marketing)", path, "page.tsx");
}

describe("the public site's menu", () => {
  it("links only to pages that exist", () => {
    for (const href of [...items.map((i) => i.href), ...ctas.map((c) => c!.href), "/tour"]) {
      expect(existsSync(pageFile(href)), href).toBe(true);
    }
  });

  it("has a logo file for every platform", () => {
    for (const i of groupItems(INTEGRATIONS)) expect(existsSync(join("public", i.logo!)), i.logo).toBe(true);
  });

  it("says Coming soon on every LMS except Canvas", () => {
    expect(LMSES.filter((l) => l.live).map((l) => l.slug)).toEqual(["canvas"]);
    expect(groupItems(INTEGRATIONS).filter((i) => !i.soon)).toHaveLength(1);
  });

  it("marks activities live only when the catalog does", () => {
    for (const i of PRODUCT.sections[0].items) {
      const tool = TOOLS.find((t) => i.href.endsWith(`#${t.slug}`))!;
      expect(i.soon, tool.slug).toBe(!isLive(tool));
    }
  });
});

/** WCAG contrast of two #rrggbb colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("the public site's colors (globals.css .site)", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const site = css.slice(css.indexOf(".site {"));
  const token = (name: string) => site.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))![1];

  it("keeps white on the accent and text on white readable", () => {
    expect(contrast("#ffffff", token("accent"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ffffff", token("accent-hover"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("accent-text"), "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("muted"), token("bg"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("text"), token("bg"))).toBeGreaterThanOrEqual(7);
  });
});

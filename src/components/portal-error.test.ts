import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QUERY_TIMEOUT_DIGEST } from "@/db/errors";
import { PortalError, PortalLayoutError } from "./portal-error";

const failed = (digest: string) => Object.assign(new Error("x"), { digest });
const retry = () => {};

describe("portal error pages", () => {
  it("inside the shell, says what happened and leaves the Feedback tab to the shell", () => {
    const html = renderToStaticMarkup(createElement(PortalError, { error: failed(QUERY_TIMEOUT_DIGEST), retry }));
    expect(html).toContain("This page took too long to load");
    expect(html).not.toContain("data-feedback");
  });

  it("outside the shell (the layout failed), brings its own Feedback tab", () => {
    const html = renderToStaticMarkup(createElement(PortalLayoutError, { error: failed("123"), retry }));
    expect(html).toContain("Something went wrong");
    expect(html).toContain("Reference: 123");
    expect(html).toContain("data-feedback");
  });
});

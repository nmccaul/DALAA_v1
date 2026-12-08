import { afterEach, describe, expect, it, vi } from "vitest";
import { devSignInEnabled } from "./dev";

describe("the test sign-in (D-016, audit 2026-12-07 C1)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is never on Vercel's production environment, even with both settings present", () => {
    vi.stubEnv("DEV_SIGN_IN", "1");
    vi.stubEnv("DEV_SIGN_IN_PASSWORD", "shared");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(devSignInEnabled()).toBe(false);
  });

  it("is on for a preview build only with its password, and locally when asked for", () => {
    vi.stubEnv("DEV_SIGN_IN", "1");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("DEV_SIGN_IN_PASSWORD", "");
    expect(devSignInEnabled()).toBe(false);
    vi.stubEnv("DEV_SIGN_IN_PASSWORD", "shared");
    expect(devSignInEnabled()).toBe(true);

    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("DEV_SIGN_IN_PASSWORD", "");
    expect(devSignInEnabled()).toBe(true);
    vi.stubEnv("DEV_SIGN_IN", "");
    expect(devSignInEnabled()).toBe(false);
  });
});

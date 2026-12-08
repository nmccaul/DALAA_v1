import { afterEach, describe, expect, it, vi } from "vitest";
import { databaseUrl } from "./db/url";
import { stagingAware } from "./staging";

describe("previews use the staging database (D-058, audit C2)", () => {
  afterEach(() => vi.unstubAllEnvs());

  const both = () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("POSTGRES_URL", "postgres://production");
    vi.stubEnv("STAGING_POSTGRES_URL", "postgres://staging");
  };

  it("production never reads a staging value", () => {
    both();
    vi.stubEnv("VERCEL_ENV", "production");
    expect(databaseUrl()).toBe("postgres://production");
  });

  it("a preview or Vercel's development env reads staging when it's there", () => {
    both();
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(databaseUrl()).toBe("postgres://staging");
    vi.stubEnv("VERCEL_ENV", "development");
    expect(stagingAware("POSTGRES_URL")).toBe("postgres://staging");
  });

  it("locally (no VERCEL_ENV) and with DATABASE_URL set, nothing changes", () => {
    both();
    vi.stubEnv("VERCEL_ENV", "");
    expect(databaseUrl()).toBe("postgres://production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("DATABASE_URL", "postgres://local");
    expect(databaseUrl()).toBe("postgres://local");
  });
});

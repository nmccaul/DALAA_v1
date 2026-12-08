/**
 * Previews use the staging database, never production's (D-058, audit C2).
 * Vercel connects the `dalaa-staging` Supabase resource to the Preview and
 * Development environments with the prefix `STAGING`, so its settings arrive
 * as `STAGING_POSTGRES_URL`, `STAGING_SUPABASE_URL` and so on. Outside
 * production, a setting's staging value wins; production never reads one.
 * Locally (no VERCEL_ENV), `.env.local` decides, as before.
 */
export function onStaging(): boolean {
  const env = process.env.VERCEL_ENV;
  return env !== undefined && env !== "" && env !== "production";
}

/** `name`'s value: its `STAGING_` twin on previews and in Vercel's development env, else its own. */
export function stagingAware(name: string): string | undefined {
  return (onStaging() ? process.env[`STAGING_${name}`] : undefined) || process.env[name] || undefined;
}

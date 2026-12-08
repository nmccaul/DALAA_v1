/**
 * What a page that failed can tell about why, safe to import in the browser.
 * Next hides a server error's message in production but keeps a digest the
 * error already has, so a query that ran out of time carries this one and the
 * error page can say "took too long" instead of "something went wrong".
 */
export const QUERY_TIMEOUT_DIGEST = "dalaa-query-timeout";

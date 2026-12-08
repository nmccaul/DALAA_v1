/**
 * Where people land outside Canvas (D-047, D-057). Course views (the teacher
 * and student pages) are Canvas-only: someone signed in on the website sees
 * their portal instead. This only changes which pages are shown; what anyone
 * may do is still `can()` (src/auth/access.ts) and the guards.
 */

import type { Actor } from "@/db/scope";
import { can } from "./access";

/** A super user's home is the superuser portal; a department admin's, the admin portal; anyone else has none. */
export function portalHome(actor: Actor): "/superuser" | "/admin" | null {
  const access = can(actor);
  if (access.superAdmin) return "/superuser";
  if (access.adminPortal) return "/admin";
  return null;
}

/**
 * Where a request for a course view goes instead, or null to show it. Only a
 * website session is sent away. A framed request is Canvas, whatever the
 * cookie says (the browser may share one cookie between the Canvas frame and
 * a portal tab), and View as shows the person's own pages on purpose.
 */
export function courseViewRedirect(actor: Actor, framed: boolean): string | null {
  if (actor.origin !== "website" || framed || actor.viewing) return null;
  return portalHome(actor) ?? "/sign-in";
}

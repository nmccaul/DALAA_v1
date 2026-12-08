import { notFound } from "next/navigation";
import { requireSuperUser } from "@/auth/guards";

/**
 * Any other address under /superuser: the portal's own "no page here",
 * inside the shell, instead of the site-wide 404. Guarded first, like every page.
 */
export default async function SuperuserMissingPage() {
  await requireSuperUser();
  notFound();
}

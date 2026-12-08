import { notFound } from "next/navigation";
import { requireAdminPortal } from "@/auth/guards";

/**
 * Any other address under /admin: the portal's own "no page here", inside
 * the shell, instead of the site-wide 404. Guarded first, like every page.
 */
export default async function AdminMissingPage() {
  await requireAdminPortal();
  notFound();
}

"use server";

import { RestoreRefused, restoreActivity } from "@/activities/archive";
import { requireSuperUser } from "@/auth/guards";
import { back } from "@/components/portal-back";
import { db } from "@/db/client";

/** Puts a deleted activity back, with all its students' work (D-058). */
export async function restoreActivityAction(form: FormData): Promise<void> {
  const actor = await requireSuperUser();
  const id = String(form.get("id") ?? "");
  await back(
    "/superuser/deleted",
    async () => {
      try {
        await restoreActivity(db(), actor, id);
      } catch (error) {
        throw error instanceof RestoreRefused ? error : new Error("It couldn't be restored. Nothing was changed.");
      }
    },
    "Restored, with its students' work. It's back in its course's Activities.",
  );
}

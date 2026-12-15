"use server";

import { revalidatePath } from "next/cache";
import { setTagSharing } from "@/activities/tags";
import { requireActor } from "@/auth/current";
import { db } from "@/db/client";

/** Setup's "Share my tags with others who teach this course" switch (D-061). */
export async function shareTagsAction(form: FormData): Promise<void> {
  const courseId = String(form.get("courseId") ?? "");
  await setTagSharing(db(), await requireActor(), courseId, form.get("share") === "1");
  revalidatePath(`/courses/${courseId}`, "layout");
}

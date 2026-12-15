"use server";

import { redirect } from "next/navigation";
import { requireActor } from "@/auth/current";
import type { DeleteState } from "@/components/confirm-delete";
import { deleteMaterial } from "@/content/delete";
import { createFolder, deleteFolder, materialRef, moveMaterials, renameFolder, type MaterialRef } from "@/content/folders";
import { updateMaterial } from "@/content/material";
import { saveGuide } from "@/content/guide";
import { saveContent } from "@/content/store";
import { readContent } from "@/content/read";
import { reviewPath } from "@/content/return-path";
import { fetchWebPage } from "@/content/web";
import { db } from "@/db/client";

export type AddMaterialState = { error?: string };

/**
 * Adds an uploaded or pasted material from the Materials tab. "ai" saves it
 * as an AI-only note (course_guides), which never reaches students.
 * `creationKey` is client-generated, so a double submit saves one copy.
 * It opens on its own page to check (reviewPath); a `next` inside the
 * course (step 1 of a new activity) is where "Looks good" returns.
 */
export async function addMaterialAction(_prev: AddMaterialState, form: FormData): Promise<AddMaterialState> {
  const actor = await requireActor();
  const courseId = String(form.get("courseId") ?? "");
  const creationKey = String(form.get("creationKey") ?? "");
  const file = form.get("file");
  const input =
    file instanceof File && file.size > 0
      ? { kind: "file" as const, name: file.name, bytes: new Uint8Array(await file.arrayBuffer()), title: String(form.get("name") ?? "") }
      : { kind: "paste" as const, name: String(form.get("name") ?? ""), text: String(form.get("text") ?? "") };

  const aiOnly = form.get("seenBy") === "ai";
  const saved = await (aiOnly ? saveGuide : saveContent)(db(), actor, courseId, creationKey, input);
  if (!saved.ok) return { error: saved.reason };
  const namedByFile = input.kind === "file" && !input.title.trim();
  redirect(reviewPath(courseId, saved.content.id, form.get("next"), false, namedByFile));
}

export type WebPageState = { error?: string; preview?: { url: string; title: string; excerpt: string } };

/**
 * Add a web page, in two steps: "Fetch" shows the page's title and opening
 * text so the teacher can check it's the right page; "Add this page" fetches
 * it again and saves the copy.
 */
export async function addWebPageAction(_prev: WebPageState, form: FormData): Promise<WebPageState> {
  const actor = await requireActor();
  const courseId = String(form.get("courseId") ?? "");
  const fetched = await fetchWebPage(String(form.get("url") ?? ""));
  if (!fetched.ok) return { error: fetched.reason };

  if (form.get("confirm") !== "1") {
    const read = await readContent(fetched.input);
    if (!read.ok) return { error: read.reason };
    return { preview: { url: fetched.input.url, title: read.name, excerpt: read.body.slice(0, 600) } };
  }
  const aiOnly = form.get("seenBy") === "ai";
  const saved = await (aiOnly ? saveGuide : saveContent)(db(), actor, courseId, String(form.get("creationKey") ?? ""), fetched.input);
  if (!saved.ok) return { error: saved.reason };
  redirect(reviewPath(courseId, saved.content.id, form.get("next")));
}

/** The trash button on a Materials row, after the teacher confirms (D-041). */
export async function deleteMaterialAction(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const actor = await requireActor();
  const courseId = String(form.get("courseId") ?? "");
  const seenBy = form.get("seenBy") === "ai" ? "ai" : "students";
  const deleted = await deleteMaterial(db(), actor, courseId, seenBy, String(form.get("materialId") ?? ""));
  if (!deleted.ok) return { error: deleted.reason };
  redirect(`${listPath(courseId, form.get("folder"))}deleted=1`);
}

/** The Materials tab in a folder (or at the top level), ready for one more parameter. */
function listPath(courseId: string, folder: FormDataEntryValue | null) {
  return `/courses/${courseId}/materials?${folder ? `folder=${encodeURIComponent(String(folder))}&` : ""}`;
}

/** `name`: what the teacher typed, kept in the box when it's refused. */
export type FolderState = { error?: string; done?: number; name?: string };

/** New folder, inside the one the teacher is in (D-062). Its id is client-generated, so a double submit makes one. */
export async function createFolderAction(_prev: FolderState, form: FormData): Promise<FolderState> {
  const made = await createFolder(db(), await requireActor(), String(form.get("courseId") ?? ""), {
    id: String(form.get("id") ?? ""),
    parentId: String(form.get("parentId") ?? "") || null,
    name: String(form.get("name") ?? ""),
  });
  return made.ok ? { done: Date.now() } : { error: made.reason, name: String(form.get("name") ?? "") };
}

/** Rename… on a folder's ⋮ menu. */
export async function renameFolderAction(_prev: FolderState, form: FormData): Promise<FolderState> {
  const courseId = String(form.get("courseId") ?? "");
  const renamed = await renameFolder(db(), await requireActor(), courseId, String(form.get("id") ?? ""), String(form.get("name") ?? ""));
  return renamed.ok ? { done: Date.now() } : { error: renamed.reason, name: String(form.get("name") ?? "") };
}

/** Delete on an empty folder's ⋮ menu, after the teacher confirms. */
export async function deleteFolderAction(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const courseId = String(form.get("courseId") ?? "");
  const deleted = await deleteFolder(db(), await requireActor(), courseId, String(form.get("id") ?? ""));
  if (!deleted.ok) return { error: deleted.reason };
  redirect(`${listPath(courseId, form.get("folder"))}folderdeleted=1`);
}

export type MoveMaterialsState = { error?: string; moved?: number; at?: number };

/** Move… for the ticked rows, or one row's ⋮ menu (D-062): into a folder, or the top level (an empty `folderId`). */
export async function moveMaterialsAction(_prev: MoveMaterialsState, form: FormData): Promise<MoveMaterialsState> {
  const items = form.getAll("items").map((v) => materialRef(String(v))).filter((r): r is MaterialRef => r !== null);
  const moved = await moveMaterials(db(), await requireActor(), String(form.get("courseId") ?? ""), items, String(form.get("folderId") ?? "") || null);
  return moved.ok ? { moved: moved.moved, at: Date.now() } : { error: moved.reason };
}

export type EditMaterialState = { error?: string };

/** Save on a material's page (feedback 8697eb90): its new name and text, then back to reading it (still checking it, when just added). */
export async function editMaterialAction(_prev: EditMaterialState, form: FormData): Promise<EditMaterialState> {
  const courseId = String(form.get("courseId") ?? "");
  const id = String(form.get("id") ?? "");
  const saved = await updateMaterial(db(), await requireActor(), courseId, id, {
    name: String(form.get("name") ?? ""),
    body: String(form.get("body") ?? ""),
  });
  if (!saved.ok) return { error: saved.reason };
  if (form.get("added") === "1") redirect(reviewPath(courseId, id, form.get("next"), true));
  redirect(`/courses/${courseId}/materials/${id}?saved=1`);
}

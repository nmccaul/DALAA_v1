"use server";

import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { admit, loadActor } from "@/auth/admit";
import { endSession, institutionId, startSession } from "@/auth/current";
import { devPasswordMatches, devSignInEnabled } from "@/auth/dev";
import { signInWithPassword } from "@/auth/password";
import { portalHome } from "@/auth/portal-home";
import { supabasePasswords } from "@/auth/supabase";

/** Admin sign-in outside Canvas (D-047). */
export async function passwordSignIn(form: FormData): Promise<void> {
  const result = await signInWithPassword(
    db(),
    await institutionId(),
    { email: String(form.get("email") ?? ""), password: String(form.get("password") ?? "") },
    supabasePasswords,
  );
  if (!result.ok) redirect(`/sign-in?error=${result.reason}`);
  await startSession(result.userId, "website");
  // Only admins get this far (src/auth/password.ts): super users to /superuser, department admins to /admin.
  const actor = await loadActor(db(), result.userId);
  redirect((actor && portalHome(actor)) ?? "/admin");
}

/**
 * The local dev stand-in: a login ID, no Canvas (src/auth/dev.ts). Someone
 * with a portal gets a website session and lands there, as with a password;
 * a teacher or student has no portal, so it stands in for a Canvas launch.
 */
export async function devSignIn(form: FormData): Promise<void> {
  if (!devSignInEnabled()) redirect("/sign-in?error=disabled");
  if (!devPasswordMatches(String(form.get("password") ?? ""))) {
    redirect("/sign-in?error=password");
  }
  const result = await admit(db(), await institutionId(), {
    netId: String(form.get("netId") ?? ""),
    displayName: String(form.get("name") ?? ""),
  });
  if (!result.ok) redirect(`/sign-in?error=${result.reason}`);
  const actor = await loadActor(db(), result.userId);
  const home = actor && portalHome(actor);
  await startSession(result.userId, home ? "website" : "canvas");
  redirect(home ?? "/");
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/sign-in");
}

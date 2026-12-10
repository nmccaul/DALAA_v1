import type { Metadata } from "next";
import { requireSuperUser } from "@/auth/guards";
import { PageHeader } from "@/components/ui";
import { ReleaseNotes } from "@/components/release-notes";

export const metadata: Metadata = { title: "Release notes" };

/**
 * Every change, for every audience, each line labelled
 * (src/help/release-notes.ts). Its own tab since 2026-12-09 (Nathan); it
 * used to sit under the feedback reports. Teachers see their own lines on
 * the Help tab in Canvas. Super users only (D-057).
 */
export default async function ReleaseNotesPage() {
  await requireSuperUser();
  return (
    <>
      <PageHeader title="Release notes" description="Every change, for teachers, department admins, the DALAA team and the website. Teachers see their lines on the Help tab in Canvas." />
      <ReleaseNotes />
    </>
  );
}

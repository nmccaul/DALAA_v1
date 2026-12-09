import type { Metadata } from "next";
import { requireSuperUser } from "@/auth/guards";
import { PageHeader } from "@/components/ui";
import { ReleaseNotes } from "@/components/release-notes";

export const metadata: Metadata = { title: "Release notes" };

/**
 * What changed for teachers, as they see it on the Help tab in Canvas
 * (src/help/release-notes.ts). Its own tab since 2026-12-09 (Nathan); it
 * used to sit under the feedback reports. Super users only (D-057).
 */
export default async function ReleaseNotesPage() {
  await requireSuperUser();
  return (
    <>
      <PageHeader title="Release notes" description="What changed for teachers, as they see it on the Help tab in Canvas." />
      <ReleaseNotes />
    </>
  );
}

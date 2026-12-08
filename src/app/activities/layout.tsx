import Link from "next/link";
import { redirect } from "next/navigation";
import { requireActor } from "@/auth/current";
import { courseViewRedirect } from "@/auth/portal-home";
import { inFrame } from "@/components/embed";
import { FeedbackButton } from "@/components/feedback";
import { Logo } from "@/components/logo";
import { signOut } from "../sign-in/actions";

/**
 * The student shell: logo, who's signed in, and the activity. No areas to
 * navigate; a student is here for one thing. Wide enough for the chat and its
 * progress side by side; reading-width steps keep to `max-w-3xl` themselves. Inside Canvas (a frame) Canvas
 * draws the header, so only the activity shows (D-032). Canvas-only: a
 * website session goes to its portal instead (src/auth/portal-home.ts).
 */
export default async function StudentLayout({ children }: LayoutProps<"/activities">) {
  const actor = await requireActor();
  const framed = await inFrame();
  const away = courseViewRedirect(actor, framed);
  if (away) redirect(away);

  return (
    <>
      {!framed && (
        <header className="border-b border-border bg-surface">
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 sm:px-6">
            <Link href="/" className="shrink-0" aria-label="DALAA home">
              <Logo />
            </Link>
            <div className="ml-auto flex min-w-0 items-center gap-3 text-sm">
              <span className="truncate text-muted">{actor.displayName}</span>
              <form action={signOut}>
                <button className="rounded-control px-2 py-1 text-muted hover:text-text">Sign out</button>
              </form>
            </div>
          </div>
        </header>
      )}
      <main id="main" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 pt-8 pb-24 sm:px-6">
        {children}
      </main>
      <FeedbackButton />
    </>
  );
}

import Link from "next/link";
import { Logo } from "@/components/logo";
import { groupItems, isGroup, MENU, WALKTHROUGH_URL, type NavItem } from "./nav";

/** The public site's footer (D-059): the menu as link columns, and the sign-in for the dala team and department admins. */
export function SiteFooter() {
  const groups = MENU.filter(isGroup);
  const links = MENU.filter((e): e is NavItem => !isGroup(e));
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-10 px-4 py-12 text-sm sm:px-6 md:grid-cols-[1.2fr_repeat(4,1fr)]">
        <div className="col-span-2 flex flex-col gap-3 md:col-span-1">
          <Logo height={22} />
          <p className="max-w-[28ch] text-muted">AI learning activities that show how students think.</p>
        </div>
        {groups.map((g) => (
          <div key={g.label} className="flex flex-col gap-2">
            <p className="font-medium">{g.label}</p>
            {groupItems(g).map((item) => (
              <Link key={item.href} href={item.href} className="text-muted hover:text-text">
                {item.label}
                {item.soon && <span className="sr-only"> (coming soon)</span>}
              </Link>
            ))}
          </div>
        ))}
        <div className="flex flex-col gap-2">
          <p className="font-medium">dala</p>
          {links.map((item) => (
            <Link key={item.href} href={item.href} className="text-muted hover:text-text">
              {item.label}
            </Link>
          ))}
          <Link href="/tour" className="text-muted hover:text-text">Product tour</Link>
          <a href={WALKTHROUGH_URL} target="_blank" rel="noreferrer" className="text-muted hover:text-text">
            Contact us
          </a>
          <Link href="/sign-in" className="text-muted hover:text-text">Sign in</Link>
        </div>
      </div>
      <div className="border-t border-border">
        <p className="mx-auto max-w-7xl px-4 py-6 text-sm text-muted sm:px-6">&copy; {new Date().getFullYear()} dala · Dynamic AI Learning Activities</p>
      </div>
    </footer>
  );
}

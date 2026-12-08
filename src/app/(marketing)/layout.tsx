import type { Metadata } from "next";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";

export const metadata: Metadata = {
  title: { default: "dala: Dynamic AI Learning Activities", template: "%s | dala" },
};

/** The public site's pages behind the menu (D-059). `/` renders the same header and footer in src/components/landing.tsx. */
export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="site flex flex-1 flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

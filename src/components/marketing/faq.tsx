import { Plus } from "@phosphor-icons/react/dist/ssr";
import { Heading } from "./page-blocks";

export type Qa = { q: string; a: string };

/** Questions people ask before a walkthrough. Each answer must be true of dala today. */
export function Faq({ items, title = "Questions we hear" }: { items: Qa[]; title?: string }) {
  return (
    <section className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[4fr_7fr]">
      <Heading title={title} />
      <div className="flex flex-col divide-y divide-border border-y border-border">
        {items.map(({ q, a }) => (
          <details key={q} className="group py-1">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium hover:text-accent-text [&::-webkit-details-marker]:hidden">
              {q}
              <Plus size={20} aria-hidden className="shrink-0 text-accent-text transition-transform group-open:rotate-45" />
            </summary>
            <p className="max-w-[62ch] pb-6 text-muted">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

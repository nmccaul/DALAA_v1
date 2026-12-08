"use client";

import { Check } from "@phosphor-icons/react";
import Link from "next/link";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

export type Role = { label: string; title: string; points: string[]; href: string; visual: ReactNode };

/** The home page's audience explorer: one tab per audience, arrow keys move between them. */
export function RoleTabs({ roles }: { roles: Role[] }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const role = roles[active];

  function onKey(e: KeyboardEvent<HTMLButtonElement>) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + roles.length) % roles.length;
    setActive(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  }

  return (
    <div className="flex flex-col gap-10">
      <div role="tablist" aria-label="Who it's for" className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-surface p-1">
        {roles.map((r, i) => (
          <button
            key={r.label}
            id={`${id}-tab-${i}`}
            role="tab"
            type="button"
            aria-selected={i === active}
            aria-controls={`${id}-panel`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={onKey}
            className={`shrink-0 rounded-full px-5 py-2 text-base transition-colors ${
              i === active ? "bg-text text-surface" : "text-muted hover:text-text"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${active}`}
        className="grid items-center gap-10 lg:grid-cols-[5fr_6fr]"
      >
        <div className="flex min-w-0 flex-col gap-6">
          <h3 className="font-display text-2xl leading-snug font-semibold tracking-tight text-balance md:text-3xl">{role.title}</h3>
          <ul className="flex flex-col gap-4">
            {role.points.map((p) => (
              <li key={p} className="flex gap-3 text-muted">
                <Check size={20} aria-hidden className="mt-0.5 shrink-0 text-accent-text" />
                {p}
              </li>
            ))}
          </ul>
          <Link href={role.href} className="w-fit font-medium text-accent-text underline-offset-4 hover:underline">
            More for {role.label.toLowerCase()}
          </Link>
        </div>
        {role.visual}
      </div>
    </div>
  );
}

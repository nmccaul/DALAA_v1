"use client";

import { Funnel, X } from "@phosphor-icons/react";
import { useRef } from "react";
import { chosenCount, matchesFilter, toggled } from "./list-filter";
import { useListSearch } from "./list-search";
import { matchesSearch } from "./search-match";
import { Button } from "./ui";
import { useDismiss } from "./use-dismiss";

/**
 * The list's Filters button and its popover, like Canvas Files' (D-061): a
 * section of checkboxes per thing to filter by. Ticks apply as they're made;
 * "Show N" closes the popover. Goes inside a <ListSearch filter={…}>.
 */
export function FilterPopover() {
  const ref = useRef<HTMLDetailsElement>(null);
  useDismiss(ref);
  const { query, chosen, choose, filter } = useListSearch();
  if (!filter) return null;
  const count = chosenCount(chosen);
  const showing = filter.rows.filter((r) => matchesSearch(query, r.text) && matchesFilter(filter.sections, chosen, r.facets)).length;
  const sections = filter.sections.filter((s) => s.options.length > 0);

  return (
    <details ref={ref} className="relative">
      <summary className="flex min-h-[41px] cursor-pointer list-none items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-text hover:bg-subtle [&::-webkit-details-marker]:hidden">
        <Funnel size={18} aria-hidden />
        Filters
        {count > 0 && (
          <span className="rounded-full bg-accent px-1.5 text-[12px] font-bold text-white">
            {count}
            <span className="sr-only"> ticked</span>
          </span>
        )}
      </summary>
      <div className="fixed inset-x-4 top-24 z-30 flex max-h-[75vh] flex-col rounded-panel border border-border-strong bg-surface shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:left-0 sm:mt-1 sm:w-80">
        <div className="flex flex-col gap-4 overflow-y-auto p-4">
          {sections.map((s) => (
            <fieldset key={s.key} className="flex flex-col gap-1.5">
              <legend className="mb-1 text-sm font-bold">{s.title}</legend>
              {s.options.map((o) => (
                <label key={o.value} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={chosen[s.key]?.includes(o.value) ?? false}
                    onChange={() => choose(toggled(chosen, s.key, o.value))}
                  />
                  {o.label}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border p-3">
          <button type="button" className="text-accent-text underline disabled:text-muted disabled:no-underline" disabled={count === 0} onClick={() => choose({})}>
            Reset
          </button>
          <Button type="button" onClick={() => ref.current && (ref.current.open = false)}>
            Show {showing} {filter.noun}
          </Button>
        </div>
      </div>
    </details>
  );
}

/** What's ticked, as chips under the search bar: each one unticks with its ×. */
export function FilterChips() {
  const { chosen, choose, filter } = useListSearch();
  if (!filter || chosenCount(chosen) === 0) return null;
  const chips = filter.sections.flatMap((s) =>
    (chosen[s.key] ?? []).map((value) => ({ key: s.key, value, label: s.options.find((o) => o.value === value)?.label ?? value, section: s.title })),
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <span key={`${c.key}:${c.value}`} className="flex items-center gap-1 rounded-full border border-accent bg-accent-soft py-0.5 pr-1 pl-3 text-sm text-accent-text">
          <span className="sr-only">{c.section}: </span>
          {c.label}
          <button
            type="button"
            aria-label={`Remove ${c.section}: ${c.label}`}
            onClick={() => choose(toggled(chosen, c.key, c.value))}
            className="grid size-6 place-items-center rounded-full hover:bg-accent hover:text-white"
          >
            <X size={14} weight="bold" aria-hidden />
          </button>
        </span>
      ))}
      <button type="button" className="text-sm text-accent-text underline" onClick={() => choose({})}>
        Reset
      </button>
    </div>
  );
}

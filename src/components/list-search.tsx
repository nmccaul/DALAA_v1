"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { useSearchParams } from "next/navigation";
import { createContext, use, useState, type ReactNode } from "react";
import { chosenCount, chosenFrom, matchesFilter, withChosen, type Chosen, type Facets, type FilterSection } from "./list-filter";
import { matchesSearch } from "./search-match";

/**
 * A Canvas-style "Search for …" box over a list the server already rendered.
 * It filters in the browser, by title, as the teacher types: make the screen's
 * outer box a <ListSearch>, put <SearchBox> where the box goes, and wrap each row in
 * <SearchItem text={title}>. The query stays when the teacher switches
 * between views of the same screen.
 *
 * With `filter`, the list also has a filter popover (filter-popover.tsx,
 * D-061): each row's <SearchItem> gets its `facets`, and groups and
 * <NoMatches> get them alongside their texts. What's ticked is kept in the
 * page's address, without reloading the page.
 */
export type ListFilter = { sections: FilterSection[]; rows: { text: string; facets: Facets }[]; noun: string };

type State = { query: string; setQuery: (q: string) => void; chosen: Chosen; choose: (c: Chosen) => void; filter: ListFilter | null };

const Query = createContext<State>({ query: "", setQuery: () => {}, chosen: {}, choose: () => {}, filter: null });

export function ListSearch({ className, filter, children }: { className?: string; filter?: ListFilter; children: ReactNode }) {
  const [query, setQuery] = useState("");
  const params = useSearchParams();
  const read = () => (filter ? chosenFrom(params, filter.sections) : {});
  const [ticked, setTicked] = useState(() => ({ address: params.toString(), chosen: read() }));
  // A new address (a redirect after Restore or Undo, or Back) is read again; a tick shows at once, before the address catches up.
  let chosen = ticked.chosen;
  if (ticked.address !== params.toString()) {
    chosen = read();
    setTicked({ address: params.toString(), chosen });
  }
  const choose = (next: Chosen) => {
    setTicked((t) => ({ ...t, chosen: next }));
    if (!filter) return;
    // Next keeps useSearchParams in step with replaceState, and doesn't ask the server again.
    const search = withChosen(new URLSearchParams(window.location.search), filter.sections, next).toString();
    window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`);
  };
  return (
    <Query value={{ query, setQuery, chosen, choose, filter: filter ?? null }}>
      <div className={className}>{children}</div>
    </Query>
  );
}

/** The list's search, its filter and what's ticked, for the filter popover. */
export function useListSearch() {
  return use(Query);
}

/** Whether a row with this title and these facets shows. */
function useShows() {
  const { query, chosen, filter } = use(Query);
  return (text: string, facets?: Facets) => matchesSearch(query, text) && matchesFilter(filter?.sections ?? [], chosen, facets);
}

/** Whether nothing is searched for or ticked. */
function useUnfiltered() {
  const { query, chosen } = use(Query);
  return query.trim() === "" && chosenCount(chosen) === 0;
}

export function SearchBox({ placeholder }: { placeholder: string }) {
  const { query, setQuery } = use(Query);
  return (
    <label className="relative flex w-full items-center sm:w-72">
      <span className="sr-only">{placeholder}</span>
      <MagnifyingGlass size={18} aria-hidden className="pointer-events-none absolute left-3 text-muted" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-control border border-border-strong bg-surface py-2 pr-3 pl-9 text-text placeholder:text-muted"
      />
    </label>
  );
}

/** A row that hides when it doesn't match. */
export function SearchItem({ text, facets, children }: { text: string; facets?: Facets; children: ReactNode }) {
  return useShows()(text, facets) ? children : null;
}

/**
 * A group of rows (a heading and its list) that hides when none of its rows
 * match. `facets` go with `texts`, row by row. With `keep`, it shows anyway
 * while nothing is searched for or ticked, like an empty Canvas group.
 */
export function SearchGroup({
  texts,
  facets,
  keep = false,
  children,
}: {
  texts: readonly string[];
  facets?: readonly Facets[];
  keep?: boolean;
  children: ReactNode;
}) {
  const shows = useShows();
  const unfiltered = useUnfiltered();
  return (keep && unfiltered) || texts.some((t, i) => shows(t, facets?.[i])) ? children : null;
}

/** Shows only while nothing is searched for or filtered: what an empty group says. */
export function WhenUnfiltered({ children }: { children: ReactNode }) {
  return useUnfiltered() ? children : null;
}

/** Shows only while something is searched for or filtered: a flat list of matches instead of the folders (Materials, D-062). */
export function WhenFiltered({ children }: { children: ReactNode }) {
  return useUnfiltered() ? null : children;
}

/** Says so when the teacher searched or filtered and nothing in `texts` matched. */
export function NoMatches({ texts, facets, noun }: { texts: readonly string[]; facets?: readonly Facets[]; noun: string }) {
  const { query, chosen } = use(Query);
  const shows = useShows();
  const filtered = chosenCount(chosen) > 0;
  if ((query.trim() === "" && !filtered) || texts.some((t, i) => shows(t, facets?.[i]))) return null;
  const searched = query.trim() === "" ? "" : ` “${query.trim()}”`;
  return (
    <p role="status" className="border border-dashed border-border-strong px-6 py-10 text-muted">
      No {noun} match{searched}
      {filtered ? `${searched ? " with" : ""} these filters.` : "."}
    </p>
  );
}

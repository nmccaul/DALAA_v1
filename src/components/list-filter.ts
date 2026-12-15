/**
 * The filter popover's rules (D-061), apart from React so they can be tested.
 * A list offers sections of choices (Kind, Status, Tags…); each row says which
 * values it has in each section. Within a section, ticked choices combine
 * with OR; across sections, with AND. A section with nothing ticked filters
 * nothing. A choice can be `hidden` (Archived, Trash): a row with it shows
 * only while it's ticked. The choices live in the page's address
 * (`?status=draft,ready`), so a filtered list can be reloaded and shared.
 */

export type FilterSection = { key: string; title: string; options: { value: string; label: string; hidden?: boolean }[] };

/** What's ticked: section key → values. */
export type Chosen = Readonly<Record<string, readonly string[]>>;

/** What a row has: section key → its values there. */
export type Facets = Readonly<Record<string, readonly string[]>>;

/**
 * Whether a row passes: in every section with something ticked, it has at
 * least one ticked value, and every hidden value it has is ticked.
 */
export function matchesFilter(sections: readonly FilterSection[], chosen: Chosen, facets: Facets | undefined): boolean {
  const ticked = (key: string, value: string) => chosen[key]?.includes(value) ?? false;
  return (
    Object.entries(chosen).every(([key, values]) => values.length === 0 || values.some((v) => facets?.[key]?.includes(v))) &&
    sections.every((s) => s.options.every((o) => !o.hidden || !facets?.[s.key]?.includes(o.value) || ticked(s.key, o.value)))
  );
}

/** How many choices are ticked. */
export const chosenCount = (chosen: Chosen) => Object.values(chosen).reduce((n, values) => n + values.length, 0);

/** What's ticked in an address, keeping only the sections and choices the list offers. */
export function chosenFrom(params: URLSearchParams, sections: readonly FilterSection[]): Chosen {
  const chosen: Record<string, string[]> = {};
  for (const s of sections) {
    const offered = new Set(s.options.map((o) => o.value));
    const values = (params.get(s.key) ?? "").split(",").filter((v) => offered.has(v));
    if (values.length > 0) chosen[s.key] = [...new Set(values)];
  }
  return chosen;
}

/** The address with these choices, leaving its other parameters as they are. */
export function withChosen(params: URLSearchParams, sections: readonly FilterSection[], chosen: Chosen): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const s of sections) {
    const values = chosen[s.key] ?? [];
    if (values.length > 0) next.set(s.key, values.join(","));
    else next.delete(s.key);
  }
  return next;
}

/** Ticks or unticks one choice. */
export function toggled(chosen: Chosen, key: string, value: string): Chosen {
  const values = chosen[key] ?? [];
  const next = values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
  return { ...chosen, [key]: next };
}

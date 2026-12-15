/**
 * Rubric points scaled to a new total (D-061, Dr. Sampson and Lucy: "whole
 * points"). Each part is scaled and rounded to a whole point, at least 1;
 * what rounding leaves over (or takes) goes to the largest parts first, the
 * first largest first, so the parts always add up to the total exactly.
 * Plain math with no server imports: the Edit Activity popup previews with it.
 */

/** The new parts, or null when the total isn't a whole number with at least 1 point for each part. */
export function scaleToTotal(parts: readonly number[], total: number): number[] | null {
  if (parts.length === 0 || !Number.isInteger(total) || total < parts.length) return null;
  const sum = parts.reduce((s, p) => s + p, 0);
  const scaled = parts.map((p) => Math.max(1, Math.round((p * total) / sum)));
  // Largest first, and the first of equal parts before later ones.
  const order = parts.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p || a.i - b.i).map((x) => x.i);
  let left = total - scaled.reduce((s, p) => s + p, 0);
  for (let k = 0; left !== 0; k = (k + 1) % order.length) {
    const i = order[k];
    if (left > 0) {
      scaled[i] += 1;
      left -= 1;
    } else if (scaled[i] > 1) {
      scaled[i] -= 1;
      left += 1;
    }
  }
  return scaled;
}

/** "Rubric criteria: 4 · 4 · 4 → 3 · 2 · 2", what the popup shows before Save. */
export function scalePreview(parts: readonly number[], scaled: readonly number[] | null): string {
  const from = parts.join(" · ");
  return scaled && scaled.join(" · ") !== from ? `Rubric criteria: ${from} → ${scaled.join(" · ")}` : `Rubric criteria: ${from}`;
}

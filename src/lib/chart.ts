/**
 * Pixel heights for a bar chart. Presentation arithmetic only: every value passed in was already computed by
 * stats.ts. A missing value (null) stays missing; it is never drawn as a zero-height bar.
 */
export function scaleBars(values: (number | null)[], maxPx: number): (number | null)[] {
  const max = Math.max(0, ...values.filter((v): v is number => v !== null));
  return values.map((v) => (v === null ? null : max === 0 ? 0 : Math.round((v / max) * maxPx)));
}

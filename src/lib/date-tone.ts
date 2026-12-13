/**
 * Dates in a list get lighter with age (Work, Certifications). The newest
 * steps up to --on-surface-variant, the oldest stays --outline (the faintest
 * colour that keeps 4.5:1 at 11px), and two even blends sit between them.
 * Literal class names, so Tailwind can see them.
 */
const TONES = [
  "text-on-surface-variant",
  "text-[color-mix(in_oklab,var(--on-surface-variant)_67%,var(--outline))]",
  "text-[color-mix(in_oklab,var(--on-surface-variant)_33%,var(--outline))]",
  "text-outline",
] as const;

export type DateTone = (typeof TONES)[number];

/**
 * One tone per date, in the same order. `keys` sort by age, larger is newer
 * (a year, or `periodEnd`). Ranked by distinct date: the newest gets the
 * first tone, the oldest the last, the rest spread evenly between, and equal
 * dates share a tone. A key that isn't a number keeps the usual meta colour.
 */
export function dateTones(keys: readonly number[]): DateTone[] {
  const newestFirst = [...new Set(keys)].filter((key) => !Number.isNaN(key)).sort((a, b) => b - a);
  const steps = newestFirst.length - 1;
  return keys.map((key) => {
    const rank = newestFirst.indexOf(key);
    if (rank < 0) return TONES[TONES.length - 1];
    if (steps === 0) return TONES[0];
    return TONES[Math.round((rank / steps) * (TONES.length - 1))];
  });
}

/**
 * When a work period ends, as a sortable key: one that runs from 01.2025 to
 * 04.2026 ends in April 2026. A period that doesn't end on a date ("Now") is
 * ongoing, newer than any date.
 */
export function periodEnd(period: string): number {
  const end = /(?:(\d{1,2})\.)?(\d{4})\s*$/.exec(period);
  if (!end) return Number.POSITIVE_INFINITY;
  return Number(end[2]) * 12 + Number(end[1] ?? 12);
}

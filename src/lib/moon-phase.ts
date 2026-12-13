/**
 * The moon's phase, for the night sky: the same moon a visitor would see over
 * Kashmir tonight. The phase is the same everywhere on Earth at a given
 * instant, so no time zone comes into it.
 */

/** The mean synodic month: new moon to new moon, in days. */
export const SYNODIC_MONTH = 29.530588853;

/** A new moon to count from: 6 January 2000, 18:14 UTC. */
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

const DAY = 86_400_000;

/** Wrap any number into [0, 1). */
const wrap = (value: number) => value - Math.floor(value);

/**
 * How far through its cycle the moon is at `date`, in [0, 1): 0 new, 0.25
 * first quarter, 0.5 full, 0.75 last quarter. Counted in mean synodic months,
 * so it can be some hours off the true phase, which the eye never sees.
 */
export function moonPhase(date: Date = new Date()): number {
  return wrap((date.getTime() - NEW_MOON) / DAY / SYNODIC_MONTH);
}

/** A phase forced from the address bar (`?moon=0.5`) for previews; otherwise null. */
export function moonPhaseFromSearch(search: string): number | null {
  const value = new URLSearchParams(search).get("moon");
  if (value === null || value.trim() === "") return null;
  const phase = Number(value);
  return Number.isFinite(phase) ? wrap(phase) : null;
}

/** The phase to draw on this page: the address bar's override, else tonight's. */
export function currentMoonPhase(): number {
  if (typeof window !== "undefined") {
    const forced = moonPhaseFromSearch(window.location.search);
    if (forced !== null) return forced;
  }
  return moonPhase();
}

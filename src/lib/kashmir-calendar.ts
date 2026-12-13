/**
 * Kashmir's calendar, read in Kashmir's own time zone: which part of the year
 * it is there today. The header sky and the pixel resident follow it, so every
 * visitor sees the season Kashmir is actually in.
 */

/** Kashmir's time zone (IST), the same as `profile.timezone`. */
export const KASHMIR_TZ = "Asia/Kolkata";

/**
 * The parts of Kashmir's year, in calendar order from spring. The three
 * chillai are winter's named stretches: Chillai Kalan, the 40 harshest days;
 * Chillai Khurd, 20 "small cold" days; Chillai Bachi, 10 "baby cold" days.
 */
export const KASHMIR_SEASONS = [
  "spring", // 1 Mar to 30 Apr: almond blossom
  "summer", // 1 May to 30 Sep
  "autumn", // 1 Oct to 30 Nov: Harud, when the chinars turn
  "early-winter", // 1 Dec to 20 Dec
  "chillai-kalan", // 21 Dec to 29 Jan
  "chillai-khurd", // 30 Jan to 18 Feb
  "chillai-bachi", // 19 Feb to the end of February
] as const;

export type KashmirSeason = (typeof KASHMIR_SEASONS)[number];

export type KashmirDay = { year: number; month: number; day: number };

const dayFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: KASHMIR_TZ,
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

/** The calendar day it is in Kashmir at `date`. */
export function kashmirDay(date: Date = new Date()): KashmirDay {
  const parts = dayFormat.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  return { year: part("year"), month: part("month"), day: part("day") };
}

/** Kashmir's day at `date` as `YYYY-MM-DD`, e.g. for a once-a-day storage key. */
export function kashmirDayKey(date: Date = new Date()): string {
  const { year, month, day } = kashmirDay(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Which part of Kashmir's year `date` falls in, in Kashmir's time zone. */
export function kashmirSeason(date: Date = new Date()): KashmirSeason {
  const { month, day } = kashmirDay(date);
  const md = month * 100 + day; // 21 Dec is 1221
  if (md >= 1221 || md <= 129) return "chillai-kalan";
  if (md <= 218) return "chillai-khurd";
  if (md <= 229) return "chillai-bachi";
  if (md <= 430) return "spring";
  if (md <= 930) return "summer";
  if (md <= 1130) return "autumn";
  return "early-winter";
}

/** Snow lies on the ground through all three chillai. */
export function isSnowSeason(season: KashmirSeason): boolean {
  return season === "chillai-kalan" || season === "chillai-khurd" || season === "chillai-bachi";
}

/** A season forced from the address bar (`?season=autumn`) for previews; otherwise null. */
export function seasonFromSearch(search: string): KashmirSeason | null {
  const value = new URLSearchParams(search).get("season");
  return KASHMIR_SEASONS.find((season) => season === value) ?? null;
}

/** The season to draw on this page: the address bar's override, else Kashmir's real one. */
export function currentSeason(): KashmirSeason {
  if (typeof window !== "undefined") {
    const forced = seasonFromSearch(window.location.search);
    if (forced) return forced;
  }
  return kashmirSeason();
}

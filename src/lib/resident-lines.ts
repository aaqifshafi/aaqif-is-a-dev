/**
 * What the pixel resident says when he's clicked: a greeting first, then he
 * goes round a few small lines about Kashmir as it is right now, the season
 * and the time of day there, before getting back to work.
 *
 * All lowercase, said in his bubble in the pixel face.
 */

import { KASHMIR_TZ, type KashmirSeason } from "@/lib/kashmir-calendar";

/** His first line on every visit. */
export const RESIDENT_GREETING = "salaam!";

/** What he says about the part of the year it is in Kashmir. */
const SEASON_LINES: Record<KashmirSeason, string> = {
  spring: "almonds are out",
  summer: "dal's calm today",
  autumn: "chinars are turning",
  "early-winter": "kahwa weather",
  "chillai-kalan": "40 days of cold",
  "chillai-khurd": "the cold's easing",
  "chillai-bachi": "the cold's easing",
};

/** The last line of each round. */
const BACK_TO_WORK = "back to work";

const hourFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: KASHMIR_TZ,
  hour: "numeric",
  hourCycle: "h23",
});

/** The hour it is in Kashmir at `date`, 0 to 23. */
function kashmirHour(date: Date): number {
  const hour = hourFormat.formatToParts(date).find((part) => part.type === "hour");
  return Number(hour?.value ?? 0);
}

/**
 * His line for the time of day in Kashmir: mornings from 5, evenings from
 * 17, late from 21 until 5. Through the working day, 11 to 17, he has none.
 */
function timeLine(date: Date): string | null {
  const hour = kashmirHour(date);
  if (hour >= 5 && hour < 11) return "morning!";
  if (hour >= 17 && hour < 21) return "evening";
  if (hour >= 21 || hour < 5) return "it's late here";
  return null;
}

/**
 * One round of what he says after the greeting, in order: the season, the
 * time of day if he has a line for it, then back to work.
 */
export function residentLines(season: KashmirSeason, date: Date = new Date()): string[] {
  const time = timeLine(date);
  return time ? [SEASON_LINES[season], time, BACK_TO_WORK] : [SEASON_LINES[season], BACK_TO_WORK];
}

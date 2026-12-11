/**
 * How far a timezone's clock is from the visitor's own, for the status line
 * beside the live clock: "5h 30m ahead", "3h 30m behind", "same time as you".
 */

export type TimeGapText = {
  /** Shown after the clock, e.g. "5h 30m ahead". */
  label: string;
  /** Read out instead of the label, e.g. "5 hours 30 minutes ahead of your clock". */
  spoken: string;
};

/** Minutes `timeZone` is ahead of UTC at `date`, daylight saving included. */
export function utcOffsetMinutes(timeZone: string, date: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  // The zone's wall-clock time read as if it were UTC, minus the real instant.
  const wall = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );
  return Math.round((wall - date.getTime()) / 60_000);
}

/**
 * Minutes `timeZone` is ahead of the visitor's clock (negative when behind).
 * The visitor's side comes from the browser, so call this on the client only.
 */
export function minutesAhead(timeZone: string, date = new Date()): number {
  // getTimezoneOffset counts minutes *behind* UTC, hence the plus.
  return utcOffsetMinutes(timeZone, date) + date.getTimezoneOffset();
}

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

export function formatTimeGap(minutes: number): TimeGapText {
  if (minutes === 0) {
    return { label: "same time as you", spoken: "the same time as your clock" };
  }

  const total = Math.abs(minutes);
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  const short: string[] = [];
  const long: string[] = [];
  if (hours) {
    short.push(`${hours}h`);
    long.push(count(hours, "hour"));
  }
  if (mins) {
    short.push(`${mins}m`);
    long.push(count(mins, "minute"));
  }

  const ahead = minutes > 0;
  return {
    label: `${short.join(" ")} ${ahead ? "ahead" : "behind"}`,
    spoken: `${long.join(" ")} ${ahead ? "ahead of" : "behind"} your clock`,
  };
}

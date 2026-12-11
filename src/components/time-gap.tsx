"use client";

import { useSyncExternalStore } from "react";

import { formatTimeGap, minutesAhead } from "@/lib/time-gap";
import { cn } from "@/lib/utils";

export type TimeGapProps = {
  /** IANA timezone of the clock this sits beside, e.g. "Asia/Kolkata". */
  timeZone: string;
  className?: string;
};

/** Checks once a minute, so a daylight-saving change on the visitor's side shows up. */
function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(id);
}

/**
 * `// 5h 30m ahead`: how far the clock beside it is from the visitor's own.
 * The server can't know the visitor's timezone, so it renders an empty slot
 * and the browser fills it in right after hydration. The slot is always as
 * wide as the longest text ("// same time as you", 19 characters of mono),
 * so the status line never re-wraps when the text arrives.
 */
export function TimeGap({ timeZone, className }: TimeGapProps) {
  const minutes = useSyncExternalStore(
    subscribe,
    () => minutesAhead(timeZone),
    () => null,
  );
  const text = minutes === null ? null : formatTimeGap(minutes);

  return (
    <span className={cn("min-w-[19ch] whitespace-nowrap text-outline", className)}>
      {text && (
        <>
          <span aria-hidden>{`// ${text.label}`}</span>
          <span className="sr-only">{text.spoken}</span>
        </>
      )}
    </span>
  );
}

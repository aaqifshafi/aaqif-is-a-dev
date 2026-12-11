"use client";

import { IconCalendarEvent } from "@tabler/icons-react";
import { useEffect, useRef, type ReactNode } from "react";

import { AvailabilityBadge } from "@/components/availability-badge";
import { BookCallButton } from "@/components/book-call-button";
import { LiveClock } from "@/components/live-clock";
import { MorphIcon } from "@/components/morph-icon";
import { useCopy } from "@/hooks/use-copy";
import { profile } from "@/lib/portfolio-data";
import { cn } from "@/lib/utils";

const row = cn(
  "group/row flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left outline-none",
  "transition-colors duration-150 ease-snappy hover:bg-surface active:bg-surface-container data-pressed:bg-surface-container",
  "focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
);

/**
 * The two ways to start: copy the email, or book a call. Each row has a key,
 * like `T` for the theme and `M` for sound: `E` copies the email and `B` opens
 * the booker from anywhere on the page. The card's top line says whether
 * there's room for new work and what time it is here.
 */
export function HireActions() {
  // Like the pill in the header: the dock's island says "Email copied" too.
  const { copied, copy } = useCopy(profile.email, { status: "Email copied" });
  const emailRef = useRef<HTMLButtonElement>(null);
  const bookRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;
      // Never behind an open dialog (the ⌘K menu, the booker).
      if (document.querySelector('[role="dialog"]')) return;
      const key = e.key.toLowerCase();
      const button = key === "e" ? emailRef.current : key === "b" ? bookRef.current : null;
      if (!button) return;
      e.preventDefault();
      // Show the press on the row even when the shortcut, not a click, ran it.
      button.dataset.pressed = "";
      window.setTimeout(() => delete button.dataset.pressed, 160);
      button.click();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface/40">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-2.5 font-technical text-[11px] text-outline">
        <AvailabilityBadge
          available={profile.available}
          label={profile.available ? "Available for work" : "Booked for now"}
          className={cn(profile.available && "text-emerald-600 dark:text-emerald-400")}
        />
        <span className="flex items-center gap-1.5">
          {profile.location.split(",")[0]}
          <span aria-hidden>·</span>
          <LiveClock timeZone={profile.timezone} />
        </span>
      </div>

      <ul className="divide-y divide-border">
        <li>
          <button
            ref={emailRef}
            type="button"
            onClick={copy}
            aria-label={copied ? "Email copied" : `Copy email address ${profile.email}`}
            className={row}
          >
            <RowContent
              icon={
                <MorphIcon
                  name={copied ? "check" : "mail"}
                  className={cn("size-4 transition-colors duration-200", copied && "text-emerald-500")}
                />
              }
              label="Copy email"
              detail={profile.email}
              swapped={copied ? "Copied to clipboard" : undefined}
              shortcut="E"
            />
          </button>
        </li>
        <li>
          <BookCallButton ref={bookRef} className={row}>
            <RowContent
              icon={<IconCalendarEvent aria-hidden className="size-4" stroke={1.75} />}
              label="Book a call"
              detail="Pick a time on Cal.com"
              shortcut="B"
            />
          </BookCallButton>
        </li>
      </ul>
    </div>
  );
}

type RowContentProps = {
  icon: ReactNode;
  label: string;
  detail: string;
  /** Replaces the detail line while set, crossfading. */
  swapped?: string;
  shortcut: string;
};

function RowContent({ icon, label, detail, swapped, shortcut }: RowContentProps) {
  return (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-on-surface-variant transition-colors duration-150 group-hover/row:text-primary">
        {icon}
      </span>
      <span className="flex min-w-0 grow flex-col gap-0.5">
        <span className="font-technical text-xs text-primary">{label}</span>
        <span className="grid font-technical text-[11px] text-outline">
          <span
            className={cn(
              "truncate transition-opacity duration-200 ease-snappy [grid-area:1/1]",
              swapped && "opacity-0",
            )}
          >
            {detail}
          </span>
          <span
            aria-hidden={!swapped}
            className={cn(
              "truncate text-emerald-600 transition-opacity duration-200 ease-snappy [grid-area:1/1] dark:text-emerald-400",
              !swapped && "opacity-0",
            )}
          >
            {swapped}
          </span>
        </span>
      </span>
      <kbd
        data-slot="kbd"
        aria-hidden
        className="rounded-sm border border-border bg-background px-1.5 py-1 font-technical text-[10px] leading-none text-outline transition-colors duration-150 group-hover/row:text-on-surface-variant pointer-coarse:hidden"
      >
        {shortcut}
      </kbd>
    </>
  );
}

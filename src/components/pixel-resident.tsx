"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";

import { FloatingHint } from "@/components/floating-hint";
import { haptic } from "@/lib/haptics";
import { currentSeason, kashmirDayKey, type KashmirSeason } from "@/lib/kashmir-calendar";
import type { ArrowSpec } from "@/lib/pixel-arrow";
import { FRAME, KANGRI_STRIPS, RESIDENT_STRIPS, SEATED_EYES, type Look, type Strip } from "@/lib/pixel-resident";
import { RESIDENT_GREETING, residentLines } from "@/lib/resident-lines";
import { sound } from "@/lib/sound";
import { cn } from "@/lib/utils";

/** Kashmir's day (YYYY-MM-DD) he last walked on, so he does it once a day. */
const SEEN_KEY = "aq:resident-day";

/**
 * He sets off once his spot on the rule is in full view: below the docked
 * toolbar, and a little above the bottom edge, like the page's reveals.
 * Just under 1, so sub-pixel rounding can't keep him waiting.
 */
const IN_VIEW = { ratio: 0.99, margin: "-64px 0px -48px 0px" } as const;

/** Every part of winter, when he keeps a kangri in his lap. */
const KANGRI_SEASONS: ReadonlySet<KashmirSeason> = new Set([
  "early-winter",
  "chillai-kalan",
  "chillai-khurd",
  "chillai-bachi",
]);

/** How long, after the last click, he keeps waving and his bubble stays up. */
const WAVE_MS = 1000;
const BUBBLE_MS = 2400;

/** Poke him this many times this quickly and he gets up and goes, for AWAY_MS. */
const FED_UP = { clicks: 5, withinMs: 3000 } as const;
const AWAY_MS = 6000;

/** A fine pointer this close to his eyes (CSS px) turns them toward it. */
const LOOK_RADIUS = 160;
/** Within this of his eyes across (CSS px) he looks straight out at it; this far above, up. */
const LOOK_AHEAD_X = 12;
const LOOK_UP_Y = 16;

/** His hint's arrow: a little arch from the note over to him, on his left. */
const SAY_HI_ARROW: ArrowSpec = { from: [0, 5], via: [7, -2], to: [16, 6] };

/**
 * How long his hint waits once he's sitting (ms). Short when he has just
 * walked on, since the walk already took a few seconds. Longer when he was
 * sitting from the start, so it lands after the page's other hints.
 */
const SAY_HI_AFTER = { walked: 900, sat: 4200 } as const;

/**
 * Whether he's sitting (his hint shows only then), how long the hint waits
 * once he is, and how many times he has sat down: each time is a fresh hint,
 * so it draws itself again when he comes back from a walk.
 */
type Seat = { sitting: boolean; after: number; times: number };

/** The season is read once per page; nothing to subscribe to. */
const subscribeNever = () => () => {};

function prefersStill(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function walkedOn(day: string): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === day;
  } catch {
    // storage blocked: sit him down rather than walk him on every visit
    return true;
  }
}

function rememberWalk(day: string) {
  try {
    localStorage.setItem(SEEN_KEY, day);
  } catch {
    // storage blocked: he may walk on again next visit, which is harmless
  }
}

/**
 * The size of one dot: a whole number of device pixels, about 2 CSS px, so
 * the art stays crisp at any density (2px at 1×, 2× and 3×).
 */
function dotSize(): string {
  const dpr = window.devicePixelRatio || 1;
  return `${Math.max(1, Math.round(2 * dpr)) / dpr}px`;
}

/**
 * Where he looks for a pointer `dx`, `dy` CSS px from his eyes: nowhere in
 * particular (null) when it's far, otherwise toward it.
 */
function lookToward(dx: number, dy: number): Look | null {
  if (Math.hypot(dx, dy) > LOOK_RADIUS) return null;
  if (Math.abs(dx) <= LOOK_AHEAD_X) return "ahead";
  const up = dy < -LOOK_UP_Y && -dy > Math.abs(dx) / 2;
  if (dx < 0) return up ? "up-left" : "left";
  return up ? "up-right" : "right";
}

export type ResidentArtProps = {
  strip: Strip;
  className?: string;
};

/** A strip's frames side by side, one path per kind of dot. Skin and eyes swap ink and paper with the theme. */
function ResidentArt({ strip, className }: ResidentArtProps) {
  return (
    <svg
      viewBox={`0 0 ${strip.width} ${strip.height}`}
      shapeRendering="crispEdges"
      className={cn("resident-art", className)}
    >
      <path d={strip.paths.paper} className="fill-background" />
      <path d={strip.paths.skin} className="fill-background dark:fill-current" />
      <path d={strip.paths.ink} className="fill-current" />
      <path d={strip.paths.eye} className="fill-current dark:fill-background" />
      <path d={strip.paths.line} className="fill-current dark:fill-none" />
    </svg>
  );
}

export type ResidentStripProps = {
  strip: Strip;
  /** The utility that shows this strip and moves through its frames. */
  className: string;
};

/** A window one frame wide onto a strip; CSS slides the strip to show the frame it wants. */
function ResidentStrip({ strip, className }: ResidentStripProps) {
  return (
    <div className={cn("resident-strip", className)}>
      <ResidentArt strip={strip} />
    </div>
  );
}

export type ResidentBubbleProps = {
  /** What he's saying; kept while the bubble fades out. */
  line: string | null;
  open: boolean;
};

/**
 * His speech bubble, in his own 1-bit style: a paper box with a one-dot
 * outline and clipped corners, and a stepped tail down to his cap. It's
 * anchored by the tail, so a longer line grows it leftward, into the page.
 */
function ResidentBubble({ line, open }: ResidentBubbleProps) {
  return (
    <div className="resident-bubble" data-open={open ? "" : undefined}>
      <p className="resident-bubble-box font-pixel text-base leading-none whitespace-nowrap">{line}</p>
      <svg viewBox="0 0 4 4" shapeRendering="crispEdges" className="resident-bubble-tail">
        <path d="M0 0h3v1h-3zM1 1h2v1h-2zM2 2h1v1h-1z" className="fill-background" />
        <path d="M3 0h1v4h-1zM0 1h1v1h-1zM1 2h1v1h-1zM2 3h1v1h-1z" className="fill-current" />
      </svg>
    </div>
  );
}

export type PixelResidentProps = {
  className?: string;
};

/**
 * A small pixel man in a pheran and a karakul cap who lives on the first
 * rule under the profile. Once a Kashmir day, when the rule scrolls into
 * view, he walks in from the right, turns to the page and sits on the
 * rule's edge; later the same day he's already sitting there. Seated, he
 * blinks, glances about and swings his legs now and then, and through the
 * winter he keeps a kangri in his lap.
 *
 * He notices you: a mouse near him turns his eyes toward it, and a click
 * makes him wave and say something, a greeting first, then a line about
 * Kashmir as it is right now. Poke him five times in a row and he gets up,
 * walks off, and comes back a few seconds later. Whenever he's sitting, a
 * floating hint on his left says `// say hi`; it fades while he's away.
 *
 * Mount it as the last child of a positioned header whose bottom edge is the
 * rule. Decorative: hidden from assistive tech, and only his own box takes
 * the pointer, never the width of the page; absolutely placed, so it shifts
 * nothing. The motion is all CSS (the RESIDENT block in globals.css); this
 * only sets the dot size and state attributes on the root: `data-resident`
 * (enter, seated, leave), `data-look`, `data-wave` and `data-press`.
 *
 * Preview the walk-on with `?resident=replay`, a season with
 * `?season=spring`.
 */
export function PixelResident({ className }: PixelResidentProps) {
  const season = useSyncExternalStore(subscribeNever, currentSeason, () => null);
  const rootRef = useRef<HTMLDivElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);
  const eyesRef = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [seat, setSeat] = useState<Seat>({ sitting: false, after: SAY_HI_AFTER.sat, times: 0 });

  /** Clicks since he last sat down (the first gets the greeting), and when the recent ones were. */
  const clicksRef = useRef(0);
  const pokesRef = useRef<number[]>([]);
  const timersRef = useRef({ wave: 0, bubble: 0 });

  // Keep each dot on whole device pixels, through zoom and moves between screens.
  useEffect(() => {
    const root = rootRef.current;
    if (!season || !root) return;
    let media: MediaQueryList | null = null;
    const fit = () => {
      root.style.setProperty("--dot", dotSize());
      media?.removeEventListener("change", fit);
      media = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      media.addEventListener("change", fit);
    };
    fit();
    return () => media?.removeEventListener("change", fit);
  }, [season]);

  // Notice when he sits down, however he got there, and when he gets up to
  // go, for his hint. This must be set up before the walk-on effect below,
  // which can seat him at once.
  useEffect(() => {
    const root = rootRef.current;
    if (!season || !root) return;
    const observer = new MutationObserver((records) => {
      const sitting = root.dataset.resident === "seated";
      const walked = records.some((record) => record.oldValue === "enter");
      setSeat((prev) => {
        if (sitting === prev.sitting) return prev;
        if (!sitting) return { ...prev, sitting };
        return { sitting, after: walked ? SAY_HI_AFTER.walked : SAY_HI_AFTER.sat, times: prev.times + 1 };
      });
    });
    observer.observe(root, { attributeFilter: ["data-resident"], attributeOldValue: true });
    return () => observer.disconnect();
  }, [season]);

  // Walk on (first visit of Kashmir's day, once the rule is in view) or sit.
  useEffect(() => {
    const root = rootRef.current;
    const spot = spotRef.current;
    if (!season || !root || !spot) return;

    const day = kashmirDayKey();
    const replay = new URLSearchParams(window.location.search).get("resident") === "replay";
    if (prefersStill() || (!replay && walkedOn(day))) {
      root.dataset.resident = "seated";
      rememberWalk(day);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.intersectionRatio >= IN_VIEW.ratio)) return;
        observer.disconnect();
        root.dataset.resident = "enter";
        rememberWalk(day);
      },
      { threshold: IN_VIEW.ratio, rootMargin: IN_VIEW.margin },
    );
    observer.observe(spot);
    return () => observer.disconnect();
  }, [season]);

  // The choreography's ends: sat down (seated), or walked off (back in a while).
  useEffect(() => {
    const root = rootRef.current;
    if (!season || !root) return;
    let back = 0;
    const onEnd = (event: AnimationEvent) => {
      if (event.animationName === "resident-sit") {
        root.dataset.resident = "seated";
      } else if (event.animationName === "resident-depart") {
        window.clearTimeout(back);
        back = window.setTimeout(() => {
          clicksRef.current = 0;
          root.dataset.resident = "enter";
        }, AWAY_MS);
      }
    };
    root.addEventListener("animationend", onEnd);
    root.addEventListener("animationcancel", onEnd);
    return () => {
      root.removeEventListener("animationend", onEnd);
      root.removeEventListener("animationcancel", onEnd);
      window.clearTimeout(back);
    };
  }, [season]);

  // His eyes follow a mouse that comes near, while he's on screen.
  useEffect(() => {
    const root = rootRef.current;
    const eyes = eyesRef.current;
    if (!season || !root || !eyes || prefersStill()) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");

    let inView = false;
    let frame = 0;
    let pointer: { x: number; y: number } | null = null;

    const settle = (look: Look | null) => {
      if (look) {
        if (root.dataset.look !== look) root.dataset.look = look;
      } else if (root.dataset.look) {
        delete root.dataset.look;
      }
    };
    const update = () => {
      frame = 0;
      if (!pointer || !inView || !fine.matches) return settle(null);
      const box = eyes.getBoundingClientRect();
      const dot = box.width / FRAME.w;
      const dx = pointer.x - (box.left + SEATED_EYES.x * dot);
      const dy = pointer.y - (box.top + SEATED_EYES.y * dot);
      settle(lookToward(dx, dy));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointer = { x: event.clientX, y: event.clientY };
      if (inView) schedule();
    };
    const onLeave = () => {
      pointer = null;
      schedule();
    };

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    });
    observer.observe(eyes);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      observer.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
      delete root.dataset.look;
    };
  }, [season]);

  // Nothing left running once he's gone.
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      window.clearTimeout(timers.wave);
      window.clearTimeout(timers.bubble);
    };
  }, []);

  if (!season) return null;
  const body = KANGRI_SEASONS.has(season) ? KANGRI_STRIPS.body : RESIDENT_STRIPS.body;

  const press = (down: boolean) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!event.isPrimary) return;
    const root = rootRef.current;
    if (!root) return;
    if (down) root.dataset.press = "";
    else delete root.dataset.press;
  };

  const onClick = () => {
    haptic();
    const root = rootRef.current;
    if (!root || root.dataset.resident !== "seated") return;

    const count = clicksRef.current++;

    // Poked too often: he gets up and goes, and greets you again when he's back.
    const now = performance.now();
    const pokes = [...pokesRef.current.filter((at) => now - at < FED_UP.withinMs), now];
    pokesRef.current = pokes;
    const still = prefersStill();
    if (pokes.length >= FED_UP.clicks && !still) {
      pokesRef.current = [];
      window.clearTimeout(timersRef.current.wave);
      window.clearTimeout(timersRef.current.bubble);
      delete root.dataset.wave;
      delete root.dataset.press;
      setOpen(false);
      root.dataset.resident = "leave";
      return;
    }

    const lines = residentLines(season);
    setLine(count === 0 ? RESIDENT_GREETING : lines[(count - 1) % lines.length]);
    setOpen(true);
    window.clearTimeout(timersRef.current.bubble);
    timersRef.current.bubble = window.setTimeout(() => setOpen(false), BUBBLE_MS);

    if (still) return;
    root.dataset.wave = "";
    window.clearTimeout(timersRef.current.wave);
    timersRef.current.wave = window.setTimeout(() => delete root.dataset.wave, WAVE_MS);
  };

  return (
    <div
      ref={rootRef}
      aria-hidden
      className={cn(
        "resident pointer-events-none absolute inset-x-0 top-0 -bottom-(--below) z-10 overflow-x-clip select-none",
        className,
      )}
    >
      {/* His box is the whole header plus what hangs below its rule. It clips
          him at the page's edges as he walks on and off, and Safari clips an
          overflow-x box on both axes, so all of him has to fit inside it. */}
      <div className="absolute inset-x-0 bottom-(--below) mx-auto max-w-2xl px-5 sm:px-6">
        {/* Right-aligned to the column's text edge. */}
        <div ref={spotRef} className="absolute right-5 bottom-0 sm:right-6">
          <div className="resident-mover relative text-primary">
            <ResidentStrip strip={RESIDENT_STRIPS.walk} className="resident-walking" />
            <ResidentStrip strip={RESIDENT_STRIPS.away} className="resident-leaving" />
            <ResidentStrip strip={RESIDENT_STRIPS.act} className="resident-acting" />
            <div className="resident-seat">
              <ResidentStrip strip={body} className="resident-body" />
              <ResidentStrip strip={RESIDENT_STRIPS.legs} className="resident-legs" />
              {KANGRI_SEASONS.has(season) && <ResidentStrip strip={KANGRI_STRIPS.heat} className="resident-heat" />}
              {/* Eyes and lids move through the looks together, so he blinks wherever he's looking. */}
              <div ref={eyesRef} className="resident-strip resident-eyes">
                <div className="resident-look">
                  <ResidentArt strip={RESIDENT_STRIPS.eyes} />
                  <ResidentArt strip={RESIDENT_STRIPS.lids} className="resident-lids" />
                </div>
              </div>
            </div>
            <ResidentBubble line={line} open={open} />
            <button
              type="button"
              tabIndex={-1}
              {...sound("tap")}
              onClick={onClick}
              onPointerDown={press(true)}
              onPointerUp={press(false)}
              onPointerCancel={press(false)}
              onPointerLeave={press(false)}
              className="resident-hit cursor-pointer"
            />
          </div>
          {/* Just left of him on the rule, pointing over at him, so it never meets his bubble. */}
          <FloatingHint
            key={seat.times}
            label="say hi"
            arrow={SAY_HI_ARROW}
            ready={seat.sitting}
            delay={seat.after}
            className="right-[calc(100%_+_2px)] bottom-5 items-end gap-1"
          />
        </div>
      </div>
    </div>
  );
}

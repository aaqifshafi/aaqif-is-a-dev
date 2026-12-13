import type { Transition, Variants } from "motion/react";

/**
 * Single source of motion values for the whole site. Mirrors the CSS easing
 * tokens in globals.css (DESIGN.md §7) so JS-driven and CSS-driven motion share
 * the same feel. Animate transform / opacity / filter only.
 */

/** Easing curves (cubic-bezier control points), matching the CSS `--ease-*` tokens. */
export const easeSnappy = [0.23, 1, 0.32, 1] as const;
export const easeFluid = [0.77, 0, 0.175, 1] as const;
export const easeDrawer = [0.32, 0.72, 0, 1] as const;

/** Duration scale, in seconds. */
export const duration = {
  fast: 0.18,
  base: 0.32,
  slow: 0.6,
  reveal: 0.7,
} as const;

/** The default entrance transition (used by Reveal and friends). */
export const revealTransition: Transition = {
  duration: duration.reveal,
  ease: easeSnappy,
};

/** Entrance: rise + fade + de-blur. States only — consumers supply the transition. */
export const fadeRise: Variants = {
  hidden: { opacity: 0, y: 8, filter: "blur(6px)" },
  shown: { opacity: 1, y: 0, filter: "blur(0px)" },
};

/**
 * Coordinated delays (ms) for the opening "boot sequence" so the above-the-fold
 * cascade reads as one orchestrated entrance instead of scattered magic numbers:
 * profile photo → control dock → status line → bio → contact row.
 */
export const bootDelay = {
  profile: 60,
  dock: 110,
  manifest: 150,
  social: 240,
  reading: 330,
  heroName: 140,
  heroTagline: 260,
} as const;

/**
 * Counts that roll into place like an odometer the first time they scroll
 * into view (`RollingNumber`). Every digit column runs the same strong
 * ease-out for the same time, the ones first and each column to its left a
 * beat later (`stagger`). On the way, the ones pass through `turns` extra full
 * laps and each column to their left one lap fewer, so the low digits blur
 * past while the high ones barely move. For WAAPI (`element.animate`): times
 * in ms, the curve as a CSS easing.
 */
export const odometer = {
  duration: 1100,
  stagger: 45,
  turns: 2,
  easing: `cubic-bezier(${easeSnappy.join(", ")})`,
} as const;

/** A container whose children animate in on a stagger (pair with `staggerItem`). */
export const staggerContainer = (stagger = 0.06, delayChildren = 0): Variants => ({
  hidden: {},
  shown: {
    transition: { staggerChildren: stagger, delayChildren },
  },
});

/** A single staggered child (inherits the container's run, no per-item delay). */
export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 6, filter: "blur(4px)" },
  shown: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: duration.base, ease: easeSnappy },
  },
};

/**
 * List ↔ grid morphs (Work, Certifications): items, the container's height
 * and the toggle all share this one timing, so the change reads as one move.
 * The iOS drawer curve: quick to leave, long soft landing.
 */
export const morph = {
  duration: 0.45,
  ease: easeDrawer,
} as const;

/** The same curve as `morph`, for CSS and WAAPI (`element.animate`). */
export const morphCss = {
  duration: morph.duration * 1000,
  easing: `cubic-bezier(${easeDrawer.join(", ")})`,
} as const;

/**
 * The floating hover preview (list views). It trails the pointer on a soft,
 * critically damped spring (about a third of a second behind), so it drifts
 * after the cursor instead of sticking to it. It waits a beat before opening,
 * so sweeping across the list doesn't flash it, then opens from the side
 * nearest the pointer; it closes at once and a little faster. Moving between
 * rows crossfades the content (`swap`, ms) without reopening.
 */
export const preview = {
  follow: { stiffness: 150, damping: 24, mass: 1 },
  open: { duration: 0.34, ease: easeSnappy, delay: 0.14 },
  close: { duration: 0.18, ease: easeSnappy },
  swap: 280,
} as const;

/**
 * The hero name's scanline (`ScanlineName`): a 1px rule at the pointer's
 * height, solid ink above it and the hatched drafting copy below. It trails
 * the pointer a touch (about a tenth of a second) on a critically damped
 * spring, tighter than the preview's: a ruler that overshot the pointer would
 * read as wobble. It fades in where the pointer enters; on leave it fades out
 * while it springs down to `rest` (a fraction of the name's height below its
 * top), so the ink wipes back down over the whole name.
 */
export const scanline = {
  follow: { stiffness: 400, damping: 40, mass: 1 },
  show: { duration: duration.fast, ease: easeSnappy },
  hide: { duration: duration.base, ease: easeFluid },
  rest: 1.4,
} as const;

/**
 * The control dock's island (a status like "Email copied" replacing the
 * buttons). The capsule's width springs, with a little life, to fit the
 * message; the outgoing layer blurs away at once and fast, the incoming one
 * arrives a beat later so the swap reads as one object. Exits are faster
 * than entrances and never wait.
 */
export const island = {
  width: { type: "spring", duration: 0.4, bounce: 0.15 },
  out: { duration: 0.15, ease: easeSnappy },
  in: { duration: 0.2, ease: easeSnappy, delay: 0.06 },
  /**
   * A status replacing a status. It doesn't wait: the old message is already
   * blurring out, so the two crossfade instead of leaving the capsule empty
   * for a frame or three.
   */
  swap: { duration: 0.2, ease: easeSnappy },
  hidden: { opacity: 0, filter: "blur(4px)", transform: "scale(0.96)" },
  shown: { opacity: 1, filter: "blur(0px)", transform: "scale(1)" },
  /**
   * Reduced motion: the same crossfade without the scale. Motion's
   * `reducedMotion="user"` only skips named transforms (`scale`, `y`), never a
   * `transform` string, so the still variant is chosen by hand.
   */
  hiddenStill: { opacity: 0, filter: "blur(4px)" },
} as const;

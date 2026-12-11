# Animation plans

Written by `improve-animations` against the craft-mode prototypes on `proto/standout-ideas` (dock island, Shift slow motion, inspect mode). Each plan is self-contained.

**Update 2026-12-11:** Shift slow motion and inspect mode were removed from the site (the user decided they didn't make sense for visitors). Plan 001 and the slow-motion notes below are history only; the dock island stays.

| # | Plan | Severity | Status |
| --- | --- | --- | --- |
| 001 | [Inspect mode: no layout animation on hover, no per-frame re-renders, draw in once](001-inspect-mode-motion.md) | HIGH | RETIRED (inspect mode removed) |
| 002 | [Dock island: exits faster than entrances, accelerated transforms, press feedback, shared timings](002-dock-island-motion.md) | MEDIUM | DONE |

## Execution order

1. **001** first (highest severity).
2. **002** second.

Both append an export to `src/lib/motion.ts` (`inspect`, then `island`); run them in order so the second appends after the first. Otherwise independent.

## Not planned (vetted out or deferred)

- **Island `width` spring** (`dock-island.tsx`): a layout property, but on an absolutely positioned 40px capsule that reflows nothing, and true width keeps the caps round. By design.
- **Island on keyboard shortcuts (M, I, Shift)**: DESIGN.md's "never animate" rule is for ⌘K, a tool used many times a day. These are rare, and the island is their only visible feedback. Kept.
- **Slow motion ramp**: releasing Shift snaps animations back to 1× (as macOS did). Ramping the rate over ~250ms is optional polish; feel-check before adding.
- **Slow motion coverage**: Motion's main-thread animations (springs, `layout`) aren't in `document.getAnimations()` and keep full speed. Plans 001/002 move the prototypes' transforms to WAAPI; the rest of the site is out of scope.

## Review (review-animations) after execution

Two fixes applied on top of 001/002:

- **Reduced motion regression (from the plans themselves).** Motion 12's `reducedMotion="user"` only skips named transforms (`positionalKeys`: `scale`, `scaleY`, `y`…), never a `transform` string. `island.hiddenStill` (no scale) is used under reduced motion in `dock-island.tsx`, and inspect mode's draw-in is skipped (`full = inspectOpens <= 1 && !reduce`).
- **Inspect overlay re-entry.** The overlay had only an `exit`; toggling back on mid-exit could leave it partly faded. It now declares `initial`/`animate` `opacity: 1`, so re-entry restores it.

Verified in the browser: island exit 150ms/no delay, entrance 200ms/+60ms, all on WAAPI; inspect first open draws (450ms), second open fades only (150ms); hover box has no transition and moves via `translate()`; I-I mid-exit returns to opacity 1.

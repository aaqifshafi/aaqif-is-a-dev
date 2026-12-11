# 001 — Inspect mode: stop animating layout on hover, stop re-rendering every frame, draw in once

- **Status**: RETIRED. Inspect mode was removed on 2026-12-11; nothing here applies any more.
- **Commit**: c8833d7 (plus uncommitted prototype on branch `proto/standout-ideas`)
- **Severity**: HIGH
- **Category**: Performance · Purpose & frequency · Interruptibility · Cohesion & tokens
- **Estimated scope**: 3 files (`src/components/inspect-mode.tsx`, `src/lib/motion.ts`, `src/lib/craft-modes.ts`), ~70 lines changed

## Problem

Inspect mode (press `I`, or "Inspect the build" in ⌘K) draws the content column over the page and shows a devtools-style box + token readout for whatever is under the pointer. Five motion problems:

1. **The hover box animates layout properties on every pointer move.** `src/components/inspect-mode.tsx:251`:

   ```tsx
   <div
     className="absolute border border-accent-blue transition-[left,top,width,height] duration-100 ease-snappy"
     style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
   >
   ```

   `left/top/width/height` trigger layout + paint every frame, and this box retargets on every `pointermove` (tens of times a second). It is a high-frequency surface, so the fix is to **delete the transition** (devtools' own inspect box snaps) and position it with `transform`.

2. **React re-renders the whole overlay every animation frame while the pointer moves.** `src/components/inspect-mode.tsx:147-155`:

   ```tsx
   const update = () => {
     raf = 0;
     setCol(column());
     if (!point) return;
     const theme = document.documentElement.className;
     if (tokens.current?.theme !== theme) tokens.current = { theme, map: tokenMap() };
     const el = pick(point.x, point.y);
     setInfo(el ? readout(el, tokens.current.map) : null);
   };
   ```

   `column()` and `readout()` return new objects every call, so both `setCol` and `setInfo` re-render on every frame even when nothing changed (same element, same column). It should only set state when the column geometry or the inspected element (or its rect) actually changed.

3. **Column lines and gutters are keyed by their pixel position, so a resize replays the draw-in.** `src/components/inspect-mode.tsx:201` and `:212`:

   ```tsx
   {[col.left, col.left + col.width - col.gutter].map((left) => (
     <motion.span key={left} … initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
   ))}
   {[col.left, col.left + col.gutter, col.left + col.width - col.gutter, col.left + col.width].map(
     (left, i) => (
       <motion.span key={left} … initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} … />
   ```

   When the window resizes, `left` changes → keys change → every line remounts and draws in again, on every resize frame. Keys must be stable (the index).

4. **The draw-in (450ms) replays in full on every toggle.** It is a rare delight moment the first time; after that the user already knows what's coming. A repeat action skips the buildup: the first activation per page session draws in; later activations appear with a plain 150ms fade.

5. **Motion independent-transform shorthands run on the main thread on this Motion version** (`motion` ^12.40, before the 14.2 acceleration). `src/components/inspect-mode.tsx:218` (`scaleY`) and `:228` (`y: -4`). Use full `transform` strings so Motion hands them to WAAPI (hardware-accelerated, and also visible to the site's Shift slow-motion mode, which only slows `document.getAnimations()`).

Also, the timings are local constants (`inspect-mode.tsx:188-189`, `:198`) while DESIGN.md requires shared values in `src/lib/motion.ts` ("Shared values in `src/lib/motion.ts` … don't invent new values").

## Target

- Hover box: **no transition at all**. Positioned with `transform: translate(Xpx, Ypx)` at `left: 0; top: 0`; `width`/`height` set directly (they snap — no transition on them, so no layout animation).
- State only updates when something changed:
  - `col` updates only if `left`, `width` or `gutter` differ from the current value.
  - `info` updates only if the picked element is a different element, or its rect `x/y/w/h` changed (scroll moves it), or the theme changed.
- Lines/gutters keyed by index (`key={i}`), and their `left` set via `style` (so a resize just moves them).
- First activation per page load: draw-in as today. Later activations: everything appears with a 150ms opacity fade only, no `scaleY` draw, no label rise.
- Transforms as strings: lines `initial={{ transform: "scaleY(0)" }} animate={{ transform: "scaleY(1)" }}`; label `initial={{ opacity: 0, transform: "translateY(-4px)" }} animate={{ opacity: 1, transform: "translateY(0px)" }}`.
- Timings exported from `src/lib/motion.ts` as one `inspect` object:

  ```ts
  /**
   * Inspect mode (I / ⌘K). The column draws in top to bottom the first time it
   * opens in a visit (a rare, one-off moment, so it may take longer than UI
   * motion); later it just fades in. It always leaves at once and faster.
   */
  export const inspect = {
    draw: { duration: 0.45, ease: easeSnappy },
    fade: { duration: 0.3, ease: easeSnappy },
    /** Gap between the outer column edges and the inner gutter lines, s. */
    innerDelay: 0.05,
    /** The width label lands as the lines finish, s. */
    labelDelay: 0.12,
    repeat: { duration: 0.15, ease: easeSnappy },
    exit: { duration: 0.15, ease: easeSnappy },
  } as const;
  ```

## Repo conventions to follow

- Shared motion values live in `src/lib/motion.ts` as named `as const` objects with a doc comment explaining the *why* — imitate `preview` (`src/lib/motion.ts`, the block starting `export const preview = {`).
- Easing tokens: `easeSnappy` from `@/lib/motion` (= `cubic-bezier(0.23, 1, 0.32, 1)`). Do not add new curves.
- Inline `style` is allowed only for dynamic geometry (positions/sizes measured at runtime), never for theming.
- No `any`. Lint must stay clean (`react-hooks/set-state-in-effect` is enforced: never call `setState` directly in an effect body; calling it inside rAF callbacks / event handlers / effect cleanups is fine).

## Steps

1. **`src/lib/motion.ts`**: append the `inspect` export exactly as in Target (after `preview`).
2. **`src/components/inspect-mode.tsx`** imports: replace `import { easeSnappy } from "@/lib/motion";` with `import { inspect as inspectMotion } from "@/lib/motion";` (the component's store value is already called `inspect`). Delete the local `draw` and `fade` constants (lines ~188-189).
3. **Count activations in the store** (`src/lib/craft-modes.ts`), so the component knows whether this is the first time inspect opened in this visit without reading refs during render:
   - Add `inspectOpens: number;` to the `CraftModes` type with the doc comment `/** How many times inspect has been turned on this visit (the first one draws in). */`.
   - Initial `state` and `serverState`: add `inspectOpens: 0`.
   - Replace `setInspect` and `toggleInspect` with:

     ```ts
     export const setInspect = (inspect: boolean) =>
       set(inspect && !state.inspect ? { inspect, inspectOpens: state.inspectOpens + 1 } : { inspect });
     export const toggleInspect = () => setInspect(!state.inspect);
     ```

   - In `InspectMode`, destructure `const { inspect, inspectOpens } = useSyncExternalStore(...)` and compute `const full = inspectOpens <= 1;` in render.
4. **Overlay exit**: `exit={{ opacity: 0, transition: inspectMotion.exit }}`.
5. **Gutters** (the first `.map`): change to `.map((left, i) => <motion.span key={i} … style={{ left, width: col.gutter }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={full ? inspectMotion.fade : inspectMotion.repeat} />)`.
6. **Column edges** (the second `.map`): `key={i}`; when `full`: `initial={{ transform: "scaleY(0)" }} animate={{ transform: "scaleY(1)" }} transition={{ ...inspectMotion.draw, delay: i % 3 === 0 ? 0 : inspectMotion.innerDelay }}`; when not `full`: `initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={inspectMotion.repeat}`. Keep `className="absolute inset-y-0 w-px origin-top bg-accent-blue/50"` and `style={{ left }}`.
7. **Width label**: when `full`: `initial={{ opacity: 0, transform: "translateY(-4px)" }} animate={{ opacity: 1, transform: "translateY(0px)" }} transition={{ ...inspectMotion.fade, delay: inspectMotion.labelDelay }}`; otherwise `initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={inspectMotion.repeat}`.
8. **Only set state on change** — rewrite `update` inside the activation effect:

   ```tsx
   let lastEl: HTMLElement | null = null;
   let lastKey = "";
   const update = () => {
     raf = 0;
     const next = column();
     setCol((prev) =>
       prev && next && prev.left === next.left && prev.width === next.width && prev.gutter === next.gutter
         ? prev
         : next,
     );
     if (!point) return;
     const theme = document.documentElement.className;
     if (tokens.current?.theme !== theme) tokens.current = { theme, map: tokenMap() };
     const el = pick(point.x, point.y);
     if (!el) {
       if (lastEl) setInfo(null);
       lastEl = null;
       lastKey = "";
       return;
     }
     const r = el.getBoundingClientRect();
     const key = `${theme}|${r.left}|${r.top}|${r.width}|${r.height}`;
     if (el === lastEl && key === lastKey) return;
     lastEl = el;
     lastKey = key;
     setInfo(readout(el, tokens.current.map));
   };
   ```

9. **Hover box** (`Box`, the first `<div>`): replace with

   ```tsx
   <div
     className="absolute top-0 left-0 border border-accent-blue"
     style={{ transform: `translate(${rect.x}px, ${rect.y}px)`, width: rect.w, height: rect.h }}
   >
   ```

   (no `transition-*` classes at all). Leave the hatched padding `<span>` and the readout card as they are.

## Boundaries

- Do NOT touch any file other than `src/components/inspect-mode.tsx`, `src/lib/motion.ts` and `src/lib/craft-modes.ts`.
- Do NOT change the readout content, token mapping, keyboard handling (`I` / `Escape`), touch click interception, or markup structure beyond what the steps say.
- Do NOT add dependencies.
- If the code you find doesn't match the excerpts (drift), STOP and report instead of improvising.

## Verification

- **Mechanical**: `bunx tsc --noEmit -p .` → no output. `bunx eslint src/components/inspect-mode.tsx src/lib/motion.ts src/lib/craft-modes.ts` → no errors/warnings.
- **Feel check** (dev server, e.g. `bun dev -p 3100`, open `/`):
  - Press `I`: the column edges draw top to bottom (~450ms), gutters fade, the blue width label lands as the lines finish. Press `I` again to leave (≈150ms fade), then `I` once more: everything just fades in (150ms), no draw.
  - Sweep the pointer across the bio and contact chips: the blue box snaps to each element instantly (no glide, no lag).
  - With inspect on, resize the window: the lines move with the column; they never re-draw from the top.
  - React DevTools Profiler, record while moving the pointer within one element: no `InspectMode` commits after the first.
  - Rendering panel → emulate `prefers-reduced-motion: reduce`, press `I`: lines appear without the draw; opacity fades remain.
- **Done when**: no `transition-[left,top,width,height]` remains in `inspect-mode.tsx`; lines/gutters use `key={i}`; `inspect` is exported from `motion.ts` and used; checks above pass.

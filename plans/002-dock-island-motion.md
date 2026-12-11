# 002 — Dock island: exits faster than entrances, accelerated transforms, press feedback, shared timings

- **Status**: DONE
- **Commit**: c8833d7 (plus uncommitted prototype on branch `proto/standout-ideas`)
- **Severity**: MEDIUM
- **Category**: Interruptibility & timing · Performance · Physicality · Cohesion & tokens
- **Estimated scope**: 2 files (`src/components/dock-island.tsx`, `src/lib/motion.ts`), ~30 lines changed

## Problem

The control dock is a "Dynamic Island": when something announces a status ("Email copied", "Sound off · M", "Slow motion 0.1×", "Inspecting · I") the glass capsule springs to the message's width, the buttons blur out, the message blurs in, and after 1.4s it folds back. Four problems in `src/components/dock-island.tsx`:

1. **The message leaves on its *entrance* timing — delayed and slower.** Lines 24-28 and 98-101:

   ```tsx
   const contentOut = { duration: 0.15, ease: easeSnappy } as const;
   const contentIn = { duration: 0.2, ease: easeSnappy, delay: 0.06 } as const;
   …
   <motion.button
     key={status.id}
     …
     initial={hidden}
     animate={shown}
     exit={hidden}
     transition={contentIn}
   >
   ```

   `exit` inherits `transition={contentIn}`: the outgoing message waits 60ms, then takes 200ms. DESIGN.md requires "exits faster than enters". Visible symptoms: on fold-back the old message lingers over the returning buttons; when a second status replaces the first (copy twice quickly, or M then M), the old and new messages double-expose for ~260ms. The exit must start at once and run 150ms.

2. **Motion `scale` shorthand runs on the main thread on this Motion version** (`motion` ^12.40, before 14.2). Lines 68-69:

   ```tsx
   const hidden = { opacity: 0, filter: "blur(4px)", scale: 0.96 };
   const shown = { opacity: 1, filter: "blur(0px)", scale: 1 };
   ```

   Use a full `transform` string so the whole content swap (opacity + filter + transform) is handed to WAAPI.

3. **The message is a button with no press feedback.** Tapping a status dismisses it (line 95 `onClick={dismissStatus}`), but nothing confirms the press. Every pressable element in this repo gets `active:scale-[0.97]` (DESIGN.md: "press feedback `active:scale-[0.97]`").

4. **Timings are local constants** (lines 24-28) while DESIGN.md requires shared values in `src/lib/motion.ts`.

By design — do NOT change: the capsule animates `width` (line 76) on a spring. It is an absolutely positioned 40px-tall element, so its width change reflows nothing else, and a true width (not `scaleX`) is what keeps the rounded caps round during the morph. Keep it.

## Target

- In `src/lib/motion.ts`, a shared `island` export:

  ```ts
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
    hidden: { opacity: 0, filter: "blur(4px)", transform: "scale(0.96)" },
    shown: { opacity: 1, filter: "blur(0px)", transform: "scale(1)" },
  } as const;
  ```

- The message: `initial={island.hidden} animate={{ ...island.shown, transition: island.in }} exit={{ ...island.hidden, transition: island.out }}` (no shared `transition` prop).
- Controls layer: `animate={status ? island.hidden : island.shown}` and `transition={status ? island.out : island.in}` (unchanged behavior, shared values).
- Capsule: `transition={reduce ? { duration: 0 } : island.width}`.
- Press feedback on the message's inner label `<span>`: add `transition-[scale] duration-150 ease-snappy active:scale-[0.97]` (Tailwind v4 `scale-*` uses the `scale` property, so it never fights Motion's `transform` on the parent button).

## Repo conventions to follow

- Shared values: `src/lib/motion.ts`, named `as const` objects with a *why* doc comment — imitate `preview` in that file.
- Press feedback exemplar: `src/components/copy-email.tsx` — `transition-[color,border-color,scale,translate] duration-150 ease-snappy … active:scale-[0.97]`.
- `easeSnappy` = `cubic-bezier(0.23, 1, 0.32, 1)`; no new curves.

## Steps

1. **`src/lib/motion.ts`**: append the `island` export exactly as in Target. (If plan 001 already appended `inspect`, add `island` after it.)
2. **`src/components/dock-island.tsx`**:
   - Import: `import { island } from "@/lib/motion";` replacing `import { easeSnappy } from "@/lib/motion";`.
   - Delete the local `widthSpring`, `contentOut`, `contentIn` constants and their comments (lines 24-28), and the local `hidden` / `shown` constants (lines 68-69).
   - Capsule `motion.div`: `transition={reduce ? { duration: 0 } : island.width}`.
   - Controls `motion.div`: `animate={status ? island.hidden : island.shown}` and `transition={status ? island.out : island.in}`.
   - Message `motion.button`: remove `transition={contentIn}`; set `initial={island.hidden}`, `animate={{ ...island.shown, transition: island.in }}`, `exit={{ ...island.hidden, transition: island.out }}`.
   - Message label `<span ref={labelRef} …>`: append `transition-[scale] duration-150 ease-snappy active:scale-[0.97]` to its `className`.
3. Update the component's doc comment if it mentions timings that changed (it doesn't need new numbers; keep it describing behavior).

## Boundaries

- Do NOT touch any file other than `src/components/dock-island.tsx` and `src/lib/motion.ts`.
- Do NOT change the width animation's mechanism (measured `width` on a spring), the status store, the 1.4s hold, focus/dismiss behavior, `role="status"` live region, or markup structure.
- Do NOT add dependencies.
- If the code you find doesn't match the excerpts (drift), STOP and report instead of improvising.

## Verification

- **Mechanical**: `bunx tsc --noEmit -p .` → no output. `bunx eslint src/components/dock-island.tsx src/lib/motion.ts` → clean.
- **Feel check** (dev server, open `/`):
  - Click the sound button: the capsule springs to "Sound off · M", then folds back after ~1.4s. On fold-back the message is gone almost at once and the buttons arrive a beat later — never both visible at full strength.
  - Press `M` three times quickly: each new message replaces the last with no double-exposed text.
  - Press and hold on a showing status: the label dips to 97%; release dismisses it.
  - DevTools → Animations panel at 10%: the message's exit starts on the frame the status clears (no 60ms wait) and lasts 150ms; its entrance starts 60ms later and lasts 200ms.
  - Rendering → `prefers-reduced-motion: reduce`: the capsule width snaps; opacity/blur crossfade remains; no scale movement.
- **Done when**: no local timing constants remain in `dock-island.tsx`; `exit` carries its own `island.out` transition; `island` is exported from `motion.ts`; checks pass.

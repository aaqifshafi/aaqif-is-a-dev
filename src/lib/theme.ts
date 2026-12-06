/** A point in viewport px, e.g. the centre of the control that was clicked. */
export type RevealOrigin = { x: number; y: number };

/** The reveal's final size as a multiple of its reach, sized so it sweeps at the same pace from anywhere. */
const REVEAL_SPAN = 3.4;

/**
 * Wraps a next-themes setTheme call with the View Transitions API so the
 * circle-blur reveal in globals.css fires on every theme change. The new
 * theme grows from `origin` (the moon, the dock's button) or, without one,
 * from the middle of the screen. Falls back to an instant swap where view
 * transitions aren't supported, and under reduced motion.
 */
export function setThemeWithTransition(
  setTheme: (theme: string) => void,
  next: string,
  origin?: RevealOrigin,
) {
  if (
    typeof document === "undefined" ||
    !document.startViewTransition ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    setTheme(next);
    return;
  }
  const { innerWidth: w, innerHeight: h } = window;
  const x = origin?.x ?? w / 2;
  const y = origin?.y ?? h / 2;
  // Far enough to cover the corner furthest from the origin.
  const reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  const root = document.documentElement.style;
  root.setProperty("--reveal-x", `${x}px`);
  root.setProperty("--reveal-y", `${y}px`);
  root.setProperty("--reveal-size", `${reach * REVEAL_SPAN}px`);
  document.startViewTransition(() => setTheme(next));
}

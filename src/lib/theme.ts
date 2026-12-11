/** A point in viewport px, e.g. the centre of the control that was clicked. */
export type RevealOrigin = { x: number; y: number };

export type ThemeName = "light" | "dark";

/** The reveal's final size as a multiple of its reach, sized so it sweeps at the same pace from anywhere. */
const REVEAL_SPAN = 3.4;

/**
 * How far through the reveal (a fraction of its time) the circle has covered
 * the far corner. Its solid part is about 0.34 of the mask's size, so it gets
 * there once the mask is 1 / (0.34 × REVEAL_SPAN) ≈ 0.87 of its final size,
 * which the `ease` curve reaches 57% of the way in. The rest of the growth
 * happens off screen, so the reveal ends here.
 */
const COVERED = 0.6;

type Reveal = {
  transition: ViewTransition;
  /** The growing circle (`::view-transition-new(root)`), once it's running. */
  circle: Animation | null;
  /** Set while the circle shrinks back: the theme to land on once it's gone. */
  back: ThemeName | null;
};

/** The reveal on screen, if any. */
let current: Reveal | null = null;

const other = (theme: ThemeName): ThemeName => (theme === "light" ? "dark" : "light");

/**
 * Wraps a next-themes setTheme call with the View Transitions API so the
 * circle-blur reveal in globals.css fires on every theme change. The new
 * theme grows from `origin` (the moon, the dock's button) or, without one,
 * from the middle of the screen. Falls back to an instant swap where view
 * transitions aren't supported, and under reduced motion.
 *
 * Interruptible: toggling again while the circle is still growing turns it
 * around, and it shrinks back from where it is (toggle again and it grows
 * again). The old theme is a still snapshot the browser took when the reveal
 * began, so the page can't switch back underneath it: the theme flips back
 * the moment the circle has closed, which takes no longer than it had grown.
 *
 * Returns the theme the page is heading for, for the toggle's sound.
 */
export function setThemeWithTransition(
  setTheme: (theme: string) => void,
  next: ThemeName,
  origin?: RevealOrigin,
): ThemeName {
  if (current) return turnAround(current, next);

  if (
    typeof document === "undefined" ||
    !document.startViewTransition ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    setTheme(next);
    return next;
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

  // Scopes the circular reveal in globals.css to theme changes, so route view
  // transitions (the work card ↔ case study morph) keep their own motion.
  const html = document.documentElement;
  html.classList.add("theme-reveal");
  const transition = document.startViewTransition(() => setTheme(next));
  const reveal: Reveal = { transition, circle: null, back: null };
  current = reveal;
  const stopForwarding = forwardClicks(reveal);

  transition.ready
    .then(() => {
      const circle = document
        .getAnimations()
        .find((a) => a instanceof CSSAnimation && a.animationName === "theme-reveal");
      if (!circle) return;
      reveal.circle = circle;
      // Shrunk all the way back: the old theme is the live one again, in the
      // same frame the snapshot goes away.
      circle.addEventListener("finish", () => {
        if (!reveal.back) return;
        applyNow(reveal.back, setTheme);
        // Nothing left to show (the page now matches the snapshot), so the
        // next toggle starts a fresh reveal rather than reversing this one.
        if (current === reveal) current = null;
        reveal.transition.skipTransition();
      });
      // Toggled back before the circle had started.
      if (reveal.back) circle.reverse();
      endOnceCovered(reveal);
    })
    .catch(() => {});

  transition.finished.finally(() => {
    if (current === reveal) current = null;
    // A newer reveal may already be running (and own the class).
    if (!current) html.classList.remove("theme-reveal");
    stopForwarding();
  });
  return next;
}

/** Reverse the circle; returns the theme it's now heading for. */
function turnAround(reveal: Reveal, next: ThemeName): ThemeName {
  // The page already shows the theme being revealed, so `next` is the one
  // it came from.
  const landing = reveal.back ? other(reveal.back) : next;
  reveal.back = reveal.back ? null : next;
  reveal.circle?.reverse();
  return landing;
}

/** Once the circle covers the screen, end the reveal: it gives the page back. */
function endOnceCovered(reveal: Reveal) {
  const tick = () => {
    if (current !== reveal) return;
    const { circle } = reveal;
    const progress = circle?.effect?.getComputedTiming().progress ?? 0;
    if (circle && !reveal.back && circle.playbackRate > 0 && progress >= COVERED) {
      reveal.transition.skipTransition();
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Switch the theme this frame (next-themes applies the class a render later). */
function applyNow(theme: ThemeName, setTheme: (theme: string) => void) {
  const root = document.documentElement;
  root.classList.remove(other(theme));
  root.classList.add(theme);
  root.style.colorScheme = theme;
  setTheme(theme);
}

/** A theme control (`data-theme-toggle`) under a point in viewport px. */
function toggleAt(x: number, y: number) {
  return [...document.querySelectorAll<HTMLElement>("[data-theme-toggle]")].find((el) => {
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  });
}

/**
 * While a view transition runs, the browser sends every click to <html>, so
 * a click during the reveal would be lost. Pressing a theme control turns the
 * reveal around; pressing anything else ends the reveal at once and the click
 * is delivered to what's under the pointer.
 */
function forwardClicks(reveal: Reveal) {
  let press: RevealOrigin | null = null;
  let done = false;

  const remove = () => {
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("click", onClick, true);
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.target !== document.documentElement || current !== reveal) return;
    press = { x: event.clientX, y: event.clientY };
    if (!toggleAt(press.x, press.y)) reveal.transition.skipTransition();
  };
  const onClick = (event: MouseEvent) => {
    if (event.target !== document.documentElement || !press) return;
    event.stopPropagation();
    const { x, y } = press;
    press = null;
    const toggle = toggleAt(x, y);
    const deliver = () => {
      const target = toggle ?? document.elementFromPoint(x, y);
      target?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, view: window, detail: 1, clientX: x, clientY: y }),
      );
    };
    if (toggle || current !== reveal) deliver();
    else reveal.transition.finished.finally(() => requestAnimationFrame(deliver));
    if (done) remove();
  };

  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("click", onClick, true);
  // After the reveal, wait for a press that's already down to finish its click.
  return () => {
    done = true;
    if (!press) remove();
    else window.setTimeout(remove, 1000);
  };
}

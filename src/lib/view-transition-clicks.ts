/** `document.activeViewTransition` (Chrome 142+); not in TypeScript's DOM types yet. */
type WithActiveTransition = Document & { activeViewTransition?: ViewTransition | null };

/**
 * Keeps the page responsive while a route view transition plays (a work card
 * morphing into its case study and back, 450ms).
 *
 * React won't start the next navigation until the running transition ends, so
 * a press anywhere ends it at once: the page underneath is already the new
 * one, and a link pressed mid-morph goes now instead of after it. A press on
 * a morphing element itself lands on <html> (the browser's snapshot is on
 * top), so that click is delivered to whatever is under the pointer once the
 * snapshot is gone.
 *
 * The theme reveal handles its own presses (`forwardClicks` in theme.ts: a
 * theme control turns the circle around), so this leaves it alone. Where the
 * browser doesn't say which transition is running, nothing changes.
 *
 * Returns a cleanup that removes the listeners.
 */
export function bindViewTransitionClicks() {
  let press: { x: number; y: number; transition: ViewTransition } | null = null;

  const onPointerDown = (event: PointerEvent) => {
    const root = document.documentElement;
    const transition = (document as WithActiveTransition).activeViewTransition;
    if (!transition || root.classList.contains("theme-reveal")) return;
    transition.skipTransition();
    if (event.target === root) press = { x: event.clientX, y: event.clientY, transition };
  };

  const onClick = (event: MouseEvent) => {
    if (event.target !== document.documentElement || !press) return;
    event.stopPropagation();
    const { x, y, transition } = press;
    press = null;
    const deliver = () =>
      document.elementFromPoint(x, y)?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, view: window, detail: 1, clientX: x, clientY: y }),
      );
    // The skip lands asynchronously; hit tests reach the page once it has.
    void transition.finished.finally(() => requestAnimationFrame(deliver));
  };

  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("click", onClick, true);
  return () => {
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("click", onClick, true);
  };
}

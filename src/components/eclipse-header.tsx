"use client";

import { useEffect, useRef } from "react";

import { createEclipse, type EclipseTheme } from "@/lib/eclipse";
import { duration, easeSnappy } from "@/lib/motion";

export type EclipseHeaderProps = Record<string, never>;

const currentTheme = (): EclipseTheme =>
  document.documentElement.classList.contains("dark") ? "dark" : "light";

/**
 * What opens every page: an eclipse seen through fluted glass, whose ribs line
 * up with the content column. It has no bottom edge. The canvas runs on behind
 * the profile, melting into the page, and two of its ribs become the grid rails. In the dark theme the moon covers the
 * sun; switching to light slides it away and the ring opens into a spectrum
 * whose light travels slowly round. On a mouse the ring leans toward the pointer. It lives in the layout, so moving between pages never restarts it.
 *
 * Decorative, so hidden from assistive tech. Reduced motion gets the same
 * picture, still, changed at once with the theme.
 */
export function EclipseHeader() {
  const band = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = band.current;
    const col = column.current;
    if (!host || !col) return;

    // Made here rather than in JSX: a canvas whose context has been released
    // can't get another, and effects run twice in development.
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-x-0 top-0 h-[145%] w-full";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const eclipse = createEclipse(canvas, { theme: currentTheme(), still: () => reduced.matches });
    if (!eclipse) return;
    host.prepend(canvas);
    // Fades up instead of popping in once the script is ready. Not a CSS
    // transition: next-themes turns those off for the page's first moments.
    canvas.animate({ opacity: [0, 1] }, { duration: duration.reveal * 1000, easing: `cubic-bezier(${easeSnappy.join(", ")})` });

    const measure = () => {
      const width = host.clientWidth;
      const box = host.getBoundingClientRect();
      const inner = col.getBoundingClientRect();
      eclipse.layout({
        width,
        height: canvas.clientHeight,
        band: host.clientHeight,
        columnLeft: inner.left - box.left,
        columnWidth: inner.width,
        dpr: Math.min(window.devicePixelRatio || 1, width < 768 ? 3 : 2),
      });
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(host);

    const sight = new IntersectionObserver(([entry]) => eclipse.visible(entry.isIntersecting));
    sight.observe(canvas);

    // The theme is a class on <html>. While the circular reveal runs, a second
    // change means it was turned back: the page must match the snapshot it
    // returns to, so the moon is put back at once instead of sliding.
    let shown = currentTheme();
    let revealed = false;
    const classes = new MutationObserver(() => {
      const revealing = document.documentElement.classList.contains("theme-reveal");
      const next = currentTheme();
      if (next !== shown) {
        shown = next;
        eclipse.theme(next, reduced.matches || (revealing && revealed));
        revealed = revealing;
      } else if (!revealing) {
        revealed = false;
      }
    });
    classes.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !fine.matches || reduced.matches) return;
      const box = host.getBoundingClientRect();
      if (box.bottom < 0) return;
      eclipse.point({ x: event.clientX - box.left, y: event.clientY - box.top });
    };
    const onLeave = () => eclipse.point(null);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      classes.disconnect();
      sight.disconnect();
      resize.disconnect();
      eclipse.destroy();
      canvas.remove();
    };
  }, []);

  return (
    <div
      ref={band}
      aria-hidden
      className="pointer-events-none relative -z-10 h-(--page-top) w-full shrink-0"
    >
      <div ref={column} className="mx-auto h-full w-full max-w-2xl" />
    </div>
  );
}

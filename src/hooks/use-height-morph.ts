"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useRef } from "react";

import { morphCss } from "@/lib/motion";

/**
 * Animates an element's height when `key` changes, so the content below a
 * re-laid-out collection glides to its new place instead of jumping.
 *
 * The last settled height is tracked with a ResizeObserver; after the change
 * commits, the element runs from that height to its new natural one on the
 * shared morph curve, then lets go (`fill: none`), so it's `auto` again.
 * Interrupting mid-flight starts from wherever the height currently is.
 *
 * Height is a layout property, but it's one short, user-triggered morph on a
 * quiet page, and it's the only way to carry the page below along with it.
 */
export function useHeightMorph<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);
  const settled = useRef(0);
  const running = useRef<Animation | null>(null);
  const first = useRef(true);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    settled.current = el.offsetHeight;
    const observer = new ResizeObserver(() => {
      if (!running.current) settled.current = el.offsetHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current;
    if (!el) return;
    // Mid-flight, the running animation still holds the current height.
    const from = running.current ? el.offsetHeight : settled.current;
    running.current?.cancel();
    running.current = null;
    const to = el.offsetHeight;
    settled.current = to;
    if (reduce || !from || Math.abs(from - to) < 1) return;

    const animation = el.animate([{ height: `${from}px` }, { height: `${to}px` }], morphCss);
    running.current = animation;
    animation.onfinish = animation.oncancel = () => {
      if (running.current === animation) running.current = null;
      settled.current = el.offsetHeight;
    };
  }, [key, reduce]);

  return ref;
}

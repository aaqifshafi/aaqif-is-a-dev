"use client";

import { useLayoutEffect, useRef } from "react";

import { odometer } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type RollingNumberProps = {
  value: number;
  className?: string;
};

type Glyph =
  | { kind: "separator"; key: string; char: string }
  | {
      kind: "digit";
      key: string;
      digit: string;
      /** The digits its strip passes on the way from 0, one per line. */
      strip: string;
      rows: number;
    };

const DIGITS = "0123456789";

/**
 * A formatted number as columns. Digit columns count from the right (0 is the
 * ones): the ones pass through `odometer.turns` full laps before landing,
 * each column to their left one lap fewer, then every column runs 0 up to its
 * digit.
 */
function glyphsOf(text: string): Glyph[] {
  const chars = [...text];
  let column = chars.filter((char) => DIGITS.includes(char)).length;
  return chars.map((char, index) => {
    if (!DIGITS.includes(char)) return { kind: "separator", key: `s${index}`, char };
    column -= 1;
    const laps = Math.max(0, odometer.turns - column);
    const passes = DIGITS.repeat(laps) + DIGITS.slice(0, Number(char) + 1);
    return {
      kind: "digit",
      key: `d${column}`,
      digit: char,
      strip: [...passes].join("\n"),
      rows: passes.length,
    };
  });
}

/** How much of the count has to be on screen before it rolls: all of it, give or take rounding. */
const IN_VIEW = 0.99;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * A count that rolls into place like an odometer the first time it scrolls
 * into view. Screen readers (and copy and paste) get the plain number once;
 * the columns are decoration.
 *
 * Each digit is a window one character wide and one line tall. Behind it, a
 * strip of the digits it passes, drawn by CSS so they never join the page's
 * text, sits at its foot: at rest the window shows the final digit without a
 * transform, so the server and the page before hydration show the final
 * number. In the browser, a count that's below the viewport when it mounts
 * (or arrives) is parked on 0 while it's out of sight, then rolls home when
 * it comes into view. One that's already on screen, or scrolled past, stays
 * as it is, so the final number never turns back to 0. Reduced motion, and
 * printing, get the final number.
 */
export function RollingNumber({ value, className }: RollingNumberProps) {
  const text = value.toLocaleString("en-US");
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (el.getBoundingClientRect().top < window.innerHeight || prefersReducedMotion()) return;

    const strips = Array.from(el.querySelectorAll<HTMLElement>("[data-rows]"));
    const rolls = strips.map((strip, index) => {
      const rows = Number(strip.dataset.rows);
      const roll = strip.animate(
        // From the strip's top row (0) down to its foot (the final digit).
        [{ transform: `translateY(${((rows - 1) / rows) * 100}%)` }, { transform: "translateY(0)" }],
        {
          duration: odometer.duration,
          easing: odometer.easing,
          // Right to left: the ones lead.
          delay: (strips.length - 1 - index) * odometer.stagger,
          fill: "backwards",
        },
      );
      // Parked on 0 until it comes into view.
      roll.pause();
      return roll;
    });

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry || entry.intersectionRatio < IN_VIEW) return;
        observer.disconnect();
        if (prefersReducedMotion()) settle();
        else for (const roll of rolls) roll.play();
      },
      { threshold: IN_VIEW },
    );
    function settle() {
      observer.disconnect();
      for (const roll of rolls) roll.cancel();
    }

    observer.observe(el);
    window.addEventListener("beforeprint", settle);
    return () => {
      window.removeEventListener("beforeprint", settle);
      settle();
    };
  }, [text]);

  return (
    <span ref={ref} className={cn("inline-block whitespace-nowrap tabular-nums", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="select-none">
        {glyphsOf(text).map((glyph) =>
          glyph.kind === "separator" ? (
            <span key={glyph.key}>{glyph.char}</span>
          ) : (
            <span key={glyph.key} className="relative inline-block w-[1ch]">
              {/* Sizes the window and sets its baseline; the strip draws the digit. */}
              <span className="invisible">{glyph.digit}</span>
              {/* Clips the strip to the window and keeps it out of the page's
                  size: Safari leaves a page as tall as a parked strip reaches,
                  even after it has rolled home. */}
              <span className="absolute inset-0 overflow-hidden">
                <span
                  data-rows={glyph.rows}
                  data-strip={glyph.strip}
                  className="absolute inset-x-0 bottom-0 whitespace-pre before:content-[attr(data-strip)]"
                />
              </span>
            </span>
          ),
        )}
      </span>
    </span>
  );
}

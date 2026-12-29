"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { pixelArrow, type ArrowSpec } from "@/lib/pixel-arrow";
import { cn } from "@/lib/utils";

/** CSS px per arrow dot, so the page's pixel things share one grain. */
const DOT = 2;

export type HintArrowProps = {
  spec: ArrowSpec;
  className?: string;
};

/**
 * A hint's pixel arrow. Its dots are listed tail to tip, then the head, and
 * each carries its place in that order (`--i`), so the `hint-dot` utility can
 * draw the arrow out from the note toward the thing it points at.
 */
export function HintArrow({ spec, className }: HintArrowProps) {
  const arrow = useMemo(() => pixelArrow(spec), [spec]);
  return (
    <svg
      aria-hidden
      width={arrow.width * DOT}
      height={arrow.height * DOT}
      viewBox={`0 0 ${arrow.width} ${arrow.height}`}
      shapeRendering="crispEdges"
      className={cn("shrink-0 fill-current", className)}
    >
      {arrow.dots.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width={1} height={1} className="hint-dot" style={{ "--i": i } as CSSProperties} />
      ))}
    </svg>
  );
}

export type FloatingHintProps = {
  /** The note, set as a code comment after `// `. Keep it to a few words. */
  label: ReactNode;
  /**
   * The arrow, in dots. Pass a module-level constant: it's rasterised once per
   * spec.
   */
  arrow: ArrowSpec;
  /**
   * Places the hint and lays out its two parts (it's a flex row: the note,
   * then the arrow). Position it with `top`/`right`/`bottom`/`left`, never
   * `translate`, which the float would fight.
   */
  className?: string;
  /** Nudges the arrow against the note (margins, self-alignment). */
  arrowClassName?: string;
  /** For a note set on two lines: its leading and alignment. */
  noteClassName?: string;
  /** Put the arrow before the note: it leaves from the note's left. */
  arrowFirst?: boolean;
  /** How long it waits once it's in view (and `ready`) before it shows (ms). */
  delay?: number;
  /**
   * Shown only while this is true: held back until what it points at is
   * there, and faded out if it goes away.
   */
  ready?: boolean;
  /** Called once, as its wait ends and it shows to stay. Pass a stable function. */
  onShow?: () => void;
};

/**
 * A floating hint: a short note in the page's comment voice and a pixel arrow
 * pointing from it at something a visitor can play with but wouldn't guess.
 *
 * It waits until it has been in view for `delay` (and `ready` is true), then
 * the note fades up, the arrow draws itself out dot by dot toward its target,
 * and the whole thing floats a pixel or two, in whole-pixel steps. It stays, on every visit, however often the thing it points at is
 * used; it only fades out while `ready` is false. Reduced motion: it simply
 * appears and holds still.
 *
 * Decorative: hidden from assistive tech, never takes the pointer, absolutely
 * placed by its parent so it shifts nothing.
 */
export function FloatingHint({
  label,
  arrow,
  className,
  arrowClassName,
  noteClassName,
  arrowFirst = false,
  delay = 1200,
  ready = true,
  onShow,
}: FloatingHintProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [due, setDue] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (due || !ready || !el) return;
    let timer = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        window.clearTimeout(timer);
        if (!entries[entries.length - 1]?.isIntersecting) return;
        timer = window.setTimeout(() => {
          setDue(true);
          onShow?.();
        }, delay);
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [due, ready, delay, onShow]);

  const arrowEl = <HintArrow spec={arrow} className={arrowClassName} />;
  return (
    <span
      ref={ref}
      aria-hidden
      data-state={due && ready ? "on" : "off"}
      className={cn("hint pointer-events-none absolute flex text-on-surface-variant select-none", className)}
    >
      {arrowFirst && arrowEl}
      <span
        className={cn(
          "hint-note font-technical text-[11px] leading-none whitespace-nowrap",
          noteClassName,
        )}
      >
        {"// "}
        {label}
      </span>
      {!arrowFirst && arrowEl}
    </span>
  );
}

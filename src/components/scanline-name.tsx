"use client";

import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { useEffect, useRef, type PointerEvent } from "react";
import { createPortal } from "react-dom";

import { FloatingHint } from "@/components/floating-hint";
import { TextScramble } from "@/components/ui/text-scramble";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useMounted } from "@/hooks/use-mounted";
import { scanline } from "@/lib/motion";
import type { ArrowSpec } from "@/lib/pixel-arrow";
import { cn } from "@/lib/utils";

export type ScanlineNameProps = {
  /** The name, set as the page's h1. */
  name: string;
  className?: string;
};

/** The name's hint: from the note in the margin, a pixel arrow rising to point at the name. */
const NAME_ARROW = { from: [0, 8], via: [4, 1], to: [15, 1] } as const satisfies ArrowSpec;

/** A place on the name, held to its box: 0 is the top edge, 1 the bottom. */
const onName = (p: number) => Math.min(Math.max(p, 0), 1);

/**
 * The hero name, drawn twice and stacked exactly: in solid ink, and as a
 * hatched drafting copy like the hatch in the page margins. A 1px rule run
 * rail to rail across the column splits the two.
 *
 * - Fine pointers: while the pointer is on the name (its box, padded a few
 *   px), the rule fades in at the pointer's height and follows it a touch
 *   behind; the name is solid above it and hatched below. On leave the rule
 *   fades out while it springs down past the name, so the ink wipes back down.
 * - Touch: scrolling drives it instead (`scanline-scroll` in globals.css). As
 *   the page starts to scroll the rule sweeps down through the name and
 *   leaves it hatched.
 * - At rest, and under reduced motion, the name is solid and there's no rule.
 * - Until the pointer first finds it, a floating hint in the left margin
 *   points at the name (fine pointers, wide screens, motion allowed).
 *
 * The h1 still decodes on load; the hatched copy holds the final name and
 * stays clipped away until the rule moves. The copy is drawn by a
 * pseudo-element, so the name is in the page's text once. The copy and the
 * rule are decorative, hidden from assistive tech.
 */
export function ScanlineName({ name, className }: ScanlineNameProps) {
  const canHover = useMediaQuery("(hover: hover) and (pointer: fine)");
  const reduce = useReducedMotion();
  const mounted = useMounted();
  const inkRef = useRef<HTMLDivElement>(null);
  const ruleRef = useRef<HTMLDivElement>(null);
  const inside = useRef(false);

  // The rule's place on the name, as a fraction of its height from the top.
  const target = useMotionValue<number>(scanline.rest);
  const at = useSpring(target, scanline.follow);
  const opacity = useMotionValue(0);

  const y = useTransform(at, (p) => `${p * 100}%`);
  const inkClip = useTransform(at, (p) => `inset(0 0 ${(1 - onName(p)) * 100}% 0)`);
  const draftClip = useTransform(at, (p) => `inset(${onName(p) * 100}% 0 0 0)`);

  // The rule hangs off <body>, outside the profile's reveal: that wrapper
  // keeps a filter, which would trap the rule's nodes under the rails (z-45).
  // So it's laid over the name by hand, at the name's place in the document
  // (layout offsets, so the reveal's rise doesn't skew it) and its height.
  useEffect(() => {
    const ink = inkRef.current;
    const rule = ruleRef.current;
    if (!mounted || !ink || !rule) return;
    const place = () => {
      let top = 0;
      let el: HTMLElement | null = ink;
      while (el && el !== document.body) {
        top += el.offsetTop;
        el = el.offsetParent instanceof HTMLElement ? el.offsetParent : null;
      }
      rule.style.top = `${top}px`;
      rule.style.height = `${ink.offsetHeight}px`;
    };
    place();
    const resize = new ResizeObserver(place);
    resize.observe(document.documentElement);
    resize.observe(ink);
    return () => resize.disconnect();
  }, [mounted]);

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const ink = inkRef.current;
    // A finger has no hover: a tap on a touchscreen laptop shouldn't draw the rule.
    if (!canHover || reduce || event.pointerType === "touch" || !ink) return;
    const box = ink.getBoundingClientRect();
    if (!box.height) return;
    // On a device pixel, so the rule comes to rest crisp rather than smeared over two rows.
    const dpr = window.devicePixelRatio || 1;
    const p = Math.round((event.clientY - box.top) * dpr) / dpr / box.height;
    target.set(p);
    if (inside.current) return;
    inside.current = true;
    // Appear at the pointer, unless a leave is still on screen: then turn back from there.
    if (opacity.get() < 0.01) at.jump(p);
    animate(opacity, 1, scanline.show);
  };

  const leave = () => {
    if (!inside.current) return;
    inside.current = false;
    target.set(scanline.rest);
    animate(opacity, 0, scanline.hide);
  };

  return (
    <div className={cn("relative grid", className)}>
      <div
        className="-m-1.5 grid w-fit p-1.5"
        onPointerEnter={follow}
        onPointerMove={follow}
        onPointerLeave={leave}
      >
        <motion.div
          ref={inkRef}
          data-scanline="ink"
          style={{ clipPath: inkClip }}
          className="scanline-scroll [grid-area:1/1]"
        >
          <TextScramble
            as="h1"
            duration={0.9}
            speed={0.03}
            className="font-pixel text-2xl text-primary sm:text-3xl"
          >
            {name}
          </TextScramble>
        </motion.div>
        {/* The drafting copy wears the h1's type, so the two line up glyph for glyph. */}
        <motion.span
          aria-hidden
          data-scanline="draft"
          data-text={name}
          style={{ clipPath: draftClip }}
          className="scanline-scroll pointer-events-none font-pixel text-2xl sm:text-3xl bg-hatch-ink bg-clip-text text-transparent [grid-area:1/1] before:content-[attr(data-text)]"
        />
      </div>
      {/* In the margin, left of the rail: the arrow's tip points across it at the name. */}
      {canHover && !reduce && (
        <FloatingHint
          delay={2600}
          arrow={NAME_ARROW}
          label="hover over my name"
          className="top-1 right-[calc(100%_+_2.25rem)] hidden items-end gap-1 lg:flex"
        />
      )}
      {mounted &&
        createPortal(
          // The column's width, like the rails; as tall as the name, and moved by its own height.
          <motion.div
            ref={ruleRef}
            aria-hidden
            data-scanline="rule"
            style={{ y, opacity }}
            className="scanline-scroll pointer-events-none absolute inset-x-0 z-[46] mx-auto w-full max-w-2xl overflow-x-clip min-[44rem]:overflow-x-visible"
          >
            <span className="absolute inset-x-0 top-0 h-px bg-grid-line" />
            <span className="absolute -top-[1.5px] -left-[1.5px] size-1 bg-grid-node" />
            <span className="absolute -top-[1.5px] -right-[1.5px] size-1 bg-grid-node" />
          </motion.div>,
          document.body,
        )}
    </div>
  );
}

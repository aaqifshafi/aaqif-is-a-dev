"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, type Variants } from "motion/react";
import { useRef, useState, type CSSProperties, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useMediaQuery } from "@/hooks/use-media-query";
import { preview } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type PreviewItem = {
  /** Matches the `data-preview-id` on the row that shows it. */
  id: string;
  /** Shown in the window's title bar, e.g. a site's host. */
  label: string;
  /** The window's content; `active` is true while it's the one on show. */
  render: (active: boolean) => ReactNode;
};

export type HoverPreviewProps = {
  items: PreviewItem[];
  /** Off in grid views, where every item already shows its media. */
  enabled: boolean;
  /** The aspect-ratio class for the window's media frame. */
  frameClassName: string;
  /** For the wrapper that listens for the pointer. */
  className?: string;
  children: ReactNode;
};

/** Window width (`w-80`) and its distance from the pointer and the viewport edges, in px. */
const WIDTH = 320;
const GAP = 24;
const EDGE = 12;

const windowVariants: Variants = {
  open: { opacity: 1, scale: 1, filter: "blur(0px)", transition: preview.open },
  closed: { opacity: 0, scale: 0.92, filter: "blur(4px)", transition: preview.close },
};
const windowVariantsReduced: Variants = {
  open: { opacity: 1, transition: preview.open },
  closed: { opacity: 0, transition: preview.close },
};

/**
 * A small floating window that previews whichever row of a list (or link in
 * a line of text) the pointer is on, like a peek at the thing behind it.
 *
 * - It trails the pointer on a soft spring, to the right of it, flipping to
 *   the left near the viewport's edge and clamped top and bottom. It opens
 *   after a short pause (so a quick sweep across the list doesn't flash it),
 *   from the side nearest the pointer.
 * - Moving between rows, gaps included, keeps the window up and crossfades its
 *   content, so the list reads as one continuous peek rather than a popup per
 *   row. It closes when the pointer leaves the list.
 * - Content mounts on the first hover, and only the row on show is "active"
 *   (its video plays; the rest sit paused on their posters).
 * - Fine pointers only: touch has no hover, and the rows are plain links
 *   there. Keyboard focus also opens it, anchored to the focused row.
 * - Decorative (`aria-hidden`): everything in it is already in the row.
 *
 * Rows mark themselves with `data-preview-id`; one set of handlers on the
 * wrapper serves the whole list.
 */
export function HoverPreview({ items, enabled, frameClassName, className, children }: HoverPreviewProps) {
  const canHover = useMediaQuery("(hover: hover) and (pointer: fine)");
  const reduce = useReducedMotion();
  const [active, setActive] = useState<string | null>(null);
  // The last item shown, kept through the close so the content doesn't blank out.
  const [shown, setShown] = useState<string | null>(null);
  const windowRef = useRef<HTMLDivElement>(null);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const originX = useMotionValue(0);
  const followX = useSpring(x, preview.follow);
  const followY = useSpring(y, preview.follow);

  const on = enabled && canHover;
  const visible = on && active !== null;

  /** Place the window beside a point; `jump` skips the glide (on opening). */
  const place = (px: number, py: number, jump: boolean) => {
    const height = windowRef.current?.offsetHeight ?? WIDTH * 0.75;
    const flip = px + GAP + WIDTH > window.innerWidth - EDGE;
    const left = flip ? px - GAP - WIDTH : px + GAP;
    const top = Math.min(Math.max(py - height / 2, EDGE), window.innerHeight - height - EDGE);
    x.set(left);
    y.set(top);
    originX.set(flip ? 1 : 0);
    if (jump) {
      followX.jump(left);
      followY.jump(top);
    }
  };

  const show = (id: string | null, px: number, py: number) => {
    place(px, py, active === null && id !== null);
    if (id === active) return;
    setActive(id);
    if (id) setShown(id);
  };

  const rowOf = (target: EventTarget) =>
    target instanceof Element ? target.closest<HTMLElement>("[data-preview-id]") : null;

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!on || e.pointerType !== "mouse") return;
    // In a gap between rows the window holds on the last row instead of closing.
    show(rowOf(e.target)?.dataset.previewId ?? active, e.clientX, e.clientY);
  };

  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const row = rowOf(e.target);
    if (!on || !row || !(e.target instanceof Element) || !e.target.matches(":focus-visible")) return;
    const rect = row.getBoundingClientRect();
    show(row.dataset.previewId ?? null, rect.right, rect.top + rect.height / 2);
  };

  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    // Tabbing to the next row hands over in place instead of closing.
    if (e.relatedTarget && rowOf(e.relatedTarget) && e.currentTarget.contains(e.relatedTarget)) return;
    setActive(null);
  };

  return (
    <div
      onPointerMove={onPointerMove}
      onPointerLeave={() => setActive(null)}
      onFocus={onFocus}
      onBlur={onBlur}
      className={className}
    >
      {children}
      {canHover &&
        shown !== null &&
        createPortal(
          <motion.div
            ref={windowRef}
            aria-hidden
            initial="closed"
            animate={visible ? "open" : "closed"}
            variants={reduce ? windowVariantsReduced : windowVariants}
            style={{ x: reduce ? x : followX, y: reduce ? y : followY, originX, originY: 0.5 }}
            className="pointer-events-none fixed top-0 left-0 z-50 w-80"
          >
            <div
              // the content crossfade's length, from the shared motion values
              style={{ "--swap": `${preview.swap}ms` } as CSSProperties}
              className="rounded-2xl border border-border bg-surface-container p-1 shadow-(--glass-shadow)"
            >
              <div className="flex h-6 items-center gap-2 px-2">
                <span className="flex gap-1">
                  <span className="size-1.5 rounded-full bg-outline-variant" />
                  <span className="size-1.5 rounded-full bg-outline-variant" />
                  <span className="size-1.5 rounded-full bg-outline-variant" />
                </span>
                <span className="grid min-w-0 flex-1 font-technical text-[10px] text-outline">
                  {items.map((item) => (
                    <span
                      key={item.id}
                      className={cn(
                        "truncate text-center transition-opacity duration-(--swap) ease-snappy [grid-area:1/1]",
                        item.id === shown ? "opacity-100" : "opacity-0",
                      )}
                    >
                      {item.label}
                    </span>
                  ))}
                </span>
                <span className="w-[calc(3*0.375rem+2*0.25rem)]" />
              </div>
              <div className={cn("relative overflow-hidden rounded-[calc(var(--radius-2xl)-0.25rem)] bg-background", frameClassName)}>
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      "absolute inset-0 transition-opacity duration-(--swap) ease-snappy",
                      item.id === shown ? "opacity-100" : "opacity-0",
                    )}
                  >
                    {item.render(visible && item.id === shown)}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>,
          document.body,
        )}
    </div>
  );
}

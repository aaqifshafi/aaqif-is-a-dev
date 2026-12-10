"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { craftModes, setInspect, toggleInspect } from "@/lib/craft-modes";
import { announce } from "@/lib/dock-status";
import { inspect as inspectMotion } from "@/lib/motion";

/** Color tokens the readout names, in the order a match is preferred. */
const COLOR_TOKENS = [
  "primary",
  "on-surface",
  "on-surface-variant",
  "outline",
  "background",
  "surface",
  "surface-container",
  "surface-container-low",
  "border",
  "border-strong",
  "accent-blue",
  "glass-fill",
  "brand-designfolio",
] as const;

const EASINGS: Record<string, string> = {
  "cubic-bezier(0.23, 1, 0.32, 1)": "ease-snappy",
  "cubic-bezier(0.77, 0, 0.175, 1)": "ease-fluid",
  "cubic-bezier(0.32, 0.72, 0, 1)": "ease-drawer",
  ease: "ease",
  linear: "linear",
};

type Readout = {
  rect: { x: number; y: number; w: number; h: number };
  pad: { t: number; r: number; b: number; l: number };
  name: string;
  rows: [string, string][];
};

type Column = { left: number; width: number; gutter: number };

/** Resolve every color token to its computed rgb() so a computed color can be named. */
function tokenMap() {
  const probe = document.createElement("span");
  probe.style.display = "none";
  document.body.append(probe);
  const map = new Map<string, string>();
  for (const token of COLOR_TOKENS) {
    probe.style.color = `var(--${token})`;
    const rgb = getComputedStyle(probe).color;
    if (!map.has(rgb)) map.set(rgb, `--${token}`);
  }
  probe.remove();
  return map;
}

const px = (value: string) => Math.round(parseFloat(value) || 0);

/** What a design engineer would want to know about one element, read live from the browser. */
function readout(el: HTMLElement, tokens: Map<string, string>): Readout {
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  const rows: [string, string][] = [];

  const size = parseFloat(cs.fontSize);
  const family = /pixel/i.test(cs.fontFamily) ? "Geist Pixel" : "Geist Mono";
  const leading = cs.lineHeight === "normal" ? "normal" : (parseFloat(cs.lineHeight) / size).toFixed(1);
  rows.push(["type", `${family} ${Math.round(size)} / ${leading}`]);
  rows.push(["color", tokens.get(cs.color) ?? cs.color]);

  if (cs.backgroundColor !== "rgba(0, 0, 0, 0)") {
    rows.push(["fill", tokens.get(cs.backgroundColor) ?? cs.backgroundColor]);
  }
  const radius = px(cs.borderTopLeftRadius);
  if (radius) rows.push(["radius", radius >= 999 ? "full" : `${radius}px`]);

  const duration = parseFloat(cs.transitionDuration);
  if (duration > 0) {
    const ease = cs.transitionTimingFunction.split(/,(?![^(]*\))/)[0].trim();
    const prop = cs.transitionProperty.split(",").slice(0, 2).join(",");
    rows.push(["motion", `${Math.round(duration * 1000)}ms ${EASINGS[ease] ?? ease} · ${prop}`]);
  }

  const slot = el.dataset.slot ? `[${el.dataset.slot}]` : "";
  return {
    rect: { x: r.left, y: r.top, w: r.width, h: r.height },
    pad: { t: px(cs.paddingTop), r: px(cs.paddingRight), b: px(cs.paddingBottom), l: px(cs.paddingLeft) },
    name: `<${el.tagName.toLowerCase()}>${slot}`,
    rows,
  };
}

/** The deepest HTML element under a point that's worth describing (not an SVG path). */
function pick(x: number, y: number): HTMLElement | null {
  let el = document.elementFromPoint(x, y);
  while (el && !(el instanceof HTMLElement)) el = el.parentElement;
  if (!el || el.closest("[data-inspect-ignore]") || el === document.body) return null;
  return el;
}

/** The content column, measured from the page rather than hard-coded. */
function column(): Column | null {
  const main = document.querySelector("main .max-w-2xl");
  if (!(main instanceof HTMLElement)) return null;
  const r = main.getBoundingClientRect();
  return { left: r.left, width: r.width, gutter: px(getComputedStyle(main).paddingLeft) };
}

/**
 * Inspect mode (I, or ⌘K): the page shows how it's built. The content column
 * and its gutters draw in over the page, and whatever is under the pointer
 * gets a devtools-style box (padding hatched) with a readout of its design
 * tokens: type, color token, fill, radius, and its transition's duration and
 * named easing, all read live from computed styles. The page stays usable.
 */
export function InspectMode() {
  const { inspect, inspectOpens } = useSyncExternalStore(
    craftModes.subscribe,
    craftModes.getSnapshot,
    craftModes.getServerSnapshot,
  );
  // The draw-in is a first-visit moment; reduced motion (which Motion can't
  // apply to transform strings on its own) and every later open just fade.
  const reduce = useReducedMotion();
  const full = inspectOpens <= 1 && !reduce;
  const [col, setCol] = useState<Column | null>(null);
  const [info, setInfo] = useState<Readout | null>(null);
  const tokens = useRef<{ theme: string; map: Map<string, string> } | null>(null);

  // I toggles; Escape leaves.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "i" || e.key === "I") toggleInspect();
      if (e.key === "Escape") setInspect(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!inspect) return;
    announce({ label: "Inspecting", icon: "inspect", kbd: "I" });

    let point: { x: number; y: number } | null = null;
    let raf = 0;
    let lastEl: HTMLElement | null = null;
    let lastKey = "";
    const update = () => {
      raf = 0;
      const next = column();
      setCol((prev) =>
        prev && next && prev.left === next.left && prev.width === next.width && prev.gutter === next.gutter
          ? prev
          : next,
      );
      if (!point) return;
      const theme = document.documentElement.className;
      if (tokens.current?.theme !== theme) tokens.current = { theme, map: tokenMap() };
      const el = pick(point.x, point.y);
      if (!el) {
        if (lastEl) setInfo(null);
        lastEl = null;
        lastKey = "";
        return;
      }
      const r = el.getBoundingClientRect();
      const key = `${theme}|${r.left}|${r.top}|${r.width}|${r.height}`;
      if (el === lastEl && key === lastKey) return;
      lastEl = el;
      lastKey = key;
      setInfo(readout(el, tokens.current.map));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const onPointer = (e: PointerEvent) => {
      point = { x: e.clientX, y: e.clientY };
      schedule();
    };
    // On touch, the first tap inspects instead of following the link under it.
    const onClick = (e: MouseEvent) => {
      if ((e as PointerEvent).pointerType !== "touch") return;
      if ((e.target as Element).closest("[data-inspect-ignore]")) return;
      e.preventDefault();
      e.stopPropagation();
    };

    schedule();
    document.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("pointerdown", onPointer, { passive: true });
    document.addEventListener("click", onClick, true);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      setInfo(null);
      document.removeEventListener("pointermove", onPointer);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [inspect]);

  return (
    <AnimatePresence>
      {inspect && col && (
        <motion.div
          key="inspect"
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[70] font-technical text-[10px]"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: inspectMotion.exit }}
        >
          {/* Gutters: decoration, fade in place. */}
          {[col.left, col.left + col.width - col.gutter].map((left, i) => (
            <motion.span
              key={i}
              className="bg-hatch absolute inset-y-0 bg-accent-blue/6"
              style={{ left, width: col.gutter }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={full ? inspectMotion.fade : inspectMotion.repeat}
            />
          ))}
          {/* Column edges: the lead, drawn top to bottom (first time only; later they fade). */}
          {[col.left, col.left + col.gutter, col.left + col.width - col.gutter, col.left + col.width].map(
            (left, i) => (
              <motion.span
                key={i}
                className="absolute inset-y-0 w-px origin-top bg-accent-blue/50"
                style={{ left }}
                initial={full ? { transform: "scaleY(0)" } : { opacity: 0 }}
                animate={full ? { transform: "scaleY(1)" } : { opacity: 1 }}
                transition={
                  full
                    ? { ...inspectMotion.draw, delay: i % 3 === 0 ? 0 : inspectMotion.innerDelay }
                    : inspectMotion.repeat
                }
              />
            ),
          )}
          {/* Width label: support, lands as the lines finish (first time; later it fades). */}
          <motion.div
            className="absolute top-3 flex items-center justify-center"
            style={{ left: col.left + col.gutter, width: col.width - col.gutter * 2 }}
            initial={full ? { opacity: 0, transform: "translateY(-4px)" } : { opacity: 0 }}
            animate={full ? { opacity: 1, transform: "translateY(0px)" } : { opacity: 1 }}
            transition={full ? { ...inspectMotion.fade, delay: inspectMotion.labelDelay } : inspectMotion.repeat}
          >
            <span className="rounded-full bg-accent-blue px-2 py-0.5 text-white">
              {Math.round(col.width - col.gutter * 2)} · column · {col.gutter}px gutters
            </span>
          </motion.div>

          {info && <Box info={info} />}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The hovered element: outline, hatched padding, and its token readout. */
function Box({ info }: { info: Readout }) {
  const { rect, pad } = info;
  const tagBelow = rect.y < 140;
  return (
    <>
      <div
        className="absolute top-0 left-0 border border-accent-blue"
        style={{ transform: `translate(${rect.x}px, ${rect.y}px)`, width: rect.w, height: rect.h }}
      >
        <span
          className="bg-hatch absolute inset-0 bg-accent-blue/10"
          style={{
            clipPath: `polygon(0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${pad.l}px ${pad.t}px, ${pad.l}px calc(100% - ${pad.b}px), calc(100% - ${pad.r}px) calc(100% - ${pad.b}px), calc(100% - ${pad.r}px) ${pad.t}px, ${pad.l}px ${pad.t}px)`,
          }}
        />
      </div>
      <div
        className="glass absolute flex max-w-72 flex-col gap-1 rounded-lg px-2.5 py-2 text-on-surface-variant"
        style={{
          left: Math.max(8, Math.min(rect.x, window.innerWidth - 296)),
          top: tagBelow ? rect.y + rect.h + 8 : undefined,
          bottom: tagBelow ? undefined : window.innerHeight - rect.y + 8,
        }}
      >
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-accent-blue">{info.name}</span>
          <span className="text-outline">
            {Math.round(rect.w)} × {Math.round(rect.h)}
          </span>
        </div>
        {info.rows.map(([k, v]) => (
          <div key={k} className="flex gap-3">
            <span className="w-11 shrink-0 text-outline">{k}</span>
            <span className="text-primary">{v}</span>
          </div>
        ))}
        {(pad.t || pad.r || pad.b || pad.l) > 0 && (
          <div className="flex gap-3">
            <span className="w-11 shrink-0 text-outline">pad</span>
            <span className="text-primary">
              {pad.t} {pad.r} {pad.b} {pad.l}
            </span>
          </div>
        )}
      </div>
    </>
  );
}

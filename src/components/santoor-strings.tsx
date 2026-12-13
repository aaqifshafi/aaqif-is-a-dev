"use client";

import { useEffect, useRef } from "react";

import { haptic } from "@/lib/haptics";
import { NOTE_COUNT, noteOfString, strike } from "@/lib/santoor";
import { cn } from "@/lib/utils";

export type SantoorStringsProps = Record<string, never>;

/**
 * How a struck string moves. It bends in a smooth bump where the pointer
 * crossed it, then swings back and forth and dies away: low strings swing
 * slower and ring longer, as they sound. The swing stays slow enough to read
 * at 60fps (six or more frames a swing). Rates run from the lowest string to
 * the highest.
 */
const swing = {
  /** Swings a second. */
  hz: [7, 11],
  /** Decay time constant (ms). A string is still after `lifetimes` of these: 575ms low, 350ms high. */
  decay: [115, 70],
  lifetimes: 5,
  /** Half the bump's length along the string (px). */
  reach: 14,
  /** Within this far of a rule (px), a string is held still, like a string near its bridge. */
  pin: 6,
  /** The brightening's rise (ms). */
  rise: 10,
  /** Reduced motion: no bend, only a brief brightening fading on this time constant (ms). */
  glowOnly: 90,
} as const;

/** The page colour laid over a ringing string's CSS stripe runs this much wider than the stripe (px), so no edge of it shows. */
const MASK_BLEED = 2.5;
/** A touch has to travel this far (px), mostly sideways, before it plays: a vertical drag is left to scroll. */
const TOUCH_SLOP = 8;
/** At most one haptic tick per this long (ms). */
const HAPTIC_GAP = 40;
/** How hard a press (rather than a sweep) strikes, 0 to 1. */
const PRESS_VELOCITY = 0.5;
/** A sweep at this speed (px/ms) strikes about two thirds as hard as it can. */
const SPEED_SCALE = 0.6;
/** Strikes a string follows at once; the oldest goes first. */
const MAX_PLUCKS = 4;
/** How far apart a bent string is sampled (px). */
const STEP = 1;
/** How far the strings spread across the stereo field, 0 to 1. */
const PAN_WIDTH = 0.6;

type Side = 0 | 1;
type Rgb = readonly [number, number, number];

/**
 * One band, measured on each press. Positions are CSS px from the top left of
 * its padding box, where the hatch's gradient box starts.
 */
type Band = {
  width: number;
  height: number;
  /** Each margin's width. */
  margin: number;
  /** Stripe thickness, and stripe-to-stripe spacing across the stripes. */
  line: number;
  period: number;
  /** The furthest a string may bend: half the gap, so it never touches a neighbour. */
  bend: number;
  dpr: number;
  /** First and last string showing in each margin. */
  strings: readonly [readonly [number, number], readonly [number, number]];
};

type Pluck = {
  /** Where along the string it was struck, as a y position. */
  y: number;
  /** When, in ms on the `performance.now()` clock. */
  at: number;
  /** Signed bend (px), before the swing's own envelope. */
  amp: number;
  /** Swing rate (rad/ms) and decay (ms). */
  omega: number;
  tau: number;
  /** Peak brightening, 0 to 1, and its decay (ms). */
  glow: number;
  fade: number;
};

type Ringing = { side: Side; plucks: Pluck[] };
type Surface = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null; x: number };
type Palette = { key: string; page: string; rest: Rgb; lit: Rgb };
type Gesture = {
  id: number;
  /** False until a touch has shown it means to play (moved sideways). */
  playing: boolean;
  startX: number;
  startY: number;
  x: number;
  y: number;
  t: number;
  /** Smoothed pointer speed (px/ms). */
  speed: number;
};

/*
 * The geometry of the CSS hatch (`bg-hatch` in globals.css), so the canvas
 * lands exactly on it. The gradient runs at 45deg, up and to the right from
 * the bottom-left corner of the band's padding box: a point (x, y) sits
 * (x - y + height) / √2 along it. Each stripe fills the first `--hatch-line`
 * of every `--hatch-line + --hatch-gap`, so stripes run down and to the right,
 * and string k's centre line is where `stringAt` equals k.
 */
function stringAt(band: Band, x: number, y: number) {
  return ((x - y + band.height) / Math.SQRT2 - band.line / 2) / band.period;
}

/** String k runs along x = offset + y. */
function offsetOf(band: Band, k: number) {
  return Math.SQRT2 * (band.period * k + band.line / 2) - band.height;
}

function spanOf(band: Band, side: Side): readonly [number, number] {
  return side === 0 ? [0, band.margin] : [band.width - band.margin, band.width];
}

function sideOf(band: Band, x: number): Side | null {
  if (x >= 0 && x <= band.margin) return 0;
  if (x >= band.width - band.margin && x <= band.width) return 1;
  return null;
}

/** The notes rise from the leftmost string in the left margin to the rightmost in the right. */
function noteOf(band: Band, k: number) {
  const [[l0, l1], [r0, r1]] = band.strings;
  const lefts = l1 - l0 + 1;
  return noteOfString(k <= l1 ? k - l0 : lefts + k - r0, lefts + r1 - r0 + 1);
}

function panOf(band: Band, k: number) {
  const x = offsetOf(band, k) + band.height / 2;
  return Math.max(-1, Math.min(1, (x / band.width) * 2 - 1)) * PAN_WIDTH;
}

/** A length token in px (the hatch knobs are px), or the fallback. */
function pxOf(value: string, fallback: number) {
  const text = value.trim();
  const n = Number.parseFloat(text);
  return text.endsWith("px") && Number.isFinite(n) ? n : fallback;
}

function measure(left: HTMLCanvasElement, right: HTMLCanvasElement): Band {
  const a = left.getBoundingClientRect();
  const b = right.getBoundingClientRect();
  const style = getComputedStyle(left);
  const line = pxOf(style.getPropertyValue("--hatch-line"), 1);
  const gap = pxOf(style.getPropertyValue("--hatch-gap"), 6);
  const period = line + gap;
  const width = b.right - a.left;
  const height = a.height;
  // A string shows in a margin [from, to] if part of it lies there, between the rules.
  const range = (from: number, to: number) =>
    [
      Math.ceil((from / Math.SQRT2 - line / 2) / period),
      Math.floor(((to + height) / Math.SQRT2 - line / 2) / period),
    ] as const;
  return {
    width,
    height,
    margin: a.width,
    line,
    period,
    bend: gap / 2,
    dpr: window.devicePixelRatio || 1,
    strings: [range(0, a.width), range(width - a.width, width)],
  };
}

let probe: CanvasRenderingContext2D | null | undefined;

/** Any CSS colour as sRGB bytes, read back off a 1px canvas. */
function toRgb(colour: string): Rgb {
  if (probe === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    probe = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (!probe) return [0, 0, 0];
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = "transparent";
  probe.fillStyle = colour;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

const rgb = ([r, g, b]: Rgb) => `rgb(${r}, ${g}, ${b})`;

/** `from` blended `t` of the way to `to`, as a canvas colour. At t = 0 it is exactly `from`. */
function mix(from: Rgb, to: Rgb, t: number) {
  const at = (i: number) => Math.round(from[i] + (to[i] - from[i]) * t);
  return rgb([at(0), at(1), at(2)]);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * Makes one band's margins playable and returns the cleanup. Nothing is
 * measured, drawn or heard until the first press, and frames run only while a
 * string is still moving.
 *
 * At rest the stripes are the CSS hatch. A struck string is drawn on the
 * canvas instead: its CSS stripe is covered with the page colour and the
 * string drawn over it, bent and brightened. Once every string is still, the
 * canvases are cleared and emptied, and the hatch is all CSS again.
 */
function playStrings(left: HTMLCanvasElement, right: HTMLCanvasElement) {
  const surfaces: readonly [Surface, Surface] = [
    { canvas: left, ctx: null, x: 0 },
    { canvas: right, ctx: null, x: 0 },
  ];
  const ringing = new Map<number, Ringing>();
  let band: Band | null = null;
  let palette: Palette | null = null;
  let gesture: Gesture | null = null;
  let frame = 0;
  let awake = false;
  let lastBuzz = -Infinity;

  /** Size each canvas to its margin in whole device pixels, where the browser draws it. */
  const fit = () => {
    if (!band) return;
    for (const side of [0, 1] as const) {
      const surface = surfaces[side];
      const [from, to] = spanOf(band, side);
      const x = Math.round(from * band.dpr);
      const width = Math.round(to * band.dpr) - x;
      const height = Math.round(band.height * band.dpr);
      // Only when it changed: setting a canvas's size wipes it.
      if (surface.canvas.width !== width) surface.canvas.width = width;
      if (surface.canvas.height !== height) surface.canvas.height = height;
      surface.x = x;
      surface.ctx ??= surface.canvas.getContext("2d");
    }
  };

  /** The theme's colours, read again whenever the theme changes. */
  const colours = (): Palette => {
    const key = document.documentElement.className;
    if (palette?.key === key) return palette;
    const style = getComputedStyle(left);
    const token = (name: string) => toRgb(style.getPropertyValue(name).trim());
    palette = { key, page: rgb(token("--background")), rest: token("--grid-hatch"), lit: token("--grid-node") };
    return palette;
  };

  const trace = (
    ctx: CanvasRenderingContext2D,
    k: number,
    string: Ringing,
    { now, from, to, paint }: { now: number; from: number; to: number; paint: Palette },
  ) => {
    if (!band) return;
    const { bend, height } = band;
    let glow = 0;
    const swings: { y: number; d: number }[] = [];
    for (const pluck of string.plucks) {
      const t = Math.max(0, now - pluck.at);
      glow += pluck.glow * (1 - Math.exp(-t / swing.rise)) * Math.exp(-t / pluck.fade);
      if (pluck.amp) swings.push({ y: pluck.y, d: pluck.amp * Math.exp(-t / pluck.tau) * Math.sin(pluck.omega * t) });
    }

    const reach = swing.reach / Math.SQRT2;
    const offset = offsetOf(band, k);
    const y0 = Math.max(0, from - offset) - 2;
    const y1 = Math.min(height, to - offset) + 2;
    ctx.beginPath();
    for (let y = y0; ; y = Math.min(y + STEP, y1)) {
      let d = 0;
      for (const s of swings) {
        const z = (y - s.y) / reach;
        if (z > -1 && z < 1) d += s.d * (0.5 + 0.5 * Math.cos(Math.PI * z));
      }
      // Held at the rules, and eased (never clipped) short of the next stripe.
      d = bend * Math.tanh((d * smooth(y / swing.pin) * smooth((height - y) / swing.pin)) / bend);
      const x = offset + y + d / Math.SQRT2;
      if (y === y0) ctx.moveTo(x, y - d / Math.SQRT2);
      else ctx.lineTo(x, y - d / Math.SQRT2);
      if (y >= y1) break;
    }
    ctx.strokeStyle = mix(paint.rest, paint.lit, Math.min(1, glow));
    ctx.stroke();
  };

  const draw = (side: Side, now: number) => {
    const { canvas, ctx, x: shift } = surfaces[side];
    if (!ctx || !band) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const strings = [...ringing].filter(([, string]) => string.side === side);
    if (!strings.length) return;

    ctx.setTransform(band.dpr, 0, 0, band.dpr, -shift, 0);
    const [from, to] = spanOf(band, side);
    const paint = colours();

    // Cover each ringing string's CSS stripe with the page colour...
    ctx.beginPath();
    for (const [k] of strings) {
      const offset = offsetOf(band, k);
      const y0 = Math.max(0, from - offset) - 2;
      const y1 = Math.min(band.height, to - offset) + 2;
      ctx.moveTo(offset + y0, y0);
      ctx.lineTo(offset + y1, y1);
    }
    ctx.lineWidth = band.line + MASK_BLEED;
    ctx.strokeStyle = paint.page;
    ctx.stroke();

    // ...and draw the string where it is now, lit by how hard it still rings.
    ctx.lineWidth = band.line;
    ctx.lineJoin = "round";
    for (const [k, string] of strings) trace(ctx, k, string, { now, from, to, paint });
  };

  /** Hand the stripes back to the CSS hatch, and free the canvases' memory. */
  const rest = () => {
    for (const { canvas } of surfaces) {
      canvas.width = 0;
      canvas.height = 0;
    }
    awake = false;
  };

  const tick = (now: number) => {
    frame = 0;
    for (const [k, string] of ringing) {
      string.plucks = string.plucks.filter((p) => now - p.at < swing.lifetimes * Math.max(p.tau, p.fade));
      if (!string.plucks.length) ringing.delete(k);
    }
    if (!ringing.size) return rest();
    draw(0, now);
    draw(1, now);
    frame = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (!awake) {
      fit();
      awake = true;
    }
    if (!frame) frame = requestAnimationFrame(tick);
  };

  const buzz = (t: number) => {
    if (t - lastBuzz < HAPTIC_GAP) return;
    lastBuzz = t;
    haptic();
  };

  const pluck = (k: number, side: Side, y: number, direction: number, velocity: number, at: number, lag: number) => {
    if (!band) return;
    const note = noteOf(band, k);
    /** 0 for the lowest string, 1 for the highest. */
    const pitch = note / (NOTE_COUNT - 1);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tau = lerp(swing.decay[0], swing.decay[1], pitch);
    let string = ringing.get(k);
    if (!string) {
      string = { side, plucks: [] };
      ringing.set(k, string);
    }
    string.plucks.push({
      y,
      at,
      amp: still ? 0 : direction * band.bend * (1 + 0.6 * velocity),
      omega: (2 * Math.PI * lerp(swing.hz[0], swing.hz[1], pitch)) / 1000,
      tau,
      glow: still ? 0.6 : 0.45 + 0.55 * velocity,
      fade: still ? swing.glowOnly : tau,
    });
    if (string.plucks.length > MAX_PLUCKS) string.plucks.shift();
    strike(note, { velocity, pan: panOf(band, k), delay: Math.min(lag, 32) / 1000 });
    wake();
  };

  /** A press strikes the string nearest to it. */
  const strikeAt = (x: number, y: number, t: number) => {
    if (!band) return;
    const side = sideOf(band, x);
    if (side === null || y < 0 || y > band.height) return;
    const f = stringAt(band, x, y);
    const k = Math.round(f);
    const [first, last] = band.strings[side];
    if (k < first || k > last) return;
    // The mallet comes from the press's side, so the string bends away from it,
    // centred where it passes closest to the press.
    pluck(k, side, y + ((f - k) * band.period) / Math.SQRT2, f >= k ? -1 : 1, PRESS_VELOCITY, t, 0);
    buzz(t);
  };

  /** Strikes every string whose centre line the pointer crossed since the last point, in order. */
  const sweep = (g: Gesture, x: number, y: number, t: number) => {
    if (!band) return;
    const dt = Math.max(1, t - g.t);
    const speed = Math.hypot(x - g.x, y - g.y) / dt;
    g.speed = g.speed ? g.speed * 0.5 + speed * 0.5 : speed;
    const velocity = 1 - Math.exp(-g.speed / SPEED_SCALE);
    const f0 = stringAt(band, g.x, g.y);
    const f1 = stringAt(band, x, y);
    // The string bends the way the pointer pushed it.
    const direction = f1 > f0 ? 1 : -1;
    let struck = false;
    for (let k = direction > 0 ? Math.floor(f0) + 1 : Math.ceil(f0) - 1; direction > 0 ? k <= f1 : k >= f1; k += direction) {
      const s = (k - f0) / (f1 - f0);
      const cx = g.x + s * (x - g.x);
      const cy = g.y + s * (y - g.y);
      const side = sideOf(band, cx);
      // Crossings behind the content column, or above and below the band, don't count.
      if (side === null || cy < 0 || cy > band.height) continue;
      pluck(k, side, cy, direction, velocity, g.t + s * dt, s * dt);
      struck = true;
    }
    if (struck) buzz(t);
    g.x = x;
    g.y = y;
    g.t = t;
  };

  const follow = (g: Gesture, x: number, y: number, t: number) => {
    if (!g.playing) {
      const dx = x - g.startX;
      const dy = y - g.startY;
      if (Math.hypot(dx, dy) < TOUCH_SLOP) return;
      // A vertical drag is a scroll: let the page have it.
      if (Math.abs(dy) >= Math.abs(dx)) {
        gesture = null;
        return;
      }
      g.playing = true;
    }
    sweep(g, x, y, t);
  };

  const onDown = (e: PointerEvent) => {
    if (gesture || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    const target = e.currentTarget;
    if (!(target instanceof Element)) return;
    // Keep the gesture when the pointer strays over the column or the other margin.
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // The pointer is already gone, so no up or cancel would ever end the gesture.
      return;
    }
    band = measure(left, right);
    if (awake) fit();
    const origin = left.getBoundingClientRect();
    const x = e.clientX - origin.left;
    const y = e.clientY - origin.top;
    const touch = e.pointerType === "touch";
    gesture = { id: e.pointerId, playing: !touch, startX: x, startY: y, x, y, t: e.timeStamp, speed: 0 };
    // A touch might still turn out to be a scroll, so it plays only once it moves sideways.
    if (touch) return;
    // No text selection or focus change from a press on the margin.
    e.preventDefault();
    strikeAt(x, y, e.timeStamp);
  };

  const onMove = (e: PointerEvent) => {
    // Hover alone does nothing: only a gesture that began with a press plays.
    if (!gesture || e.pointerId !== gesture.id) return;
    const origin = left.getBoundingClientRect();
    const samples = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
    for (const sample of samples.length ? samples : [e]) {
      if (!gesture) break;
      follow(gesture, sample.clientX - origin.left, sample.clientY - origin.top, sample.timeStamp);
    }
  };

  const onEnd = (e: PointerEvent) => {
    if (gesture?.id === e.pointerId) gesture = null;
  };

  const listeners = [
    ["pointerdown", onDown],
    ["pointermove", onMove],
    ["pointerup", onEnd],
    ["pointercancel", onEnd],
    ["lostpointercapture", onEnd],
  ] as const;
  for (const { canvas } of surfaces) {
    for (const [type, listener] of listeners) canvas.addEventListener(type, listener);
  }

  return () => {
    for (const { canvas } of surfaces) {
      for (const [type, listener] of listeners) canvas.removeEventListener(type, listener);
    }
    cancelAnimationFrame(frame);
    frame = 0;
    ringing.clear();
    if (awake) rest();
  };
}

/**
 * One canvas over each margin, never over the content column, so the column
 * needs no stacking of its own and keeps every pointer event. `touch-pan-y`
 * leaves vertical drags to scroll the page (pinch zoom still works).
 */
const margin =
  "absolute top-0 hidden h-full w-[calc((100%-var(--container-2xl))/2)] touch-pan-y touch-pinch-zoom select-none md:block";

/**
 * Santoor strings in a band's hatched margins. Press and drag across a margin
 * and every stripe the pointer crosses is struck: it bends where it was
 * crossed, rings with a short damped swing and brightens while it does, and
 * sounds its note (Raga Bhupali, rising from left to right) through the
 * site's sound system. Hover does nothing; touch plays on a sideways drag.
 * Reduced motion keeps the sound and a brief brightening, without the bend.
 *
 * Decorative: hidden from assistive tech and never focused. Only from `md:`,
 * where the margins show.
 */
export function SantoorStrings() {
  const leftRef = useRef<HTMLCanvasElement>(null);
  const rightRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const left = leftRef.current;
    const right = rightRef.current;
    if (!left || !right) return;
    return playStrings(left, right);
  }, []);

  return (
    <>
      <canvas ref={leftRef} aria-hidden width={0} height={0} className={cn(margin, "left-0")} />
      <canvas ref={rightRef} aria-hidden width={0} height={0} className={cn(margin, "right-0")} />
    </>
  );
}

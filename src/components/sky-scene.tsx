"use client";

import { useEffect, useRef } from "react";

import { centreOf, useToggleTheme } from "@/hooks/use-toggle-theme";
import { paintLayer, paintPoints, type Rgb, type ToneLayer } from "@/lib/dither/bayer";
import { kashmirSky } from "@/lib/dither/kashmir-sky";
import { cn } from "@/lib/utils";

type LayerName =
  | "glow"
  | "limb"
  | "stars0"
  | "stars1"
  | "stars2"
  | "meteor"
  | "body"
  | "clouds"
  | "aura"
  | "far"
  | "mid"
  | "near";

/** Set once the moon's cue has shown itself, or the moon has been used. */
const CUE_SEEN = "sky-cue-seen";
/** When the cue shows itself on a first visit, and for how long (ms). */
const CUE_AT = 2500;
const CUE_FOR = 4000;

/** Any CSS color as RGB, via the canvas's own color parser. */
function toRgb(ctx: CanvasRenderingContext2D, color: string): Rgb {
  ctx.fillStyle = "#000";
  ctx.fillStyle = color;
  const hex = String(ctx.fillStyle);
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return [128, 128, 128];
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function cueSeen() {
  try {
    return localStorage.getItem(CUE_SEEN) !== null;
  } catch {
    // storage blocked: skip the cue rather than replay it on every visit
    return true;
  }
}

function rememberCue() {
  try {
    localStorage.setItem(CUE_SEEN, "1");
  } catch {
    // storage blocked: the cue may show again next visit, which is harmless
  }
}

/**
 * Each layer fades in once it's painted; the ranges also settle into place,
 * back to front. Layers never take the pointer: only the orb's button does.
 */
const depthLayer =
  "sky-depth pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 ease-snappy group-data-[ready]/sky:opacity-100";
const canvasBase = "absolute top-0 left-0 [image-rendering:pixelated]";
const settle =
  "translate-y-1.5 transition-[translate] duration-700 ease-snappy group-data-[ready]/sky:translate-y-0";

/**
 * The toggle cue (the orb's halo or longer rays, and the label beside it):
 * shown while the pointer is on the orb, after the hover delay floating UI
 * uses, or while the first-visit cue plays. It leaves at once.
 */
const cue = cn(
  "opacity-0 transition-opacity duration-200 ease-snappy",
  "[@media(hover:hover)]:group-has-[button:hover]/sky:opacity-100 [@media(hover:hover)]:group-has-[button:hover]/sky:delay-140",
  "group-data-[cue]/sky:opacity-100",
);

/**
 * The header illustration: Kashmir's ranges under the moon (or the sun).
 *
 * Drawn once per size and theme as ordered-dither layers, then left alone:
 * every bit of motion is CSS on the compositor, so nothing runs per frame on
 * the main thread. The layers drift apart as the page scrolls (the moon sets
 * behind the ridges), stars twinkle on two out-of-phase layers, the odd
 * shooting star crosses at night, and clouds drift by day. Reduced motion
 * keeps a still picture.
 *
 * The moon and the sun are drawn like the toggle's icons and are a second
 * theme toggle: pointing at one brings up a halo (or longer rays) and a
 * "Lights on/off" label, a first visit plays that cue once by itself, and a
 * click grows the new theme out of the orb. The scene is decorative and
 * hidden from assistive tech; the dock's toggle and `T` are the accessible
 * ways to switch.
 */
export function SkyScene() {
  const { toggle } = useToggleTheme();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const layers: Partial<Record<LayerName, HTMLCanvasElement>> = {};
    for (const canvas of root.querySelectorAll<HTMLCanvasElement>("canvas[data-layer]")) {
      layers[canvas.dataset.layer as LayerName] = canvas;
    }
    const probe = layers.limb?.getContext("2d");
    if (!probe) return;

    const build = () => {
      const width = root.clientWidth;
      const height = root.clientHeight;
      if (!width || !height) return;
      // Each dot is a whole number of device pixels (3 on retina, 2 otherwise),
      // so the upscaled grid stays crisp and even at any density.
      const dpr = window.devicePixelRatio || 1;
      const dot = (dpr >= 2 ? 3 : 2) / dpr;
      const sky = kashmirSky({ width, height, dot, dark: document.documentElement.classList.contains("dark") });
      const style = getComputedStyle(root);
      const ink = toRgb(probe, style.color);
      const page = toRgb(probe, style.backgroundColor);

      const prepare = (name: LayerName, gw: number, gh: number) => {
        const canvas = layers[name];
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return null;
        canvas.width = gw;
        canvas.height = gh;
        canvas.style.width = `${gw * dot}px`;
        canvas.style.height = `${gh * dot}px`;
        return ctx;
      };
      const paint = (name: LayerName, layer: ToneLayer | null, gw = sky.gw, gh = sky.gh) => {
        const ctx = prepare(name, layer ? gw : 1, layer ? gh : 1);
        if (ctx && layer) paintLayer(ctx, gw, gh, layer, ink, page);
      };

      paint("glow", sky.glow);
      paint("limb", sky.limb);
      paint("body", sky.body);
      paint("aura", sky.aura);
      paint("far", sky.far);
      paint("mid", sky.mid);
      paint("near", sky.near);
      paint("clouds", sky.clouds, sky.gw * 2);
      paint("meteor", sky.meteor && { tone: sky.meteor.tone }, sky.meteor?.gw, sky.meteor?.gh);
      sky.stars.forEach((points, k) => {
        const ctx = prepare(`stars${k}` as LayerName, sky.gw, sky.gh);
        if (ctx) paintPoints(ctx, sky.gw, sky.gh, points, ink);
      });

      // Where the orb's button and label sit, in the scene's CSS px.
      root.style.setProperty("--orb-x", `${sky.orb.x}px`);
      root.style.setProperty("--orb-y", `${sky.orb.y}px`);
      root.style.setProperty("--orb-r", `${sky.orb.r}px`);
      root.dataset.ready = "";
    };

    build();

    let frame = 0;
    let lastWidth = root.clientWidth;
    const resize = new ResizeObserver(() => {
      if (root.clientWidth === lastWidth) return;
      lastWidth = root.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(build);
    });
    resize.observe(root);

    // The theme flips the `dark` class on <html>. A mutation callback runs
    // before the view transition snapshots the new state, so the scene
    // repaints inside the theme's circular reveal.
    const theme = new MutationObserver(build);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    // First visit only: a few seconds in, the cue shows by itself, then goes.
    const timers: number[] = [];
    if (!cueSeen()) {
      timers.push(
        window.setTimeout(() => {
          // not if the moon was used in the meantime
          if (cueSeen()) return;
          root.dataset.cue = "";
          timers.push(
            window.setTimeout(() => {
              delete root.dataset.cue;
              rememberCue();
            }, CUE_FOR),
          );
        }, CUE_AT),
      );
    }

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      theme.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden
      className="group/sky relative h-(--sky-h) w-full overflow-hidden bg-background text-primary"
    >
      <div className={cn(depthLayer, "[--depth:0.55]")}>
        <canvas data-layer="glow" className={canvasBase} />
        <canvas data-layer="limb" className={canvasBase} />
        <canvas data-layer="stars0" className={canvasBase} />
        <canvas data-layer="stars1" className={cn(canvasBase, "sky-twinkle [--twinkle:5.2s]")} />
        <canvas data-layer="stars2" className={cn(canvasBase, "sky-twinkle [--twinkle:7.6s] [animation-delay:-2.4s]")} />
        <canvas data-layer="meteor" className="sky-meteor absolute top-[6%] left-[58%] [image-rendering:pixelated]" />
        <canvas data-layer="body" className={canvasBase} />
        <canvas data-layer="clouds" className={cn(canvasBase, "sky-drift")} />
        <canvas data-layer="aura" className={cn(canvasBase, cue)} />
      </div>
      <div className={cn(depthLayer, "[--depth:0.34]")}>
        <canvas data-layer="far" className={cn(canvasBase, settle)} />
      </div>
      <div className={cn(depthLayer, "delay-75 [--depth:0.2]")}>
        <canvas data-layer="mid" className={cn(canvasBase, settle, "delay-75")} />
      </div>
      <div className={cn(depthLayer, "delay-150 [--depth:0.08]")}>
        <canvas data-layer="near" className={cn(canvasBase, settle, "delay-150")} />
      </div>

      {/* Above the ranges but sinking with the sky, so it stays on the orb. */}
      <div className="sky-depth pointer-events-none absolute inset-0 [--depth:0.55]">
        <button
          type="button"
          tabIndex={-1}
          data-theme-toggle
          onClick={(e) => {
            rememberCue();
            delete rootRef.current?.dataset.cue;
            toggle(centreOf(e.currentTarget));
          }}
          className="pointer-events-auto absolute top-(--orb-y) left-(--orb-x) size-[calc(var(--orb-r)*2_+_1rem)] -translate-1/2 rounded-full"
        />
        <span
          className={cn(
            cue,
            "absolute top-(--orb-y) left-[calc(var(--orb-x)_-_var(--orb-r)*2.1)] -translate-x-full -translate-y-1/2",
            "inline-flex items-center gap-1.5 rounded-lg border border-border bg-popover py-1.5 pr-1.5 pl-2.5 text-xs pointer-coarse:pr-2.5 leading-none whitespace-nowrap text-popover-foreground shadow-(--glass-shadow)",
          )}
        >
          <span className="dark:hidden">Lights off</span>
          <span className="hidden dark:inline">Lights on</span>
          <kbd data-slot="kbd" className="rounded-sm bg-primary/8 px-1.5 py-1 leading-none text-on-surface-variant pointer-coarse:hidden">
            T
          </kbd>
        </span>
      </div>
    </div>
  );
}

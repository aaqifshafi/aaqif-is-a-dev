"use client";

import { useEffect, useRef } from "react";

import { FloatingHint } from "@/components/floating-hint";
import { centreOf, useToggleTheme } from "@/hooks/use-toggle-theme";
import { paintLayer, paintPoints, type Rgb, type ToneLayer } from "@/lib/dither/bayer";
import { kashmirSky, type FallLayer } from "@/lib/dither/kashmir-sky";
import { currentSeason } from "@/lib/kashmir-calendar";
import { currentMoonPhase } from "@/lib/moon-phase";
import type { ArrowSpec } from "@/lib/pixel-arrow";
import { cn } from "@/lib/utils";

type LayerName =
  | "airglow"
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
  | "near"
  | "lake"
  | "glints0"
  | "glints1"
  | "shore"
  | "crowns"
  | "smoke"
  | "shikara"
  | "snowFar"
  | "snowNear"
  | "leaves";

/**
 * The orb's hint: from the note, a pixel arrow curving up to the orb's left.
 * On a phone the ranges climb too close to the orb for that, so the note sits
 * up in the clear sky and the arrow dips down to the orb's upper left.
 */
const ORB_ARROW = { from: [0, 10], via: [9, 10], to: [17, 2] } as const satisfies ArrowSpec;
const ORB_ARROW_NARROW = { from: [0, 0], via: [8, 0], to: [14, 6] } as const satisfies ArrowSpec;

/** How fast the shikara crosses the lake, in dots per second (one dot per step). */
const SAIL_DOTS_PER_SECOND = 6.5;

/** Any CSS color as RGB, via the canvas's own color parser. */
function toRgb(ctx: CanvasRenderingContext2D, color: string): Rgb {
  ctx.fillStyle = "#000";
  ctx.fillStyle = color;
  const hex = String(ctx.fillStyle);
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return [128, 128, 128];
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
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
 * Shown while the pointer is on the orb, after the hover delay floating UI
 * uses, and gone the moment it leaves: the orb's halo (or longer rays). On
 * the orb's hint it only brings the hint early, before it's due; once due,
 * the hint stays whatever the pointer does.
 */
const onOrb =
  "[@media(hover:hover)]:group-has-[button:hover]/sky:opacity-100 [@media(hover:hover)]:group-has-[button:hover]/sky:delay-140";
const cue = cn("opacity-0 transition-opacity duration-200 ease-snappy", onOrb);

/** A hint's note in the sky knocks out the stars and dither behind it, like a label on a map. */
const skyNote = "-mx-1 rounded-sm bg-background px-1 py-0.5";

/** What the orb does, in the hint's words: the light it would switch to. */
const orbLabel = (
  <>
    <span className="dark:hidden">lights off</span>
    <span className="hidden dark:inline">lights on</span>
  </>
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
 * It follows Kashmir's real calendar, read once on mount: the moon is
 * tonight's phase, and the season is the one Kashmir is in (snow through the
 * chillai, falling in hard pixel steps; chinars turning in autumn; almonds in
 * blossom in spring). `?season=<id>` and `?moon=<0..1>` force them, for
 * previews.
 *
 * The moon and the sun are drawn like the toggle's icons and are a second
 * theme toggle. A floating hint ("// lights on", or off) points a pixel arrow
 * at the orb 1.8s after it comes into view, and stays, on every visit and
 * after every click. Pointing at the orb brings a halo round the moon (or
 * longer rays on the sun). A click grows the new theme out of the orb. The
 * scene is decorative and hidden from assistive tech; the dock's toggle and
 * `T` are the accessible ways to switch.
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
    const season = currentSeason();
    const moon = currentMoonPhase();

    const build = () => {
      const width = root.clientWidth;
      const height = root.clientHeight;
      if (!width || !height) return;
      // Each dot is a whole number of device pixels (3 on retina, 2 otherwise),
      // so the upscaled grid stays crisp and even at any density.
      const dpr = window.devicePixelRatio || 1;
      const dot = (dpr >= 2 ? 3 : 2) / dpr;
      const dark = document.documentElement.classList.contains("dark");
      const sky = kashmirSky({ width, height, dot, dark, season, moon });
      const style = getComputedStyle(root);
      const ink = toRgb(probe, style.color);
      const page = toRgb(probe, style.backgroundColor);
      const chinar = toRgb(probe, style.getPropertyValue("--sky-chinar"));
      const blossom = toRgb(probe, style.getPropertyValue("--sky-blossom"));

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
      const paint = (name: LayerName, layer: ToneLayer | null, gw = sky.gw, gh = sky.gh, color = ink) => {
        const ctx = prepare(name, layer ? gw : 1, layer ? gh : 1);
        if (ctx && layer) paintLayer(ctx, gw, gh, layer, color, page);
      };
      // A falling strip, and how far its loop moves it, in dots: one scene
      // down and `drift` left, a dot per step (the `sky-snow` utility).
      const fall = (name: LayerName, layer: FallLayer | null, color = ink) => {
        paint(name, layer, layer?.gw, layer?.gh, color);
        const canvas = layers[name];
        if (!canvas) return;
        // out of season the strip stays hidden, so its loop never runs
        canvas.hidden = !layer;
        if (!layer) return;
        canvas.style.setProperty("--snow-steps", String(sky.gh));
        canvas.style.setProperty("--snow-drift-steps", String(layer.drift));
        canvas.style.setProperty("--snow-drift", `${layer.drift * dot}px`);
      };

      paint("airglow", sky.airglow);
      paint("glow", sky.glow);
      paint("limb", sky.limb);
      paint("body", sky.body);
      paint("aura", sky.aura);
      paint("far", sky.far);
      paint("mid", sky.mid);
      paint("near", sky.near);
      paint("lake", sky.lake);
      paint("glints0", sky.glints[0]);
      paint("glints1", sky.glints[1]);
      paint("shore", sky.shore);
      paint("crowns", sky.crowns, sky.gw, sky.gh, sky.crowns?.tint === "blossom" ? blossom : chinar);

      // The shikara's strip lies across the lake; its loop slides it one
      // scene to the right, a dot per step (the `sky-sail` utility).
      paint("shikara", sky.shikara, sky.shikara.gw, sky.shikara.gh);
      const boat = layers.shikara;
      if (boat) {
        boat.style.top = `${sky.shikara.top * dot}px`;
        boat.style.setProperty("--sail-steps", String(sky.gw));
        boat.style.setProperty("--sail-time", `${(sky.gw / SAIL_DOTS_PER_SECOND).toFixed(1)}s`);
      }
      // The smoke's flipbook shows a frame at a time through its window, which
      // sits over the chimneys (the `sky-smoke` utility). No smoke, no loop.
      const smoke = sky.smoke;
      paint("smoke", smoke, smoke?.gw, smoke?.gh);
      const flipbook = layers.smoke?.parentElement;
      if (flipbook) {
        flipbook.hidden = !smoke;
        if (smoke) {
          flipbook.style.top = `${smoke.top * dot}px`;
          flipbook.style.height = `${(smoke.gh / smoke.frames) * dot}px`;
          layers.smoke?.style.setProperty("--smoke-frames", String(smoke.frames));
        }
      }

      fall("snowFar", sky.snow?.far ?? null);
      fall("snowNear", sky.snow?.near ?? null);
      fall("leaves", sky.leaves, chinar);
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

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      theme.disconnect();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden
      className="group/sky relative h-(--sky-h) w-full overflow-hidden bg-background text-primary"
    >
      <div className={cn(depthLayer, "[--depth:0.55]")}>
        <canvas data-layer="airglow" className={canvasBase} />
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
      {/* The valley floor moves with the page; the ranges sink behind its shore. */}
      <div className={cn(depthLayer, "delay-200 [--depth:0]")}>
        <canvas data-layer="lake" className={canvasBase} />
        {/* The moon's path shimmers: two sets of glints crossfading. */}
        <canvas data-layer="glints0" className={cn(canvasBase, "sky-twinkle [--twinkle:2.6s]")} />
        <canvas data-layer="glints1" className={cn(canvasBase, "sky-twinkle [--twinkle:2.6s] [animation-delay:-1.3s]")} />
        <canvas data-layer="shore" className={canvasBase} />
        <canvas data-layer="crowns" className={canvasBase} />
        <div data-window="smoke" className="absolute left-0 w-full overflow-hidden">
          <canvas data-layer="smoke" className={cn(canvasBase, "sky-smoke")} />
        </div>
        <canvas data-layer="shikara" className={cn(canvasBase, "sky-sail")} />
        {/* In front of everything: far flakes, then near ones. */}
        <canvas data-layer="snowFar" className={cn(canvasBase, "sky-snow [--snow-fall:16s]")} />
        <canvas data-layer="snowNear" className={cn(canvasBase, "sky-snow [--snow-fall:10s]")} />
        <canvas data-layer="leaves" className={cn(canvasBase, "sky-snow [--snow-fall:26s]")} />
      </div>

      {/* Above the ranges but sinking with the sky, so it stays on the orb. */}
      <div className="sky-depth pointer-events-none absolute inset-0 [--depth:0.55]">
        <button
          type="button"
          tabIndex={-1}
          data-theme-toggle
          onClick={(e) => toggle(centreOf(e.currentTarget))}
          className="pointer-events-auto absolute top-(--orb-y) left-(--orb-x) size-[calc(var(--orb-r)*2_+_1rem)] -translate-1/2 rounded-full"
        />
        {/* The arrow's tip is a corner of the hint, set just outside the moon's
            halo, or clear of the sun's rays: the top right corner beside the
            orb, the bottom right one above it on a phone. */}
        <FloatingHint
          delay={1800}
          arrow={ORB_ARROW}
          label={orbLabel}
          noteClassName={skyNote}
          className={cn(
            onOrb,
            "top-[calc(var(--orb-y)_+_var(--orb-r)*0.1)] hidden items-end gap-1 sm:flex",
            "right-[calc(100%_-_var(--orb-x)_+_var(--orb-r)*2.15)] dark:right-[calc(100%_-_var(--orb-x)_+_var(--orb-r)*1.8)]",
          )}
        />
        <FloatingHint
          delay={1800}
          arrow={ORB_ARROW_NARROW}
          label={orbLabel}
          noteClassName={skyNote}
          className={cn(
            onOrb,
            "items-start gap-1 sm:hidden",
            "right-[calc(100%_-_var(--orb-x)_+_var(--orb-r)*1.9)] bottom-[calc(100%_-_var(--orb-y)_+_var(--orb-r)*0.9)]",
            "dark:right-[calc(100%_-_var(--orb-x)_+_var(--orb-r)*1.05)] dark:bottom-[calc(100%_-_var(--orb-y)_+_var(--orb-r)*0.55)]",
          )}
        />
      </div>
    </div>
  );
}

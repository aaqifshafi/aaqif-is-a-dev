/**
 * Ordered (Bayer) dithering: tone in, dots out.
 *
 * Every layer of a scene is a tone map (0 = bare, 1 = every dot inked) plus an
 * optional solid mask. A dot is inked when its tone beats the 8×8 Bayer
 * threshold at that position. Unlike noise dithering, the pattern is regular
 * and fixed in place, so gradients read as clean graduated texture and nothing
 * shimmers when a layer moves.
 */

export type Rgb = readonly [number, number, number];

/** A layer to paint: `tone` per dot, and where `solid` is set the layer is opaque page color. */
export type ToneLayer = {
  tone: Float32Array;
  /** 1 where the layer occludes what is behind it (a mountain's body). */
  solid?: Uint8Array;
  /**
   * Ink strength of the dots, 0..1: one value for the whole layer, or one per
   * dot (a dim mist in front of bright snow, a crest fading on its shaded side).
   */
  alpha?: number | Float32Array;
};

const BAYER8 = [
  0, 32, 8, 40, 2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
] as const;

/** The threshold a tone must beat at dot (x, y). */
export function threshold(x: number, y: number): number {
  return (BAYER8[((y & 7) << 3) | (x & 7)] + 0.5) / 64;
}

function pack(r: number, g: number, b: number, a: number): number {
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/** Paint a tone layer into a canvas sized `gw × gh` dots. */
export function paintLayer(
  ctx: CanvasRenderingContext2D,
  gw: number,
  gh: number,
  layer: ToneLayer,
  ink: Rgb,
  page: Rgb,
): void {
  const image = ctx.createImageData(gw, gh);
  const px = new Uint32Array(image.data.buffer);
  const { tone, solid, alpha = 1 } = layer;
  // An inked dot on an opaque body is pre-blended with the page color, so the
  // pixel stays opaque and still occludes the layers behind it.
  const mix = (c: number, a: number) => Math.round(page[c] + (ink[c] - page[c]) * a);
  const onBody = (a: number) => pack(mix(0, a), mix(1, a), mix(2, a), 255);
  const onSky = (a: number) => pack(ink[0], ink[1], ink[2], Math.round(255 * a));
  const body = pack(page[0], page[1], page[2], 255);
  const flat = typeof alpha === "number";
  const bodyDot = flat ? onBody(alpha) : 0;
  const skyDot = flat ? onSky(alpha) : 0;

  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const i = y * gw + x;
      const dot = tone[i] > threshold(x, y);
      if (solid?.[i]) px[i] = !dot ? body : flat ? bodyDot : onBody(alpha[i]);
      else px[i] = !dot ? 0 : flat ? skyDot : onSky(alpha[i]);
    }
  }
  ctx.putImageData(image, 0, 0);
}

/** Single dots at their own strength (stars), on a transparent layer. */
export function paintPoints(
  ctx: CanvasRenderingContext2D,
  gw: number,
  gh: number,
  points: readonly { x: number; y: number; a: number }[],
  ink: Rgb,
): void {
  const image = ctx.createImageData(gw, gh);
  const px = new Uint32Array(image.data.buffer);
  for (const p of points) {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    if (x < 0 || y < 0 || x >= gw || y >= gh) continue;
    px[y * gw + x] = pack(ink[0], ink[1], ink[2], Math.round(255 * p.a));
  }
  ctx.putImageData(image, 0, 0);
}

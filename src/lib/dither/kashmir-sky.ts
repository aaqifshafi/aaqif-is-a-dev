import type { ToneLayer } from "@/lib/dither/bayer";
import { dalLake, type FlipbookLayer, type SailLayer, type SkyTint } from "@/lib/dither/kashmir-valley";
import { clamp, fbm, ridge, rng, smooth, vnoise } from "@/lib/dither/noise";
import type { KashmirSeason } from "@/lib/kashmir-calendar";

export type { FlipbookLayer, SailLayer, SkyTint };

export type StarPoint = { x: number; y: number; a: number };

/**
 * Things falling in front of the valley (snowflakes, chinar leaves), on a
 * strip two scenes tall and `drift` dots wider than the scene. Every one is
 * drawn twice, its twin a scene higher and `drift` dots to the right, so
 * sliding the strip down one scene and left `drift` dots loops seamlessly,
 * as the clouds' strip does sideways.
 */
export type FallLayer = ToneLayer & {
  /** Strip size in dots. */
  gw: number;
  gh: number;
  /** Dots the strip moves left for each scene it falls. */
  drift: number;
};

/** One painted state of the header scene: every layer, back to front. */
export type SkyLayers = {
  /** Grid size in dots. */
  gw: number;
  gh: number;
  /** Night only: a faint airglow hugging the ranges, thinning upward. */
  airglow: ToneLayer | null;
  /** The moon's glow, a soft field of dim dots (night); empty by day. */
  glow: ToneLayer;
  /** The moon's unlit limb, a faint line completing its disc (night); empty by day. */
  limb: ToneLayer;
  /** The moon at its phase, or the sun as a ring with rays, like the toggle's icon. */
  body: ToneLayer;
  /** Shown while the pointer is on the orb: a halo round the moon, longer rays on the sun. */
  aura: ToneLayer;
  /**
   * Stars, in three groups: steady, and two that twinkle out of phase. The
   * Milky Way's faint stars join the first and last, in a band well clear of
   * the moon. Empty by day.
   */
  stars: [StarPoint[], StarPoint[], StarPoint[]];
  /** Day clouds on a strip two scenes wide, so it can drift and wrap seamlessly. */
  clouds: ToneLayer | null;
  /** The three ranges, far to near: snow peaks, a calmer middle range, and a ridge of deodar forest. Each occludes what is behind it. */
  far: ToneLayer;
  mid: ToneLayer;
  near: ToneLayer;
  /** Dal Lake, from the far shore to the scene's foot: the shore's echo, lamps' streaks, ice, the steady glints of the moon's path. */
  lake: ToneLayer;
  /** The rest of the path's glints, in two sets that crossfade so the water shimmers. */
  glints: [ToneLayer, ToneLayer];
  /** The far shore: poplars, willows, houses and houseboats at the waterline. */
  shore: ToneLayer;
  /** The crowns of the trees in season on the shore, dotted in `tint`: autumn's chinars, spring's almonds. */
  crowns: (ToneLayer & { tint: SkyTint }) | null;
  /** Chimney smoke rising a dot at a time, as a flipbook (every season but summer). */
  smoke: FlipbookLayer | null;
  /** A shikara crossing the lake, on a strip that slides and wraps. */
  shikara: SailLayer;
  /** Snow falling in the chillai: far flakes (single dots, slower) and near ones (larger, faster). */
  snow: { far: FallLayer; near: FallLayer } | null;
  /** Chinar leaves drifting down in autumn, in the chinar color. */
  leaves: FallLayer | null;
  /** A shooting star's streak (night only), on its own small grid. */
  meteor: { tone: Float32Array; gw: number; gh: number } | null;
  /** The moon (or sun) in CSS px from the scene's top left, for the click target. */
  orb: { x: number; y: number; r: number };
};

export type SkyOptions = {
  /** Scene size in CSS px. */
  width: number;
  height: number;
  /** CSS px per dot. */
  dot: number;
  dark: boolean;
  /** The part of Kashmir's year to draw. Summer is the plain scene. */
  season: KashmirSeason;
  /** The moon's phase in [0, 1): 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
  moon: number;
};

/**
 * What each part of Kashmir's year does to the scene. Summer is the plain
 * scene; the others move the snow, plant trees in season on the shore,
 * freeze the lake or set something falling.
 */
type SeasonLook = {
  /** Where the far range's snow begins, as a share of the scene's height (a larger share is further down). */
  snowline: number;
  /** How far down the mid range's snow caps reach, against summer's. */
  caps: number;
  /** Snow lying deep on the ranges, the foothills, the deodars' tiers and the roofs: 0 none, 1 all of it. */
  cover: number;
  /** Snow falling: 0 none, 1 a heavy fall. */
  snowfall: number;
  /** Trees in season on the shore. Chinars also shed leaves. */
  trees: "chinar" | "almond" | null;
  /** The lake frozen out from the shore. */
  ice: boolean;
  /** Poplars and willows bare of leaves. */
  bare: boolean;
  /** Smoke from the chimneys. */
  smoke: boolean;
};

const SEASONS: Record<KashmirSeason, SeasonLook> = {
  spring: { snowline: 0.46, caps: 1.2, cover: 0, snowfall: 0, trees: "almond", ice: false, bare: false, smoke: true },
  summer: { snowline: 0.42, caps: 1, cover: 0, snowfall: 0, trees: null, ice: false, bare: false, smoke: false },
  autumn: { snowline: 0.42, caps: 1, cover: 0, snowfall: 0, trees: "chinar", ice: false, bare: false, smoke: true },
  "early-winter": { snowline: 0.5, caps: 1.4, cover: 0, snowfall: 0, trees: null, ice: false, bare: true, smoke: true },
  "chillai-kalan": { snowline: 0.72, caps: 3.2, cover: 1, snowfall: 1, trees: null, ice: true, bare: true, smoke: true },
  "chillai-khurd": { snowline: 0.72, caps: 3.2, cover: 1, snowfall: 0.5, trees: null, ice: false, bare: true, smoke: true },
  "chillai-bachi": { snowline: 0.52, caps: 2, cover: 0.55, snowfall: 0.22, trees: null, ice: false, bare: true, smoke: true },
};

/**
 * Where the scene's bands sit, as shares of its height. A range's crest
 * swings between `floor - amp` (its peaks) and `floor`; the far shore stands
 * on `shore`, and the lake fills the scene below it.
 */
const BANDS = {
  far: { floor: 0.9, amp: 0.6 },
  mid: { floor: 0.79, amp: 0.3 },
  near: { floor: 0.84, amp: 0.17 },
  shore: 0.8,
} as const;

/** The airglow over the ranges: its peak tone, where it peaks and how far it rises (shares of the height). */
const AIRGLOW = { tone: 0.15, base: 0.66, rise: 0.13, ink: 0.32 } as const;

/** The Milky Way: its half-width (share of the height), and how many faint stars it gathers per CSS px² of scene. */
const MILKY_WAY = { half: 0.14, stars: 1 / 260 } as const;

const METEOR = { w: 64, h: 24 } as const;

/** How far the crest is smoothed when reading a face's light, finest first (CSS px). */
const RADII = [2, 6, 14, 30, 60] as const;

/** A deodar: a tiered cone standing on the near ridge (CSS px). */
type Deodar = { X: number; base: number; h: number; w: number };

/**
 * A deodar by day, inside its unbroken outline: the half turned to the sun
 * washed lighter than the half in shade, so the forest reads as an aquatint
 * rather than a solid band.
 */
const DAY_DEODAR = { lit: 0.56, shade: 0.86 } as const;

/**
 * A deodar by night: a black silhouette with moonlight on its moonward rim, a
 * one-dot line brightest at the tip and fading out `reach` of the way down
 * the tree. `ink` is the tip's, `gain` how much a thin moon dims it.
 */
const NIGHT_DEODAR = { reach: 0.45, ink: 0.95, gain: 0.3 } as const;

/**
 * At night the faces of the ranges go dark just above the forest, over `rise`
 * of the scene's height, so the trees' lit rims stand clear of the dotted
 * faces behind them. The forest is the near ridge's deodars, and the shore's
 * poplars and roofs, which stand up to `shore` of the height above the water.
 * Crests there keep `crest` of their ink.
 */
const FOREST_QUIET = { rise: 0.1, shore: 0.09, crest: 0.5 } as const;

/**
 * A deodar's half-width at `down` (0 at its tip, 1 at its foot), as a share
 * of its full half-width: tiers that each flare out from narrow to wide, the
 * next one starting narrower again, so the cone reads as stacked branches.
 */
function deodarHalf(down: number, tiers: number): number {
  const t = clamp(down) * tiers;
  const k = Math.min(tiers - 1, Math.floor(t));
  const start = (k / tiers) * 0.5;
  const full = (k + 1) / tiers;
  return start + (full - start) * (t - k);
}

/** Dots stamped for one falling thing, from its top left. */
type Stamp = readonly (readonly [number, number])[];

const FLAKE: Stamp = [[0, 0]];
const BIG_FLAKE: Stamp = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
];
const LEAVES: readonly Stamp[] = [
  [
    [0, 0],
    [1, 0],
    [0, 1],
  ],
  [
    [0, 0],
    [1, 1],
  ],
  [
    [1, 0],
    [0, 1],
  ],
];

/**
 * The header scene: Dal Lake under the Pir Panjal, as layered ordered-dither.
 *
 * Three ranges stand behind the lake, each a silhouette with an unbroken
 * crest line: the far snow peaks, a calmer middle range, and a near ridge of
 * deodar forest. Night is lit like a stippled nocturne: the moon glows at its
 * phase, the faces turned to it catch its light (brightest on the snow up
 * high), crests dim on their shaded flanks, the deodars stand black with
 * their moonward edges lit, and mist lies in streaks along the shore. An
 * airglow hangs over the ranges and the Milky Way rises on the far side of
 * the sky.
 * Day: the same ranges as an aquatint, the faces turned from the sun hatched
 * and thinning into haze, the deodars inked. The moon is drawn at its phase
 * and the sun as a ring with rays, like the toggle.
 *
 * The valley floor is Dal Lake (`dalLake`): poplars, willows, houses and
 * houseboats on the far shore, their echo on the water, the moon's path, and
 * a shikara crossing it.
 *
 * The scene follows Kashmir's year: the snow comes down the ranges in winter
 * and lies on the foothills and the roofs through the chillai while more
 * falls, and the lake freezes at the edge in Chillai Kalan; chinars turn and
 * shed on the shore in autumn; almonds blossom in spring.
 *
 * Everything is measured in CSS px, so the drawing is the same at any pixel
 * density; only the dot grid changes. Small things (trees, houses, boats) are
 * sized in dots, so they keep their shape on a coarser grid.
 */
export function kashmirSky({ width: W, height: H, dot, dark, season, moon }: SkyOptions): SkyLayers {
  const look = SEASONS[season];
  const gw = Math.ceil(W / dot);
  const gh = Math.ceil(H / dot);
  const n = gw * gh;
  const R = rng(7);
  const narrow = W < 520;
  /** Things sized in dots grow with a coarser grid, so they keep their shape. */
  const s = Math.max(1, dot);
  /** How much light the moon gives: its lit share, so a crescent lights the night less than a full moon. */
  const shine = dark ? (1 - Math.cos(2 * Math.PI * moon)) / 2 : 1;
  /** Night light on the near things, dimmer under a thin moon. */
  const rimGain = 0.55 + 0.45 * shine;

  const orb = {
    x: W * (narrow ? 0.73 : 0.77),
    y: H * (narrow ? 0.34 : 0.33),
    r: clamp(H * 0.115, 13, 22),
  };

  // The far shore's line, the first row of the lake. The ranges stand above it.
  const wy = Math.round((H * BANDS.shore) / dot);
  const shoreY = wy * dot;

  // Ridgelines in CSS px (y of the crest for every dot column), far to near.
  const profile = (seed: number, freq: number, band: { floor: number; amp: number }, offset: number) => {
    const line = new Float32Array(gw);
    for (let x = 0; x < gw; x++) line[x] = H * (band.floor - band.amp * ridge(x * dot + offset, seed, freq));
    return line;
  };
  const far = profile(11, 1 / 230, BANDS.far, 40);
  const mid = profile(13, 1 / 170, BANDS.mid, 400);
  const near = profile(23, 1 / 120, BANDS.near, 900);
  const heroX = W * (narrow ? 0.26 : 0.3);
  for (let x = 0; x < gw; x++) {
    const X = x * dot;
    far[x] -= H * 0.16 * Math.exp(-(((X - heroX) / (narrow ? 52 : 74)) ** 2)); // a hero peak
    const valley = Math.exp(-(((X - orb.x) / (orb.r * 3)) ** 2)); // the moon rises over a saddle
    far[x] += H * 0.18 * valley;
    mid[x] += H * 0.06 * valley;
  }

  // Deodars on the near ridge: tiered cones in groves, one row along the
  // crest (seen against the range behind) and one lower on the slope, in
  // front of it. Each is drawn on its own, so its edges can catch the moon.
  const T = rng(31);
  const deodars: Deodar[] = [];
  for (const row of [0, 1]) {
    for (let X = T() * 6 + row * 11; X < W; ) {
      const grove = vnoise(X / 90, row * 3.7, 41);
      const h = (7 + T() * 5) * (0.8 + 0.4 * grove) * (row ? 0.85 : 1) * s;
      const w = h * (0.36 + T() * 0.06);
      X += grove > 0.5 ? w * (0.85 + T() * 0.6) : w * 2 + T() * 30;
      if (grove < (row ? 0.56 : 0.36)) continue;
      const g = near[clamp(Math.round(X / dot), 0, gw - 1)];
      const base = g + (row ? 3 + T() * 5 : 2) * s;
      if (base > shoreY - 3 * s) continue; // never at the water
      deodars.push({ X, base, h, w });
    }
  }
  const treeOf = new Int16Array(n).fill(-1);
  deodars.forEach((t, k) => {
    const tiers = t.h >= 10 * s ? 4 : t.h >= 7.5 * s ? 3 : 2;
    const top = t.base - t.h;
    for (let y = Math.max(0, Math.floor(top / dot)); y < gh && y * dot < t.base; y++) {
      const half = t.w * deodarHalf((y * dot - top) / t.h, tiers);
      const x1 = Math.min(gw - 1, Math.round((t.X + half) / dot));
      for (let x = Math.max(0, Math.round((t.X - half) / dot)); x <= x1; x++) treeOf[y * gw + x] = k;
    }
  });

  // Where each range is solid, and its crest: any solid dot with open sky
  // above or beside it, so the line stays unbroken down steep flanks.
  const solidOf = (line: Float32Array) => {
    const mask = new Uint8Array(n);
    for (let x = 0; x < gw; x++) for (let y = Math.max(0, Math.ceil(line[x] / dot)); y < gh; y++) mask[y * gw + x] = 1;
    return mask;
  };
  const farSolid = solidOf(far);
  const midSolid = solidOf(mid);
  const nearSolid = solidOf(near);
  for (let i = 0; i < n; i++) if (treeOf[i] >= 0) nearSolid[i] = 1;
  const isCrest = (mask: Uint8Array, x: number, y: number) => {
    const i = y * gw + x;
    return y === 0 || !mask[i - gw] || (x > 0 && !mask[i - 1]) || (x < gw - 1 && !mask[i + 1]);
  };
  // The near ridge's top in each column, trees included (CSS px), and its first row.
  const nearTop = new Float32Array(gw);
  const nearRow = new Int32Array(gw);
  for (let x = 0; x < gw; x++) {
    let y = 0;
    while (y < gh && !nearSolid[y * gw + x]) y++;
    nearRow[x] = y;
    nearTop[x] = y * dot;
  }

  const boxBlur = (line: Float32Array, radius: number) => {
    const k = Math.max(1, Math.round(radius / dot));
    const at = (x: number) => line[clamp(x, 0, gw - 1)];
    const out = new Float32Array(gw);
    let sum = 0;
    for (let x = -k; x <= k; x++) sum += at(x);
    for (let x = 0; x < gw; x++) {
      out[x] = sum / (2 * k + 1);
      sum += at(x + k + 1) - at(x - k);
    }
    return out;
  };
  // How squarely a crest turns to the light (upper right), 0..1, read off its slope.
  const slopeLight = (line: Float32Array, radius: number) => {
    const smoothed = boxBlur(line, radius);
    const k = Math.max(1, Math.round(radius / dot));
    const out = new Float32Array(gw);
    for (let x = 0; x < gw; x++) {
      out[x] = smooth(-0.35, 0.35, (smoothed[Math.min(gw - 1, x + k)] - smoothed[Math.max(0, x - k)]) / (2 * k * dot));
    }
    return out;
  };

  // How squarely each dot of a range's face turns to the light (upper right),
  // 0..1, over the rows from `y0` to `y1` (the part of the face that shows).
  // It is read off the crest's slope above, smoothed more the further down
  // the face, so a small summit shades only its own top and the lower slopes
  // follow the big faces. The boundary always leans down to the left, by
  // varying amounts, and wanders, like a spur; then it is softened sideways
  // into a short ramp. A vertical ramp would line Bayer's sparse dots up into
  // seams.
  const lightOf = (line: Float32Array, seed: number, y0: number, y1: number) => {
    const slopes = RADII.map((radius) => {
      const smoothed = boxBlur(line, radius);
      const k = Math.max(1, Math.round(radius / dot));
      const out = new Float32Array(gw);
      for (let x = 0; x < gw; x++) {
        out[x] = (smoothed[Math.min(gw - 1, x + k)] - smoothed[Math.max(0, x - k)]) / (2 * k * dot);
      }
      return out;
    });
    const lean = new Float32Array(gw);
    for (let x = 0; x < gw; x++) lean[x] = 0.45 + 0.3 * (2 * vnoise((x * dot) / 60, 0, seed) - 1);
    const raw = new Float32Array(n);
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < gw; x++) {
        const dd = Math.max(0, y * dot - line[x]);
        if (dd <= 0) continue;
        const wander = 10 * (2 * fbm((x * dot) / 26, (y * dot) / 22, seed + 3, 2) - 1) * smooth(0, 14, dd);
        const sx = clamp(Math.round(x + (dd * lean[x] + wander) / dot), 0, gw - 1);
        const t = Math.min(Math.log2(1 + dd / 6), RADII.length - 1);
        const a = Math.floor(t);
        const b = Math.min(RADII.length - 1, a + 1);
        const slope = slopes[a][sx] + (slopes[b][sx] - slopes[a][sx]) * (t - a);
        raw[y * gw + x] = smooth(-0.35, 0.35, slope);
      }
    }
    const k = Math.max(1, Math.round(7 / dot));
    const light = new Float32Array(n);
    for (let y = y0; y < y1; y++) {
      const row = y * gw;
      const at = (x: number) => raw[row + clamp(x, 0, gw - 1)];
      let sum = 0;
      for (let x = -k; x <= k; x++) sum += at(x);
      for (let x = 0; x < gw; x++) {
        light[row + x] = sum / (2 * k + 1);
        sum += at(x + k + 1) - at(x - k);
      }
    }
    return light;
  };
  // Only the rows where a face shows: from its highest crest to just below the next range's lowest.
  const rows = (line: Float32Array, next: Float32Array) => {
    let top = gh;
    let bottom = 0;
    for (let x = 0; x < gw; x++) {
      top = Math.min(top, Math.floor(line[x] / dot));
      bottom = Math.max(bottom, Math.ceil((next[x] + H * 0.04) / dot) + 1);
    }
    return [clamp(top, 0, gh), clamp(bottom, 0, wy)] as const;
  };
  const farRows = rows(far, mid);
  const midRows = rows(mid, nearTop);
  const farLight = lightOf(far, 71, farRows[0], farRows[1]);
  const midLight = lightOf(mid, 73, midRows[0], midRows[1]);
  const nearLight = slopeLight(near, 14);

  // At night the faces behind the forest go dark as they come down to it
  // (`FOREST_QUIET`). The quiet follows the near ridge's top, trees included,
  // spread sideways and smoothed, so it lies along the forest as one band
  // rather than dipping between every pair of trees; and it never comes
  // lower than the tops of the shore's poplars and roofs.
  const forestTop = new Float32Array(gw);
  if (dark) {
    const k = Math.max(1, Math.round(10 / dot));
    const shoreTops = shoreY - H * FOREST_QUIET.shore;
    for (let x = 0; x < gw; x++) {
      let top = Math.min(nearTop[x], shoreTops);
      for (let d = -k; d <= k; d++) top = Math.min(top, nearTop[clamp(x + d, 0, gw - 1)]);
      forestTop[x] = top;
    }
    forestTop.set(boxBlur(forestTop, 10));
  }
  /** 0 just above the forest, 1 once clear of it; always 1 by day. */
  const quiet = (x: number, Y: number) => (dark ? smooth(0, H * FOREST_QUIET.rise, forestTop[x] - Y) : 1);
  const crestQuiet = (x: number, Y: number) => FOREST_QUIET.crest + (1 - FOREST_QUIET.crest) * quiet(x, Y);

  // Snow lying on the foothills; where it is thinning it lies in patches.
  const snowy = look.cover > 0;
  const patch = new Float32Array(gw);
  if (snowy) {
    for (let x = 0; x < gw; x++) {
      const edge = 1 - look.cover;
      patch[x] = look.cover >= 1 ? 1 : smooth(edge - 0.12, edge + 0.12, vnoise((x * dot) / 22, 0, 61));
    }
  }

  const glow = new Float32Array(n);
  const limb = new Float32Array(n);
  const body = new Float32Array(n);
  const aura = new Float32Array(n);
  const farTone = new Float32Array(n);
  const midTone = new Float32Array(n);
  const nearTone = new Float32Array(n);
  // Ink strength per dot at night: bright snow, crests and edges by their light.
  const farInk = new Float32Array(n).fill(1);
  const midInk = new Float32Array(n).fill(0.85);
  const nearInk = new Float32Array(dark ? n : 0);

  // The moon at its phase. The terminator is an ellipse across the disc; the
  // lit side faces the sun below the horizon: the right while waxing, the
  // left while waning, turned a little toward the ground.
  const waxing = moon < 0.5;
  const tilt = 0.4;
  const sunX = (waxing ? 1 : -1) * Math.cos(tilt);
  const sunY = Math.sin(tilt);
  const terminator = Math.cos(2 * Math.PI * moon);
  const litAt = (dx: number, dy: number) => {
    const u = (dx * sunX + dy * sunY) / orb.r;
    const v = (dy * sunX - dx * sunY) / orb.r;
    return u > terminator * Math.sqrt(Math.max(0, 1 - v * v));
  };

  // The orb, drawn only in the box its glow reaches.
  const reach = orb.r * 4.6;
  for (let y = Math.max(0, Math.floor((orb.y - reach) / dot)); y < gh && y * dot <= orb.y + reach; y++) {
    for (let x = Math.max(0, Math.floor((orb.x - reach) / dot)); x < gw && x * dot <= orb.x + reach; x++) {
      const i = y * gw + x;
      const dx = x * dot - orb.x;
      const dy = y * dot - orb.y;
      const d = Math.hypot(dx, dy);
      if (dark) {
        // The lit part of the disc; the limb is a faint line round the rest,
        // so even a new moon leaves a ring to find.
        if (d <= orb.r && litAt(dx, dy)) body[i] = 1;
        if (Math.abs(d - orb.r) < dot * 0.55) {
          const inward = (orb.r - dot * 0.5) / Math.max(d, 1e-6);
          if (!litAt(dx * inward, dy * inward)) limb[i] = 1;
        }
        if (Math.abs(d - orb.r * 1.6) < dot * 0.6) aura[i] = 1;
        // a gaussian falloff keeps the glow round; a longer tail turns boxy in Bayer
        if (d > orb.r) glow[i] = 0.5 * Math.exp(-(((d - orb.r) / (orb.r * 1.1)) ** 2));
      } else {
        // A ring with eight short rays; on hover the rays reach further.
        if (Math.abs(d - orb.r) < dot * 0.6) body[i] = 1;
        const a = Math.atan2(dy, dx);
        const off = Math.abs(d * Math.sin(a - Math.round(a / (Math.PI / 4)) * (Math.PI / 4)));
        if (off < dot * 0.7) {
          if (d > orb.r * 1.4 && d < orb.r * 1.78) body[i] = 1;
          else if (d >= orb.r * 1.78 && d < orb.r * 2.02) aura[i] = 1;
        }
      }
    }
  }

  for (let x = 0; x < gw; x++) {
    const X = x * dot;
    // The season's snow: where it begins on the far range, and how deep it
    // lies (deep snow is brighter by moonlight and takes less ink by day).
    const snowY = H * (look.snowline + 0.1 * fbm(X / 50, 0, 19, 2));

    // far range: the snow peaks, down to just under the middle range's crest
    const farEnd = Math.min(wy, Math.ceil((mid[x] + H * 0.04) / dot));
    for (let y = Math.max(0, Math.ceil(far[x] / dot)); y < farEnd; y++) {
      const i = y * gw + x;
      const Y = y * dot;
      const snow = 1 - smooth(snowY - 8, snowY + 8, Y);
      const deep = look.cover * snow;
      if (isCrest(farSolid, x, y)) {
        farTone[i] = 1;
        if (dark) farInk[i] = (0.4 + 0.6 * farLight[i]) * crestQuiet(x, Y);
        continue;
      }
      const dd = Y - far[x];
      const L = farLight[i];
      if (dark) {
        // moonlight on the faces turned to the moon, brightest on the snow up
        // high, going dark just above the forest
        farTone[i] =
          L * 0.44 * (1 - smooth(0, H * (0.32 + 0.12 * deep), dd)) * (0.75 + 0.25 * snow + 0.18 * deep) * quiet(x, Y);
      } else {
        // the ink is the shadow, thinning into the haze above the next range
        // (and, in deep snow, fading to bare paper down the snowfields)
        const haze = smooth(mid[x] - H * 0.12, mid[x] + dot, Y);
        const keep = 1 - deep * smooth(H * 0.02, H * 0.16, dd);
        farTone[i] = (0.32 - 0.1 * snow) * keep * (1 - L) * (1 - 0.9 * haze);
      }
    }

    // mid range: lower and calmer, its faces lit only near the crest, with
    // snow only on its highest caps (all down it in deep snow)
    const midEnd = Math.min(wy, Math.ceil((nearTop[x] + H * 0.04) / dot));
    const height = clamp((H * BANDS.mid.floor - mid[x]) / (H * BANDS.mid.amp));
    const capNoise = 0.6 + 0.8 * vnoise(X / 24, 0, 29);
    for (let y = Math.max(0, Math.ceil(mid[x] / dot)); y < midEnd; y++) {
      const i = y * gw + x;
      const Y = y * dot;
      if (isCrest(midSolid, x, y)) {
        midTone[i] = 1;
        if (dark) midInk[i] = 0.85 * (0.4 + 0.6 * midLight[i]) * crestQuiet(x, Y);
        continue;
      }
      const dd = Y - mid[x];
      const L = midLight[i];
      const deep = look.cover * (1 - smooth(snowY - 8, snowY + 8, Y));
      const capDepth = dot + 14 * look.caps * height ** 2.5 * capNoise;
      const cap = Math.max(1 - smooth(capDepth * 0.6, capDepth, dd), deep);
      if (dark) {
        midTone[i] = L * (0.24 * (1 - smooth(0, H * 0.12, dd)) + (0.1 + 0.12 * deep) * cap) * quiet(x, Y);
      } else {
        const haze = smooth(nearTop[x] - H * 0.1, nearTop[x] + dot, Y);
        const keep = 1 - deep * smooth(H * 0.02, H * 0.14, dd);
        midTone[i] = (0.34 - 0.12 * cap) * keep * (1 - L) * (1 - 0.85 * haze);
      }
    }

    // The near ridge and its deodars. By day a drawn crest, outlined trees
    // washed lighter on their sunny side, and a hatch fading toward the shore. At night a black silhouette: the crest
    // dimly lit, each tree's edges facing the moon catching its light, snow
    // lit on the tiers through the chillai.
    const p = snowy ? patch[x] : 0;
    const toward = X < orb.x ? 1 : -1;
    for (let y = nearRow[x]; y < wy; y++) {
      const i = y * gw + x;
      if (!nearSolid[i]) continue;
      const Y = y * dot;
      const k = treeOf[i];
      if (k >= 0) {
        const up = y === 0 || treeOf[i - gw] < k;
        if (!dark) {
          // an outline wherever the tree meets what's behind it, washed inside
          const left = x === 0 || treeOf[i - 1] < k;
          const right = x === gw - 1 || treeOf[i + 1] < k;
          const sunward = (X - deodars[k].X) * toward > 0;
          nearTone[i] = up || left || right ? 1 : sunward ? DAY_DEODAR.lit : DAY_DEODAR.shade;
          // snow on the tiers: the dot under each upward edge is paper
          if (p > 0.5 && !up && y > 1 && treeOf[i - gw] === k && treeOf[i - 2 * gw] < k) nearTone[i] = 0;
        } else {
          // A black silhouette, the forest one black mass, with a one-dot
          // line of moonlight only where a tree meets the open ridge behind
          // it: down its moonward rim (the edge turned to the moon, and the
          // top of each tier where it flares out on that half, so the line
          // steps down the tiers unbroken), brightest at the tip and gone
          // `reach` of the way down; and a dot or two down the shaded side
          // of the tip, so each spire comes to a point.
          const t = deodars[k];
          const down = (Y - (t.base - t.h)) / t.h;
          const moonward = (X - t.X) * toward >= -dot / 2;
          const open = (j: number, at: number) => at < 0 || at >= gw || treeOf[j] < 0;
          const upOpen = y === 0 || treeOf[i - gw] < 0;
          let lit = 0;
          if (moonward && (upOpen || open(i + toward, x + toward)) && down < NIGHT_DEODAR.reach) {
            lit = NIGHT_DEODAR.ink * (1 - down / NIGHT_DEODAR.reach) ** 0.8;
          } else if (!moonward && (upOpen || open(i - toward, x - toward)) && Y - (t.base - t.h) < 2.5 * dot) {
            lit = NIGHT_DEODAR.ink * 0.5;
          }
          // through the chillai, snow on the tiers lit all the way down that
          // moonward rim, where a tier's top meets the open ridge
          if (p > 0.5 && moonward && upOpen) lit = Math.max(lit, (0.55 + 0.35 * p) * (1 - 0.5 * down));
          if (lit > 0.08) {
            nearTone[i] = 1;
            nearInk[i] = lit * (1 - NIGHT_DEODAR.gain * (1 - shine));
          }
        }
      } else if (isCrest(nearSolid, x, y)) {
        nearTone[i] = 1;
        // at night, dimly lit, fading out where the ridge comes down to the
        // water so the shoreline runs alone
        if (dark) nearInk[i] = (0.22 + 0.5 * nearLight[x] + 0.3 * p) * rimGain * smooth(dot, 5 * dot, shoreY - Y);
      } else if (!dark) {
        nearTone[i] = 0.28 * (1 - 0.5 * p) * (1 - smooth(0, H * 0.08, Y - near[x])) * (1 - smooth(shoreY - H * 0.1, shoreY, Y));
      } else if (snowy && Y - near[x] < H * 0.06) {
        // a thin skin of moonlit snow on the open slopes
        nearTone[i] = p * nearLight[x] * 0.55 * (1 - smooth(0, H * 0.06, Y - near[x]));
        nearInk[i] = 0.7 * rimGain;
      }
    }
  }

  // The night sky's own light: an airglow hugging the ranges, a few dots in
  // every 8×8 at most, thinning upward as a gaussian.
  let airglow: ToneLayer | null = null;
  if (dark) {
    const tone = new Float32Array(n);
    const base = H * AIRGLOW.base;
    for (let x = 0; x < gw; x++) {
      const top = Math.min(wy, Math.ceil(far[x] / dot) + 1);
      for (let y = 0; y < top; y++) {
        const Y = y * dot;
        tone[y * gw + x] = Y < base ? AIRGLOW.tone * Math.exp(-(((base - Y) / (H * AIRGLOW.rise)) ** 2)) : AIRGLOW.tone;
      }
    }
    airglow = { tone, alpha: AIRGLOW.ink };
  }

  // The ranges as layers. By day the far ranges pale into the haze; at
  // night the ink is set per dot (above).
  const farLayer: ToneLayer = { tone: farTone, solid: farSolid, alpha: dark ? farInk : 0.7 };
  const midLayer: ToneLayer = { tone: midTone, solid: midSolid, alpha: dark ? midInk : 0.85 };
  const nearLayer: ToneLayer = { tone: nearTone, solid: nearSolid, alpha: dark ? nearInk : 1 };

  // The valley floor: Dal Lake and its far shore, with the ranges behind it
  // for the water's echo.
  const valley = dalLake({
    gw,
    gh,
    dot,
    dark,
    wy,
    orb,
    shine,
    narrow,
    look: { cover: look.cover, ice: look.ice, trees: look.trees, bare: look.bare, smoke: look.smoke },
    behind: [nearLayer, midLayer, farLayer],
  });

  // Falling things, on strips that loop as they fall (see `FallLayer`).
  // Each is placed in the strip's lower half and drawn there and a scene up
  // and `drift` dots right, so the pattern repeats along the way it moves.
  const fall = (perScene: number, driftShare: number, seed: number, stamps: readonly Stamp[], alpha: number) => {
    const drift = Math.max(1, Math.round(gh * driftShare));
    const sw = gw + drift;
    const sh = gh * 2;
    const tone = new Float32Array(sw * sh);
    const F = rng(seed);
    const span = sw + 2 * drift;
    const count = Math.round((perScene * span) / gw);
    for (let k = 0; k < count; k++) {
      const x0 = Math.floor(F() * span) - 2 * drift;
      const y0 = gh + Math.floor(F() * gh);
      const stamp = stamps[Math.floor(F() * stamps.length)];
      for (const [ax, ay] of stamp) {
        for (let twin = 0; twin < 3; twin++) {
          const x = x0 + ax + twin * drift;
          const y = y0 + ay - twin * gh;
          if (x >= 0 && x < sw && y >= 0 && y < sh) tone[y * sw + x] = 1;
        }
      }
    }
    return { tone, gw: sw, gh: sh, drift, alpha };
  };

  // Snow falling in the chillai, thinning toward their end. Dark ink at full
  // strength reads as soot on paper, so by day the flakes are faint.
  let snow: SkyLayers["snow"] = null;
  if (look.snowfall > 0) {
    const flakes = (look.snowfall * W * H) / 10_000;
    snow = {
      far: fall(flakes * 3.4, 0.12, 91, [FLAKE], dark ? 0.75 : 0.3),
      near: fall(flakes * 1.1, 0.12, 93, [BIG_FLAKE], dark ? 1 : 0.4),
    };
  }

  // A few chinar leaves drifting down across the scene in autumn.
  const leaves = look.trees === "chinar" ? fall((W * H) / 26_000, 0.9, 95, LEAVES, 1) : null;

  // Stars (night only), kept clear of the moon and its halo.
  const stars: [StarPoint[], StarPoint[], StarPoint[]] = [[], [], []];
  if (dark) {
    const count = Math.max(45, Math.floor((W * H) / 1700));
    for (let k = 0; k < count; k++) {
      const X = R() * W;
      const Y = R() * H * 0.82;
      if (Math.hypot(X - orb.x, Y - orb.y) < orb.r * 2.4) continue;
      const roll = R();
      const group = roll < 0.6 ? 0 : roll < 0.8 ? 1 : 2;
      stars[group].push({ x: X / dot, y: Y / dot, a: 0.25 + 0.75 * R() ** 2 });
    }
    // a few bright stars with a cross, always among the twinkling ones
    for (let k = 0; k < (narrow ? 3 : 6); k++) {
      const x = Math.round((R() * W) / dot);
      const y = Math.round((H * (0.06 + R() * 0.4)) / dot);
      if (Math.hypot(x * dot - orb.x, y * dot - orb.y) < orb.r * 2.6) continue;
      const group = stars[1 + (k % 2)];
      group.push({ x, y, a: 1 });
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) group.push({ x: x + ax, y: y + ay, a: 0.45 });
    }

    // The Milky Way: a band of faint stars rising from the ranges on the side
    // of the sky away from the moon, gathered in clumps and split along its
    // length by a dark rift. Single dots scattered at random, never a
    // dithered wash, which Bayer would turn into an even mesh.
    const away = orb.x > W / 2;
    const from = { x: W * (away ? 0.05 : 0.95), y: H * 0.72 };
    const to = { x: W * (away ? (narrow ? 0.44 : 0.4) : narrow ? 0.56 : 0.6), y: -H * 0.25 };
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const ux = (to.x - from.x) / length;
    const uy = (to.y - from.y) / length;
    const M = rng(137);
    const tries = Math.floor(W * H * MILKY_WAY.stars * 4);
    for (let k = 0; k < tries; k++) {
      const X = M() * W;
      const Y = M() * H * 0.8;
      const across = ((X - from.x) * -uy + (Y - from.y) * ux) / (H * MILKY_WAY.half);
      const along = ((X - from.x) * ux + (Y - from.y) * uy) / length;
      if (along < 0 || along > 1 || Math.abs(across) > 2.2) continue;
      const clumps = clamp(0.3 + 1.4 * vnoise(X / 26, Y / 26, 131));
      const rift = 1 - 0.85 * Math.exp(-(((across - 0.25) / 0.3) ** 2));
      const density = Math.exp(-across * across) * clumps * rift * smooth(0, 0.2, along);
      if (M() > density || Math.hypot(X - orb.x, Y - orb.y) < orb.r * 3) continue;
      stars[M() < 0.8 ? 0 : 2].push({ x: X / dot, y: Y / dot, a: 0.14 + 0.36 * M() ** 1.5 });
    }
  }

  // Day clouds, drawn like the sun: a single outline with a flat base. They
  // sit on a strip twice as wide as the scene with every cloud drawn at both
  // offsets, so the strip can drift and wrap seamlessly. They start clear of
  // the sun, so the toggle reads on arrival; drifting, they pass in front.
  let clouds: ToneLayer | null = null;
  if (!dark) {
    const cw = gw * 2;
    const inside = new Uint8Array(cw * gh);
    const count = narrow ? 2 : 3;
    for (let c = 0; c < count; c++) {
      const w = (narrow ? 56 : 72) + R() * 48;
      const puffs: [number, number, number][] = [];
      for (let k = 0; k < 4; k++) {
        const r = w * (0.13 + 0.15 * Math.sin((Math.PI * (k + 0.5)) / 4)) * (0.85 + 0.3 * R());
        puffs.push([w * (0.16 + (0.68 * k) / 3), -r * 0.35, r]);
      }
      let cx = (c + 0.25 + 0.5 * R()) * (W / count);
      const clearance = w / 2 + orb.r * 2.3;
      if (Math.abs(cx - orb.x) < clearance) cx = orb.x + (cx < orb.x ? -clearance : clearance);
      const cy = H * (0.2 + 0.16 * R());
      // only the cloud's own box, wrapped round the scene's width
      for (let y = Math.max(0, Math.floor((cy - w * 0.6) / dot)); y < gh && y * dot <= cy; y++) {
        const dy = y * dot - cy;
        for (let k = Math.floor((cx - w) / dot); k <= Math.ceil((cx + w) / dot); k++) {
          const x = ((k % gw) + gw) % gw;
          const dx = k * dot - cx;
          if (!puffs.some(([px, py, r]) => (dx - px + w / 2) ** 2 + (dy - py) ** 2 <= r * r)) continue;
          inside[y * cw + x] = 1;
          inside[y * cw + x + gw] = 1;
        }
      }
    }
    const tone = new Float32Array(cw * gh);
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= cw || y >= gh ? 0 : inside[y * cw + x]);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < cw; x++) {
        if (!at(x, y)) continue;
        const edge = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
        tone[y * cw + x] = edge ? 1 : 0;
      }
    }
    clouds = { tone, solid: inside, alpha: 0.6 };
  }

  // a shooting star's streak: bright head at the lower left, tail fading up-right
  let meteor: SkyLayers["meteor"] = null;
  if (dark) {
    const tone = new Float32Array(METEOR.w * METEOR.h);
    for (let k = 0; k <= 60; k++) {
      const u = k / 60;
      const x = Math.round(1 + u * (METEOR.w - 3));
      const y = Math.round(METEOR.h - 2 - u * (METEOR.h - 3));
      tone[y * METEOR.w + x] = Math.max(tone[y * METEOR.w + x], 1.05 - u);
    }
    meteor = { tone, gw: METEOR.w, gh: METEOR.h };
  }

  return {
    gw,
    gh,
    airglow,
    glow: { tone: glow, alpha: 0.27 },
    limb: { tone: limb, alpha: 0.3 },
    body: { tone: body },
    aura: { tone: aura, alpha: dark ? 0.55 : 1 },
    stars,
    clouds,
    far: farLayer,
    mid: midLayer,
    near: nearLayer,
    lake: valley.lake,
    glints: valley.glints,
    shore: valley.shore,
    crowns: valley.crowns,
    smoke: valley.smoke,
    shikara: valley.shikara,
    snow,
    leaves,
    meteor,
    orb,
  };
}

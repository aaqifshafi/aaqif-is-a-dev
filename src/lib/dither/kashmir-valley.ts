import { threshold, type ToneLayer } from "@/lib/dither/bayer";
import { clamp, hash, rng, smooth, vnoise } from "@/lib/dither/noise";

/** The scene's only colors besides its ink: chinar red in autumn, almond blossom in spring. */
export type SkyTint = "chinar" | "blossom";

/**
 * A strip that slides sideways one dot per step and wraps seamlessly: two
 * scenes wide, with everything on it drawn twice, a scene apart, so sliding
 * it one scene brings back the frame it started on (the `sky-sail` utility).
 */
export type SailLayer = ToneLayer & {
  /** Strip size in dots. */
  gw: number;
  gh: number;
  /** The strip's top, in dots from the scene's top. */
  top: number;
};

/**
 * A flipbook: `frames` stills stacked down one sheet and shown one at a time
 * through a window a frame tall (the `sky-smoke` utility). Every frame is a
 * whole picture, so the loop can stop on any of them.
 */
export type FlipbookLayer = ToneLayer & {
  /** Sheet size in dots: a frame wide, `frames` frames tall. */
  gw: number;
  gh: number;
  frames: number;
  /** The window's top, in dots from the scene's top. */
  top: number;
};

/** What the season does to the valley. */
export type ValleyLook = {
  /** Snow on the roofs and along the shore: 0 none, 1 deep. */
  cover: number;
  /** The lake frozen out from the shore (Chillai Kalan). */
  ice: boolean;
  /** Trees in season along the shore: autumn's chinars, spring's almonds. */
  trees: "chinar" | "almond" | null;
  /** Poplars and willows bare of leaves. */
  bare: boolean;
  /** Smoke rising from the chimneys. */
  smoke: boolean;
};

export type ValleyOptions = {
  /** Scene grid in dots, and CSS px per dot. */
  gw: number;
  gh: number;
  dot: number;
  dark: boolean;
  /** The far shore's line: the first row of the lake. Things on the shore stand on the row above. */
  wy: number;
  /** The moon (or the sun) in CSS px. */
  orb: { x: number; y: number; r: number };
  /** How bright the path on the water is, 0..1: the moon's lit share at night, 1 by day. */
  shine: number;
  look: ValleyLook;
  /** The ranges behind the shore, front to back (the near ridge and its forest first), for their echo on the water. */
  behind: readonly ToneLayer[];
  /** A phone-width scene: fewer things on the shore. */
  narrow: boolean;
};

/** The valley's layers, back to front. */
export type Valley = {
  /** Dal Lake: the shore's rippled echo, lamps' streaks, the steady part of the moon's path, ice in Chillai Kalan. */
  lake: ToneLayer;
  /** The rest of the path's glints, in two sets that crossfade so the water shimmers. */
  glints: [ToneLayer, ToneLayer];
  /** The far shore: poplars, willows, houses and houseboats at the waterline. */
  shore: ToneLayer;
  /** Crowns of the trees in season on the shore, in `tint`. */
  crowns: (ToneLayer & { tint: SkyTint }) | null;
  /** Chimney smoke: one thin wisp of single dots per village, rising a dot a frame and thinning as it climbs. */
  smoke: FlipbookLayer | null;
  /** A shikara crossing the lake, its lamp lit at night. */
  shikara: SailLayer;
};

// What a dot on the shore is made of. Each theme shades them its own way.
/** Foliage, a hull: a plain silhouette. */
const LEAF = 1;
/** Bare branches: outlined by day, a bare willow's crown filled lighter inside. */
const TWIG = 2;
/** Walls: paper outlined in ink by day. */
const WALL = 3;
const ROOF = 4;
/** A window, dark. */
const PANE = 5;
/** A window with a lamp lit in it at night (dark by day). */
const LAMP = 6;
/** Snow lying on a roof. */
const SNOW = 7;
/** Poles, chimneys, railings, trunks: single dots of ink. */
const LINE = 8;

/** What a thing on the shore is, so the night can light each kind its own way. */
type ThingKind = "poplar" | "willow" | "house" | "boat" | "trunk";

/**
 * A dot grid that the shore's things are drawn into, back to front: each dot
 * remembers its material and which thing it belongs to (later things stand in
 * front), so the night can light each thing's own edges.
 */
type Board = {
  gw: number;
  gh: number;
  mat: Uint8Array;
  own: Int16Array;
  /** The thing being drawn now. */
  id: number;
  /** What each thing is, by its id. */
  kind: ThingKind[];
};

const board = (gw: number, gh: number): Board => ({
  gw,
  gh,
  mat: new Uint8Array(gw * gh),
  own: new Int16Array(gw * gh).fill(-1),
  id: -1,
  kind: [],
});

/** Start drawing the next thing, in front of everything drawn so far. */
function begin(b: Board, kind: ThingKind): void {
  b.id++;
  b.kind[b.id] = kind;
}

function put(b: Board, x: number, y: number, m: number): void {
  if (x < 0 || y < 0 || x >= b.gw || y >= b.gh) return;
  const i = y * b.gw + x;
  b.mat[i] = m;
  b.own[i] = b.id;
}

/** A point on the grid, in dots. */
type Dot = { x: number; y: number };

/** Lamps lit at night and chimneys (their top dots), gathered while the shore is drawn. */
type Fixtures = { lamps: Dot[]; chimneys: Dot[] };

/**
 * The most windows lit at night: on a house none, one or two (by these odds),
 * on a houseboat two or three, never side by side.
 */
const LAMPS = { house: [0.3, 0.75], boat: 2 } as const;

/** A bare poplar's twigs: how far down its spine they grow (share of its height) and how many rows have one. */
const BARE_POPLAR = { reach: 0.86, twigs: 0.7 } as const;

/**
 * A Lombardy poplar: a tall column a dot or two wide at its tip, on a short
 * trunk. Bare (late autumn to early spring) it is a spine with twigs held up
 * close to it, alternating sides.
 */
function poplar(b: Board, x: number, base: number, h: number, wide: boolean, bare: boolean): void {
  begin(b, "poplar");
  if (bare) {
    // a winter poplar: a bare spine with its twigs held up close to it,
    // a dot to one side and then the other, the foot left bare
    for (let j = 0; j < h; j++) put(b, x, base - h + j, LINE);
    for (let j = 1; j < h * BARE_POPLAR.reach; j++) {
      if (hash(x, j, 137) > BARE_POPLAR.twigs) continue;
      put(b, x + ((x + j) % 2 ? 1 : -1), base - h + j, TWIG);
    }
    return;
  }
  for (let j = 0; j < h - 1; j++) {
    const t = j / (h - 1);
    const w = t < 0.16 ? 1 : t < 0.32 || t > 0.9 ? 2 : wide ? 3 : 2;
    const x0 = w === 3 ? x - 1 : x;
    for (let k = 0; k < w; k++) put(b, x0 + k, base - h + j, LEAF);
  }
  put(b, x, base - 1, LINE);
}

/**
 * Weeping willows, in dots: a rounded crown whose fringe hangs in strands
 * toward the water, on a short trunk. `#` crown, `|` trunk.
 */
const WILLOWS = [
  [
    "....#####....",
    "..#########..",
    ".###########.",
    "#############",
    "#############",
    "#.#.#####.#.#",
    "#.#.#.#.#.#.#",
    "..#...|...#..",
    "......|......",
  ],
  [
    "...#####...",
    ".#########.",
    "###########",
    "###########",
    "#.#.###.#.#",
    "#.#..#..#.#",
    ".....|.....",
    ".....|.....",
  ],
] as const;

/** A weeping willow, standing on `base` with its trunk at `cx`. */
function willow(b: Board, cx: number, base: number, kind: number, bare: boolean): void {
  begin(b, "willow");
  const rows = WILLOWS[kind % WILLOWS.length];
  const w = rows[0].length;
  rows.forEach((row, j) => {
    for (let u = 0; u < w; u++) {
      const c = row[u];
      if (c === ".") continue;
      put(b, cx - (w >> 1) + u, base - rows.length + j, c === "|" ? LINE : bare ? TWIG : LEAF);
    }
  });
}

type HouseSpec = {
  x0: number;
  base: number;
  /** Wall width and height, and the roof's height, in dots. */
  w: number;
  wall: number;
  roof: number;
  /** A hipped roof (a trapezoid) rather than a gable (a triangle). */
  hipped: boolean;
  /** The chimney's column from the left wall, or -1 for none. */
  chimney: number;
};

/**
 * A Kashmiri house: walls with a row of windows per floor under a steep roof,
 * gabled or hipped, the roof hanging a dot past the walls, and a chimney.
 * Through the chillai, snow lies just under the roof's outline. At night one
 * or two of its windows may be lit (`LAMPS`).
 */
function house(b: Board, spec: HouseSpec, R: () => number, lampChance: number, cover: number, fx: Fixtures): void {
  const { x0, base, w, wall, roof, hipped, chimney } = spec;
  begin(b, "house");
  const top = base - wall;
  for (let y = top; y < base; y++) for (let x = x0; x < x0 + w; x++) put(b, x, y, WALL);
  const odds = hash(x0, base, 151);
  const most = odds < LAMPS.house[0] ? 0 : odds < LAMPS.house[1] ? 1 : 2;
  let lamps = 0;
  const window = (x: number, y: number) => {
    const lit = R() < lampChance && lamps < most;
    put(b, x, y, lit ? LAMP : PANE);
    if (!lit) return;
    lamps++;
    fx.lamps.push({ x, y });
  };
  for (let y = top + 1; y <= base - 2; y += 2) {
    for (let x = x0 + 1; x <= x0 + w - 2; x += 2) window(x, y);
  }
  const cx = x0 + (w - 1) / 2;
  const roofTop = new Int16Array(w + 2).fill(top);
  for (let j = 0; j < roof; j++) {
    const y = top - 1 - j;
    let l: number;
    let r: number;
    if (hipped) {
      l = x0 - 1 + j;
      r = x0 + w - j;
    } else {
      const half = (w / 2 + 0.5) * (1 - j / roof);
      l = Math.round(cx - half);
      r = Math.round(cx + half);
    }
    for (let x = l; x <= r; x++) {
      put(b, x, y, ROOF);
      roofTop[clamp(x - x0 + 1, 0, w + 1)] = y;
    }
  }
  // a dormer window in the gable
  if (!hipped && roof >= 4) window(Math.round(cx), top - 1 - Math.floor(roof / 3));
  // snow just under the roof's upper edge
  if (cover >= 0.4) {
    for (let j = 0; j < roof; j++) {
      const y = top - 1 - j;
      for (let x = x0 - 1; x <= x0 + w; x++) {
        const i = y * b.gw + x;
        if (y <= 0 || x < 0 || x >= b.gw || b.mat[i] !== ROOF || b.own[i] !== b.id) continue;
        const up = i - b.gw;
        if (b.own[up] === b.id) continue; // not on the edge
        const below = i + b.gw;
        if (b.mat[below] === ROOF && b.own[below] === b.id) b.mat[below] = SNOW;
      }
    }
  }
  if (chimney >= 0) {
    const x = x0 + chimney;
    const y = roofTop[chimney + 1] - 2;
    for (let k = y; k < roofTop[chimney + 1] + 1; k++) put(b, x, k, LINE);
    fx.chimneys.push({ x, y });
  }
}

/**
 * A houseboat moored at the shore: a long cabin with a row of windows under a
 * flat roof, an open porch at the bow behind a carved railing, and a few
 * posts of the sun deck's rail on the roof, all on a low hull that rises at
 * the bow. At night a few of its windows are lit (`LAMPS`), spaced apart.
 */
function houseboat(
  b: Board,
  x0: number,
  base: number,
  len: number,
  bowRight: boolean,
  R: () => number,
  lampChance: number,
  fx: Fixtures,
): void {
  begin(b, "boat");
  const X = (u: number) => (bowRight ? x0 + u : x0 + len - 1 - u);
  for (let u = 0; u < len; u++) {
    put(b, X(u), base - 1, LEAF);
    put(b, X(u), base - 2, LEAF);
  }
  put(b, X(len), base - 2, LEAF);
  put(b, X(len), base - 3, LEAF);
  const cabinEnd = len - 6;
  for (let u = 1; u <= cabinEnd; u++) for (let y = base - 5; y <= base - 3; y++) put(b, X(u), y, WALL);
  const most = LAMPS.boat + (hash(x0, base, 157) < 0.5 ? 0 : 1);
  let lamps = 0;
  let last = -9;
  for (let u = 2; u <= cabinEnd - 1; u += 2) {
    const lit = R() < lampChance && lamps < most && u - last > 2;
    put(b, X(u), base - 4, lit ? LAMP : PANE);
    if (!lit) continue;
    lamps++;
    last = u;
    fx.lamps.push({ x: X(u), y: base - 4 });
  }
  // the porch: two posts and a railing between them
  for (let y = base - 5; y <= base - 3; y++) {
    put(b, X(len - 4), y, LINE);
    put(b, X(len - 1), y, LINE);
  }
  for (let u = len - 3; u <= len - 2; u++) put(b, X(u), base - 3, LINE);
  for (let u = 0; u <= len - 1; u++) put(b, X(u), base - 6, ROOF);
  for (let u = 2; u <= Math.min(cabinEnd - 2, 9); u += 2) put(b, X(u), base - 7, LINE);
}

/**
 * A shikara heading right, in dots: its canopy on four poles (two showing)
 * with a fringe, the boatman at the stern with his paddle, a lamp hung at the
 * bow, and the long hull rising to a point at each end.
 * `#` hull and canopy, `|` and `:` poles, paddle and fringe, `o` the boatman,
 * `*` the lamp.
 */
const SHIKARA = [
  "........#########.......",
  ".......###########......",
  ".......|.:.:.:.:.|......",
  "..o....|.........|*.....",
  ".ooo...|.........|......",
  "..o|...|.........|......",
  "#.oo|..|.........|.....#",
  ".######################.",
  "...##################...",
] as const;

/** A tree in season on the shore: a crown of round puffs (x, y, r) with a flat underside, on a short trunk (dots). */
type Crowned = { x: number; base: number; bottom: number; r: number; almond: boolean; puffs: [number, number, number][] };

/** Crown puffs, from the trunk's top in units of the crown's size: a chinar's broad dome. */
const CHINAR: readonly (readonly [number, number, number])[] = [
  [-0.35, -1, 0.42],
  [0.1, -1.12, 0.45],
  [0.52, -0.92, 0.4],
  [0, -0.62, 0.62],
  [-0.62, -0.45, 0.42],
  [0.66, -0.42, 0.42],
  [-0.25, -0.3, 0.42],
  [0.28, -0.3, 0.42],
];

/** An almond's crown: smaller and rounder. */
const ALMOND: readonly (readonly [number, number, number])[] = [
  [0, -0.95, 0.7],
  [-0.5, -0.6, 0.5],
  [0.5, -0.62, 0.5],
];

/**
 * Chimney smoke, one wisp per village: frames in the loop (a dot of smoke
 * leaves the chimney every frame and rises a dot a frame), how many dots high
 * it climbs before it's gone, how far it sways to either side at the top and
 * leans with the wind there (dots), and its ink as it leaves the chimney, by
 * night and by day: a haze, not a stroke. It fades to half that at the top.
 */
const SMOKE = { frames: 12, rise: 12, sway: 1.3, lean: 3.5, ink: 0.6 } as const;

/**
 * The shore by night. `line` is the ink of the line where the land meets the
 * water (`snow` more when snow lies along it). A tree's moonward rim is lit
 * down `reach` of its height (a bare poplar's, `bare`), from `tip` ink at the
 * top. A house's roof outline and a houseboat's roof and hull lines are dim
 * (`roof`, `hull`); snow on a roof is brighter (`snowRoof`). A lit window's
 * streak on the water is `streak` dots long at most.
 */
const NIGHT_SHORE = {
  line: 0.42,
  snow: 0.3,
  tip: 0.8,
  reach: { poplar: 0.32, willow: 0.5, bare: 0.14 },
  roof: 0.56,
  hull: 0.34,
  snowRoof: 0.8,
  streak: 3,
} as const;

/**
 * The ink showing at a dot through a stack of layers, front to back, counting
 * only lines and lights (a tone of at least `ECHO_TONE`): an outline, a lit
 * edge, a lamp. Dithered washes (shaded faces, hatching) don't echo, or the
 * water would fill with a second, flipped texture. The first `mute` layers
 * never echo, only hide what's behind them. 0 where a body hides what's
 * behind.
 */
function lineAt(layers: readonly ToneLayer[], i: number, x: number, y: number, mute = 0): number {
  const t = threshold(x, y);
  for (let k = 0; k < layers.length; k++) {
    const layer = layers[k];
    const tone = layer.tone[i];
    if (k >= mute && tone > t) {
      if (tone < ECHO_TONE) return 0;
      const a = layer.alpha ?? 1;
      return typeof a === "number" ? a : a[i];
    }
    if (layer.solid?.[i]) return 0;
  }
  return 0;
}

/** The least tone that echoes on the water: lines and lights, not washes. */
const ECHO_TONE = 0.6;

/**
 * Dal Lake and its far shore, the floor of the header scene.
 *
 * Along the waterline stand rows of Lombardy poplars, weeping willows, a few
 * houses with steep roofs and a chimney smoking in each village, and
 * houseboats moored at the edge, all drawn as small sprites in whole dots. By
 * day they're inked. At night they're black silhouettes: the trees catch the
 * moon on their moonward rims and tips, the roofs and the boats' roofs and
 * hulls are dim one-dot outlines, and a window or two is lit here and there.
 * A dim line runs where the land meets the water.
 *
 * By day the water carries a rippled, flipped echo of the shore, broken into
 * rows like real ripples. At night it is dark: only the lit windows draw short
 * broken streaks on it, and the ranges' moonlit crests a faint echo. Under
 * the moon lies its path, a column of glints widening toward the viewer (by
 * day, the sun's glitter in ink), and a shikara crosses it with a lamp at the
 * bow. Through Chillai Kalan the lake is frozen out from the shore.
 */
export function dalLake(o: ValleyOptions): Valley {
  const { gw, gh, dot, dark, wy, orb, shine, look, behind, narrow } = o;
  const n = gw * gh;
  const lr = gh - wy;
  const moonX = orb.x / dot;

  // ---- The far shore, back to front ----
  const b = board(gw, gh);
  const fx: Fixtures = { lamps: [], chimneys: [] };
  const crowned: Crowned[] = [];
  const keep: [number, number][] = []; // spans the trees in season need clear

  // Where the bigger groups stand, as shares of the width: villages away from
  // the moon, houseboats moored beneath it, trees in season between.
  const villages = narrow ? [0.3] : [0.12, 0.47, 0.94];
  const moorings = narrow ? [0.56, 0.84] : [0.6, 0.69, 0.85];
  const seasonal = look.trees ? (narrow ? [0.08, 0.94] : [0.03, 0.31, 0.55, 0.78]) : [];

  if (look.trees) {
    const almond = look.trees === "almond";
    const P = rng(almond ? 59 : 57);
    for (const at of seasonal) {
      let x = at * gw + (P() - 0.5) * 6;
      const orchard = almond ? 2 + Math.floor(P() * 1.6) : 1;
      const start = x;
      for (let j = 0; j < orchard; j++) {
        const r = almond ? 4.4 + 1.6 * P() : 6.2 + 2 * P();
        const bottom = wy - 1 - (almond ? 3 : 4);
        const puffs = (almond ? ALMOND : CHINAR).map(
          ([px, py, pr]) => [x + px * r, bottom + py * r, pr * r] as [number, number, number],
        );
        crowned.push({ x, base: wy, bottom, r, almond, puffs });
        x += 2.3 * r;
      }
      keep.push([start - (almond ? 5 : 8), x - (almond ? 2 : 4)]);
    }
  }
  const clear = (x: number, w: number) => keep.every(([l, r]) => x + w < l || x - w > r);

  // Poplars in rows and willows along the whole shore, with clearings.
  const T = rng(103);
  for (let x = T() * 4; x < gw + 4; ) {
    const grove = vnoise(x / 70, 0, 107);
    if (grove > 0.5) {
      const count = 3 + Math.floor(T() * (narrow ? 3 : 5));
      const tall = 10 + T() * 5;
      for (let k = 0; k < count && x < gw + 4; k++) {
        const h = Math.round(tall + (T() - 0.5) * 4);
        if (clear(x, 2)) poplar(b, Math.round(x), wy, h, T() < 0.6, look.bare);
        x += 3 + T() * 2.2;
      }
      x += 3 + T() * 8;
    } else if (grove > 0.3) {
      const kind = Math.floor(T() * WILLOWS.length);
      const w = WILLOWS[kind][0].length;
      if (clear(x + w / 2, w / 2)) willow(b, Math.round(x + w / 2), wy, kind, look.bare);
      x += w + 1 + T() * 5;
    } else {
      x += 6 + T() * 12;
    }
  }

  // The villages: a back row of houses a little up the bank, peeking over a
  // front row at the water, some gabled and some hipped, two or three floors.
  const H = rng(109);
  const houseAt = (x0: number, base: number, floors: number) => {
    const w = 7 + Math.floor(H() * 3);
    const wall = floors * 2 + 1;
    const hipped = H() < 0.4;
    const roof = hipped ? Math.min(Math.floor(w / 2), 4) : 5 + Math.floor(H() * 2);
    const chimney = H() < 0.85 ? 1 + Math.floor(H() * (w - 2)) : -1;
    house(b, { x0, base, w, wall, roof, hipped, chimney }, H, 0.35, look.cover, fx);
    return w;
  };
  // Each village smokes from one chimney: the highest, so its wisp rises
  // clear of the other roofs.
  const smokers: Dot[] = [];
  for (const at of villages) {
    const small = at > 0.9 || narrow;
    const count = small ? 3 : 4 + Math.floor(H() * 2);
    const span = count * 9;
    const left = Math.round(at * gw - span / 2);
    const first = fx.chimneys.length;
    for (let k = 0; k < count - 2; k++) houseAt(left + 4 + k * 10 + Math.floor(H() * 3), wy - 3, 2 + Math.floor(H() * 1.6));
    let x = left;
    for (let k = 0; k < count - (small ? 1 : 2); k++) x += houseAt(x, wy, H() < 0.7 ? 2 : 1) + 1 + Math.floor(H() * 3);
    const own = fx.chimneys.slice(first);
    if (own.length) smokers.push(own.reduce((a, c) => (c.y < a.y ? c : a)));
  }

  // Houseboats moored in the water just off the shore.
  const B = rng(113);
  for (const at of moorings) {
    const len = (narrow ? 18 : 20) + Math.floor(B() * 8);
    houseboat(b, Math.round(at * gw - len / 2), wy + 2, len, B() < 0.5, B, 0.55, fx);
  }

  // The trunks of the trees in season.
  for (const c of crowned) {
    begin(b, "trunk");
    for (let y = c.bottom + 1; y < c.base; y++) {
      put(b, Math.round(c.x), y, LINE);
      if (!c.almond) put(b, Math.round(c.x) + 1, y, LINE);
    }
  }

  // ---- Shade the shore ----
  // By day everything is inked, walls and snow left paper inside outlines.
  // At night everything is a black silhouette, lit as its kind is (see
  // `NIGHT_SHORE`): a tree only where it meets the open dark behind it, down
  // its moonward rim from the tip; a house along its roof's slopes and eaves
  // and its chimney's top, brighter on the slope turned to the moon; a
  // houseboat along its roof and the foot of its hull. Lit windows glow.
  const rimGain = 0.55 + 0.45 * shine;
  /** Moonlight on the shore's edges: a thin moon dims them, but never so far they stop reading. */
  const moonGain = 1 - 0.3 * (1 - shine);
  const shoreTone = new Float32Array(n);
  const shoreInk = new Float32Array(n);
  const shoreSolid = new Uint8Array(n);
  const isOpen = (i: number, k: number, x: number) => x < 0 || x >= gw || i < 0 || b.own[i] < k;
  /** Nothing on the shore at this dot: the open dark the night's edges are lit against. */
  const empty = (i: number, x: number) => x < 0 || x >= gw || i < 0 || i >= n || !b.mat[i];
  // Each thing's box, in dots, as it shows.
  const topOf = new Int16Array(b.id + 1).fill(gh);
  const bottomOf = new Int16Array(b.id + 1).fill(-1);
  const leftOf = new Int16Array(b.id + 1).fill(gw);
  const rightOf = new Int16Array(b.id + 1).fill(-1);
  for (let i = 0; i < n; i++) {
    const k = b.own[i];
    if (k < 0) continue;
    const x = i % gw;
    const y = (i - x) / gw;
    topOf[k] = Math.min(topOf[k], y);
    bottomOf[k] = Math.max(bottomOf[k], y);
    leftOf[k] = Math.min(leftOf[k], x);
    rightOf[k] = Math.max(rightOf[k], x);
  }
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const i = y * gw + x;
      const m = b.mat[i];
      if (!m) continue;
      const k = b.own[i];
      shoreSolid[i] = 1;
      if (!dark) {
        shoreInk[i] = 1;
        if (m === WALL) {
          // paper walls with an outline where they meet anything else
          const edge =
            isOpen(i - 1, k, x - 1) ||
            isOpen(i + 1, k, x + 1) ||
            (y + 1 < gh && b.own[i + gw] !== k) ||
            (y > 0 && b.own[i - gw] !== k);
          shoreTone[i] = edge ? 1 : 0;
        } else if (m === SNOW) shoreTone[i] = 0;
        else if (m === TWIG) {
          const edge = isOpen(i - 1, k, x - 1) || isOpen(i + 1, k, x + 1) || isOpen(i - gw, k, x);
          shoreTone[i] = edge ? 1 : 0.42;
        } else shoreTone[i] = 1;
        continue;
      }
      if (m === LAMP) {
        shoreTone[i] = 1;
        shoreInk[i] = 1;
        continue;
      }
      const kind = b.kind[k];
      const toward = moonX > x ? 1 : -1;
      const moonward = (x - (leftOf[k] + rightOf[k]) / 2) * toward >= 0;
      let lit = 0;
      if (kind === "poplar" || kind === "willow") {
        // a one-dot line down the moonward rim, against the open dark only
        // (a bare poplar is a lone spine, all rim, so only its tip)
        const reach = kind === "poplar" && m !== LEAF ? NIGHT_SHORE.reach.bare : NIGHT_SHORE.reach[kind];
        const down = (y - topOf[k]) / (bottomOf[k] - topOf[k] + 1);
        const upOpen = empty(i - gw, x);
        if (moonward && down < reach && (upOpen || empty(i + toward, x + toward))) {
          lit = NIGHT_SHORE.tip * (1 - down / reach) ** 0.8;
        } else if (!moonward && y - topOf[k] < 2 && (upOpen || empty(i - toward, x - toward))) {
          lit = NIGHT_SHORE.tip * 0.5; // the shaded side of the tip
        }
      } else if (kind === "house") {
        // the roof's outline: its slopes up to the ridge, brighter on the
        // side turned to the moon, and its eaves, the row it ends in over the
        // walls; the chimney's top; snow along the roof lit brighter
        const below = i + gw < n && b.own[i + gw] === k ? b.mat[i + gw] : 0;
        const ridge = y === 0 || b.own[i - gw] !== k;
        const eave = below !== ROOF && below !== SNOW;
        const roof = NIGHT_SHORE.roof * (moonward ? 1 : 0.7);
        if (m === SNOW) lit = NIGHT_SHORE.snowRoof * 0.75;
        else if (m === ROOF && ridge) lit = look.cover >= 0.4 ? NIGHT_SHORE.snowRoof : roof;
        else if (m === ROOF && eave) lit = NIGHT_SHORE.roof * 0.8;
        else if (m === LINE && ridge) lit = roof * 0.8;
      } else if (kind === "boat") {
        // the flat roof's line, and the hull's: its foot on the water and
        // wherever it shows above, at the bow
        if (m === ROOF) lit = NIGHT_SHORE.roof * 0.85;
        else if (m === LEAF && (y === bottomOf[k] || empty(i - gw, x))) lit = NIGHT_SHORE.hull;
      }
      if (lit < 0.05) continue;
      shoreTone[i] = 1;
      shoreInk[i] = lit * moonGain;
    }
  }
  const shore: ToneLayer = { tone: shoreTone, solid: shoreSolid, alpha: shoreInk };

  // ---- The trees in season: crowns dotted in their tint ----
  let crowns: Valley["crowns"] = null;
  if (crowned.length) {
    const almond = look.trees === "almond";
    const tone = new Float32Array(n);
    const ink = new Float32Array(n);
    const solid = new Uint8Array(n);
    const mask = new Int16Array(n).fill(-1);
    crowned.forEach((c, k) => {
      const top = Math.floor(Math.min(...c.puffs.map(([, py, pr]) => py - pr)));
      const left = Math.floor(Math.min(...c.puffs.map(([px, , pr]) => px - pr)));
      const right = Math.ceil(Math.max(...c.puffs.map(([px, , pr]) => px + pr)));
      for (let y = Math.max(0, top); y <= c.bottom && y < gh; y++) {
        for (let x = Math.max(0, left); x <= right && x < gw; x++) {
          if (c.puffs.some(([px, py, pr]) => (x - px) ** 2 + (y - py) ** 2 <= pr * pr)) mask[y * gw + x] = k;
        }
      }
    });
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const i = y * gw + x;
        const k = mask[i];
        if (k < 0) continue;
        const c = crowned[k];
        solid[i] = 1;
        const ux = (x - c.x) / c.r;
        const uy = (y - (c.bottom - c.r * (almond ? 0.8 : 0.6))) / c.r;
        const edge =
          y === 0 || mask[i - gw] !== k || x === 0 || mask[i - 1] !== k || x === gw - 1 || mask[i + 1] !== k || y === gh - 1 || mask[i + gw] !== k;
        const clump = vnoise(x / 3.2, y / 3.2, almond ? 83 : 81) - 0.5;
        if (!dark) {
          // dots gather on the side away from the sun
          const shadeSide = clamp(0.5 - 0.45 * Math.sign(moonX - c.x) * ux + 0.45 * uy);
          tone[i] = edge ? 1 : (almond ? 0.3 : 0.36) + (almond ? 0.26 : 0.34) * shadeSide + 0.5 * clump;
          ink[i] = 1;
        } else {
          // only the moonward side catches the light; pale blossom holds it better than the chinar's red
          const lit = clamp(0.5 + 0.5 * (0.6 * Math.sign(moonX - c.x) * ux - 0.8 * uy)) ** (almond ? 1.2 : 2);
          tone[i] = edge ? 1 : 0.7 * lit + 0.3 * clump;
          ink[i] = edge ? (0.1 + 0.85 * lit) * rimGain : 0.85 * rimGain;
        }
      }
    }
    crowns = { tone, alpha: ink, solid, tint: almond ? "blossom" : "chinar" };
  }

  // ---- The lake ----
  const tone = new Float32Array(n);
  const ink = new Float32Array(n);
  const solid = new Uint8Array(n);
  solid.fill(1, wy * gw);
  const mark = (layer: { tone: Float32Array; alpha: Float32Array }, x: number, y: number, a: number) => {
    if (x < 0 || y < wy || x >= gw || y >= gh) return;
    const i = y * gw + x;
    layer.tone[i] = 1;
    layer.alpha[i] = Math.max(layer.alpha[i], a);
  };
  const lake = { tone, alpha: ink, solid };

  // Ice in Chillai Kalan: out from the shore by a varying depth (rows).
  const ice = new Float32Array(gw);
  if (look.ice) for (let x = 0; x < gw; x++) ice[x] = lr * (0.16 + 0.24 * vnoise(x / 34, 0, 401));
  const frozen = (x: number, r: number) => look.ice && r <= ice[clamp(x, 0, gw - 1)];

  // The shore line: where the land meets the water. By day an inked hairline;
  // at night one crisp, dim line (snow-lit in the chillai), with nothing
  // drawn along it above or below, so shore and water part cleanly.
  for (let x = 0; x < gw; x++) mark(lake, x, wy, dark ? (NIGHT_SHORE.line + NIGHT_SHORE.snow * look.cover) * moonGain : 0.7);

  // The ripple that breaks a reflection into rows: which rows show, and how
  // far each is pushed sideways (more toward the viewer).
  const rowShows = (r: number) => r <= 2 || r % 2 === 1;
  const sway = (r: number) => Math.round((0.3 + 1.7 * (r / lr)) * Math.sin(r * 2.3 + 0.4));

  // The echo: rows above the waterline flipped below it. By day the shore
  // and the ranges echo. At night the shore and the forest are dark things on
  // dark water whose lit edges would only scatter across it, so they hide
  // what's behind them without echoing; only the ranges' moonlit crests do.
  const stack: readonly ToneLayer[] = crowns ? [crowns, shore, ...behind] : [shore, ...behind];
  // at night all but the ranges beyond the near ridge (mid and far)
  const mute = dark ? stack.length - (behind.length - 1) : 0;
  for (let r = 1; r < lr; r++) {
    const src = wy - r;
    if (src < 0 || !rowShows(r)) continue;
    const y = wy + r;
    const fade = dark ? 0.6 * (1 - r / lr) ** 1.25 : 0.4 * (1 - r / lr) ** 1.7;
    const shift = sway(r);
    for (let x = 0; x < gw; x++) {
      if (frozen(x, r)) continue;
      if (vnoise(x / 6.5, r * 0.85, 211) < 0.24) continue;
      const sx = clamp(x + shift, 0, gw - 1);
      const a = lineAt(stack, src * gw + sx, sx, src, mute);
      if (a > 0) mark(lake, x, y, a * fade);
    }
  }

  // Each lit window draws a short streak where it would reflect: single dots
  // down the ripple rows under it, fading.
  if (dark) {
    for (const lamp of fx.lamps) {
      const r0 = wy - lamp.y;
      const len = 2 + Math.floor(hash(lamp.x, lamp.y, 223) * (NIGHT_SHORE.streak - 1));
      for (let j = 0; j < len; j++) {
        const r = r0 + j;
        if (r >= lr || frozen(lamp.x, r) || (j > 0 && !rowShows(r))) continue;
        mark(lake, lamp.x + sway(r), wy + r, 0.72 - (0.4 * j) / len);
      }
    }
  }

  // Ice: a flat sheet that holds no echo and no glints (bare paper by day,
  // black by night), its edge drawn as a line, and cracks running across it,
  // forking once or twice.
  if (look.ice) {
    for (let x = 0; x < gw; x++) mark(lake, x, wy + Math.floor(ice[x]), dark ? 0.5 * rimGain : 0.6);
    const C = rng(409);
    const crack = dark ? 0.5 * rimGain : 0.7;
    const run = (x0: number, r0: number, dir: number, len: number, fork: boolean) => {
      let x = x0;
      let r = r0;
      for (let j = 0; j < len; j++) {
        if (x < 0 || x >= gw || r < 1 || r >= ice[x] - 1) return;
        mark(lake, x, wy + r, crack);
        if (fork && j === len >> 1) run(x, r, dir, len >> 1, false);
        x += dir;
        const turn = C();
        r += turn < 0.24 ? 1 : turn < 0.4 ? -1 : 0;
      }
    };
    for (let k = 0; k < Math.max(3, Math.round(gw / 48)); k++) {
      const x = Math.floor(C() * gw);
      run(x, 1 + Math.floor(C() * Math.max(1, ice[x] - 2)), C() < 0.5 ? -1 : 1, 10 + Math.floor(C() * 22), C() < 0.6);
    }
  }

  // By day the open water is paper crossed by a few faint hatch lines,
  // closer together toward the far shore, as an etching draws calm water.
  if (!dark) {
    for (let k = 1; ; k++) {
      const r = Math.round(1.3 * k ** 1.45);
      if (r >= lr) break;
      for (let x = 0; x < gw; x++) {
        if (frozen(x, r) || vnoise(x / 16 + k * 7.3, k, 227) < 0.52) continue;
        mark(lake, x, wy + r, 0.32);
      }
    }
  }

  // ---- The moon's path (or the sun's glitter) ----
  // A column of horizontal glints under the orb, one row of them on every
  // ripple: narrow at the far shore and widening toward the viewer. Each row
  // has a dash about the middle, sometimes broken, and a few short ones out to
  // the sides. The middle of each dash holds steady on the lake; its ends and
  // the side dashes are split between two layers that crossfade, so the
  // path's edge shimmers while its spine stays put. By day the sun's glitter
  // is the same, in ink, sparser and shorter.
  const glintA = { tone: new Float32Array(n), alpha: new Float32Array(n) };
  const glintB = { tone: new Float32Array(n), alpha: new Float32Array(n) };
  const strength = dark ? 0.55 + 0.45 * shine : 0.75;
  const R0 = orb.r / dot;
  const dash = (target: typeof glintA, from: number, to: number, r: number, a: number) => {
    for (let x = Math.round(from); x <= Math.round(to); x++) if (!frozen(x, r)) mark(target, x, wy + r, a);
  };
  for (let r = 1; r < lr; r++) {
    if (dark ? r % 2 === 0 : r % 3 !== 1) continue;
    const d = r / (lr - 1);
    const hw = R0 * (0.3 + 0.85 * d) * (dark ? 1 : 0.8) * (r < 3 ? 0.6 : 1);
    const a = (dark ? 0.95 - 0.3 * d : 0.62 - 0.12 * d) * (dark ? 0.6 + 0.4 * shine : 1);
    const centre = moonX + (hash(r, 1, 331) - 0.5) * hw * 0.5;
    const half = hw * (0.3 + 0.45 * hash(r, 2, 331)) * strength;
    const flip = hash(r, 3, 331) < 0.5;
    const [ends, other] = flip ? [glintA, glintB] : [glintB, glintA];
    if (half >= 2 && hash(r, 4, 331) < 0.4) {
      // a broken dash: two pieces with a gap
      const gap = centre + (hash(r, 5, 331) - 0.5) * half;
      dash(lake, centre - half + 1, gap - 1, r, a);
      dash(lake, gap + 1, centre + half - 1, r, a);
    } else dash(lake, centre - half + 1, centre + half - 1, r, a);
    dash(ends, centre - half, centre - half, r, a * 0.85);
    dash(ends, centre + half, centre + half, r, a * 0.85);
    // short dashes out to the sides
    for (const side of [-1, 1]) {
      if (hash(r, 6 + side, 331) > 0.75 * strength) continue;
      const at = centre + side * (half + 2 + hash(r, 8 + side, 331) * hw * 0.7);
      const len = 1 + Math.floor(hash(r, 10 + side, 331) * (1 + 2.5 * d));
      dash(hash(r, 12 + side, 331) < 0.5 ? other : ends, at, at + len - 1, r, a * 0.75);
    }
  }

  // ---- The shikara ----
  // On a strip two scenes wide covering the lake, drawn twice a scene apart.
  // At rest it sits just short of the moon's path, so the still picture shows
  // it on open water.
  const sw = gw * 2;
  const sh = lr;
  const sail = board(sw, sh);
  const boatH = SHIKARA.length;
  const boatW = SHIKARA[0].length;
  const waterline = Math.min(sh - 3, Math.round(sh * 0.72)); // the hull's lowest row
  const rest = Math.round(moonX - R0 * (narrow ? 1.6 : 1.9) - boatW * 0.8);
  const lampAt: Dot[] = [];
  for (const offset of [rest, rest + gw]) {
    sail.id++;
    SHIKARA.forEach((row, j) => {
      for (let u = 0; u < boatW; u++) {
        const c = row[u];
        if (c === ".") continue;
        const x = offset + u;
        const y = waterline - boatH + 1 + j;
        if (c === "*") lampAt.push({ x, y });
        put(sail, x, y, c === "#" || c === "o" ? LEAF : c === "*" ? LAMP : LINE);
      }
    });
  }
  const sailTone = new Float32Array(sw * sh);
  const sailInk = new Float32Array(sw * sh);
  const sailSolid = new Uint8Array(sw * sh);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = y * sw + x;
      const m = sail.mat[i];
      if (!m) continue;
      sailSolid[i] = 1;
      if (!dark) {
        sailTone[i] = 1;
        sailInk[i] = 1;
      } else if (m === LAMP) {
        sailTone[i] = 1;
        sailInk[i] = 1;
      } else {
        const up = y === 0 || !sail.mat[i - sw];
        const toward = moonX > x % gw ? 1 : -1;
        const side = x + toward < 0 || x + toward >= sw || !sail.mat[i + toward];
        if (up || side) {
          sailTone[i] = 1;
          sailInk[i] = (up ? 0.75 : 0.4) * rimGain;
        }
      }
    }
  }
  // its reflection: the hull flipped below the waterline, and the lamp's streak
  for (let r = 1; r <= 4; r++) {
    const y = waterline + r;
    if (y >= sh || r % 2 === 0) continue;
    const src = waterline - r + 1;
    for (let x = 0; x < sw; x++) {
      if (!sail.mat[src * sw + x]) continue;
      const i = y * sw + x;
      const a = dark ? sailInk[src * sw + x] * 0.5 : 0.45;
      if (a <= 0) continue;
      sailTone[i] = 1;
      sailInk[i] = Math.max(sailInk[i], a);
    }
  }
  if (dark) {
    for (const lamp of lampAt) {
      for (let j = 0; j < 4; j++) {
        const y = waterline + 1 + j;
        if (y >= sh || j % 2) continue;
        const i = y * sw + lamp.x;
        sailTone[i] = 1;
        sailInk[i] = 0.8 - 0.15 * j;
      }
    }
  }
  const shikara: SailLayer = { tone: sailTone, alpha: sailInk, solid: sailSolid, gw: sw, gh: sh, top: wy };

  // ---- Chimney smoke ----
  // One wisp per village, from its highest chimney: a thread of single dots.
  // Every frame a dot leaves the chimney and each one in the air rises a dot,
  // so the wisp climbs. It goes up nearly straight from the chimney and sways
  // wider higher up (each dot keeps the swing it left with, so the sway
  // travels up the wisp like a slow wave), leaning with the wind; and it thins
  // as it rises, every dot fading and each gone at a height of its own, so
  // the top frays apart. All a dot does follows from when it left the
  // chimney, so a loop of frames repeats and every frame is a whole wisp.
  // Each dot is cut out of what's behind it, so it shows as the same dim
  // haze over the sky, the dotted faces of the ranges and the dark forest.
  let smoke: FlipbookLayer | null = null;
  if (look.smoke && smokers.length) {
    const F = SMOKE.frames;
    const top = Math.max(0, Math.min(...smokers.map((c) => c.y)) - SMOKE.rise - 1);
    const fh = Math.max(...smokers.map((c) => c.y)) - top;
    const sheetTone = new Float32Array(gw * fh * F);
    const sheetInk = new Float32Array(gw * fh * F);
    const sheetSolid = new Uint8Array(gw * fh * F);
    for (let f = 0; f < F; f++) {
      smokers.forEach((c, ci) => {
        for (let age = 0; age < SMOKE.rise; age++) {
          const born = (((f - age) % F) + F) % F; // which of the loop's dots this is
          const life = age / (SMOKE.rise - 1);
          if (hash(born, ci, 241) < 0.25 + 0.65 * smooth(0.2, 1.05, life)) continue; // a gap, or thinned away
          const swing = Math.sin((2 * Math.PI * born) / F + ci * 2.1);
          const x = c.x + Math.round(SMOKE.sway * (0.6 + 0.4 * life) * swing + SMOKE.lean * life ** 2);
          const y = c.y - 1 - age;
          if (x < 0 || x >= gw || y < top || b.mat[y * gw + x]) continue; // behind anything on the shore
          const i = (f * fh + y - top) * gw + x;
          sheetTone[i] = 1;
          sheetSolid[i] = 1;
          sheetInk[i] = SMOKE.ink * (1 - 0.5 * life);
        }
      });
    }
    smoke = {
      tone: sheetTone,
      alpha: sheetInk,
      solid: sheetSolid,
      gw,
      gh: fh * SMOKE.frames,
      frames: SMOKE.frames,
      top,
    };
  }

  return {
    lake,
    glints: [glintA, glintB],
    shore,
    crowns,
    smoke,
    shikara,
  };
}

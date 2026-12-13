/**
 * The pixel resident's sprites: a young Kashmiri man in a pheran and a
 * karakul cap, drawn as 1-bit pixel maps and turned into SVG path data, one
 * path per kind of dot.
 *
 * Every frame is FRAME.w × FRAME.h dots. Rows above FRAME.rule are above the
 * page's first rule; rows from it down hang over its edge (the pheran's hem
 * and his legs, once he sits). Seated, he's drawn in layers, so each part of
 * him can move on its own clock: the body (waving, flinching), the legs
 * (swinging), the eyes (looking about) and the lids (blinking), and in winter
 * the kangri's heat. Walking, turning and sitting down are whole frames.
 * Frames are composed from parts (cap and face, pheran, sleeves, legs, the
 * kangri), so a pose is only drawn once and the winter version reuses it.
 * The kangri only comes out once he's sat down: on the way in it's under his
 * pheran, where a kangri is carried.
 *
 * Dots in the maps:
 *   #  ink, the page's strongest text colour
 *   o  paper, the page colour (cuts a line out of what's behind it)
 *   s  skin: paper by day, ink by night, so always the light one
 *   e  eyes: ink by day, paper by night, so always the dark one
 *   l  a line drawn by day only: the face's outline. By night the face is
 *      light, and the missing line is the gap that keeps it off the light
 *      cap and pheran
 *   c  contrast: whichever of ink or paper stands out against the dot it's
 *      drawn over, settled when the parts are laid down (the kangri's
 *      outline and handle, the smoke off its coals)
 *   .  nothing
 *
 * By day he's a dark figure with a light face; by night the same figure in
 * light, the face still light with dark eyes, ringed by the dark gap.
 */

export const FRAME = { w: 18, h: 27, rule: 22 } as const;

type Part = readonly string[];
type Placed = readonly [part: Part, x: number, y: number];

/** The kind of dot, as drawn: contrast dots are settled to one of these. */
export type DotKind = "ink" | "paper" | "skin" | "eye" | "line";

/** Where he looks: the eyes and lids strips hold one frame each, in this order. */
export const LOOKS = ["ahead", "left", "right", "up-left", "up-right"] as const;
export type Look = (typeof LOOKS)[number];

// ---------------------------------------------------------------------------
// Parts

/** Karakul cap, then a face widest at the eyes. The eyes are their own layer. */
const HEAD: Part = [
  "..######..",
  ".########.",
  ".########.",
  ".llllllll.",
  "lssssssssl",
  "lssssssssl",
  "lssssssssl",
  ".lssssssl.",
  "..llllll..",
];

/** Where his left eye sits in the head for each look; the right one is 3 dots over. */
const EYE_AT: Record<Look, readonly [x: number, y: number]> = {
  ahead: [3, 5],
  left: [2, 5],
  right: [4, 5],
  "up-left": [2, 4],
  "up-right": [4, 4],
};
const EYE_GAP = 3;

/** Open eyes, a dot wide and two tall, at a head's origin. */
function eyesPart(look: Look): Part {
  const [x, y] = EYE_AT[look];
  const rows = Array.from({ length: HEAD.length }, () => Array<string>(HEAD[0].length).fill("."));
  for (const ex of [x, x + EYE_GAP]) {
    rows[y][ex] = "e";
    rows[y + 1][ex] = "e";
  }
  return rows.map((row) => row.join(""));
}

/** Shut: skin over the open eye, a short dark line where it was, reaching outward. */
function lidsPart(look: Look): Part {
  const [x, y] = EYE_AT[look];
  const rows = Array.from({ length: HEAD.length }, () => Array<string>(HEAD[0].length).fill("."));
  rows[y][x] = "s";
  rows[y][x + EYE_GAP] = "s";
  rows[y + 1][x - 1] = "e";
  rows[y + 1][x] = "e";
  rows[y + 1][x + EYE_GAP] = "e";
  rows[y + 1][x + EYE_GAP + 1] = "e";
  return rows.map((row) => row.join(""));
}

/**
 * The pheran, seated: sloping shoulders, a U of tilla embroidery under the
 * chin, and wide sleeves hanging at his sides, parted from the body by a
 * line of paper, his hands inside them.
 */
const TORSO: Part = [
  "...##o####o##...",
  "..####o##o####..",
  "..##o##oo##o##..",
  "..##o######o##..",
  ".###o######o###.",
  ".###o######o###.",
  "####o######o####",
  "####o######o####",
  "################",
];

/** His right sleeve is up (see ARM_UP): that side falls straight from the armpit. */
const TORSO_WAVE: Part = [
  "...##o####o##...",
  "...###o##o####..",
  "....###oo##o##..",
  "....#######o##..",
  "...########o###.",
  "...########o###.",
  "..#########o####",
  ".##########o####",
  "################",
];

/**
 * Holding the kangri on his lap: his arms come in around it, so the
 * sleeves' paper lines stop two rows above it. Nothing light touches the
 * kangri, or tilla, sleeves and pot would join into one shape, an apron.
 */
const TORSO_KANGRI: Part = [
  "...##o####o##...",
  "..####o##o####..",
  "..##o##oo##o##..",
  "..##o######o##..",
  ".##############.",
  ".##############.",
  "################",
  "################",
  "################",
];

/** Waving with the kangri on his lap: the free sleeve is up, the other still holds it. */
const TORSO_KANGRI_WAVE: Part = [
  "...##o####o##...",
  "...###o##o####..",
  "....###oo##o##..",
  "....#######o##..",
  "...############.",
  "...############.",
  "..##############",
  ".###############",
  "################",
];

/** His right arm raised, the sleeve fallen back, the hand open. Two frames of the wave. */
const ARM_UP: readonly [Part, Part] = [
  [
    ".ll..",
    "lssl.",
    "lssl.",
    "#ll#.",
    "####.",
    "###..",
    "###..",
    "###..",
    "###..",
    ".###.",
    ".####",
    "..###",
  ],
  [
    "..ll.",
    ".lssl",
    ".lssl",
    ".#ll#",
    "####.",
    "###..",
    "###..",
    "###..",
    "###..",
    ".###.",
    ".####",
    "..###",
  ],
];

/** The pheran falls over his knees and past the rule's edge. */
const HEM: Part = [".##############.", "..############.."];

/** Hanging over the edge at rest; then each foot swung out in turn. */
const LEGS: readonly [Part, Part, Part] = [
  ["....##....##....", "....##....##....", "....##....##...."],
  ["....##....##....", "...##.....##....", "..##......##...."],
  ["....##....##....", "....##.....##...", "....##......##.."],
];

/**
 * The kangri: a round clay pot of embers in a wicker basket, its mouth
 * narrower than its belly (a wide mouth reads as a bowl, or a grin), and a
 * narrow loop of handle over the middle (one as wide as the pot reads as a
 * pair of ears). It's all contrast, so it stands out from the pheran in
 * both themes: a light pot on him by day, a dark one by night. The coals at
 * its mouth are always dark, the ember always light. It sits low in his
 * lap, its foot on the hem, a row of pheran clear of the tilla, so the two
 * never join into one shape.
 */
const KANGRI: Part = [
  "...cc...",
  "..c..c..",
  ".ceseec.",
  "cccccccc",
  "cccccccc",
  ".cccccc.",
];

/**
 * The kangri's heat, drawn over it (from its top left): the ember as it is,
 * glowing brighter, shifting along the coals, and a spark (or, by night, a
 * wisp of smoke) up under the handle.
 */
const HEAT: readonly Part[] = [
  ["........"],
  ["........", "........", ".....s.."],
  ["........", "........", "...e.s.."],
  ["........", "...c...."],
];

// ---- standing, turning, sitting down

/** Standing, facing the page: the seated pheran, let down to below his knees. */
const FRONT: Part = [
  "...##o####o##...",
  "..####o##o####..",
  "..##o##oo##o##..",
  "..##o######o##..",
  ".###o######o###.",
  ".###o######o###.",
  "####o######o####",
  "################",
  ".##############.",
];
const FEET: Part = ["....##....##....", "....##....##....", "...###....###..."];

/** On the way down: knees bent, the pheran bunched. */
const CROUCH: Part = [
  "...##o####o##...",
  "..####o##o####..",
  "..##o##oo##o##..",
  ".###o######o###.",
  "####o######o####",
  "################",
  ".##############.",
];
const CROUCH_LEGS: Part = ["...###....###...", "..###......###..", "..##........##.."];

// ---- walking left, three-quarter view

/**
 * Walking, turned three-quarters toward the way he's going: the tilla a dot
 * forward, the far sleeve hidden, the near one swinging. No profile, so no
 * nose to read as a beak.
 */
const WALK_BODY: readonly [Part, Part] = [
  [
    "..##o####o##....",
    ".####o##o####...",
    ".#####oo###o#...",
    ".##########o##..",
    "###########o##..",
    "############o#..",
    "############o##.",
    "###############.",
    ".#############..",
  ],
  [
    "..##o####o##....",
    ".####o##o####...",
    ".#####oo##o##...",
    ".#########o##...",
    "##########o###..",
    "#########o####..",
    "########o#####..",
    "##############..",
    ".############...",
  ],
];
/** Mid-stride, then passing (a dot taller: the standing leg is straight). */
const WALK_LEGS: readonly [Part, Part] = [
  ["....##...##.....", "...##.....##....", "..##.......##..."],
  ["......####......", "......##.##.....", "......##..##....", "......##........"],
];

// ---------------------------------------------------------------------------
// Composition

/** The dot that stands out against `beneath`, in both themes. */
function contrast(beneath: string): string {
  switch (beneath) {
    case "#":
      return "o";
    case "s":
      return "e";
    case "e":
    case "l":
      return "s";
    default:
      return "#"; // paper, or nothing: the page shows through
  }
}

function blank(): string[][] {
  return Array.from({ length: FRAME.h }, () => Array<string>(FRAME.w).fill("."));
}

/** Lay parts onto `grid`, settling contrast dots against `beneath` (the grid itself by default). */
function paint(grid: string[][], placed: readonly Placed[], beneath: string[][] = grid) {
  for (const [part, x0, y0] of placed) {
    part.forEach((row, y) => {
      [...row].forEach((dot, x) => {
        const gx = x0 + x;
        const gy = y0 + y;
        if (dot === "." || gx < 0 || gy < 0 || gx >= FRAME.w || gy >= FRAME.h) return;
        grid[gy][gx] = dot === "c" ? contrast(beneath[gy][gx]) : dot;
      });
    });
  }
  return grid;
}

function compose(...placed: Placed[]): string[] {
  return paint(blank(), placed).map((row) => row.join(""));
}

/** Only `top`'s dots, settled against what `under` draws: a layer to stack over it. */
function overlay(under: readonly Placed[], top: readonly Placed[]): string[] {
  return paint(blank(), top, paint(blank(), under)).map((row) => row.join(""));
}


/** Seated on the rule: the pheran from the shoulders down, the head on top. */
const SEAT = { x: 2, head: [5, 4] } as const;

/** The middle of his eyes, seated and looking ahead, in dots from the frame's top left. */
export const SEATED_EYES = {
  x: SEAT.head[0] + EYE_AT.ahead[0] + (EYE_GAP + 1) / 2,
  y: SEAT.head[1] + EYE_AT.ahead[1] + 1,
} as const;

/**
 * Facing the other way: flipped, then moved back over by the frame's spare
 * columns, so he turns on the spot rather than hopping sideways.
 */
function turnAround(frame: string[]): string[] {
  return frame.map((row) => (".".repeat(SEAT.x) + [...row].reverse().join("")).slice(0, FRAME.w));
}

function seatedBody(torso: Part, extra: Placed[] = [], drop = 0): Placed[] {
  return [
    [torso, SEAT.x, 13],
    [HEM, SEAT.x, 22],
    [HEAD, SEAT.head[0], SEAT.head[1] + drop],
    ...extra,
  ];
}

/** Strips shared by every season. */
export type StripName = "walk" | "away" | "act" | "body" | "legs" | "eyes" | "lids";
/** Strips that change when he's holding the kangri. */
export type KangriStripName = "body" | "heat";

/** The kangri on his lap, between his sleeves (its top left). */
const LAP = [SEAT.x + 4, 17] as const;

/** He walks in three-quarters toward his left, looking where he's going. */
function walkFrame(body: Part, legs: Part, lift: number): string[] {
  return compose(
    [body, 2, 10 - lift],
    [legs, 2, 19 - lift],
    [HEAD, 4, 1 - lift],
    [eyesPart("left"), 4, 1 - lift],
  );
}

/** Facing the page, standing (`top` 1) or on the way down (`top` 3). */
function frontFrame(body: Part, legs: Part, top: number): string[] {
  return compose(
    [body, SEAT.x, top + 9],
    [legs, SEAT.x, top + 9 + body.length],
    [HEAD, SEAT.head[0], top],
    [eyesPart("ahead"), SEAT.head[0], top],
  );
}

/** Every season's frames: walking, turning, sitting, and the seated layers. */
function frames(): Record<StripName, string[][]> {
  const walking = [
    walkFrame(WALK_BODY[0], WALK_LEGS[0], 0),
    walkFrame(WALK_BODY[0], WALK_LEGS[1], 1),
    walkFrame(WALK_BODY[1], WALK_LEGS[0], 0),
    walkFrame(WALK_BODY[1], WALK_LEGS[1], 1),
  ];
  return {
    walk: walking,
    away: walking.map(turnAround),
    act: [frontFrame(FRONT, FEET, 1), frontFrame(CROUCH, CROUCH_LEGS, 3)],
    body: seatedBodies(TORSO, TORSO_WAVE, []),
    legs: LEGS.map((legs) => compose([legs, SEAT.x, 24])),
    eyes: LOOKS.map((look) => compose([eyesPart(look), SEAT.head[0], SEAT.head[1]])),
    lids: LOOKS.map((look) => compose([lidsPart(look), SEAT.head[0], SEAT.head[1]])),
  };
}

/** The body strip's frames: at rest, the two frames of a wave, and the flinch. */
function seatedBodies(torso: Part, waving: Part, extra: Placed[]): string[][] {
  return [
    compose(...seatedBody(torso, extra)),
    compose(...seatedBody(waving, [...extra, [ARM_UP[0], 0, 2]])),
    compose(...seatedBody(waving, [...extra, [ARM_UP[1], 0, 2]])),
    compose(...seatedBody(torso, extra, 1)),
  ];
}

/** Winter's frames: the body holding the kangri, and its heat over it. */
function kangriFrames(): Record<KangriStripName, string[][]> {
  const lap: Placed[] = [[KANGRI, LAP[0], LAP[1]]];
  return {
    body: seatedBodies(TORSO_KANGRI, TORSO_KANGRI_WAVE, lap),
    heat: HEAT.map((part) => overlay(seatedBody(TORSO_KANGRI, lap), [[part, LAP[0], LAP[1]]])),
  };
}

// ---------------------------------------------------------------------------
// Strips

/** A row of frames, ready to draw as one SVG: a path per kind of dot. */
export type Strip = {
  frames: number;
  /** viewBox width and height, in dots. */
  width: number;
  height: number;
  paths: Record<DotKind, string>;
};

const KIND_OF: Record<string, DotKind | undefined> = {
  "#": "ink",
  o: "paper",
  s: "skin",
  e: "eye",
  l: "line",
};

/** Frames side by side as path data, merging each run of same-kind dots into one rectangle. */
function toStrip(frameMaps: string[][]): Strip {
  const paths: Record<DotKind, string> = { ink: "", paper: "", skin: "", eye: "", line: "" };
  frameMaps.forEach((frame, index) => {
    const left = index * FRAME.w;
    frame.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const kind = KIND_OF[row[x]];
        let end = x + 1;
        while (end < row.length && row[end] === row[x]) end++;
        if (kind) paths[kind] += `M${left + x} ${y}h${end - x}v1h${x - end}z`;
        x = end;
      }
    });
  });
  return { frames: frameMaps.length, width: frameMaps.length * FRAME.w, height: FRAME.h, paths };
}

function toStrips<Name extends string>(all: Record<Name, string[][]>): Record<Name, Strip> {
  return Object.fromEntries(
    (Object.keys(all) as Name[]).map((name) => [name, toStrip(all[name])]),
  ) as Record<Name, Strip>;
}

/** Every season's strips. */
export const RESIDENT_STRIPS = toStrips(frames());

/** Winter's: swapped in for the body, plus the heat over the kangri. */
export const KANGRI_STRIPS = toStrips(kangriFrames());

/**
 * Pixel arrows for the page's hints (`FloatingHint`): a line one dot thick
 * along a quadratic curve, ending in a two-winged head, rasterised to whole
 * dots so it draws crisp at any dot size, like the resident and the sky.
 *
 * The dots come in drawing order, tail to tip and then the head's wings
 * outward from the tip, so a hint can draw its arrow dot by dot.
 */

export type Dot = readonly [x: number, y: number];

export type ArrowSpec = {
  /** The tail, next to the note, in dots from the arrow box's top left. */
  from: Dot;
  /** Where the curve is pulled toward. */
  via: Dot;
  /** The tip, at the thing the hint points to. */
  to: Dot;
  /** Each wing's length in dots. */
  wing?: number;
};

export type PixelArrow = {
  /** The box the dots fit in, in dots. */
  width: number;
  height: number;
  /** Every dot, tail to tip, then the wings. */
  dots: Dot[];
};

/** How many dots before the tip run straight along the arrow's heading. */
const LEAD = 3;

/** The eight pixel directions, a step each, clockwise from east (y grows downward). */
const OCTANTS: readonly Dot[] = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

export function pixelArrow({ from, via, to, wing = 2 }: ArrowSpec): PixelArrow {
  // The heading the arrow arrives on, snapped to the eight pixel directions.
  const octant = (((Math.round(Math.atan2(to[1] - via[1], to[0] - via[0]) / (Math.PI / 4)) % 8) + 8) % 8);
  const [hx, hy] = OCTANTS[octant];
  // The last few dots run straight along that heading, so the head sits true;
  // the curve bends from the tail into the start of that run (the knee).
  const knee: Dot = [to[0] - hx * LEAD, to[1] - hy * LEAD];
  const at = (t: number): Dot => {
    const u = 1 - t;
    return [
      u * u * from[0] + 2 * u * t * via[0] + t * t * knee[0],
      u * u * from[1] + 2 * u * t * via[1] + t * t * knee[1],
    ];
  };

  // Sample the curve finely enough that no dot is skipped, keeping each new dot once.
  const reach = Math.hypot(via[0] - from[0], via[1] - from[1]) + Math.hypot(knee[0] - via[0], knee[1] - via[1]);
  const steps = Math.ceil(reach * 4) + 1;
  const shaft: Dot[] = [];
  const add = (dot: Dot) => {
    const last = shaft[shaft.length - 1];
    if (last && last[0] === dot[0] && last[1] === dot[1]) return;
    // A dot whose neighbours already touch, even corner to corner, is an elbow:
    // drop it, so the line stays one dot thick and steps cleanly.
    while (shaft.length >= 2) {
      const before = shaft[shaft.length - 2];
      if (Math.abs(before[0] - dot[0]) > 1 || Math.abs(before[1] - dot[1]) > 1) break;
      shaft.pop();
    }
    shaft.push(dot);
  };
  for (let k = 0; k <= steps; k++) {
    const [x, y] = at(k / steps);
    add([Math.round(x), Math.round(y)]);
  }
  for (let k = LEAD - 1; k >= 0; k--) add([to[0] - hx * k, to[1] - hy * k]);

  // The head: two straight wings swept back from the tip at 45° either side of
  // the heading. On the eight pixel directions the wings are clean runs of
  // dots; a skewed wing turns into stray steps at this size.
  const wings: Dot[] = [];
  for (const side of [3, 5]) {
    const [dx, dy] = OCTANTS[(octant + side) % 8];
    for (let k = 1; k <= wing; k++) wings.push([to[0] + dx * k, to[1] + dy * k]);
  }

  // Shift everything so the box starts at 0, 0 (a wing can reach past the tail's side).
  const dots = [...shaft, ...wings];
  const minX = Math.min(...dots.map(([x]) => x));
  const minY = Math.min(...dots.map(([, y]) => y));
  const placed = dots.map(([x, y]): Dot => [x - minX, y - minY]);
  return {
    width: Math.max(...placed.map(([x]) => x)) + 1,
    height: Math.max(...placed.map(([, y]) => y)) + 1,
    dots: placed,
  };
}

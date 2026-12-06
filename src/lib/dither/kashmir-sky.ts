import type { ToneLayer } from "@/lib/dither/bayer";
import { clamp, fbm, ridge, rng, smooth, vnoise } from "@/lib/dither/noise";

export type StarPoint = { x: number; y: number; a: number };

/** One painted state of the header scene: every layer, back to front. */
export type SkyLayers = {
  /** Grid size in dots. */
  gw: number;
  gh: number;
  /** The moon's glow, a soft field of dim dots (night); empty by day. */
  glow: ToneLayer;
  /** The moon's unlit limb, a faint line completing the crescent's disc (night); empty by day. */
  limb: ToneLayer;
  /** The moon or the sun, drawn like the theme toggle's icons: a crescent, a ring with rays. */
  body: ToneLayer;
  /** Shown while the pointer is on the orb: a halo round the moon, longer rays on the sun. */
  aura: ToneLayer;
  /** Stars, in three groups: steady, and two that twinkle out of phase. Empty by day. */
  stars: [StarPoint[], StarPoint[], StarPoint[]];
  /** Day clouds on a strip two scenes wide, so it can drift and wrap seamlessly. */
  clouds: ToneLayer | null;
  /** The three ranges, far to near. Each occludes what is behind it. */
  far: ToneLayer;
  mid: ToneLayer;
  near: ToneLayer;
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
};

const METEOR = { w: 64, h: 24 } as const;

/** How far the crest is smoothed when reading a face's light, finest first (CSS px). */
const RADII = [2, 6, 14, 30, 60] as const;

/**
 * The header scene: the Pir Panjal over Kashmir, as layered ordered-dither.
 *
 * Every range is a silhouette with an unbroken crest line. Night is lit like
 * a stippled nocturne: the crescent glows, the faces turned to it catch its
 * light (brightest on the snow up high, fading into dark slopes), crests dim
 * on their shaded flanks, mist glows in the valleys and the foothills' deodars
 * stand black against it. Day: the same ranges as an aquatint, the faces
 * turned from the sun hatched and thinning into haze, paler with distance,
 * the deodars inked. The moon is a crescent and the sun a ring with rays,
 * like the toggle.
 *
 * Everything is measured in CSS px, so the drawing is the same at any pixel
 * density; only the dot grid changes.
 */
export function kashmirSky({ width: W, height: H, dot, dark }: SkyOptions): SkyLayers {
  const gw = Math.ceil(W / dot);
  const gh = Math.ceil(H / dot);
  const n = gw * gh;
  const R = rng(7);
  const narrow = W < 520;

  const orb = {
    x: W * (narrow ? 0.73 : 0.77),
    y: H * (narrow ? 0.34 : 0.33),
    r: clamp(H * 0.115, 13, 22),
  };

  // Ridgelines in CSS px (y of the crest for every dot column), far to near.
  const profile = (seed: number, freq: number, amp: number, floor: number, offset: number) => {
    const line = new Float32Array(gw);
    for (let x = 0; x < gw; x++) line[x] = H * (floor - amp * ridge(x * dot + offset, seed, freq));
    return line;
  };
  const far = profile(11, 1 / 230, 0.6, 0.96, 40);
  const mid = profile(13, 1 / 170, 0.36, 1.0, 400);
  const near = profile(23, 1 / 120, 0.2, 1.05, 900);
  const heroX = W * (narrow ? 0.26 : 0.3);
  for (let x = 0; x < gw; x++) {
    const X = x * dot;
    far[x] -= H * 0.16 * Math.exp(-(((X - heroX) / (narrow ? 52 : 74)) ** 2)); // a hero peak
    const valley = Math.exp(-(((X - orb.x) / (orb.r * 3)) ** 2)); // the moon rises over a saddle
    far[x] += H * 0.18 * valley;
    mid[x] += H * 0.08 * valley;
  }

  // Deodars on the foothills: cones in two tiers, standing in loose groves.
  // Sized in dots, not px, so a tree keeps its shape on a coarser grid.
  // `ground` keeps the hill line under them, so the trees can be told apart.
  const ground = near.slice();
  const T = rng(31);
  for (let X = T() * 6; X < W; ) {
    const grove = vnoise(X / 90, 0, 41);
    const h = Math.min(H * 0.12, (8 + T() * 7) * (0.75 + 0.4 * grove) * Math.max(1, dot));
    const w = h * (0.36 + T() * 0.06);
    X += grove > 0.5 ? w * (0.9 + T() * 0.7) : w * 2 + T() * 34;
    if (grove < 0.32) continue;
    const base = ground[clamp(Math.round(X / dot), 0, gw - 1)] + 2;
    for (let x = Math.floor((X - w) / dot); x <= Math.ceil((X + w) / dot); x++) {
      if (x < 0 || x >= gw) continue;
      const v = 1 - Math.abs(x * dot - X) / w;
      if (v < 0) continue;
      const tiers = v > 0.55 ? v : v * 0.86;
      near[x] = Math.min(near[x], base - h * Math.min(v, tiers + 0.08));
    }
  }

  // Where each range is solid, and its crest: any solid dot with open sky
  // above or beside it, so the line stays unbroken down steep flanks.
  const solidOf = (line: Float32Array) => {
    const mask = new Uint8Array(n);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) if (y * dot >= line[x]) mask[y * gw + x] = 1;
    return mask;
  };
  const farSolid = solidOf(far);
  const midSolid = solidOf(mid);
  const nearSolid = solidOf(near);
  const isCrest = (mask: Uint8Array, x: number, y: number) => {
    const i = y * gw + x;
    return y === 0 || !mask[i - gw] || (x > 0 && !mask[i - 1]) || (x < gw - 1 && !mask[i + 1]);
  };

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

  // How squarely each dot of a range's face turns to the light (upper right),
  // 0..1. It is read off the crest's slope above, smoothed more the further
  // down the face, so a small summit shades only its own top and the lower
  // slopes follow the big faces. The boundary always leans down to the left,
  // by varying amounts, and wanders, like a spur; then it is softened sideways
  // into a short ramp. A vertical ramp would line Bayer's sparse dots up into
  // seams.
  const lightOf = (line: Float32Array, seed: number) => {
    const slopes = RADII.map((radius) => {
      const smoothed = boxBlur(line, radius);
      const k = Math.max(1, Math.round(radius / dot));
      const out = new Float32Array(gw);
      for (let x = 0; x < gw; x++) {
        out[x] = (smoothed[Math.min(gw - 1, x + k)] - smoothed[Math.max(0, x - k)]) / (2 * k * dot);
      }
      return out;
    });
    const raw = new Float32Array(n);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const X = x * dot;
        const dd = Math.max(0, y * dot - line[x]);
        const lean = 0.45 + 0.3 * (2 * vnoise(X / 60, 0, seed) - 1);
        const wander = 10 * (2 * fbm(X / 26, (y * dot) / 22, seed + 3, 2) - 1) * smooth(0, 14, dd);
        const sx = clamp(Math.round(x + (dd * lean + wander) / dot), 0, gw - 1);
        const t = Math.min(Math.log2(1 + dd / 6), RADII.length - 1);
        const a = Math.floor(t);
        const b = Math.min(RADII.length - 1, a + 1);
        const slope = slopes[a][sx] + (slopes[b][sx] - slopes[a][sx]) * (t - a);
        raw[y * gw + x] = smooth(-0.35, 0.35, slope);
      }
    }
    const k = Math.max(1, Math.round(7 / dot));
    const light = new Float32Array(n);
    for (let y = 0; y < gh; y++) {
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
  const farLight = lightOf(far, 71);
  const midLight = lightOf(mid, 73);

  const glow = new Float32Array(n);
  const limb = new Float32Array(n);
  const body = new Float32Array(n);
  const aura = new Float32Array(n);
  const farTone = new Float32Array(n);
  const midTone = new Float32Array(n);
  const nearTone = new Float32Array(n);
  // Ink strength per dot at night: bright snow, dim mist, crests by their light.
  const farInk = new Float32Array(n).fill(1);
  const midInk = new Float32Array(n).fill(0.85);

  for (let y = 0; y < gh; y++) {
    const Y = y * dot;
    for (let x = 0; x < gw; x++) {
      const X = x * dot;
      const i = y * gw + x;
      const dx = X - orb.x;
      const dy = Y - orb.y;
      const d = Math.hypot(dx, dy);

      if (dark) {
        // A crescent lit on the lower left, its unlit limb a faint line.
        const shadow = Math.hypot(dx - orb.r * 0.42, dy + orb.r * 0.34) < orb.r * 0.86;
        if (d <= orb.r && !shadow) body[i] = 1;
        if (shadow && Math.abs(d - orb.r) < dot * 0.55) limb[i] = 1;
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

      // far range: the snow peaks
      if (farSolid[i] && Y < mid[x] + H * 0.04) {
        if (isCrest(farSolid, x, y)) {
          farTone[i] = 1;
          if (dark) farInk[i] = 0.4 + 0.6 * farLight[i];
        } else {
          const dd = Y - far[x];
          const L = farLight[i];
          const snowY = H * (0.46 + 0.1 * fbm(X / 50, 0, 19, 2));
          const snow = 1 - smooth(snowY - 8, snowY + 8, Y);
          if (dark) {
            // moonlight on the faces turned to the moon, brightest on the snow up
            // high; below, a dim mist pooling above the next range
            const lit = L * 0.44 * (1 - smooth(0, H * 0.32, dd)) * (0.75 + 0.25 * snow);
            const mist = 0.4 * smooth(mid[x] - H * 0.1, mid[x] + dot, Y);
            farTone[i] = Math.max(lit, mist);
            if (mist > lit) farInk[i] = 0.32;
          } else {
            // the ink is the shadow, thinning into the haze above the next range
            const haze = smooth(mid[x] - H * 0.12, mid[x] + dot, Y);
            farTone[i] = (0.32 - 0.1 * snow) * (1 - L) * (1 - 0.9 * haze);
          }
        }
      }

      // mid range: lower, with snow only on its highest caps
      if (midSolid[i] && Y < near[x] + H * 0.04) {
        if (isCrest(midSolid, x, y)) {
          midTone[i] = 1;
          if (dark) midInk[i] = 0.85 * (0.4 + 0.6 * midLight[i]);
        } else {
          const dd = Y - mid[x];
          const L = midLight[i];
          const height = clamp((H - mid[x]) / (H * 0.36));
          const capDepth = dot + 16 * height ** 2.5 * (0.6 + 0.8 * vnoise(X / 24, 0, 29));
          const cap = 1 - smooth(capDepth * 0.6, capDepth, dd);
          if (dark) {
            const lit = L * (0.28 * (1 - smooth(0, H * 0.22, dd)) + 0.1 * cap);
            const mist = 0.24 * smooth(near[x] - H * 0.08, near[x] + dot, Y);
            midTone[i] = Math.max(lit, mist);
            if (mist > lit) midInk[i] = 0.32;
          } else {
            const haze = smooth(near[x] - H * 0.1, near[x] + dot, Y);
            midTone[i] = (0.34 - 0.12 * cap) * (1 - L) * (1 - 0.85 * haze);
          }
        }
      }

      // Foothills and their deodars: by day a drawn crest, dark trees and a
      // hatch fading out at the foot; at night a bare silhouette, seen where
      // it cuts into the mist and the moonlit slopes behind.
      if (nearSolid[i] && !dark) {
        if (isCrest(nearSolid, x, y)) nearTone[i] = 1;
        else if (Y < ground[x]) nearTone[i] = 0.75;
        else nearTone[i] = 0.28 * (1 - smooth(0, H * 0.1, Y - near[x])) * (1 - smooth(H * 0.75, H * 0.97, Y));
      }
    }
  }

  // stars (night only), kept clear of the moon and its halo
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
    const bank: { x: number; y: number; w: number; puffs: [number, number, number][] }[] = [];
    for (let c = 0; c < count; c++) {
      const w = (narrow ? 56 : 72) + R() * 48;
      const puffs: [number, number, number][] = [];
      for (let k = 0; k < 4; k++) {
        const r = w * (0.13 + 0.15 * Math.sin((Math.PI * (k + 0.5)) / 4)) * (0.85 + 0.3 * R());
        puffs.push([w * (0.16 + (0.68 * k) / 3), -r * 0.35, r]);
      }
      let x = (c + 0.25 + 0.5 * R()) * (W / count);
      const clear = w / 2 + orb.r * 2.3;
      if (Math.abs(x - orb.x) < clear) x = orb.x + (x < orb.x ? -clear : clear);
      bank.push({ x, y: H * (0.2 + 0.16 * R()), w, puffs });
    }
    for (let y = 0; y < gh; y++) {
      const dy0 = y * dot;
      for (let x = 0; x < gw; x++) {
        const X = x * dot;
        for (const cl of bank) {
          // wrapped horizontal distance, so clouds crossing the seam stay whole
          let dx = X - cl.x;
          dx -= W * Math.round(dx / W);
          const dy = dy0 - cl.y;
          if (dy > 0 || dy < -cl.w * 0.6) continue;
          if (!cl.puffs.some(([px, py, r]) => (dx - px + cl.w / 2) ** 2 + (dy - py) ** 2 <= r * r)) continue;
          inside[y * cw + x] = 1;
          inside[y * cw + x + gw] = 1;
          break;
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

  // Ink strength by distance: by day the far ranges pale into the haze; at
  // night it is set per dot (above).
  return {
    gw,
    gh,
    glow: { tone: glow, alpha: 0.27 },
    limb: { tone: limb, alpha: 0.3 },
    body: { tone: body },
    aura: { tone: aura, alpha: dark ? 0.55 : 1 },
    stars,
    clouds,
    far: { tone: farTone, solid: farSolid, alpha: dark ? farInk : 0.7 },
    mid: { tone: midTone, solid: midSolid, alpha: dark ? midInk : 0.85 },
    near: { tone: nearTone, solid: nearSolid },
    meteor,
    orb,
  };
}

/**
 * The eclipse behind fluted glass that opens every page (`EclipseHeader`).
 *
 * One full-screen triangle and one fragment shader, no library. The ring is
 * written as a formula and looked up through the bend of each glass rib, so it
 * stays sharp at any size and costs one pass. At night the moon covers the sun
 * and only its rim shows, in silver. By day the moon has slid away and the glass
 * splits the sunlight: the ring opens into a spectrum, and its bright side
 * travels slowly round, like the sun across a day. The night draws nothing
 * while it rests; the day draws at half rate, and only while it's in view.
 */

export type EclipseTheme = "light" | "dark";

/** Everything the renderer needs to know about where it is, in CSS px. */
export type EclipseLayout = {
  width: number;
  /** The canvas: the band, and below it the stretch where the glass melts into the page. */
  height: number;
  /** The band alone, which the picture is sized by. */
  band: number;
  /** The content column the ribs line up with. */
  columnLeft: number;
  columnWidth: number;
  dpr: number;
};

export type Eclipse = {
  /** Fit the canvas and repaint at once. */
  layout: (next: EclipseLayout) => void;
  /** Repaint in the theme on `<html>` now; the moon slides over unless `still`. */
  theme: (theme: EclipseTheme, still?: boolean) => void;
  /** Where the pointer is, from the canvas's top left; null when it's gone. */
  point: (at: { x: number; y: number } | null) => void;
  /** Stop drawing while the band is out of sight. */
  visible: (on: boolean) => void;
  destroy: () => void;
};

/** Shape, as fractions of the band's height unless noted. */
const RING = {
  /** Centre: across the column (0 to 1), and down the band. */
  across: 0.7,
  down: 0.47,
  /** A rib is about this wide; the exact width divides the column evenly. */
  rib: 0.094,
  /** How far the moon travels to clear the sun. */
  travel: 1.05,
} as const;

/** How the ring answers the pointer. */
const DRIFT = {
  /** The furthest it leans toward the pointer (px): about one rib, enough to bend differently in each. */
  x: 22,
  y: 9,
  /** The pointer's pull is half spent at this distance (px). */
  half: 260,
  /** Spring rate (1/s), critically damped: it trails the pointer and never overshoots. */
  rate: 5,
} as const;

/** The moon's slide on a theme change: critically damped, settled in about 1.3s. */
const MOON_RATE = 4.6;
/**
 * On a theme change the disc holds still this long (ms), so the reveal's circle
 * uncovers it whole before it goes.
 */
const HOLD = 140;
/** The first paint starts with the moon this far off the sun, then closes. */
const OPENING = 0.5;
/** Unit vector toward the bright side of the rim at rest, up and to the right. */
const REST_LIGHT = [0.58, 0.81] as const;
const REST_ANGLE = Math.atan2(REST_LIGHT[1], REST_LIGHT[0]);

/** Daylight's own motion. */
const DAY = {
  /** Seconds for the light to travel once round the ring. */
  turn: 24,
  /** The spectrum widens and narrows by this much, over this many seconds. */
  breath: 0.14,
  breathing: 9,
  /** The light turns to a moving pointer, and sets off again this long after it stops (ms). */
  attention: 1600,
  /** At rest it moves slowly enough for half the frames (ms between draws). */
  frame: 30,
} as const;

const VERTEX = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAGMENT = `
precision highp float;
uniform vec2 uSize;     // canvas, css px
uniform float uBand;    // band height, css px: the picture's unit
uniform float uDpr;
uniform vec2 uCentre;   // ring centre, css px from the top left
uniform float uRib;     // rib width, css px
uniform float uRibFrom; // where a rib starts, css px
uniform vec2 uLight;    // toward the bright side
uniform float uMoon;    // 0 covering the sun, 1 clear of it
uniform float uDay;     // 0 night palette, 1 day palette
uniform float uSpread;  // by day: 0 one ink line, 1 the full spectrum
uniform vec3 uPage, uRim, uHalo, uInk;

const float R = .335;

float sq(float x) { return x * x; }
vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
/* Coverage of a disc, softened by what one pixel sees through the glass. */
float disc(vec2 q, float r, float squeeze, float px) {
  float d = length(q);
  vec2 n = q / max(d, 1e-4);
  float w = max(length(vec2(n.x * squeeze, n.y)) * px * .75, .0022);
  return 1. - smoothstep(-w, w, d - r);
}
/* A thin bright line on the disc's edge. Where the glass packs it tighter than
   a pixel it widens and dims, so it never breaks into dots. */
float rim(vec2 q, float radius, float width, float squeeze, float px) {
  float d = length(q);
  vec2 n = q / max(d, 1e-4);
  float w = sqrt(sq(width) + sq(length(vec2(n.x * squeeze, n.y)) * px * .6));
  return width / w * exp(-sq((d - radius) / w));
}
/* How much of each screen colour a wavelength carries: 0 blue, 1 red. */
vec3 spectrum(float l) {
  return clamp(1.5 - abs(4. * l - vec3(3., 2., 1.)), 0., 1.);
}
float brightSide(vec2 q) {
  return pow(clamp(.5 + .5 * dot(q / max(length(q), 1e-4), uLight), 1e-4, 1.), 2.2);
}

void main() {
  vec2 frag = gl_FragCoord.xy / uDpr;
  vec2 at = vec2(frag.x, uSize.y - frag.y);
  vec2 p = vec2(at.x - uCentre.x, uCentre.y - at.y) / uBand;
  float px = 1. / (uDpr * uBand);
  float rib = uRib / uBand;

  // Each rib is a lens: straight through in the middle, bent hard at the seams.
  float u = fract((at.x - uRibFrom) / uRib) * 2. - 1.;
  float bend = u * (.62 + .38 * u * u) * rib * 1.6;
  float squeeze = abs(1. - 3.2 * (.62 + 1.14 * u * u));
  float seam = pow(abs(u), 7.);
  float glint = exp(-sq((u + .72) / .075));

  // No edge anywhere. The glass shows where light falls on it, so the ribs thin
  // out away from the ring, and all of it melts into the page on the way down.
  float reach = mix(.3, 1., exp(-sq(p.x / 1.9)));
  float melt = 1. - smoothstep(.60, uSize.y / uBand, at.y / uBand);

  vec2 moonAt = uMoon * ${RING.travel.toFixed(2)} * vec2(.95, .31);
  // The rib's front face catches the whole scene as one soft glow.
  vec2 g = vec2(p.x + .10, p.y);
  float gr = length(g) - R;
  float glow = (.10 + .90 * brightSide(g)) * .30 * exp(-sq(gr / .20)) + .06 * exp(-sq(max(gr, 0.) / .42));

  vec3 colour;
  if (uDay < .5) {
    vec3 light = vec3(0.);
    for (int i = 0; i < 3; i++) {
      // Glass bends blue a touch further than red.
      vec2 q = vec2(p.x - bend * (1. + .028 * (float(i) - 1.)), p.y);
      float r = length(q) - R;
      float br = brightSide(q);
      float outside = step(0., r);
      float lit = disc(q, R, squeeze, px) * (1. - disc(q - moonAt, R, squeeze, px));
      float n = (.10 + .90 * br) * rim(q, R, .0058, squeeze, px) * 7. + lit * 1.6;
      float h = (.10 + .90 * br) * .62 * exp(-abs(r) / .042) * mix(.32, 1., outside)
              + .085 * exp(-sq(max(r, 0.) / .42)) * mix(.05, 1., outside) * (.35 + .65 * br);
      vec3 channel = vec3(i == 0, i == 1, i == 2);
      light += channel * (uRim * n + uHalo * h);
    }
    vec3 c = light * (1. - .62 * seam);
    c += (uHalo * glow * .42 + uHalo * .013) * glint * reach;
    // Filmic shoulder over the page colour, so black glass is the page's black.
    c *= .92;
    c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
    vec3 page = toLinear(uPage);
    colour = pow(clamp(page + (1. - page) * c, 0., 1.), vec3(1. / 2.2));
  } else {
    // Sunlight through a prism: every wavelength draws the ring at its own
    // size, blue inside and red outside, with a glow that trails off the same way.
    vec3 bands = vec3(0.), total = vec3(0.);
    for (int i = 0; i < 11; i++) {
      float l = (float(i) + .5) / 11.;
      vec3 carries = spectrum(l);
      vec2 q = vec2(p.x - bend * (1. + .07 * uSpread * (.5 - l)), p.y);
      float radius = R + (l - .5) * .086 * uSpread;
      float r = length(q) - radius;
      float br = .16 + .84 * brightSide(q);
      float trail = r > 0. ? exp(-r / (.05 + .10 * l)) : exp(r / (.10 - .05 * l));
      float sweep = r > 0. ? .12 * l * exp(-sq(r / .42)) : 0.;
      bands += carries * br * (rim(q, radius, mix(.007, .020, uSpread), squeeze, px) + (.36 * trail + sweep) * uSpread);
      total += carries;
    }
    // The rib's edge swallows most of the light, so a band that only just enters
    // the next rib doesn't leave a stray hairline there.
    bands *= (1. - .85 * seam) / total;

    vec2 q = vec2(p.x - bend, p.y);
    float r = length(q) - R;
    float away = brightSide(-q);
    float inside = 1. - smoothstep(-.05, .0, r);
    colour = mix(uPage, vec3(1.), inside * .8);
    // The disc's own soft shadow, on the side away from the light.
    float shadow = smoothstep(-.05, .02, r) * exp(-max(r, 0.) / .11);
    colour = mix(colour, uInk, away * (.17 * shadow + .05 * inside * smoothstep(-.22, 0., r)));
    // On paper, light has to be laid down as ink: keep each band's hue and take
    // away the rest. Before the spectrum opens it's a single dark line.
    float most = max(bands.r, max(bands.g, bands.b));
    colour *= exp(-((most - bands) * 1.9 + most * mix(1.9, .12, min(uSpread * ${(1 / (1 - DAY.breath)).toFixed(3)}, 1.))));
    // The moon leaves as ink on paper, thinning as it clears the sun.
    float moon = disc(q - moonAt, R, squeeze, px);
    colour = mix(colour, uInk, moon * (1. - smoothstep(.45, .95, uMoon)));
    colour *= 1. - (.055 + .10 * glow) * seam * reach;
    colour = mix(colour, vec3(1.), glint * (.35 + .4 * min(glow, 1.)));
  }
  colour = mix(uPage, colour, melt);
  // Half a level of noise, so the long falloff never bands.
  colour += (hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 71.) - 1.) / 255.;
  gl_FragColor = vec4(colour, 1.);
}`;

const UNIFORMS = [
  "uSize", "uBand", "uDpr", "uCentre", "uRib", "uRibFrom", "uLight", "uMoon", "uDay", "uSpread", "uPage", "uRim", "uHalo", "uInk",
] as const;
type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

/** A `#rrggbb` token as 0 to 1 channels. */
function token(style: CSSStyleDeclaration, name: string): [number, number, number] {
  const hex = style.getPropertyValue(name).trim().replace("#", "");
  const n = parseInt(hex, 16);
  if (hex.length !== 6 || Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** A critically damped spring, solved exactly, so any frame rate gives the same path. */
class Glide {
  velocity = 0;
  constructor(
    public value: number,
    public target: number,
    private rate: number,
  ) {}
  /** Returns whether it's still moving. */
  step(dt: number, rest: number): boolean {
    const gap = this.value - this.target;
    const push = (this.velocity + this.rate * gap) * dt;
    const fade = Math.exp(-this.rate * dt);
    this.velocity = (this.velocity - this.rate * push) * fade;
    this.value = this.target + (gap + push) * fade;
    if (Math.abs(this.value - this.target) > rest || Math.abs(this.velocity) > rest * 4) return true;
    this.jump(this.target);
    return false;
  }
  jump(to: number) {
    this.value = this.target = to;
    this.velocity = 0;
  }
}

function build(gl: WebGLRenderingContext): Uniforms | null {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV === "development") {
      const logs = gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader));
      console.error("Eclipse shader:", logs?.join("\n"), gl.getProgramInfoLog(program));
    }
    return null;
  }
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  return Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as Uniforms;
}

/** Start the scene on a canvas. Null where WebGL isn't available; the band then stays the page's colour. */
export function createEclipse(
  canvas: HTMLCanvasElement,
  { theme: first, still }: { theme: EclipseTheme; still: () => boolean },
): Eclipse | null {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  let uniforms = build(gl);
  if (!uniforms) return null;

  let box: EclipseLayout | null = null;
  let theme = first;
  let frame = 0;
  let last = 0;
  let seen = true;

  const cleared = (t: EclipseTheme) => (t === "light" ? 1 : 0);
  const moon = new Glide(cleared(first), cleared(first), MOON_RATE);
  if (!still()) moon.value = first === "light" ? 1 - OPENING : OPENING;
  const x = new Glide(0, 0, DRIFT.rate);
  const y = new Glide(0, 0, DRIFT.rate);
  const lightX = new Glide(REST_LIGHT[0], REST_LIGHT[0], DRIFT.rate);
  const lightY = new Glide(REST_LIGHT[1], REST_LIGHT[1], DRIFT.rate);

  /** Where the day's light is on its way round, and how far into a breath it is. */
  let angle = REST_ANGLE;
  let breath = 0;
  /** The pointer's direction from the ring while it has the light's attention. */
  let toward: { angle: number; until: number } | null = null;

  /** Move the day's light on; the springs then carry the picture to it. */
  const passTime = (dt: number, now: number) => {
    breath += dt;
    if (toward && now > toward.until) toward = null;
    // The short way round to the pointer, or on along its path (clockwise, as the sun goes).
    const gap = toward ? Math.atan2(Math.sin(toward.angle - angle), Math.cos(toward.angle - angle)) : 0;
    angle += toward ? gap * (1 - Math.exp(-DRIFT.rate * dt)) : (-2 * Math.PI * dt) / DAY.turn;
    lightX.target = Math.cos(angle);
    lightY.target = Math.sin(angle);
  };

  const spread = () => {
    const opened = Math.min(Math.max((moon.value - 0.2) / 0.8, 0), 1);
    const wave = 1 + DAY.breath * Math.sin((breath * 2 * Math.PI) / DAY.breathing);
    return opened * opened * (3 - 2 * opened) * wave;
  };

  const paintTheme = () => {
    if (!uniforms) return;
    const style = getComputedStyle(document.documentElement);
    gl.uniform3fv(uniforms.uPage, token(style, "--background"));
    gl.uniform3fv(uniforms.uRim, token(style, "--eclipse-rim"));
    gl.uniform3fv(uniforms.uHalo, token(style, "--eclipse-halo"));
    gl.uniform3fv(uniforms.uInk, token(style, "--foreground"));
    gl.uniform1f(uniforms.uDay, theme === "light" ? 1 : 0);
  };

  const centre = (b: EclipseLayout) => ({ x: b.columnLeft + b.columnWidth * RING.across, y: b.band * RING.down });

  const fit = () => {
    if (!uniforms || !box) return;
    const { width, height, band, columnLeft, columnWidth, dpr } = box;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // Whole device pixels per rib keeps every seam identical; what's left over
    // (a phone's odd width) is shared between the column's two edges.
    const count = Math.round(columnWidth / (band * RING.rib));
    const rib = Math.floor((columnWidth / count) * dpr) / dpr;
    const spare = Math.round(((columnWidth - rib * count) / 2) * dpr) / dpr;
    gl.uniform2f(uniforms.uSize, canvas.width / dpr, canvas.height / dpr);
    gl.uniform1f(uniforms.uBand, band);
    gl.uniform1f(uniforms.uDpr, dpr);
    gl.uniform1f(uniforms.uRib, rib);
    gl.uniform1f(uniforms.uRibFrom, Math.round(columnLeft * dpr) / dpr + spare);
  };

  const draw = () => {
    if (!uniforms || !box) return;
    const c = centre(box);
    gl.uniform2f(uniforms.uCentre, c.x + x.value, c.y + y.value);
    gl.uniform2f(uniforms.uLight, lightX.value, lightY.value);
    gl.uniform1f(uniforms.uMoon, moon.value);
    gl.uniform1f(uniforms.uSpread, spread());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let settled = false;
  /** When the moon may move, on the frame clock. */
  let release = 0;
  const tick = (now: number) => {
    const living = theme === "light" && !still();
    if (living && settled && now - last < DAY.frame) {
      frame = requestAnimationFrame(tick);
      return;
    }
    // A long gap (a hidden tab, a busy page) picks up where it left off.
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    if (living) passTime(dt, now);
    const moving = [
      now < release || moon.step(dt, 0.0005),
      x.step(dt, 0.02),
      y.step(dt, 0.02),
    ].some(Boolean);
    // The day's light never arrives, so it doesn't count as unsettled there.
    const turning = [lightX.step(dt, 0.002), lightY.step(dt, 0.002)].some(Boolean);
    settled = !moving && !toward;
    draw();
    frame = (moving || turning || living) && seen ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    settled = false;
    if (frame || !seen || !box) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const onLost = (event: Event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    uniforms = null;
  };
  const onRestored = () => {
    uniforms = build(gl);
    paintTheme();
    fit();
    draw();
    wake();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  paintTheme();

  return {
    layout(next) {
      box = next;
      fit();
      draw();
      wake();
    },
    theme(next, jump = false) {
      theme = next;
      toward = null;
      if (jump) {
        // Back to the picture the reveal photographed: the day where its light
        // had got to, the night at rest.
        moon.jump(cleared(next));
        lightX.jump(next === "light" ? Math.cos(angle) : REST_LIGHT[0]);
        lightY.jump(next === "light" ? Math.sin(angle) : REST_LIGHT[1]);
      } else {
        if (moon.value === moon.target) release = performance.now() + HOLD;
        moon.target = cleared(next);
        if (next === "light") {
          // The day sets off from wherever the night's light was.
          angle = Math.atan2(lightY.value, lightX.value);
          breath = 0;
        } else {
          lightX.target = REST_LIGHT[0];
          lightY.target = REST_LIGHT[1];
        }
      }
      paintTheme();
      // Now, not next frame: the theme's reveal photographs the page as soon
      // as the class changes.
      draw();
      wake();
    },
    point(at) {
      if (!box) return;
      let dx = 0;
      let dy = 0;
      if (at) {
        const c = centre(box);
        dx = at.x - c.x;
        dy = at.y - c.y;
      }
      const reach = Math.hypot(dx, dy);
      const pull = reach / (reach + DRIFT.half);
      const ux = reach ? dx / reach : 0;
      const uy = reach ? dy / reach : 0;
      x.target = ux * pull * DRIFT.x;
      y.target = uy * pull * DRIFT.y;
      if (theme === "light") {
        toward = at && reach > 1 ? { angle: Math.atan2(-dy, dx), until: performance.now() + DAY.attention } : null;
        wake();
        return;
      }
      // At night the bright side leans to the pointer, up to all the way round.
      const lean = Math.min(1, pull * 1.6);
      const lx = REST_LIGHT[0] * (1 - lean) + ux * lean;
      const ly = REST_LIGHT[1] * (1 - lean) - uy * lean;
      const length = Math.max(Math.hypot(lx, ly), 0.2);
      lightX.target = lx / length;
      lightY.target = ly / length;
      wake();
    },
    visible(on) {
      seen = on;
      if (on) wake();
    },
    destroy() {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

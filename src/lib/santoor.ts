import { audioOutput } from "@/lib/sound";

/**
 * The santoor strung through the grid frame's margins (`SantoorStrings`): how
 * its strings are tuned, and the synthesised voice of a struck string.
 *
 * Tuning is Raga Bhupali (Sa Re Ga Pa Dha, a major pentatonic) in just
 * intonation, three octaves up from Sa = D3, so any run across the strings
 * stays in the raga. The strings rise from left to right; neighbours share a
 * note in courses, as a real santoor's do.
 *
 * The voice: a course of three strings a few cents apart (the gentle beating
 * of a santoor's unison courses), a click of filtered noise for the mallet, a
 * 3ms attack, a ring that dies away over 1 to 1.5s (low notes longer), and a
 * tone that darkens as it fades. It plays through the site's sound system, so
 * it is silent while sound is off or audio isn't unlocked yet.
 */

/** Sa Re Ga Pa Dha, as just ratios over Sa. */
const BHUPALI = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3] as const;
/** The lowest Sa: D3. */
const LOW_SA_HZ = 146.83;
/** Three octaves of Bhupali and the Sa that closes them: 16 notes, low to high. */
export const NOTE_COUNT = 3 * BHUPALI.length + 1;

/** Peak level of a medium strike in the middle of the range. The Minimal patch's clicks peak at 0.06 to 0.1. */
const LEVEL = 0.045;
/** Voices ringing at once; the oldest is let go to make room. */
const MAX_VOICES = 12;
/** Shortest gap between notes (s): a very fast sweep plays at most ~35 a second. */
const MIN_GAP = 0.028;
/** A course still ringing this freshly (s) isn't struck again by the same sweep. */
const RESTRIKE_GAP = 0.09;
/** How the three strings of a course are tuned against each other (cents). */
const COURSE_CENTS = [-3.1, 0.4, 2.8] as const;
/** Where along the string the mallet lands, as a fraction of its length: sets the harmonics. */
const STRIKE_POINT = 1 / 8;
const HARMONICS = 12;
/** A voice that gives way fades out over this long (s), so it never clicks. */
const RELEASE = 0.025;

type Voice = { fade: GainNode; out: AudioNode; sources: AudioScheduledSourceNode[] };

/** What one AudioContext needs, made on the first strike: the string's waveform and the mallet's noise. */
type Kit = { context: AudioContext; wave: PeriodicWave; noise: AudioBuffer; lastOnset: number; lastByNote: Map<number, number> };

let kit: Kit | null = null;
const voices: Voice[] = [];

function kitFor(context: AudioContext): Kit {
  if (kit?.context === context) return kit;

  // A string struck at STRIKE_POINT: harmonic n sounds at sin(n·π·p)/n.
  const real = new Float32Array(HARMONICS + 1);
  const imag = new Float32Array(HARMONICS + 1);
  for (let n = 1; n <= HARMONICS; n++) imag[n] = Math.sin(n * Math.PI * STRIKE_POINT) / n;
  const wave = context.createPeriodicWave(real, imag);

  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.05), context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  kit = { context, wave, noise, lastOnset: -Infinity, lastByNote: new Map() };
  return kit;
}

/**
 * The note of a string, from its place among `count` strings counted from the
 * left: the strings rise evenly through the range, a few to a note.
 */
export function noteOfString(index: number, count: number): number {
  return Math.min(NOTE_COUNT - 1, Math.max(0, Math.floor((index * NOTE_COUNT) / Math.max(1, count))));
}

/** The frequency of a note on the strings (0 is the lowest Sa). */
export function noteHz(note: number): number {
  const degree = ((note % BHUPALI.length) + BHUPALI.length) % BHUPALI.length;
  return LOW_SA_HZ * 2 ** Math.floor(note / BHUPALI.length) * BHUPALI[degree];
}

function release(voice: Voice, at: number) {
  voice.fade.gain.setValueAtTime(1, at);
  voice.fade.gain.linearRampToValueAtTime(0, at + RELEASE);
  for (const source of voice.sources) source.stop(at + RELEASE + 0.005);
}

export type StrikeOptions = {
  /** How hard the mallet lands, 0 to 1: louder and brighter. */
  velocity: number;
  /** Stereo position, -1 (left) to 1 (right). */
  pan: number;
  /** Seconds from now, to keep the spacing of strikes that land within one pointer event. */
  delay?: number;
};

/**
 * Strikes a note on the strings, if sound is on and audio is running. Skipped
 * when it would follow the last note too closely, or re-strike a course that
 * was struck a moment ago, so a fast sweep reads as a run rather than a roar.
 */
export function strike(note: number, { velocity, pan, delay = 0 }: StrikeOptions) {
  const output = audioOutput();
  if (!output) return;
  const { context, destination } = output;
  const parts = kitFor(context);

  const at = context.currentTime + Math.max(0, delay);
  if (at < parts.lastOnset + MIN_GAP) return;
  if (at < (parts.lastByNote.get(note) ?? -Infinity) + RESTRIKE_GAP) return;
  parts.lastOnset = at;
  parts.lastByNote.set(note, at);

  while (voices.length >= MAX_VOICES) {
    const oldest = voices.shift();
    if (oldest) release(oldest, context.currentTime);
  }

  const hz = noteHz(note);
  /** 0 for the lowest note, 1 for the highest. */
  const height = note / (NOTE_COUNT - 1);
  const v = Math.min(1, Math.max(0, velocity));
  /** Seconds until the note has died away (about 60dB down): 1.5s low, 1.1s high. */
  const ring = 1.5 - 0.4 * height;
  // Low notes need a little more level to sound as loud as high ones.
  const peak = LEVEL * (0.65 + 0.35 * v) * (1.25 - 0.4 * height);

  const out = new StereoPannerNode(context, { pan: Math.min(1, Math.max(-1, pan)) });
  out.connect(destination);
  const fade = new GainNode(context);
  fade.connect(out);

  // The course: three strings, each a third of the level, ringing through one
  // tone filter that starts bright (brighter for a harder strike) and darkens.
  const body = new GainNode(context, { gain: 0 });
  body.connect(fade);
  body.gain.setValueAtTime(0, at);
  body.gain.linearRampToValueAtTime(peak / 3, at + 0.003);
  // A quick first fall as the strike's energy leaves, then the long ring.
  body.gain.setTargetAtTime((peak / 3) * 0.45, at + 0.003, 0.05);
  body.gain.setTargetAtTime(0, at + 0.1, (ring - 0.1) / 5.2);

  const tone = new BiquadFilterNode(context, { type: "lowpass", Q: 0.7 });
  tone.connect(body);
  tone.frequency.setValueAtTime(Math.min(hz * (3 + 7 * v), 9000), at);
  tone.frequency.setTargetAtTime(Math.max(hz * 2, 400), at, ring / 6);

  const sources: AudioScheduledSourceNode[] = [];
  for (const cents of COURSE_CENTS) {
    const strand = new OscillatorNode(context, {
      periodicWave: parts.wave,
      // High courses beat faster at the same spread, so they get a narrower one.
      detune: cents * (1 - 0.4 * height) + (Math.random() - 0.5) * 0.6,
    });
    // A struck string starts a touch sharp and settles.
    strand.frequency.setValueAtTime(hz * 1.003, at);
    strand.frequency.setTargetAtTime(hz, at, 0.025);
    strand.connect(tone);
    strand.start(at);
    strand.stop(at + ring + 0.1);
    sources.push(strand);
  }

  // The mallet: a few milliseconds of band-passed noise.
  const mallet = new AudioBufferSourceNode(context, { buffer: parts.noise });
  const click = new BiquadFilterNode(context, {
    type: "bandpass",
    frequency: Math.min(5000, Math.max(1500, hz * 4)),
    Q: 1.1,
  });
  const clickLevel = new GainNode(context, { gain: 0 });
  mallet.connect(click).connect(clickLevel).connect(fade);
  clickLevel.gain.setValueAtTime(0, at);
  clickLevel.gain.linearRampToValueAtTime(peak * (0.5 + 0.5 * v), at + 0.001);
  clickLevel.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
  mallet.start(at);
  mallet.stop(at + 0.04);
  sources.push(mallet);

  const voice: Voice = { fade, out, sources };
  voices.push(voice);
  sources[0].onended = () => {
    out.disconnect();
    const index = voices.indexOf(voice);
    if (index !== -1) voices.splice(index, 1);
  };
}

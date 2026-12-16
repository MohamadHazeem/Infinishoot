import type { SynthKit } from './sfx';

/**
 * Combat in tune with the score (v3r6-audio). The music publishes its key,
 * scale and chord; pickups, crits, streaks, parries and level-ups pick their
 * notes from it. This module never imports the music: the game registers the
 * source (src/game/timeAudio.ts), so tests and the title run on the fallback.
 */
export interface Harmony {
  /** MIDI note of the tonic in the bass octave, transposition included. */
  readonly key: number;
  /** Seven semitone offsets from the tonic. */
  readonly scale: readonly number[];
  /** The bar's chord root as a scale degree (0..6). */
  readonly chord: number;
  readonly bpm: number;
  /** Seconds until the next sixteenth note. */
  readonly untilStep: number;
}

export const harmonyTuning = {
  /** A pickup within this many seconds continues the run; after it the harp starts over. */
  harpWindow: 0.38,
  /** Pickups closer together than this merge into the next note (it climbs further instead). */
  harpGap: 0.045,
  /** The first note of a run lands in the octave starting at this MIDI note. */
  harpBase: 60,
  /** Steps the run climbs before it rocks over its top three notes (about an octave and a third). */
  harpSpan: 7,
  /** No harp note sits more than this many semitones above `harpBase` (short scales fold down an octave). */
  harpTop: 24,
  harpVol: 0.05,
  harpDur: 0.16,
  /** This many pickups inside `glissWindow` seconds become one glissando (a magnet vacuum, a dense trail). */
  glissPickups: 7,
  glissWindow: 0.26,
  /** Most notes in a sweep; it always spans two octaves of the safe scale. */
  glissNotes: 11,
  glissStep: 0.028,
  /** Shortest time between two glissandi. */
  glissGap: 0.5,
  /** A sweep starts in the octave from this MIDI note. */
  glissBase: 53,
  glissVol: 0.085,
  /** A run of at least this many notes resolves on a tonic chime after its last pickup. */
  chimeRun: 4,
  /** Seconds after the last pickup before the run resolves. */
  chimeWait: 0.26,
  chimeVol: 0.07,
  /** Tonal layers drop to this while a hostile telegraph sounds, for `threatHold` seconds. */
  threatDuck: 0.35,
  threatHold: 0.45,
  /** Tonal layers thin out between this many voices and `crowdFull`, down to `crowdFloor`. */
  crowdFrom: 10,
  crowdFull: 25,
  crowdFloor: 0.45,
  /** Sweetener level (0 turns chord-locked layers off). */
  sweet: 1,
  /** A crit this long after the last one starts its bell over on the chord root. */
  critReset: 0.6,
  /** Kills inside `multiWindow` seconds that earn a chord strum, at most once per `multiGap`. */
  multiKills: 6,
  multiWindow: 0.3,
  multiGap: 2.4,
  /** A strum waits for the next sixteenth when it is at most this far away. */
  quantize: 0.14,
};

/** The band the off-screen threat telegraphs own (src/audio/threats.ts). Tonal layers keep their partials out of it. */
export const THREAT_BAND: readonly [number, number] = [1700, 3000];

/** An overtone for `hz` that stays out of the threat band: the octave, or two octaves once the octave would enter it. */
export function glint(hz: number): number {
  return hz * 2 < THREAT_BAND[0] ? hz * 2 : hz * 4;
}

/** Level for every tonal layer: ducked while a telegraph sounds, thinned as the voice pool fills. */
export function tonalTrim(voices: number, threat: boolean): number {
  const t = harmonyTuning;
  const crowd = Math.max(0, Math.min(1, (voices - t.crowdFrom) / Math.max(1, t.crowdFull - t.crowdFrom)));
  return (threat ? t.threatDuck : 1) * (1 - (1 - t.crowdFloor) * crowd);
}

const MAJOR: readonly number[] = [0, 2, 4, 5, 7, 9, 11];
const last = { key: 36, scale: MAJOR, chord: 0, bpm: 120, untilStep: 0 };
let source: (() => Harmony | null) | null = null;

export function setHarmonySource(fn: (() => Harmony | null) | null): void {
  source = fn;
}

/** The live harmony, or the last one heard (C major before any song). Never allocates. */
export function liveHarmony(): Harmony {
  const h = source ? source() : null;
  if (h) {
    last.key = h.key;
    last.scale = h.scale;
    last.chord = h.chord;
    last.bpm = h.bpm;
    last.untilStep = h.untilStep;
  } else last.untilStep = 0;
  return last;
}

export function midiHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const pentaCache = new Map<readonly number[], readonly number[]>();
/**
 * The scale without its semitone clashes: of each pair a semitone apart, the
 * note that is not the tonic, third or fifth goes. Any order of these notes
 * sounds consonant over any chord of the scale.
 */
export function pentatonic(scale: readonly number[]): readonly number[] {
  let p = pentaCache.get(scale);
  if (p) return p;
  const n = scale.length;
  const drop = new Set<number>();
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const upper = scale[j] + (j === 0 ? 12 : 0);
    if (upper - scale[i] !== 1) continue;
    drop.add(j === 0 || j === 2 || j === 4 ? i : j);
  }
  p = scale.filter((_, i) => !drop.has(i));
  pentaCache.set(scale, p);
  return p;
}

function degree(h: Harmony, d: number): number {
  const n = h.scale.length;
  const i = ((d % n) + n) % n;
  return h.scale[i] + 12 * Math.floor(d / n);
}

/** MIDI note `k` pentatonic steps above the run's first note, which is the chord root (or the next safe note above it). */
export function pentaMidi(h: Harmony, k: number, base = harmonyTuning.harpBase): number {
  const p = pentatonic(h.scale);
  const n = p.length;
  const root = degree(h, ((h.chord % 7) + 7) % 7);
  let s = 0;
  while (s < n && p[s] < root) s++;
  const first = h.key + (s < n ? p[s] : 12);
  const shift = 12 * Math.ceil((base - first) / 12);
  const i = s + k;
  return h.key + shift + p[((i % n) + n) % n] + 12 * Math.floor(i / n);
}

const ROCK = [-1, -2, -1, 0];
/** The harp's step for the `index`th note of a run: climbs to `harpSpan`, then rocks over the top three notes. */
export function harpStep(index: number): number {
  const span = harmonyTuning.harpSpan;
  return index <= span ? Math.max(0, index) : span + ROCK[(index - span - 1) % 4];
}

export function harpMidi(h: Harmony, index: number): number {
  let m = pentaMidi(h, harpStep(index));
  const top = harmonyTuning.harpBase + harmonyTuning.harpTop;
  while (m > top) m -= 12;
  return m;
}

/** Triad tone `tone` of the current chord (0 root, 1 third, 2 fifth, 3 root an octave up, -1 the fifth below), root in the octave from `lowest`. */
export function chordMidi(h: Harmony, tone: number, lowest: number): number {
  const c = ((h.chord % 7) + 7) % 7;
  const root = h.key + h.scale[c];
  const shift = 12 * Math.ceil((lowest - root) / 12);
  const oct = Math.floor(tone / 3);
  const member = tone - oct * 3;
  return h.key + shift + degree(h, c + member * 2) + 12 * oct;
}

export function chordHz(h: Harmony, tone: number, lowest: number): number {
  return midiHz(chordMidi(h, tone, lowest));
}

/**
 * Playback rate that moves a recorded one-pitch sample (pitch class `nativePc`,
 * 0 = C) onto the nearest tone of the current chord. `open` aims at root,
 * fifth or tonic instead, for samples that carry their own second and fifth.
 * Never more than three semitones away, so the sample keeps its length and colour.
 */
export function tuneRatio(nativePc: number, h: Harmony, open = false): number {
  const c = ((h.chord % 7) + 7) % 7;
  let best = 99;
  for (let i = 0; i < 3; i++) {
    const target = open && i === 1 ? h.key : h.key + degree(h, c + i * 2);
    let d = (((target - nativePc) % 12) + 12) % 12;
    if (d > 6) d -= 12;
    if (Math.abs(d) < Math.abs(best)) best = d;
  }
  return Math.pow(2, Math.max(-3, Math.min(3, best)) / 12);
}

function triad(h: Harmony, c: number, j: number): number {
  const oct = Math.floor(j / 3);
  return degree(h, c + (j - oct * 3) * 2) + 12 * oct;
}

/**
 * The chord tone nearest to `midi`, then `step` chord tones up (negative: down).
 * Recorded one-pitch cues use it to land on the bar's chord: rate = 2^((snap - native) / 12).
 */
export function chordSnap(h: Harmony, midi: number, step = 0): number {
  const c = ((h.chord % 7) + 7) % 7;
  let best = 99;
  let member = 0;
  for (let i = 0; i < 3; i++) {
    let d = (((h.key + triad(h, c, i) - midi) % 12) + 12) % 12;
    if (d > 6) d -= 12;
    if (Math.abs(d) < Math.abs(best)) {
      best = d;
      member = i;
    }
  }
  return midi + best + triad(h, c, member + step) - triad(h, c, member);
}

/**
 * Playback rate that lifts a recorded one-pitch ring (MIDI `native`) onto the first chord tone
 * above the threat band, `step` chord tones higher for a second tier. The crit and the streak
 * bell ring on C7, inside the band the telegraphs own; tuned this way they clear it and fit the bar.
 */
export function clearRatio(h: Harmony, native: number, step = 0): number {
  let m = chordSnap(h, 104);
  if (midiHz(m) < THREAT_BAND[1]) m = chordSnap(h, m, 1);
  return Math.pow(2, (chordSnap(h, m, step) - native) / 12);
}

/** `hz`, dropped by octaves until it sits under the threat band. */
export function under(hz: number): number {
  while (hz >= THREAT_BAND[0]) hz /= 2;
  return hz;
}

export const HARP_MERGED = 0;
export const HARP_NOTE = 1;
export const HARP_GLISS = 2;

/** Which note the next gem plays. Pure state: time comes in, a verdict comes out. */
export class GemHarp {
  /** Index of the note to play (see `harpStep`). */
  index = 0;
  /** Notes sounded in this run, glissando notes included. */
  run = 0;
  /** Glissandi in this run. */
  glisses = 0;
  private last = -Infinity;
  private lastNote = -Infinity;
  private merged = 0;
  private glissUntil = -Infinity;
  private lastGliss = -Infinity;
  private readonly times = new Float64Array(16).fill(-Infinity);
  private head = 0;

  /** Register a pickup at `now` (audio seconds). Call for every gem, before any rate limit. */
  pick(now: number): 0 | 1 | 2 {
    const t = harmonyTuning;
    if (now - this.last > t.harpWindow) {
      this.index = 0;
      this.run = 0;
      this.merged = 0;
      this.glisses = 0;
    }
    this.last = now;
    const n = Math.max(2, Math.min(this.times.length, t.glissPickups));
    this.times[this.head] = now;
    this.head = (this.head + 1) % this.times.length;
    if (now < this.glissUntil) return HARP_MERGED;
    const oldest = this.times[(this.head - n + this.times.length) % this.times.length];
    if (now - oldest <= t.glissWindow && now - this.lastGliss >= t.glissGap) {
      this.lastGliss = now;
      this.glissUntil = now + t.glissNotes * t.glissStep;
      this.lastNote = this.glissUntil;
      this.glisses++;
      this.run += t.glissNotes;
      this.index = t.harpSpan;
      this.merged = 0;
      return HARP_GLISS;
    }
    if (now - this.lastNote < t.harpGap) {
      this.merged++;
      return HARP_MERGED;
    }
    if (this.run > 0) this.index += 1 + Math.min(2, this.merged);
    this.merged = 0;
    this.run++;
    this.lastNote = now;
    return HARP_NOTE;
  }

  /** True once, `chimeWait` seconds after the last pickup of a run long enough to resolve. Poll every frame. */
  settle(now: number): boolean {
    const t = harmonyTuning;
    if (this.run < t.chimeRun || now - this.last < t.chimeWait || now < this.glissUntil) return false;
    this.last = -Infinity;
    this.run = 0;
    return true;
  }
}

/** One plucked harp note: a triangle body and a short glint an octave up. */
export function harpNote(k: SynthKit, hz: number, vol: number): void {
  const t = harmonyTuning;
  const over = glint(hz);
  k.tone('triangle', hz, hz, t.harpDur, vol);
  k.tone('sine', over, over, t.harpDur * 0.38, vol * (over > hz * 3 ? 0.2 : 0.42));
}

/** Notes in a sweep for this scale: two octaves of its safe notes, at most `glissNotes`. */
export function glissCount(h: Harmony): number {
  return Math.max(3, Math.min(harmonyTuning.glissNotes, pentatonic(h.scale).length * 2 + 1));
}

/** MIDI note `i` of a sweep. The whole sweep drops an octave when its top would reach the threat band. */
export function glissMidi(h: Harmony, i: number, turn = 0): number {
  const from = Math.min(2, Math.max(0, turn));
  const base = harmonyTuning.glissBase;
  const top = pentaMidi(h, from + glissCount(h) - 1, base);
  return pentaMidi(h, from + i, base) - (midiHz(top) >= THREAT_BAND[0] * 0.94 ? 12 : 0);
}

/** A sweep up two octaves of the safe scale, ending on a held top note. `turn` starts later sweeps of a vacuum a little higher. */
export function harpGliss(k: SynthKit, h: Harmony, vol: number, turn = 0): void {
  const t = harmonyTuning;
  const n = glissCount(h);
  let hz = 0;
  for (let i = 0; i < n; i++) {
    hz = midiHz(glissMidi(h, i, turn));
    const last = i === n - 1;
    k.tone('triangle', hz, hz, last ? 0.3 : 0.1, vol * (0.55 + (0.45 * i) / (n - 1)), i * t.glissStep);
  }
  const over = glint(hz);
  k.tone('sine', over, over, 0.2, vol * (over > hz * 3 ? 0.15 : 0.3), (n - 1) * t.glissStep);
}

/** The run resolves: the bar's chord root with its fifth and octave, soft and round. */
export function harpChime(k: SynthKit, h: Harmony, vol: number): void {
  const root = chordHz(h, 0, 67);
  const fifth = chordHz(h, 2, 67);
  k.tone('sine', root, root, 0.55, vol);
  k.tone('sine', fifth, fifth, 0.45, vol * 0.5, 0.03);
  k.tone('triangle', root * 2, root * 2, 0.3, vol * 0.35, 0.06);
}

/** A run of chord tones (see `chordMidi`) `step` seconds apart; the last one rings for `hold`. */
export function chordRun(k: SynthKit, h: Harmony, wave: OscillatorType, tones: readonly number[], lowest: number, dur: number, vol: number, step: number): void {
  for (let i = 0; i < tones.length; i++) {
    const hz = under(chordHz(h, tones[i], lowest));
    k.tone(wave, hz, hz * 1.004, dur, vol, i * step);
  }
}

export type SweetKind = 'crit' | 'streak' | 'streak2' | 'multi' | 'parry' | 'dash';

/** Short tonal layers under an impact, tuned to the bar's chord. `n` cycles the crit bell upward. */
export function playSweet(k: SynthKit, kind: SweetKind, h: Harmony, n: number, gain: number): void {
  switch (kind) {
    case 'crit': {
      const hz = chordHz(h, ((n % 4) + 4) % 4, 62);
      k.tone('sine', hz, hz, 0.12, 0.085 * gain);
      if (hz * 2 < THREAT_BAND[0]) k.tone('triangle', hz * 2, hz * 2, 0.04, 0.03 * gain);
      break;
    }
    case 'streak':
    case 'streak2': {
      const big = kind === 'streak2';
      const tones = big ? 4 : 2;
      for (let i = 0; i < tones; i++) {
        const hz = chordHz(h, big ? i : i * 2, 60);
        k.tone('triangle', hz, hz, big ? 0.42 : 0.32, (big ? 0.06 : 0.07) * gain, i * 0.03);
      }
      break;
    }
    case 'parry': {
      // A power chord under the clash and one clear ting over it.
      const root = chordHz(h, 0, 55);
      const fifth = chordHz(h, 2, 55);
      const ting = glint(chordHz(h, 3, 60));
      k.tone('triangle', root, root, 0.34, 0.085 * gain);
      k.tone('triangle', fifth, fifth, 0.3, 0.06 * gain, 0.012);
      k.tone('sine', ting, ting, 0.22, (ting > 3000 ? 0.022 : 0.04) * gain, 0.02);
      break;
    }
    case 'dash': {
      const a = chordHz(h, 2, 60);
      const b = chordHz(h, 3, 60);
      k.tone('sine', a, a, 0.1, 0.05 * gain);
      k.tone('sine', b, b, 0.18, 0.055 * gain, 0.06);
      break;
    }
    case 'multi': {
      const delay = h.untilStep > 0 && h.untilStep <= harmonyTuning.quantize ? h.untilStep : 0;
      const low = chordHz(h, 0, 48);
      k.swell('sine', low, low, 0.34, 0.085 * gain, 0.02, delay);
      for (let i = 0; i < 4; i++) {
        const hz = chordHz(h, i, 64);
        k.tone('triangle', hz, hz, 0.28 - i * 0.02, 0.058 * gain, delay + i * 0.022);
      }
      break;
    }
  }
}

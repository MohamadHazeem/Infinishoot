/**
 * Enemy family calls: tiny synthesized voices per enemy family so a crowd is
 * readable by ear (robots beep, slimes squelch, frogs croak, bugs buzz,
 * bosses roar, the Reaper moans). Played on spawn and on attack wind-up,
 * heavily rate-limited on the host before they reach the effects bus.
 */
import type { EnemyDef } from '../data/enemies';
import type { SynthKit } from './sfx';

export type Family = 'robot' | 'slime' | 'frog' | 'bug' | 'boss' | 'ghost';
export const FAMILIES: readonly Family[] = ['robot', 'slime', 'frog', 'bug', 'boss', 'ghost'];

export const familyTuning = {
  /** Seconds between two calls of the same family (host gate). */
  perFamily: 1.1,
  /** Seconds between any two calls (host gate). */
  global: 0.3,
  /** Chance a spawn calls (wind-ups always try). */
  spawnChance: 0.3,
  /** Call loudness. */
  gain: 1,
};

/** An enemy's family: its `voice` field, else from how it looks and dies. */
export function enemyFamily(def: EnemyDef): Family {
  if (def.voice) return def.voice;
  if (def.boss || def.miniboss) return 'boss';
  if (def.behavior === 'reaper') return 'ghost';
  if (def.model === 'leaper' || def.model === 'mortar') return 'frog';
  if (def.model === 'swarmer' || def.model === 'golden' || def.model === 'hive') return 'bug';
  if (def.death === 'goo') return 'slime';
  return 'robot';
}

/** Pitch for a call: bigger enemies (elites, chonks, bosses) sound lower. */
export function callPitch(radius: number, elite: boolean): number {
  const p = 1.25 - Math.min(0.6, Math.max(0, radius - 0.4) * 0.35);
  return Math.max(0.5, elite ? p * 0.75 : p);
}

/** Host-side gate: at most one call per family every `perFamily` s and one call every `global` s. */
export class CallGate {
  private last = new Map<Family, number>();
  private any = -Infinity;
  allow(f: Family, now: number): boolean {
    if (now - this.any < familyTuning.global) return false;
    if (now - (this.last.get(f) ?? -Infinity) < familyTuning.perFamily) return false;
    this.any = now;
    this.last.set(f, now);
    return true;
  }
  reset(): void {
    this.last.clear();
    this.any = -Infinity;
  }
}

export function playCall(k: SynthKit, f: Family, pitch: number): void {
  const p = Math.max(0.4, Math.min(2, pitch || 1)) * (0.95 + Math.random() * 0.1);
  const v = familyTuning.gain;
  if (v <= 0) return;
  switch (f) {
    case 'robot':
      // Short servo, then two rounded resonances.
      k.noise(0.082, 0.113 * v, 1970, 610, 2);
      k.tone('sine', 635 * p, 822 * p, 0.112, 0.064 * v, 0.012);
      k.tone('triangle', 1320 * p, 1320 * p, 0.05, 0.035 * v);
      k.tone('triangle', 990 * p, 990 * p, 0.06, 0.035 * v, 0.06);
      break;
    case 'slime':
      k.tone('sine', 221 * p, 510 * p, 0.072, 0.08 * v, 0.113);
      // Squelch: a wet band-passed noise gulp sliding down, plus a bloop.
      k.noise(0.12, 0.2 * v, 900 * p, 260 * p, 6);
      k.tone('sine', 380 * p, 160 * p, 0.1, 0.08 * v, 0.02);
      break;
    case 'frog':
      k.noise(0.147, 0.094 * v, 1650, 664, 2.5, 0.014);
      // Ribbit: two short throaty "o" vowels.
      k.vowel('square', 140 * p, 120 * p, 0.07, [450, 900], [380, 800], 0.09 * v);
      k.vowel('square', 150 * p, 110 * p, 0.09, [450, 900], [350, 750], 0.09 * v, 0.1);
      break;
    case 'bug':
      k.tone('sine', 871 * p, 1270 * p, 0.079, 0.053 * v, 0.061);
      // Buzz: a detuned saw pair with a fast wobble (two slightly offset ramps).
      k.tone('sawtooth', 220 * p, 240 * p, 0.16, 0.025 * v);
      k.tone('sawtooth', 233 * p, 214 * p, 0.16, 0.025 * v);
      k.noise(0.14, 0.05 * v, 3000 * p, 2400 * p, 4);
      break;
    case 'boss':
      k.swell('triangle', 106 * p, 44, 0.42, 0.15 * v, 0.047);
      // Roar layer: a wide "aaw" vowel on a low growl.
      k.vowel('sawtooth', 75 * p, 55 * p, 0.55, [700, 1100], [500, 850], 0.16 * v);
      k.noise(0.5, 0.18 * v, 380 * p, 120, 1.5);
      break;
    case 'ghost':
      k.swell('sine', 443 * p, 312 * p, 0.63, 0.053 * v, 0.15);
      // Hollow "ooo" moan sliding down.
      k.vowel('triangle', 220 * p, 160 * p, 0.7, [300, 870], [320, 700], 0.12 * v);
      break;
  }
}

/** The corpse effect carries an exact enemy ID on both sides. This is a short
 * character tag above the shared, already budgeted break-up and impact. */
export const deathTuning = {
  /** Body size (radius x scale) below which a death is a light pop, and from which it is a heavy fall. */
  light: 0.5,
  heavy: 0.9,
  /** Level of the weight layer under the family's own voice. */
  gain: 1,
};

/** Weight class of a body: 0 light, 1 medium, 2 heavy. */
export function weightClass(size: number): 0 | 1 | 2 {
  return size < deathTuning.light ? 0 : size < deathTuning.heavy ? 1 : 2;
}

/** How a body of this size comes apart, under the family tag: a pop, a crunch and thud, or a fall with debris. */
export function deathWeight(k: SynthKit, size: number, p: number): void {
  const v = deathTuning.gain;
  if (v <= 0) return;
  switch (weightClass(size)) {
    case 0:
      k.tone('sine', 620 * p, 240, 0.05, 0.05 * v);
      k.noise(0.02, 0.05 * v, 4200, 3300, 1.2);
      break;
    case 1:
      k.noise(0.07, 0.15 * v, 1500, 480, 1);
      k.tone('sine', 150, 60, 0.12, 0.15 * v, 0.004);
      break;
    case 2:
      k.noise(0.016, 0.16 * v, 5200, 3200, 0.9);
      k.tone('sine', 122, 48, 0.26, 0.28 * v);
      k.tone('triangle', 236, 96, 0.1, 0.12 * v, 0.004);
      k.noise(0.1, 0.19 * v, 1400, 360, 0.9, 0.008);
      for (let i = 0; i < 3; i++) k.noise(0.04, (0.08 * v) / (1 + i * 0.5), 3400 + i * 700, 3200, 1.6, 0.09 + i * 0.062);
      k.noise(0.3, 0.13 * v, 400, 90, 0.7, 0.03, 0.02);
      break;
  }
}

export function deathVoice(k: SynthKit, family: Family, p: number, size = 0.6): void {
  if (family !== 'boss') deathWeight(k, size, p);
  switch (family) {
    case 'robot':
      k.tone('triangle', 1140 * p, 210 * p, 0.166, 0.089);
      k.noise(0.062, 0.112, 3110, 1770, 1.7, 0.071);
      k.tone('sine', 1811 * p, 1760 * p, 0.087, 0.043, 0.096);
      break;
    case 'slime':
      k.noise(0.19, 0.27, 1300, 220, 4);
      for (let i = 0; i < 3; i++) k.tone('sine', (168 + i * 91) * p, (461 + i * 227) * p, 0.081, 0.091 / (1 + i * 0.5), i * 0.056);
      break;
    case 'frog':
      k.vowel('sawtooth', 238 * p, 74 * p, 0.22, [710, 1240], [310, 710], 0.2);
      k.tone('sine', 181 * p, 98, 0.13, 0.102, 0.029);
      break;
    case 'bug':
      k.tone('sawtooth', 658 * p, 81, 0.157, 0.041);
      k.tone('sawtooth', 632 * p, 114, 0.122, 0.04);
      k.noise(0.051, 0.16, 4800, 1350, 2.5, 0.102);
      break;
    case 'ghost':
      k.vowel('triangle', 360 * p, 705 * p, 0.57, [480, 980], [730, 1760], 0.153);
      k.swell('sine', 712 * p, 1410 * p, 0.48, 0.041, 0.114);
      break;
    case 'boss':
      k.vowel('sawtooth', 164 * p, 41, 0.61, [890, 1540], [250, 510], 0.28);
      k.swell('triangle', 88, 38, 0.58, 0.21, 0.034);
      k.noise(0.56, 0.34, 1530, 112, 0.87);
      break;
  }
}

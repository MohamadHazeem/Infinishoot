import type { Material } from '../data/enemies';
import type { SynthKit } from './sfx';
import { playLaneWeapon } from './featureCues';

/** Impact weight and foley knobs (v3r6-audio). */
export const weightTuning = {
  /** The hero's own gun: level of the mechanical snap over the report (no low punch per shot: at 7 shots
   * a second it raised the low bed and cost the hard hits 1-3 dB of contrast). */
  gunSnap: 0.16,
  /** Charge shot: level of the release crack and of the low whomp. */
  chargeCrack: 0.2,
  chargeWhomp: 0.3,
  /** Seconds a blast at the edge of earshot arrives late (the crack thins out with distance on its own).
   * Kept short: 0.09 s pushed the blast's low body out of the frame its flash lands in and cost the
   * hits that ride on blasts about 4 dB below 120 Hz in the recordings. */
  blastLag: 0.025,
  /** Extra low thump on a blast next to the listener. */
  blastThump: 0.26,
  /** Hit weight (damage / 25, 1..3) from which a hit adds the sub thump. */
  subFrom: 2,
  sub: 0.34,
  /**
   * One accent at a time: a hard hit or a blast within this many seconds of the last full one plays as a
   * follow-up (`follow` of its level, no sub thump, no crack), unless it is clearly heavier. Dense fights
   * keep a pulse of full hits instead of a rumble.
   */
  accentGap: 0.2,
  blastGap: 0.16,
  follow: 0.78,
  /** Shell casings: level, shortest gap between two, and the voice count above which they stay out. */
  casing: 0.034,
  casingGap: 0.4,
  casingBusy: 16,
  /** Footsteps: synthesized surface layer level, and its level under a recorded step. */
  step: 0.07,
  stepUnder: 0.55,
  stepSample: 0.12,
};

/** Layers share one spatial route and one lease. Offsets are short enough that
 * the transient still leads the recording on a cold device. `near` is the distance
 * gain (1 next to the listener): close reports get the snap and punch, far ones the tail. */
export function report(k: SynthKit, id: string, p: number, near = 1): void {
  const w = weightTuning;
  const close = Math.max(0, Math.min(1, (near - 0.6) / 0.4));
  switch (id) {
    case 'shoot':
    case 'buster':
    case 'drone':
    case 'bouncer': {
      const small = id === 'drone' || id === 'bouncer';
      const f = p * (small ? 1.5 : 1);
      // Transient: the report's crack, and on the hero's own gun a dry mechanical snap above it.
      k.noise(0.034, 0.23, 4750 * f, 1350, 1.15);
      if (!small && close > 0) k.noise(0.011, w.gunSnap * close, 7400 * f, 4300, 0.9);
      // Body: the barrel's bark.
      k.tone('triangle', 810 * f, 140 * f, 0.093, 0.115);
      k.tone('sine', 225 * f, 79 * f, 0.122, small ? 0.07 : 0.165, 0.004);
      // Tail: longer and relatively louder from a distance.
      k.noise(0.108 + 0.09 * (1 - close), 0.11 * (1.5 - 0.5 * close), 1380, 310, 1.4, 0.031, 0.009);
      if (id === 'bouncer') k.tone('sine', 375, 830, 0.098, 0.06, 0.046);
      break;
    }
    case 'scatter':
    case 'pellets':
    case 'rail': {
      const rail = id === 'rail';
      k.noise(0.048, 0.41, 6200 * p, 1700, 0.75);
      k.tone('sine', 181 * p, 47, 0.23, 0.29, 0.005);
      k.noise(0.24, 0.36, 970 * p, 120, 0.63, 0.01);
      if (rail) k.tone('triangle', 2910 * p, 165, 0.217, 0.141);
      else k.noise(0.061, 0.21, 2450 * p, 780, 1.6, 0.024);
      k.noise(0.048, 0.118, 2800, 4100, 2, 0.113);
      k.tone('sine', 1440 * p, 1290 * p, 0.091, 0.035, 0.126);
      break;
    }
    case 'storm':
    case 'lightning':
    case 'minionZap':
    case 'zap':
      k.noise(0.041, 0.33, 7100, 1070, 0.85);
      k.tone('sawtooth', 1200 * p, 110, 0.082, 0.08);
      k.noise(0.139, 0.27, 610, 170, 1, 0.009);
      k.noise(0.069, 0.23, 3150, 6800, 2.1, 0.053);
      if (id !== 'minionZap') k.tone('sine', 156 * p, 59, 0.186, 0.145, 0.012);
      break;
    case 'sweeper':
    case 'laser':
    case 'beam': {
      const big = id === 'beam';
      const length = big ? 0.68 : 0.185;
      k.noise(0.025, 0.215, 3950, 8600, 1.2);
      k.tone('triangle', 1590 * p, 212, length, 0.137);
      k.swell('sine', 807 * p, 102, length, 0.156, 0.018);
      k.noise(length, 0.23, 3280, 440, 1.3, 0.033);
      if (big) k.tone('sine', 120, 36, 0.72, 0.32);
      break;
    }
    case 'orb':
    case 'chargeShot':
    case 'meteor':
    case 'lob':
    case 'missile':
      k.noise(0.06, 0.35, 2470 * p, 790, 1);
      k.tone('sine', 208 * p, 51, 0.27, 0.31);
      k.swell('triangle', 470 * p, 94, 0.19, 0.143, 0.012);
      if (id === 'orb' || id === 'chargeShot')
        k.tone('triangle', 1980 * p, 182, 0.21, 0.114, 0.006);
      else k.noise(0.29, 0.32, 380, 3550, 1.27, 0.018, 0.054);
      k.noise(0.29, 0.19, 1480, 310, 0.61, 0.087, 0.018);
      if (id === 'chargeShot') {
        // The release: a hard crack, a whomp that drops under the report, and the air it leaves behind.
        k.noise(0.016, w.chargeCrack * (0.4 + 0.6 * close), 6800, 3600, 0.8);
        k.swell('sine', 96 * p, 36, 0.36, w.chargeWhomp * (0.5 + 0.5 * close), 0.014);
        k.noise(0.34, 0.1, 520, 3400, 0.9, 0.05, 0.12);
      }
      break;
    case 'mine':
    case 'grab':
    case 'block':
      k.noise(0.038, 0.25, 3130, 710, 1);
      k.tone('triangle', 315 * p, 116, 0.11, 0.2);
      k.tone('sine', 1170 * p, 1110 * p, 0.134, 0.052, 0.044);
      break;
    case 'aura':
    case 'nova':
    case 'freeze':
    case 'shieldUp': {
      const f = p * (id === 'freeze' ? 1370 : id === 'shieldUp' ? 451 : 677);
      k.noise(0.069, 0.26, 7780, 2790, 1.17);
      k.tone('sine', 287, 81, 0.18, 0.15);
      k.swell('sine', f * 0.78, f, 0.32, 0.117, 0.022);
      k.tone('sine', f * 1.501, f * 1.49, 0.36, 0.052, 0.048);
      k.noise(0.28, 0.15, 2870, 5770, 3, 0.058, 0.048);
      break;
    }
    case 'disc':
    case 'swordCombo':
    case 'swordSlash':
    case 'swordDash':
    case 'throw':
      k.noise(0.135, 0.36, 590, 4750, 1.1, 0, 0.036);
      k.tone('triangle', 271 * p, 67, 0.148, 0.165, 0.032);
      k.noise(0.179, 0.194, 2790, 670, 1.3, 0.057);
      if (id !== 'throw') k.tone('sine', 2100 * p, 1490 * p, 0.214, 0.057, 0.052);
      if (id === 'swordCombo') k.noise(0.196, 0.33, 3980, 330, 0.78, 0.113);
      break;
    case 'punch':
    case 'punchHeavy':
      k.noise(0.052, 0.39, 1950, 360, 1.1);
      k.tone('sine', 191 * p, 56, 0.14, 0.26);
      k.noise(0.139, 0.25, 767, 280, 1, 0.047);
      if (id === 'punchHeavy') k.swell('sine', 92, 38, 0.29, 0.32, 0.021);
      break;
    case 'blackhole':
    case 'vortex':
      k.noise(0.061, 0.27, 1600, 210, 1.4);
      k.swell('sine', 150 * p, 43, 0.55, 0.29, 0.035);
      k.noise(0.43, 0.25, 250, 2400, 2.5, 0.044, 0.109);
      k.tone('triangle', 620 * p, 1540, 0.28, 0.068, 0.121);
      break;
    case 'flame':
      k.noise(0.046, 0.286, 3700, 780, 1.1);
      k.tone('triangle', 176 * p, 64, 0.21, 0.131);
      k.noise(0.26, 0.39, 550, 2050, 0.73, 0.01, 0.047);
      k.noise(0.165, 0.151, 2850, 340, 1, 0.134);
      break;
    case 'explode':
      blast(k, false, p, near);
      break;
    case 'charge':
    case 'chargeFull':
    case 'summon':
    case 'healBeam':
    case 'uplink':
    case 'ready': {
      const f = (id === 'charge' ? 440 : id === 'healBeam' ? 659 : id === 'ready' ? 1047 : 880) * p;
      k.noise(0.037, 0.088, 2900, 4900, 2);
      k.tone('triangle', f * 0.78, f, 0.103, 0.077);
      k.swell('sine', f, f * 1.5, 0.157, 0.074, 0.02, 0.04);
      if (id === 'uplink' || id === 'summon' || id === 'chargeFull')
        k.tone('sine', f * 2, f * 2, 0.19, 0.067, 0.098);
      break;
    }
    default:
      playLaneWeapon(k, id, p);
  }
}

/**
 * A short crack, a pressure wave, then staggered, progressively smaller pieces.
 * `near` is the distance gain: next to the listener the crack leads and a low
 * thump lands in the chest; far away the whole blast arrives late, as a longer rumble.
 */
export function blast(k: SynthKit, heavy: boolean, p: number, near = 1, accent = true): void {
  const w = weightTuning;
  const d = heavy ? 1.72 : 1;
  const real = Math.max(0, Math.min(1, (near - 0.55) / 0.45));
  const close = accent || heavy ? real : 0;
  const lag = heavy ? 0 : (1 - real) * w.blastLag;
  const far = 1 + (1 - real) * 0.5;
  k.noise(0.067, 0.45 * (accent || heavy ? 0.55 + 0.45 * real : 0.4), 3950 * p, 790, 0.83, lag);
  k.tone('triangle', 281 * p, 65, 0.17 * d, 0.24, lag);
  k.swell('sine', 109 * p, heavy ? 32 : 46, 0.43 * d, heavy ? 0.5 : 0.32, 0.019, lag);
  k.noise(0.49 * d * far, 0.59, 850, 84, 0.6, 0.005 + lag, 0.023);
  k.noise(0.41 * d * far, 0.31, 430, 102, 0.87, 0.092 * d + lag, 0.041);
  if (close > 0.5 || heavy) {
    // The thump: short, below the pressure wave, only when the blast is close enough to feel.
    const v = w.blastThump * (heavy ? 1.5 : (close - 0.5) * 2);
    k.tone('sine', 74, 30, heavy ? 0.6 : 0.3, v, 0.006);
    k.noise(0.012, 0.2 * close, 7200, 4200, 0.8);
  }
  if (heavy) k.noise(1.1, 0.16, 190, 55, 0.7, 0.25, 0.2);
  for (let i = 0; i < (heavy ? 6 : 3); i++) {
    const delay = ((0.083 + i * i * 0.011 + i * 0.013) * d) / p + lag;
    const f = (1250 + ((i * 1867) % 3100)) * p;
    k.noise(0.064, 0.17 / (1 + i * 0.38), f, f * 0.6, 1.37, delay);
    if (i % 2) k.tone('sine', f, f * 0.91, 0.105, 0.057 / i, delay);
  }
}

/**
 * The weight under a hard hit, by damage (`weight` 1..3 = 25..75+ damage) and distance:
 * a dry smack, a body that deepens and lengthens, a short tail, and a sub thump on the biggest.
 */
export function heavyHit(k: SynthKit, weight: number, near = 1, accent = true): void {
  const t = weightTuning;
  const w = accent ? Math.max(1, Math.min(3, weight)) : Math.max(1, Math.min(t.subFrom - 0.01, weight));
  const close = accent ? Math.max(0, Math.min(1, (near - 0.35) / 0.65)) : 0;
  k.noise(0.014 + 0.004 * w, (0.17 + 0.06 * w) * close, 5200, 3300, 0.9);
  k.tone('sine', 120 / Math.sqrt(w), 32, 0.12 + 0.06 * w, 0.18 + 0.08 * w);
  k.tone('triangle', 240 / Math.sqrt(w), 70, 0.05 + 0.02 * w, 0.05 * w * close, 0.003);
  k.noise(0.08 + 0.03 * w, 0.18 * w, 300, 80, 0.8);
  if (w >= t.subFrom) {
    const big = (w - t.subFrom) / Math.max(0.01, 3 - t.subFrom);
    k.tone('sine', 66, 29, 0.28 + 0.16 * big, t.sub * (0.6 + 0.4 * big) * (0.5 + 0.5 * close), 0.008);
    k.noise(0.16 + 0.1 * big, 0.1 * (0.5 + 0.5 * big), 620, 150, 0.7, 0.03, 0.015);
  }
}

/** An elite or mini-boss comes apart: a crack, a falling body, a sub drop and scattered pieces. */
export function bigDeath(k: SynthKit, near = 1): void {
  const close = Math.max(0, Math.min(1, (near - 0.5) / 0.5));
  k.noise(0.03, 0.3 * (0.5 + 0.5 * close), 4600, 1200, 0.9);
  k.noise(0.4, 0.4, 800, 90);
  k.tone('sine', 150, 35, 0.35, 0.3);
  k.swell('sine', 68, 28, 0.5, 0.26 * (0.5 + 0.5 * close), 0.02, 0.02);
  for (let i = 0; i < 3; i++) k.noise(0.05, 0.1 / (1 + i * 0.6), 3500 + i * 620, 3300, 1.5, 0.12 + i * 0.075);
}

/** What the ground is made of, for steps and shell casings. */
export type Surface = 'grass' | 'stone' | 'metal' | 'wood' | 'sand' | 'snow';
export const SURFACES: readonly Surface[] = ['grass', 'stone', 'metal', 'wood', 'sand', 'snow'];
/** Rooms (src/audio/space.ts) whose floor is finer than the biome's four-way footstep field says. */
const ROOM_SURFACE: Readonly<Record<string, Surface>> = {
  meadow: 'grass',
  halloween: 'grass',
  dunes: 'sand',
  peaks: 'snow',
  magma: 'stone',
  ruins: 'stone',
  neon: 'stone',
  sky: 'wood',
  factory: 'metal',
  raid: 'metal',
  candy: 'sand',
};
/** Rooms whose biome says 'metal' for a floor that is really something else: belts there still ring. */
const BELT_ROOMS = new Set(['factory', 'raid']);

/**
 * The surface under the hero: the room's own floor, unless the game reports a
 * different ground than that room's biome would (a conveyor belt on grass rings like metal).
 */
export function surfaceFor(room: string | undefined, ground: string, biomeGround?: string): Surface {
  const floor = room ? ROOM_SURFACE[room] : undefined;
  const known = (SURFACES as readonly string[]).includes(ground) ? (ground as Surface) : 'grass';
  if (!floor) return known;
  if (ground === 'metal' && (BELT_ROOMS.has(room!) || (biomeGround !== undefined && biomeGround !== 'metal'))) return 'metal';
  return floor;
}
/** Recorded steps exist for these; stone and wood are synthesized in full. */
export const STEP_SAMPLES: Readonly<Partial<Record<Surface, string>>> = { grass: 'step_grass', metal: 'step_metal', sand: 'step_sand', snow: 'step_snow' };

/** One footfall: a heel and what the surface answers with. `foot` alternates 0 / 1; `level` is 1 without a recorded layer. */
export function step(k: SynthKit, surface: Surface, foot: number, level: number): void {
  const v = weightTuning.step * level;
  const p = foot ? 1.07 : 0.94;
  switch (surface) {
    case 'grass':
      k.noise(0.07, v * 0.9, 720 * p, 380, 0.8, 0, 0.008);
      k.noise(0.035, v * 0.3, 4300, 3500, 1.2, 0.012);
      break;
    case 'stone':
      k.noise(0.02, v, 1350 * p, 700, 1.4);
      k.tone('sine', 118 * p, 70, 0.035, v * 0.9);
      k.noise(0.03, v * 0.25, 4100, 3400, 1.6, 0.004);
      break;
    case 'metal':
      k.noise(0.012, v * 0.8, 4200, 3400, 1);
      k.tone('sine', 620 * p, 600 * p, 0.07, v * 0.6);
      k.tone('sine', 1480 * p, 1450 * p, 0.05, v * 0.3, 0.002);
      k.tone('sine', 140, 80, 0.04, v * 0.7);
      break;
    case 'wood':
      k.tone('sine', 196 * p, 118, 0.05, v * 1.1);
      k.noise(0.024, v * 0.8, 940 * p, 520, 2);
      k.tone('triangle', 410 * p, 380 * p, 0.03, v * 0.3, 0.003);
      break;
    case 'sand':
      k.noise(0.095, v, 1150 * p, 480, 0.6, 0, 0.016);
      k.noise(0.05, v * 0.2, 5200, 3600, 1, 0.02, 0.01);
      break;
    case 'snow':
      k.noise(0.06, v * 0.9, 1400 * p, 760, 1.1, 0, 0.006);
      k.noise(0.045, v * 0.4, 5000, 3400, 1.3, 0.01);
      k.noise(0.05, v * 0.5, 520 * p, 430, 3, 0.02);
      break;
  }
}

/**
 * A spent shell lands a moment after the shot and bounces once or twice.
 * Every partial sits above the threat band or well below it, and the whole thing is a whisper.
 */
export function casing(k: SynthKit, surface: Surface, p: number, heavy = false): void {
  const v = weightTuning.casing * (heavy ? 1.5 : 1);
  const f = (heavy ? 3350 : 4350) * p;
  const land = 0.2 + 0.09 * (p - 0.9) * 5;
  switch (surface) {
    case 'metal':
      for (let i = 0; i < 3; i++) {
        const at = land + i * (0.085 - i * 0.02);
        k.tone('sine', f * (1 + i * 0.03), f * (1 + i * 0.03), 0.07, v / (1 + i * 0.7), at);
        k.tone('sine', f * 1.483, f * 1.483, 0.04, (v * 0.5) / (1 + i), at);
      }
      break;
    case 'stone':
      for (let i = 0; i < 2; i++) {
        const at = land + i * 0.09;
        k.tone('sine', f * 0.92, f * 0.9, 0.035, (v * 0.8) / (1 + i), at);
        k.noise(0.012, (v * 0.9) / (1 + i), 5600, 4200, 1.2, at);
      }
      break;
    case 'wood':
      for (let i = 0; i < 2; i++) {
        const at = land + i * 0.08;
        k.tone('sine', 930 * p, 780, 0.022, (v * 0.9) / (1 + i), at);
        k.noise(0.01, (v * 0.6) / (1 + i), 4400, 3600, 1.5, at);
      }
      break;
    case 'grass':
      k.noise(0.022, v * 0.7, 880 * p, 480, 1, land);
      break;
    case 'sand':
      k.noise(0.03, v * 0.7, 640 * p, 420, 0.7, land, 0.006);
      break;
    case 'snow':
      k.noise(0.024, v * 0.6, 520 * p, 330, 1.2, land);
      k.noise(0.01, v * 0.35, 5300, 4000, 1.3, land + 0.004);
      break;
  }
}

export function contact(k: SynthKit, material: Material, p: number, level: number): void {
  k.noise(0.029, 0.27 * level, 2980 * p, 755, 0.81);
  k.tone('sine', 225 * p, 72, 0.121, 0.21 * level);
  switch (material) {
    case 'metal':
      k.tone('sine', 980 * p, 943 * p, 0.168, 0.085 * level);
      k.tone('sine', 2684 * p, 2610 * p, 0.094, 0.057 * level, 0.009);
      break;
    case 'shield':
      k.swell('triangle', 690 * p, 1150 * p, 0.185, 0.124 * level, 0.011);
      k.tone('sine', 1410 * p, 2260 * p, 0.19, 0.064 * level, 0.014);
      break;
    case 'stone':
      k.noise(0.1, 0.28 * level, 1170, 280, 1.15);
      k.noise(0.066, 0.17 * level, 2600, 910, 1.6, 0.051);
      break;
    case 'slime':
      k.noise(0.13, 0.32 * level, 590, 1530, 3, 0.004, 0.021);
      k.tone('sine', 356 * p, 945 * p, 0.102, 0.121 * level, 0.028);
      break;
    case 'flesh':
      k.noise(0.088, 0.3 * level, 990, 210, 0.69, 0.013);
      k.tone('triangle', 281 * p, 145, 0.065, 0.116 * level, 0.018);
      break;
  }
}

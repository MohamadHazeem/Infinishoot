import type { Rng } from '../core/rng';
import { feverTuning } from './style';

/**
 * FEVER BREAK, pure state (lane v3r6-fever, notes/lanes/v3r6-fever.md). The Game side
 * (triggers, stars being shot, rewards, the release blast, co-op sync) is
 * src/game/systems/fever.ts; the look is src/render/feverView.ts.
 *
 * One FEVER runs for the whole team at a time: `t` counts down from
 * `feverTuning.duration`, then a `cooldown` keeps the next one from starting
 * straight away. While it runs, fever stars fall near the heroes (seeded RNG,
 * host only) and wait to be shot.
 */
export interface FeverStar {
  id: number;
  x: number;
  z: number;
  /** Seconds since it started falling (it lands at `feverTuning.starFall`). */
  age: number;
}

export class FeverCore {
  /** Seconds of FEVER left (0 = off). */
  t = 0;
  /** Seconds until another FEVER may start. */
  cd = 0;
  /** Index of the hero who started it (-1 = the combo did, or none). */
  starter = -1;
  /** How many FEVERs this run (the presentation keys its start flourish on it). */
  count = 0;
  readonly stars: FeverStar[] = [];
  /** Stars popped this FEVER (each pop climbs the pentatonic scale). */
  pops = 0;
  private nextId = 1;
  private starT = 0;

  get on(): boolean {
    return this.t > 0;
  }

  /** Can one start now? */
  ready(): boolean {
    return feverTuning.enabled && this.t <= 0 && this.cd <= 0;
  }

  /** Start FEVER (returns false when one runs or the cooldown holds). */
  start(starter: number): boolean {
    if (!this.ready()) return false;
    this.t = feverTuning.duration;
    this.starter = starter;
    this.count++;
    this.pops = 0;
    this.starT = feverTuning.starFirst;
    this.stars.length = 0;
    return true;
  }

  /** Stop at once (stage clear, run end): no release, no cooldown. */
  stop(): void {
    this.t = 0;
    this.stars.length = 0;
  }

  reset(): void {
    this.stop();
    this.cd = 0;
    this.starter = -1;
    this.count = 0;
    this.pops = 0;
  }

  /**
   * Advance one step. `anchor()` gives a living hero to drop the next star near (null = none).
   * Returns true on the step FEVER runs out (the caller plays the release).
   */
  step(dt: number, rng: Rng, anchor: () => { x: number; z: number } | null, clamp: (v: number) => number): boolean {
    const T = feverTuning;
    if (this.t <= 0) {
      this.cd = Math.max(0, this.cd - dt);
      return false;
    }
    // Stars: age the waiting ones, drop the expired, and drop a new one on the clock.
    for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i];
      s.age += dt;
      if (s.age > T.starFall + T.starLife) this.stars.splice(i, 1);
    }
    this.starT -= dt;
    if (this.starT <= 0 && this.t > T.starFall + 0.5) {
      this.starT += T.starEvery;
      const a = anchor();
      if (a && this.stars.length < T.starMax) {
        const ang = rng.range(0, Math.PI * 2);
        const d = rng.range(T.starNear, T.starFar);
        this.stars.push({ id: this.nextId++, x: clamp(a.x + Math.cos(ang) * d), z: clamp(a.z + Math.sin(ang) * d), age: 0 });
      }
    }
    this.t = Math.max(0, this.t - dt);
    if (this.t > 0) return false;
    this.stars.length = 0;
    this.cd = T.cooldown;
    return true;
  }

  /** Take a star off the field (popped). */
  pop(i: number): FeverStar {
    const [s] = this.stars.splice(i, 1);
    this.pops++;
    return s;
  }
}

/** A star is up for grabs once it has landed (falling stars can't be hit yet). */
export function starLanded(age: number): boolean {
  return age >= feverTuning.starFall;
}

/** Height of a star above the ground at `age` (falls with a little bounce, then bobs). */
export function starHeight(age: number): number {
  const T = feverTuning;
  if (age < T.starFall) {
    const k = age / T.starFall;
    return 1.3 + 15 * (1 - k * k);
  }
  const b = age - T.starFall;
  const bounce = b < 0.35 ? Math.sin((b / 0.35) * Math.PI) * 0.7 : 0;
  return 1.3 + bounce + Math.sin(b * 3.2) * 0.12;
}

/** What a popped star pays: XP (a share of the level, at least `starXpMin`) and score (x stage). */
export function starReward(xpNext: number, stage: number): { xp: number; score: number } {
  const T = feverTuning;
  return { xp: Math.max(T.starXpMin, Math.round(xpNext * T.starXp)), score: T.starScore * Math.max(1, stage) };
}

/** Does a hero at (hx, hz) aiming (ax, az) (unit) hit a star at (sx, sz) along its aim, within `reach` m and `r` either side? */
export function aimHits(hx: number, hz: number, ax: number, az: number, sx: number, sz: number, reach: number, r: number): boolean {
  const dx = sx - hx;
  const dz = sz - hz;
  const along = dx * ax + dz * az;
  if (along < 0 || along > reach) return false;
  const side = dx * az - dz * ax;
  return side * side <= r * r;
}

/**
 * Presentation envelope (every machine): 0..1 strength of the FEVER look this frame, from the
 * seconds left. Ramps in over 0.35 s and out over the last 0.6 s, so the release lands on a fade.
 */
export function feverEnvelope(t: number): number {
  if (t <= 0) return 0;
  const left = Math.min(1, t / 0.6);
  const into = Math.min(1, (feverTuning.duration - t) / 0.35);
  return Math.max(0, Math.min(left, into));
}

/** Pentatonic step (0..4) for the n-th pop of a FEVER: chained pops climb like a harp run. */
export function popNote(n: number): number {
  return Math.max(0, n) % 5;
}

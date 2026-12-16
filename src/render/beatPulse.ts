/**
 * The grooving diorama's one shared pulse: scenery, grass, flowers and idle or
 * walking enemies all read it, so the island moves together on the beat.
 * `value` follows the live music beat (sharp attack, quick decay); when no
 * beat arrives (music muted or stopped) a steady clock keeps time instead.
 * `strength` is the size of the motion as a scale fraction: it grows a little
 * with the style rank, is 70% weaker with reduced motion and never passes
 * `max` (6%). Presentation only: nothing here feeds gameplay.
 */
export const beatTuning = {
  /** Scale fraction at style rank D. */
  base: 0.032,
  /** Added per style rank (D..SS = 0..5). */
  perRank: 0.0056,
  /** Hard cap of the motion: 6% scale. */
  max: 0.06,
  /** Reduced motion keeps 30% of it. */
  reduce: 0.3,
  /** Decay per second after a beat (the music's own pulse uses the same). */
  decay: 7,
  /** Seconds the pulse takes to rise: sharp, but never a one-frame pop. */
  attack: 0.03,
  /** Off-beats land softer than downbeats. */
  offBeat: 0.6,
  /** Seconds without a live beat before the steady clock takes over. */
  hold: 1.3,
  fallbackBpm: 120,
};

export const beatPulse = {
  /** 0..1, 1 on a downbeat. */
  value: 0,
  /** Scale fraction of a full pulse, at most `beatTuning.max`. */
  strength: 0,
  /** value * strength: what a consumer adds to a scale of 1. */
  kick: 0,
};

let lastLive = 0;
let stale = beatTuning.hold;
let clock = 0;

/** Pulse of a steady clock at `beat` beats (fraction = phase), every fourth a downbeat. */
export function beatEnvelope(beat: number, bpm: number): number {
  const T = beatTuning;
  const whole = Math.floor(beat);
  const seconds = ((beat - whole) * 60) / Math.max(30, bpm);
  return (whole % 4 === 0 ? 1 : T.offBeat) * Math.exp(-seconds * T.decay);
}

export function beatStrength(rank: number, reduceMotion: boolean): number {
  const T = beatTuning;
  const s = Math.min(T.max, T.base + T.perRank * Math.max(0, rank));
  return reduceMotion ? s * T.reduce : s;
}

/**
 * Once per rendered frame. `live` is the music's own beat pulse (0 while it is
 * silent), `beat`/`bpm` the fight's beat clock when one runs (NaN otherwise:
 * an internal clock at `fallbackBpm` then keeps time).
 */
export function feedBeat(dt: number, live: number, beat: number, bpm: number, rank: number, reduceMotion: boolean): void {
  const T = beatTuning;
  const b = beatPulse;
  b.strength = beatStrength(rank, reduceMotion);
  if (dt > 0) {
    if (live > lastLive + 0.04) stale = 0;
    else stale += dt;
    lastLive = live;
    let target = live;
    if (stale >= T.hold) {
      if (Number.isFinite(beat)) clock = beat;
      else clock += (dt * T.fallbackBpm) / 60;
      target = beatEnvelope(clock, Number.isFinite(beat) ? bpm : T.fallbackBpm);
    }
    target = Math.min(1, Math.max(0, target));
    b.value = target > b.value ? b.value + (target - b.value) * Math.min(1, dt / T.attack) : target;
  }
  b.kick = b.value * b.strength;
}

export function resetBeat(): void {
  lastLive = 0;
  stale = beatTuning.hold;
  clock = 0;
  beatPulse.value = beatPulse.kick = 0;
}

/** While the world is frozen (pause, photo mode, menus over a solo run) the pulse dies away. */
export function quietBeat(dt: number): void {
  const b = beatPulse;
  b.value *= Math.exp(-Math.max(0, dt) * beatTuning.decay);
  if (b.value < 1e-3) b.value = 0;
  b.kick = b.value * b.strength;
}

// Normal stages run five ring cycles, then a single climb into the boss.
// Mirror gp-pace's timing here without making the audio graph depend on Game.
export const scoreTuning = {
  seconds: 240, cycle: 42, ring: 27, release: 7, finale: 30, lastRing: 9,
  opening: 0.18, peak: 0.88, rest: 0.08,
};

export function releaseAt(time: number): boolean {
  const t = scoreTuning;
  return time < t.seconds - t.finale && time % t.cycle >= t.cycle - t.release;
}

export function pressureAt(time: number, crowd: number): number {
  const t = scoreTuning;
  const left = t.seconds - time;
  const load = Math.min(1, Math.max(0, crowd) / 100);
  if (left <= t.finale) {
    const build = Math.min(1, (t.finale - left) / (t.finale - t.lastRing));
    return 0.28 + 0.72 * build;
  }
  if (releaseAt(time)) return t.rest;
  const rise = Math.min(1, (time % t.cycle) / t.ring);
  return Math.min(1, t.opening + (t.peak - t.opening) * rise + load * 0.12);
}

/** updateSound publishes crowd before updateMusic folds it into intensity.
 * Recover normalized stage progress while unclipped. At the ceiling coast
 * on unpaused time until the next observable sample (usually the release).
 * No wall clock, random draws or access to the simulation. */
export function scoreSeconds(previous: number, dt: number, intensity: number, crowd: number, duck: boolean): number {
  if (intensity === 0.3) return previous; // shop, portal, level-up or transition
  const progress = 3 * (intensity - 0.12 - crowd / 140);
  // Guests can receive a crowd-only signal (the host clock is provided
  // separately to the HUD). Do not keep restarting their first bar.
  if (intensity < 1 && progress > 1e-8 && progress <= 1) return progress * scoreTuning.seconds;
  return duck ? previous : Math.min(scoreTuning.seconds, previous + Math.max(0, dt));
}

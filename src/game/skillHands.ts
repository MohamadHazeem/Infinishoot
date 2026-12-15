// Stamina starts with the base charge in Stats. Dash Cells still add one each.
export const handsTuning = {
  basePips: 3,
  slideTime: 0.24,
  slideSpeed: 1.55,
  hoverTime: 0.44, // from takeoff, including the dash
  hoverHeight: 0.55,
  bounceTail: 0.09,
  // Only the first six frames of the original 160 ms swing can catch a hit.
  // The Gate 2 pilot still anticipates the whole swing plus its reaction delay.
  parryActiveFraction: 0.625,
  parryHeal: 1,
  // Extra gold chance on ordinary kills, before the director's drop thinning.
  styleGold: [0, 0, 0, 0.001, 0.002, 0.003],
};

export function hoverClears(cause: string | undefined): boolean {
  return cause === 'Lava' || cause === 'Burning ground' || cause === 'Lava Slug';
}

/** Distance along the current heading if the player keeps steering. Integrate
 * the slide's linear speed falloff instead of projecting dash speed to landing. */
export function hoverReach(hover: number, dash: number, slide: number, speed: number, run: number): number {
  const burst = Math.min(hover, Math.max(0, dash));
  const tail = hover - burst;
  const ramp = burst > 0 ? handsTuning.slideTime : slide;
  const glide = Math.min(ramp, tail);
  const extra = glide * (ramp - glide / 2) / handsTuning.slideTime * (handsTuning.slideSpeed - 1);
  return burst * speed + (tail + extra) * run;
}

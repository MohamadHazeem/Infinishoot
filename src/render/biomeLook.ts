import * as THREE from 'three';
import { biomeForStage, type BiomeDef } from '../data/biomes';
import { retroGlobals } from './retroMaterial';
import { mixGrade, NEUTRAL_GRADE, postfx, setGradeTarget, type Grade } from './postfx';
import { daylightPhase, skyTuning, SUNSET_GRADE, sunsetWeights, timeOfDay } from './sky';

// The linear depth fog and horizon replace the full-screen additive sky wash.
// Keep the existing cloud, shaft and reflection passes.
skyTuning.hazeDay = skyTuning.hazeSunset = skyTuning.hazeNight = 0;

let current: BiomeDef | null = null;
let dayK = 0;
export const daylight = { dusk: 0 };
// Raking light from behind the tree line catches the frozen paths.
const ALPINE_KEY = new THREE.Vector3(-.38, .77, -.85).normalize();
const DECK_KEY = new THREE.Vector3(.79, .68, -.53).normalize();
const SUN_DAY = new THREE.Vector3(0.87, 0.71, -0.24).normalize();
const SUN_DUSK = new THREE.Vector3(0.85, 0.48, -0.32).normalize();
const tmp2 = new THREE.Color();
const weights = { gold: 0, dusk: 0 };
const todOut = { sun: retroGlobals.uSunColor.value, sky: retroGlobals.uSkyColor.value, ground: retroGlobals.uGroundColor.value, fog: retroGlobals.uFogColor.value };

/**
 * Night stages: a cool moon, a dark tinted ambient and a soft sky-tinted fog. The
 * biome's own colours still tint the night a little so each area keeps its
 * identity. Light comes from hero lanterns, shots and explosions
 * (src/render/lights.ts) and enemy eyes glow.
 */
export const nightTuning = {
  /** Every Nth arena stage is a night stage (0 = never). */
  every: 3,
  moon: new THREE.Color(0.13, 0.16, 0.32),
  sky: new THREE.Color(0.09, 0.11, 0.23),
  ground: new THREE.Color(0.05, 0.04, 0.1),
  fog: new THREE.Color('#435697'),
  /** How much of the biome's own day colours mixes into the night. */
  biomeTint: 0.16,
  moonDir: new THREE.Vector3(-0.84, 0.70, -0.23).normalize(),
};

/**
 * Is this arena stage a night stage? Derived from the stage number, so every
 * co-op machine agrees: every Nth stage, unless its biome says otherwise
 * (Night Dunes is always night).
 */
export function isNightStage(arenaStage: number): boolean {
  if (arenaStage <= 0) return false;
  // A biome that is always fully dark (Night Dunes) counts as a night stage; partly dark ones
  // (Neon City) only darken the look (src/game/systems/look.ts) on their non-night stages.
  if ((biomeForStage(arenaStage).night ?? 0) >= 1) return true;
  return nightTuning.every > 0 && arenaStage % nightTuning.every === 0;
}

/** Colour grade per area: cheerful, a touch of contrast and an identity tint. */
export const BIOME_GRADES: Record<string, Grade> = {
  // Cool shadows and warm highlights are complementary to the local pigments.
  // Keep the near-white end close to neutral for telegraphs and hit flashes.
  candy: { lift: [0.034, 0.009, 0.029], gamma: [1.035, 0.96, 1.015], gain: [1.035, 0.98, 1], saturation: 1.08 },
  ruins: { lift: [0.002, 0.025, 0.047], gamma: [0.96, 1.035, 1.01], gain: [0.98, 1.04, 1.01], saturation: 1.10 },
  meadow: { lift: [0.007, 0.014, 0.043], gamma: [1.025, 1.015, 0.975], gain: [1.04, 1.025, 0.975], saturation: 1.075 },
  dunes: { lift: [0.026, 0.006, 0.06], gamma: [1.025, 0.99, 0.935], gain: [1.045, 1, 0.95], saturation: 1.065 },
  peaks: { lift: [0.01, 0.024, 0.054], gamma: [0.98, 1.01, 1.02], gain: [1.015, 1.02, 1.03], saturation: 1.045 },
  magma: { lift: [0.014, 0.014, 0.049], gamma: [0.99, 1.015, 1.04], gain: [0.99, 0.987, 0.979], saturation: 1.055 },
  factory: { lift: [0.018, 0.011, 0.038], gamma: [1.025, 1.005, 0.955], gain: [1.04, 1.035, 0.985], saturation: 1.11 },
  neon: { lift: [0.012, 0.019, 0.041], gamma: [1.0, 1.015, 1.01], gain: [1.035, 1.018, 1.025], saturation: 1.09 },
  sky: { lift: [0.009, 0.022, 0.048], gamma: [1.025, 1.01, 1.005], gain: [1.015, 1.01, 1.008], saturation: 1.075 },
};
// Linear skylight pigment for the unlit planes, distinct from the final grade.
// Values are relative RGB weights, not sRGB paint swatches.
export const shadowPigment: Record<string, readonly [number, number, number]> = {
  meadow: [.35, .58, 1.12], dunes: [.51, .40, 1.15], peaks: [.25, .62, 1.10],
  magma: [.70, .32, .99], neon: [.44, .38, 1.05], factory: [.28, .61, 1.06],
  sky: [.24, .52, 1.11], candy: [.35, .52, 1.14], ruins: [.26, .69, .94],
};

const DEFAULT_EYES = new THREE.Color('#fff2a8');
export const NIGHT_GRADE: Grade = { lift: [0.0, 0.012, 0.045], gamma: [1, 1, 1.03], gain: [1.0, 1.0, 1.06], saturation: 1.08 };
const graded: Grade = { lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1], saturation: 1 };
const sunsetGraded: Grade = { lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1], saturation: 1 };

/** Set the shared light and fog uniforms for a biome (every retro material follows). */
export function applyBiomeLook(b: BiomeDef): void {
  current = b;
  retroGlobals.uShadowTint.value.setRGB(...(shadowPigment[b.id] ?? shadowPigment.meadow));
  retroGlobals.uMagma.value = b.id === 'magma' ? 1 : 0;
  if (b.eyeColor) retroGlobals.uEyeColor.value.set(b.eyeColor);
  else retroGlobals.uEyeColor.value.copy(DEFAULT_EYES);
  applyTimeOfDay(0);
}

/** The biome whose look is applied (null before the first arena). */
export function currentBiome(): BiomeDef | null {
  return current;
}

/**
 * Day to dusk over a stage: `k` 0 = midday, 1 = sunset (the final minute and
 * the boss). The sun drops and warms, the sky purples and the fog turns pink.
 * Night (`postfx.night`, set by the look system) is blended over the result.
 */
export function applyTimeOfDay(k: number): void {
  const b = current;
  if (!b) return;
  dayK = k;
  // Twilight remixes (Ashen Magma) never get brighter than their dusk; `dusk` scales how far the shift goes.
  const phase = daylightPhase(b, k);
  const n = postfx.night;
  // Midday -> golden hour -> sunset, per biome (src/render/sky.ts).
  timeOfDay(b.id, b.light, b.fog, phase, todOut);
  retroGlobals.uSunDir.value.copy(b.id === 'sky' ? DECK_KEY : SUN_DAY).lerp(SUN_DUSK, phase * 0.75).normalize();
  if (n > 0) {
    const N = nightTuning;
    const bt = N.biomeTint;
    tmp2.setRGB(...b.light.sun).multiplyScalar(bt).add(N.moon);
    retroGlobals.uSunColor.value.lerp(tmp2, n);
    tmp2.setRGB(...b.light.sky).multiplyScalar(bt).add(N.sky);
    retroGlobals.uSkyColor.value.lerp(tmp2, n);
    tmp2.setRGB(...b.light.ground).multiplyScalar(bt).add(N.ground);
    retroGlobals.uGroundColor.value.lerp(tmp2, n);
    tmp2.set(b.fog).multiplyScalar(bt * 0.5).add(N.fog);
    retroGlobals.uFogColor.value.lerp(tmp2, n);
    retroGlobals.uSunDir.value.lerp(N.moonDir, n).normalize();
  }
  if (b.id === 'peaks' && !b.variant) {
    // Stage three is normally a night stage. Retain its blue ambient and
    // lanterns, with a low band of warm light under the cloud layer.
    retroGlobals.uSunDir.value.copy(ALPINE_KEY);
    retroGlobals.uSunColor.value.lerp(tmp2.setRGB(.72, .51, .30), n);
    retroGlobals.uSkyColor.value.lerp(tmp2.setRGB(.26, .45, .83), n);
  }
  retroGlobals.uNight.value = n;
  daylight.dusk = sunsetWeights(phase, weights).dusk;
  mixGrade(b.grade ?? BIOME_GRADES[b.id] ?? NEUTRAL_GRADE, SUNSET_GRADE, daylight.dusk * 0.56, sunsetGraded);
  setGradeTarget(mixGrade(sunsetGraded, NIGHT_GRADE, n * 0.32, graded));
}

/** Re-apply the current time of day (after the night factor changed). */
export function refreshLook(): void {
  applyTimeOfDay(dayK);
}

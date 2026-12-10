/**
 * Pure procedural character animation maths (Gate 6, g6-models).
 *
 * No Three.js or DOM imports so it stays unit-testable headless and reusable
 * across hero rigs and instanced enemies with zero per-frame allocations.
 *
 * Rig coordinate convention: +Y up, +Z forward (yaw 0 faces +Z), +X hero-right
 * in local space (world right = (cos yaw, -sin yaw)). Hanging limbs point down
 * along -Y, so positive rotation.x tilts a limb backward toward -Z and negative
 * rotation.x raises it forward toward +Z.
 */
import type { EnemyDef } from '../data/enemies';
import { toLocal } from './animMath';

/** Minimal terrain height probe matching `HeightField.floor`. */
export interface FloorSampler {
  floor(x: number, z: number, upper?: boolean): number;
}

/** Tunable procedural animation constants. */
export const procAnimTuning = {
  /** Hero upper-leg (hip to knee) and lower-leg (knee to planted sole) lengths, in rig metres. */
  thighLen: 0.27,
  shinLen: 0.35,
  /** Hip pivot Y and lateral offset from the rig centreline (rig metres). */
  hipY: 0.62,
  hipX: 0.2,
  /** Horizontal half-stride length used to sample upcoming/trailing foot elevation on slopes. */
  strideReach: 0.26,
  /** Maximum vertical foot separation compensated by IK before letting a boot overhang a sheer ledge. */
  maxStepOffset: 0.38,
  /** Maximum pelvis drop (metres) used to keep the downhill boot grounded on ramps and steps. */
  maxPelvisDrop: 0.42,
  /** Maximum ankle / body alignment tilt on terrain ramps (radians). */
  maxSlopeTilt: 0.52,
  /** Forward/back pitch multiplier for horizontal acceleration impulse (seconds). */
  accelLean: 0.11,
  /** Maximum extra lean angle contributed by sudden acceleration or braking (radians). */
  accelLeanMax: 0.22,
  /** Base recoil backward slide of the arm buster along its local forward reach (metres). */
  recoilSlide: 0.11,
  /** Base hero flinch peak pitch (radians) at unit strength and weight 1.0. */
  heroFlinch: 0.52,
  /** Base enemy directional flinch pitch/roll (radians) at weight 1.0. */
  enemyFlinch: 0.36,
  /** Smoothing rate (1/s) for IK foot heights and terrain slope alignment. */
  groundSmooth: 18,
  /** Smoothing rate (1/s) for acceleration-driven lean. */
  accelSmooth: 10,
};

/** Relative physical weights per hero id (1 = balanced Rookie; heavier = steadier lean, stiffer flinch). */
export const HERO_WEIGHT: Record<string, number> = {
  rookie: 1.0,
  bulwark: 1.48,
  dash: 0.78,
  ace: 0.94,
  duelist: 0.84,
  furnace: 1.62,
  twin: 0.82,
  ronin: 1.04,
  tinker: 0.92,
  medic: 0.9,
  brawler: 1.42,
};

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const ease = (rate: number, dt: number): number => (dt <= 0 ? 0 : 1 - Math.exp(-rate * dt));

let visualRngState = 0x6d2b79f5;

/** Deterministic cosmetic LCG used so visual construction and blinks never touch `Math.random`. */
export function cosmeticRandom(): number {
  visualRngState = (Math.imul(visualRngState, 1664525) + 1013904223) >>> 0;
  return visualRngState / 4294967296;
}

/** Relative hero flinch heaviness derived purely from damage and max HP (shared by host and guests). */
export function heroHitStrength(damage: number, maxHp: number): number {
  return clamp((damage / Math.max(1, maxHp)) * 5, 0.45, 1.5);
}

/** Resolve a hero's procedural mass multiplier, falling back smoothly to build width. */
export function heroWeightOf(id: string | undefined, buildWidth = 1): number {
  if (id && id in HERO_WEIGHT) return HERO_WEIGHT[id];
  return clamp(buildWidth * buildWidth, 0.72, 1.75);
}

/** Resolve an enemy's physical mass multiplier for directional knockback flinch scaling. */
export function enemyWeightOf(def: Pick<EnemyDef, 'radius' | 'knockbackResist' | 'boss' | 'miniboss'>, scale = 1): number {
  const sizeMass = clamp((def.radius * scale) / 0.52, 0.55, 3.2);
  const resistMass = 0.75 + clamp(def.knockbackResist, 0, 1) * 1.15;
  const bossMul = def.boss ? 2.1 : def.miniboss ? 1.45 : 1;
  return clamp(sizeMass * resistMass * bossMul, 0.55, 5.5);
}

/** Result of sampling the ground heights beneath a hero's left and right boots. */
export interface FootGroundSample {
  /** Left boot target elevation relative to the hero's root `floorY` (positive = uphill). */
  leftDy: number;
  /** Right boot target elevation relative to the hero's root `floorY` (positive = uphill). */
  rightDy: number;
  /** Pelvis drop (<= 0) needed so the downhill planted boot stays touching the surface. */
  pelvisDrop: number;
  /** Forward slope pitch in local space (positive = climbing uphill along facing +Z). */
  slopePitch: number;
  /** Lateral slope roll in local space (positive = ground rises on hero's local +X side). */
  slopeRoll: number;
}

export function newFootGroundSample(): FootGroundSample {
  return { leftDy: 0, rightDy: 0, pelvisDrop: 0, slopePitch: 0, slopeRoll: 0 };
}

/** Clamp a raw floor height difference so sheer bridge drop-offs don't tear a leg down 2.4 m. */
function clampStep(dy: number, maxStep: number): number {
  if (Math.abs(dy) > maxStep * 2.1) return dy < 0 ? -maxStep * 0.45 : 0;
  return clamp(dy, -maxStep, maxStep);
}

/**
 * Sample left/right boot offsets and local terrain pitch/roll on slopes and steps.
 * `leftFwd`/`rightFwd` are signed forward offsets (+Z) and `leftSide`/`rightSide`
 * are signed lateral stride offsets (+X) in unscaled rig metres.
 */
export function sampleFootHeights(
  heights: FloorSampler | undefined,
  x: number,
  z: number,
  floorY: number,
  facing: number,
  buildWidth: number,
  leftFwd: number,
  rightFwd: number,
  out: FootGroundSample,
  leftSide = 0,
  rightSide = 0,
): void {
  if (!heights) {
    out.leftDy = out.rightDy = out.pelvisDrop = out.slopePitch = out.slopeRoll = 0;
    return;
  }
  const T = procAnimTuning;
  const upper = floorY > 1.0;
  const sn = Math.sin(facing);
  const cs = Math.cos(facing);
  const lLat = (-T.hipX + leftSide) * buildWidth;
  const rLat = (T.hipX + rightSide) * buildWidth;
  const lFwd = leftFwd * buildWidth;
  const rFwd = rightFwd * buildWidth;

  // Local (lat, fwd) converted to world XZ (local +Z = (sn, cs), local +X = (cs, -sn)).
  const lx = x + cs * lLat + sn * lFwd;
  const lz = z - sn * lLat + cs * lFwd;
  const rx = x + cs * rLat + sn * rFwd;
  const rz = z - sn * rLat + cs * rFwd;

  const rawL = heights.floor(lx, lz, upper) - floorY;
  const rawR = heights.floor(rx, rz, upper) - floorY;
  const lDy = clampStep(rawL, T.maxStepOffset);
  const rDy = clampStep(rawR, T.maxStepOffset);

  const span = 0.35;
  const fDy = clampStep(heights.floor(x + sn * span, z + cs * span, upper) - floorY, T.maxStepOffset);
  const bDy = clampStep(heights.floor(x - sn * span, z - cs * span, upper) - floorY, T.maxStepOffset);
  const sRDy = clampStep(heights.floor(x + cs * span, z - sn * span, upper) - floorY, T.maxStepOffset);
  const sLDy = clampStep(heights.floor(x - cs * span, z + sn * span, upper) - floorY, T.maxStepOffset);

  out.leftDy = lDy;
  out.rightDy = rDy;
  // Drop the hips far enough for the straight-leg reach to touch the lower displaced foot.
  const reach = (T.thighLen + T.shinLen) * 0.992;
  const needL = lDy + Math.sqrt(Math.max(0.04, reach * reach - leftFwd * leftFwd - leftSide * leftSide)) - T.hipY;
  const needR = rDy + Math.sqrt(Math.max(0.04, reach * reach - rightFwd * rightFwd - rightSide * rightSide)) - T.hipY;
  const minFoot = Math.min(lDy, rDy);
  const spread = Math.abs(lDy - rDy);
  out.pelvisDrop = clamp(Math.min(needL, needR, minFoot - spread * 0.12), -T.maxPelvisDrop, 0);
  out.slopePitch = clamp(Math.atan2(fDy - bDy, span * 2), -T.maxSlopeTilt, T.maxSlopeTilt);
  out.slopeRoll = clamp(Math.atan2(sRDy - sLDy, span * 2), -T.maxSlopeTilt, T.maxSlopeTilt);
}

/** Output angles (radians) for a 2-bone hero leg in the rig's local frame. */
export interface LegIKOut {
  /** Hip pitch (negative raises the thigh forward toward +Z). */
  hipX: number;
  /** Hip lateral roll. */
  hipZ: number;
  /** Knee flexion (>= 0; positive bends the lower boot backward toward -Z). */
  kneeX: number;
  /** Small hip-socket tuck Y used only when a step exceeds knee clearance. */
  hipLift: number;
}

export function newLegIKOut(): LegIKOut {
  return { hipX: 0, hipZ: 0, kneeX: 0, hipLift: 0 };
}

/**
 * Exact singularity-free 3D 2-bone analytical leg IK matching `'ZXY'` Euler order
 * (`Rz(hipZ) * Rx(hipX) * ((0, -thighLen, 0) + Rx(kneeX) * (0, -shinLen, 0))`).
 * `targetFwd` (+Z), `targetSide` (+X) and `targetDown` (-Y) are expressed relative
 * to the hip socket in the finalized `body` local frame.
 */
export function solveLegIK(
  targetFwd: number,
  targetSide: number,
  targetDown: number,
  thighLen: number,
  shinLen: number,
  out: LegIKOut,
): void {
  const reachMax = (thighLen + shinLen) * 0.996;
  const reachMin = Math.abs(shinLen - thighLen) + 0.02;
  let down = targetDown;
  let hipLift = 0;
  // Keep the foot strictly below the hip plane so abduction never flips the leg upward.
  if (down < 0.06) {
    hipLift = clamp(0.06 - down, 0, 0.28);
    down += hipLift;
  }
  let distRaw = Math.hypot(targetSide, down, targetFwd);
  // If an extreme uphill step still compresses inside reachMin, raise the hip pivot along body +Y.
  if (distRaw < reachMin) {
    const needDown = Math.sqrt(Math.max(0.0036, reachMin * reachMin - targetSide * targetSide - targetFwd * targetFwd));
    const extra = clamp(needDown - down, 0, 0.28 - hipLift);
    hipLift += extra;
    down += extra;
    distRaw = Math.hypot(targetSide, down, targetFwd);
  }
  const dist = clamp(distRaw, reachMin, reachMax);
  const scale = distRaw > 1e-5 ? dist / distRaw : 1;
  const tx = targetSide * scale;
  const td = down * scale;
  const tz = targetFwd * scale;

  const downPlane = Math.hypot(tx, td);
  const cosHip = clamp((thighLen * thighLen + dist * dist - shinLen * shinLen) / (2 * thighLen * dist), -1, 1);
  const cosKnee = clamp((thighLen * thighLen + shinLen * shinLen - dist * dist) / (2 * thighLen * shinLen), -1, 1);
  const baseAngle = Math.atan2(tz, downPlane);
  out.hipX = -(baseAngle + Math.acos(cosHip));
  out.kneeX = Math.PI - Math.acos(cosKnee);
  out.hipZ = Math.atan2(tx, Math.max(1e-5, td));
  out.hipLift = hipLift;
}

/** Smoothed per-rig procedural extensions (owned inside HeroAnimState, zero allocation per frame). */
export interface HeroProcState {
  prevVx: number;
  prevVz: number;
  accLeanF: number;
  accLeanS: number;
  leftDy: number;
  rightDy: number;
  pelvisDrop: number;
  slopePitch: number;
  slopeRoll: number;
  groundBlend: number;
  flinchHead: number;
  flinchStrength: number;
  recoilKick: number;
}

export function newHeroProcState(): HeroProcState {
  return {
    prevVx: 0,
    prevVz: 0,
    accLeanF: 0,
    accLeanS: 0,
    leftDy: 0,
    rightDy: 0,
    pelvisDrop: 0,
    slopePitch: 0,
    slopeRoll: 0,
    groundBlend: 1,
    flinchHead: 0,
    flinchStrength: 1,
    recoilKick: 0,
  };
}

const tmpLoc = { f: 0, s: 0 };

/** Update smoothed acceleration-based inertial lean (scaled inversely by hero weight). */
export function stepAccelLean(
  st: HeroProcState,
  vx: number,
  vz: number,
  facing: number,
  weight: number,
  dt: number,
): void {
  if (dt <= 0) return;
  const T = procAnimTuning;
  const invW = 1 / Math.max(0.6, weight);
  let rawF = 0;
  let rawS = 0;
  if (dt > 1e-4) {
    const ax = clamp((vx - st.prevVx) / dt, -14, 14);
    const az = clamp((vz - st.prevVz) / dt, -14, 14);
    toLocal(ax, az, facing, tmpLoc);
    rawF = clamp(tmpLoc.f * T.accelLean * invW, -T.accelLeanMax, T.accelLeanMax);
    rawS = clamp(tmpLoc.s * T.accelLean * invW, -T.accelLeanMax, T.accelLeanMax);
  }
  st.prevVx = vx;
  st.prevVz = vz;
  const k = ease(T.accelSmooth, dt);
  st.accLeanF += (rawF - st.accLeanF) * k;
  st.accLeanS += (rawS - st.accLeanS) * k;
}

/** Smoothly blend newly sampled foot offsets into the persistent rig state without phase-lagging continuous ramps. */
export function smoothFootSample(st: HeroProcState, sample: FootGroundSample, grounded: boolean, dt: number): void {
  if (dt <= 0) return;
  const k = ease(procAnimTuning.groundSmooth, dt);
  st.groundBlend += ((grounded ? 1 : 0) - st.groundBlend) * k;
  const track = (cur: number, target: number) =>
    grounded && Math.abs(target - cur) <= 0.16 ? target : cur + (target - cur) * k;
  st.leftDy = track(st.leftDy, sample.leftDy * st.groundBlend);
  st.rightDy = track(st.rightDy, sample.rightDy * st.groundBlend);
  st.pelvisDrop = track(st.pelvisDrop, sample.pelvisDrop * st.groundBlend);
  st.slopePitch += (sample.slopePitch * st.groundBlend - st.slopePitch) * k;
  st.slopeRoll += (sample.slopeRoll * st.groundBlend - st.slopeRoll) * k;
}

/** Trigger a weight-scaled recoil kick spike from the current decaying weapon recoil (0..1). */
export function stepRecoilKick(st: HeroProcState, recoil: number, weight: number, dt: number): number {
  if (dt <= 0) return st.recoilKick;
  const invW = 1 / Math.pow(Math.max(0.6, weight), 0.55);
  const target = clamp(recoil, 0, 1.4) * invW;
  const rate = target > st.recoilKick ? 42 : 14;
  st.recoilKick += (target - st.recoilKick) * ease(rate, dt);
  return st.recoilKick;
}

/** Trigger and decay directional hit flinch with delayed secondary head whip. */
export function triggerHeroFlinch(st: HeroProcState, strength: number, weight: number): void {
  const invW = 1 / Math.pow(Math.max(0.6, weight), 0.72);
  st.flinchStrength = clamp(strength * invW, 0.28, 1.55);
  st.flinchHead = Math.min(1.4, st.flinchHead + 0.35);
}

export function stepFlinchHead(st: HeroProcState, bodyFlinch: number, dt: number): number {
  if (dt <= 0) return st.flinchHead;
  st.flinchHead += (bodyFlinch * st.flinchStrength - st.flinchHead) * ease(15, dt);
  return st.flinchHead;
}

/** Enemy slope tilt output (radians, written in place). */
export interface SlopeTiltOut {
  pitch: number;
  roll: number;
}

/**
 * Compute gentle local pitch/roll so grounded enemies lean cleanly with ramps
 * instead of hovering horizontally off an incline. Zero for flyers and flat tiles.
 */
export function enemySlopeTilt(
  heights: FloorSampler | undefined,
  x: number,
  z: number,
  floorY: number,
  facing: number,
  radius: number,
  airborne: boolean,
  out: SlopeTiltOut,
): void {
  if (!heights || airborne || (floorY <= 0.001 && floorY >= -0.001)) {
    out.pitch = out.roll = 0;
    return;
  }
  const upper = floorY > 1.0;
  const span = clamp(radius * 0.65, 0.25, 0.75);
  const sn = Math.sin(facing);
  const cs = Math.cos(facing);
  const f = heights.floor(x + sn * span, z + cs * span, upper);
  const b = heights.floor(x - sn * span, z - cs * span, upper);
  const r = heights.floor(x + cs * span, z - sn * span, upper);
  const l = heights.floor(x - cs * span, z + sn * span, upper);
  const limit = procAnimTuning.maxSlopeTilt;
  const df = Math.abs(f - b) > 1.1 ? 0 : f - b;
  const ds = Math.abs(r - l) > 1.1 ? 0 : r - l;
  // Positive pitch leans nose (+Z) down, so climbing uphill (df > 0) applies negative pitch.
  out.pitch = clamp(-Math.atan2(df, span * 2), -limit, limit);
  out.roll = clamp(Math.atan2(ds, span * 2), -limit, limit);
}

/**
 * Directional enemy flinch offsets scaled inversely by enemy weight.
 * `hitF` and `hitS` are local components of the knockback/push vector.
 */
export interface EnemyFlinchOut {
  pitch: number;
  roll: number;
  squash: number;
  ox: number;
  oz: number;
}

export function evalEnemyFlinch(
  wob: number,
  hitF: number,
  hitS: number,
  weight: number,
  ampScale: number,
  time: number,
  phaseSeed: number,
  out: EnemyFlinchOut,
): void {
  const invW = 1 / Math.pow(Math.max(0.55, weight), 0.72);
  const k = wob * ampScale * invW;
  if (k <= 0.005) {
    out.pitch = out.roll = out.squash = out.ox = out.oz = 0;
    return;
  }
  const mag = Math.hypot(hitF, hitS);
  const nf = mag > 0.05 ? hitF / mag : -1;
  const ns = mag > 0.05 ? hitS / mag : 0;
  // Heavy bodies shiver tighter and faster; lighter critters snap back hard with playful whip.
  const freq = 34 + Math.min(20, weight * 6);
  const ring = Math.sin(time * freq + phaseSeed);
  const peak = procAnimTuning.enemyFlinch * k;
  out.pitch = clamp(nf * peak + ring * 0.06 * k, -0.62, 0.62);
  out.roll = clamp(-ns * peak * 0.9 + ring * 0.16 * k, -0.62, 0.62);
  out.squash = clamp(0.18 * k, 0, 0.34);
  out.ox = ns * 0.07 * k;
  out.oz = nf * 0.07 * k;
}

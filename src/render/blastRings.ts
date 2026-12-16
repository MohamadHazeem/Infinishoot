/**
 * Blast rings: a few expanding pressure fronts that the grass shader and the
 * flowers read, so explosions, slams, dashes and landings push the meadow
 * outward and let it spring back. Presentation only and allocation free: the
 * slots are uniforms on the existing grass material (no draw call, no render
 * target), fed from ground stamps (which the host replays on clients) and from
 * render state every machine already has.
 */
import { Vector4 } from 'three';
import { renderQuality } from './quality';

export const blastTuning = {
  /** Live rings on LOW+ and above; LOW and POTATO keep `lowSlots`. */
  slots: 6,
  lowSlots: 2,
  /** Metres of rising front ahead of the ring (sharp, like a pressure wave). */
  front: 1.25,
  /** Metres behind the ring that still move: one damped counter-lean, then rest. */
  tail: 4.2,
  /** Sideways metres per unit of blade weight at full strength. */
  push: 0.95,
  /** How far a full-strength front presses blades down (0..1 of their height). */
  flatten: 0.82,
  /** Brightening of pressed blades (they turn their pale side to the sky). */
  sheen: 1.05,
  /** Seconds the front takes to reach its full radius: base + per metre. */
  travelBase: 0.2,
  travelPerMetre: 0.05,
  /** Seconds the last lean takes to relax once the front has stopped. */
  settle: 0.55,
  /** A new ring this close (seconds, metres) to a young one joins it. */
  mergeTime: 0.12,
  mergeDist: 1.6,
  minReach: 2,
  maxReach: 11,
};

const MAX = 6;

class BlastRings {
  /** xy = centre (world x, z), z = current radius, w = amplitude (0 = free). */
  readonly rings: Vector4[] = [];
  readonly uniforms = {
    uBlasts: { value: this.rings },
    uBlastCount: { value: 0 },
    /** 1/front, 1/tail, push, flatten. */
    uBlastShape: { value: new Vector4() },
    uBlastSheen: { value: 0 },
  };
  private readonly reach = new Float32Array(MAX);
  private readonly age = new Float32Array(MAX);
  private readonly travel = new Float32Array(MAX);
  private readonly power = new Float32Array(MAX);

  constructor() {
    for (let i = 0; i < MAX; i++) this.rings.push(new Vector4());
    this.shape();
  }

  private shape(): void {
    const T = blastTuning;
    this.uniforms.uBlastShape.value.set(1 / T.front, 1 / T.tail, T.push, T.flatten);
    this.uniforms.uBlastSheen.value = T.sheen;
  }

  /** Slots this quality level may use. */
  get limit(): number {
    return Math.min(MAX, renderQuality.worldEffects ? blastTuning.slots : blastTuning.lowSlots);
  }

  get live(): number {
    let n = 0;
    for (let i = 0; i < MAX; i++) if (this.power[i] > 0) n++;
    return n;
  }

  /** A ring from (x, z) that grows to `reach` metres; `strength` 0..1. */
  spawn(x: number, z: number, reach: number, strength: number): void {
    const T = blastTuning;
    if (!(strength > 0.02) || !(reach > 0)) return;
    reach = Math.min(T.maxReach, Math.max(T.minReach, reach));
    strength = Math.min(1, strength);
    const n = this.limit;
    let slot = -1;
    let weakest = Infinity;
    for (let i = 0; i < n; i++) {
      const r = this.rings[i];
      if (this.power[i] <= 0) {
        if (weakest > -1) {
          slot = i;
          weakest = -1;
        }
        continue;
      }
      // Several stamps of one blast (core, scorch, crater) are one ring.
      const dx = r.x - x;
      const dz = r.y - z;
      if (this.age[i] <= T.mergeTime && dx * dx + dz * dz <= T.mergeDist * T.mergeDist) {
        if (reach > this.reach[i]) {
          this.reach[i] = reach;
          this.travel[i] = T.travelBase + reach * T.travelPerMetre;
        }
        if (strength > this.power[i]) this.power[i] = strength;
        return;
      }
      const left = r.w;
      if (left < weakest) {
        weakest = left;
        slot = i;
      }
    }
    // Every slot busy: a weaker blast never cuts a stronger ring short.
    if (slot < 0 || (weakest > -1 && weakest > strength)) return;
    this.rings[slot].set(x, z, 0, strength);
    this.reach[slot] = reach;
    this.age[slot] = 0;
    this.travel[slot] = T.travelBase + reach * T.travelPerMetre;
    this.power[slot] = strength;
  }

  advance(dt: number): void {
    const T = blastTuning;
    this.shape();
    const n = this.limit;
    let count = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.power[i] <= 0) continue;
      const r = this.rings[i];
      const age = (this.age[i] += dt);
      const end = this.travel[i] + T.settle;
      if (age >= end || i >= n) {
        this.power[i] = 0;
        r.w = 0;
        continue;
      }
      const u = Math.min(1, age / this.travel[i]);
      // Fast off the mark, slowing as it spreads.
      r.z = this.reach[i] * (1 - Math.pow(1 - u, 1.7));
      const rest = age <= this.travel[i] ? 1 : 1 - (age - this.travel[i]) / T.settle;
      r.w = this.power[i] * (1 - 0.36 * u) * rest * rest;
      count = i + 1;
    }
    this.uniforms.uBlastCount.value = count;
  }

  clear(): void {
    for (let i = 0; i < MAX; i++) {
      this.power[i] = 0;
      this.rings[i].set(0, 0, 0, 0);
    }
    this.uniforms.uBlastCount.value = 0;
  }

  /**
   * The same field the grass shader evaluates, for CPU-driven plants (flowers).
   * Adds the sideways push per unit weight to `out` (x, z) and returns the
   * strongest press (0..1).
   */
  pushAt(x: number, z: number, out: { x: number; z: number }): number {
    const count = this.uniforms.uBlastCount.value;
    const T = blastTuning;
    let press = 0;
    for (let i = 0; i < count; i++) {
      const r = this.rings[i];
      if (r.w <= 0) continue;
      const dx = x - r.x;
      const dz = z - r.y;
      const d = Math.sqrt(dx * dx + dz * dz);
      const f = blastWave(d - r.z, 1 / T.front, 1 / T.tail) * r.w;
      if (f === 0) continue;
      const k = (f * T.push) / Math.max(d, 0.3);
      out.x += dx * k;
      out.z += dz * k;
      if (f > press) press = f;
    }
    return press;
  }
}

/**
 * Displacement at `q` metres from the front (positive = ahead of it): a short
 * rise ahead, full lean at the front, then one small counter-lean that dies
 * within the tail. Weight first, spring second, never a wobble.
 */
export function blastWave(q: number, invFront: number, invTail: number): number {
  if (q >= 0) {
    const a = q * invFront;
    if (a >= 1) return 0;
    const s = 1 - a;
    return s * s * (3 - 2 * s);
  }
  const u = -q * invTail;
  if (u >= 1) return 0;
  return Math.exp(-3 * u) * Math.cos(4.2 * u) * (1 - u);
}

/** GLSL twin of `blastWave` plus the uniform block, for the grass material. */
export const blastShader = /* glsl */ `
  uniform vec4 uBlasts[${MAX}];
  uniform int uBlastCount;
  uniform vec4 uBlastShape;
  uniform float uBlastSheen;
  float gBlastPress = 0.;
  float blastWave(float q) {
    if (q >= 0.) {
      float s = max(0., 1. - q * uBlastShape.x);
      return s * s * (3. - 2. * s);
    }
    float u = -q * uBlastShape.y;
    return u >= 1. ? 0. : exp(-3. * u) * cos(4.2 * u) * (1. - u);
  }
  // Sideways push per unit weight; the strongest press lands in gBlastPress.
  vec2 blastPush(vec2 at) {
    vec2 sum = vec2(0.);
    for (int k = 0; k < ${MAX}; k++) {
      if (k >= uBlastCount) break;
      vec4 ring = uBlasts[k];
      if (ring.w <= 0.) continue;
      vec2 off = at - ring.xy;
      float d = length(off);
      float f = blastWave(d - ring.z) * ring.w;
      sum += off * (f * uBlastShape.z / max(d, .3));
      gBlastPress = max(gBlastPress, f);
    }
    return sum;
  }
`;

export const blastRings = new BlastRings();

/** Ring for a ground stamp of radius `r` (host and clients stamp the same). */
export function blastFromStamp(kind: 'scorch' | 'crater' | 'frost' | 'lava' | 'ember', x: number, z: number, r: number): void {
  if (kind === 'lava' || kind === 'ember' || r < 0.75) return;
  const soft = kind === 'frost' ? 0.6 : kind === 'scorch' ? 0.85 : 1;
  blastRings.spawn(x, z, 2.2 + r * 2.7, Math.min(1, (0.38 + r * 0.24) * soft));
}

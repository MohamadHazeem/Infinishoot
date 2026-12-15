/**
 * Combat light pools: the lights a fight throws on the ground that the look
 * system does not already place (it owns muzzle flashes, explosion flashes,
 * bullets and burning enemies). This module adds the afterglow of a blast
 * (the crater keeps lighting the grass while its rim cools), kill sparks,
 * lightning strikes and missiles, and keeps the sum readable: a global budget
 * plus the headroom left in each light-grid tile, so a dense fight never
 * washes its enemies out.
 *
 * Presentation only and allocation free (fixed typed-array pools). Fed from
 * ground stamps (replayed on clients) and from render state.
 */
import { cluster, clusterAvailable, combatHeadroom } from './lightCluster';
import type { LightPicker } from './lights';
import { renderQuality } from './quality';

export const combatLightTuning = {
  /** Summed intensity all combat pools may reach, by day and at full night. */
  budgetDay: 6,
  budgetNight: 9,
  /** Intensity a light-grid tile may hold before a new pool is scaled down (HIGH). */
  tileCap: 3.2,
  /** A crowded tile still shows this share of a pool. */
  floor: 0.35,
  /** Metres above the ground: high enough to pool on grass, low enough to stay local. */
  height: 1.9,
  /** Day and night strength (the picker adds its own night scale on top). */
  day: 0.8,
  night: 1.12,
  /** REDUCE FLASHING: dim all pools after budgeting, even in a saturated fight. */
  reduce: 0.5,
  /** Blast afterglow from a ground stamp of radius r. */
  glowMin: 0.75,
  glowRadius: 2.4,
  glowRadiusPerMetre: 1.25,
  glowMaxRadius: 6,
  glow: 1.15,
  glowPerMetre: 0.2,
  glowMax: 2.2,
  glowLife: 2.4,
  glowLifePerMetre: 0.5,
  glowRise: 0.07,
  /** Kill sparks. */
  sparkRadius: 3.6,
  sparkRadiusPerMetre: 1.2,
  spark: 1.5,
  sparkLife: 0.5,
  sparksPerFrame: 3,
  /** Hits (the rising edge of an enemy's hit flash): a short, small pop of light. */
  hitRadius: 3,
  hitRadiusPerMetre: 1,
  hit: 0.85,
  hitLife: 0.16,
  hitsPerFrame: 4,
  /** Lightning strikes (per hop end, while the bolt is drawn). */
  boltRadius: 4.4,
  bolt: 1.3,
  bolts: 6,
  /** Missiles in flight. */
  missileRadius: 3.2,
  missile: 0.6,
  missiles: 8,
  /** Blast stamps this close in time and space are one glow. */
  mergeTime: 0.15,
  mergeDist: 1.6,
};

const SLOTS = 28;
const FRAME = 16;
const GLOW = 0;
const SPARK = 1;
const HIT = 2;

/** Glow colours per stamp kind: ember orange, and a cold flash for frost. */
const WARM = [1, 0.56, 0.22] as const;
const COLD = [0.55, 0.82, 1] as const;
const KILL = [1, 0.8, 0.5] as const;
const BOLT = [0.36, 0.78, 1] as const;
const TRAIL = [1, 0.7, 0.36] as const;

/** Envelope of a timed pool at age/life `u`: a fast rise, then an eased fall. */
export function poolEnvelope(u: number, rise: number): number {
  if (u <= 0 || u >= 1) return 0;
  if (u < rise) return u / rise;
  const f = 1 - (u - rise) / (1 - rise);
  return f * f;
}

class CombatLights {
  // Timed pools.
  private readonly x = new Float32Array(SLOTS);
  private readonly z = new Float32Array(SLOTS);
  private readonly radius = new Float32Array(SLOTS);
  private readonly power = new Float32Array(SLOTS);
  private readonly age = new Float32Array(SLOTS);
  private readonly life = new Float32Array(SLOTS);
  private readonly kind = new Uint8Array(SLOTS);
  private readonly cold = new Uint8Array(SLOTS);
  // Per-frame pools (lightning, missiles): rewritten by the sampler every frame.
  private readonly fx = new Float32Array(FRAME);
  private readonly fz = new Float32Array(FRAME);
  private readonly fk = new Float32Array(FRAME);
  private readonly fBolt = new Uint8Array(FRAME);
  private frame = 0;
  private boltN = 0;
  private missileN = 0;
  private sparked = 0;
  private hits = 0;
  /** What the last offer placed: summed intensity after every cap (tests, notes). */
  placed = 0;

  get live(): number {
    let n = 0;
    for (let i = 0; i < SLOTS; i++) if (this.power[i] > 0) n++;
    return n;
  }

  private slot(): number {
    let best = 0;
    let least = Infinity;
    for (let i = 0; i < SLOTS; i++) {
      if (this.power[i] <= 0) return i;
      const left = this.power[i] * (1 - this.age[i] / this.life[i]);
      if (left < least) {
        least = left;
        best = i;
      }
    }
    return best;
  }

  /** The afterglow of a ground stamp (explosions, bombs, slams, meteors). */
  blast(kind: 'scorch' | 'crater' | 'frost' | 'lava' | 'ember', x: number, z: number, r: number): void {
    const T = combatLightTuning;
    if (kind === 'lava' || kind === 'ember' || r < T.glowMin || renderQuality.lights <= 0) return;
    const radius = Math.min(T.glowMaxRadius, T.glowRadius + r * T.glowRadiusPerMetre);
    const soft = kind === 'frost' ? 0.7 : kind === 'scorch' ? 0.85 : 1;
    const power = Math.min(T.glowMax, T.glow + r * T.glowPerMetre) * soft;
    const life = (T.glowLife + r * T.glowLifePerMetre) * (kind === 'frost' ? 0.5 : 1);
    // The stamps of one blast (core, scorch, crater) are one glow.
    for (let i = 0; i < SLOTS; i++) {
      if (this.power[i] <= 0 || this.kind[i] !== GLOW || this.age[i] > T.mergeTime) continue;
      const dx = this.x[i] - x;
      const dz = this.z[i] - z;
      if (dx * dx + dz * dz > T.mergeDist * T.mergeDist) continue;
      if (radius > this.radius[i]) this.radius[i] = radius;
      if (power > this.power[i]) this.power[i] = power;
      if (life > this.life[i]) this.life[i] = life;
      return;
    }
    const i = this.slot();
    this.x[i] = x;
    this.z[i] = z;
    this.radius[i] = radius;
    this.power[i] = power;
    this.age[i] = 0;
    this.life[i] = life;
    this.kind[i] = GLOW;
    this.cold[i] = kind === 'frost' ? 1 : 0;
  }

  /** A kill: a short warm pop where the enemy fell (`size` = its radius). A few per frame. */
  spark(x: number, z: number, size: number): void {
    const T = combatLightTuning;
    if (renderQuality.lights <= 2 || this.sparked >= T.sparksPerFrame) return;
    this.sparked++;
    const i = this.slot();
    // Never cut a blast glow short for a spark.
    if (this.power[i] > 0 && this.kind[i] === GLOW) return;
    this.x[i] = x;
    this.z[i] = z;
    this.radius[i] = Math.min(T.glowMaxRadius, T.sparkRadius + size * T.sparkRadiusPerMetre);
    this.power[i] = T.spark * Math.min(1.5, 0.8 + size * 0.4);
    this.age[i] = 0;
    this.life[i] = T.sparkLife;
    this.kind[i] = SPARK;
    this.cold[i] = 0;
  }

  /** A hit: the struck enemy and the ground under it light up for a blink. A few per frame. */
  hit(x: number, z: number, size: number): void {
    const T = combatLightTuning;
    if (renderQuality.lights <= 2 || this.hits >= T.hitsPerFrame) return;
    this.hits++;
    const i = this.slot();
    if (this.power[i] > 0 && this.kind[i] !== HIT) return; // never cut a glow or a kill spark short
    this.x[i] = x;
    this.z[i] = z;
    this.radius[i] = Math.min(T.glowMaxRadius, T.hitRadius + size * T.hitRadiusPerMetre);
    this.power[i] = T.hit;
    this.age[i] = 0;
    this.life[i] = T.hitLife;
    this.kind[i] = HIT;
    this.cold[i] = 0;
  }

  /** Start this frame's sampled pools (lightning, missiles). */
  beginFrame(): void {
    this.frame = 0;
    this.boltN = 0;
    this.missileN = 0;
    this.sparked = 0;
    this.hits = 0;
  }

  /** A lightning strike point; `k` 0..1 is how fresh the bolt is. */
  bolt(x: number, z: number, k: number): void {
    if (this.boltN >= combatLightTuning.bolts || this.frame >= FRAME || k <= 0) return;
    this.boltN++;
    const i = this.frame++;
    this.fx[i] = x;
    this.fz[i] = z;
    this.fk[i] = k;
    this.fBolt[i] = 1;
  }

  missile(x: number, z: number): void {
    if (this.missileN >= combatLightTuning.missiles || this.frame >= FRAME) return;
    this.missileN++;
    const i = this.frame++;
    this.fx[i] = x;
    this.fz[i] = z;
    this.fk[i] = 1;
    this.fBolt[i] = 0;
  }

  advance(dt: number): void {
    if (dt <= 0) return;
    for (let i = 0; i < SLOTS; i++) {
      if (this.power[i] <= 0) continue;
      if ((this.age[i] += dt) >= this.life[i]) this.power[i] = 0;
    }
  }

  clear(): void {
    this.power.fill(0);
    this.beginFrame();
    this.placed = 0;
  }

  private level(i: number): number {
    const T = combatLightTuning;
    const glow = this.kind[i] === GLOW;
    const rise = glow ? T.glowRise : 0.15;
    return this.power[i] * poolEnvelope(this.age[i] / this.life[i], rise);
  }

  /** Hand this frame's pools to the light picker (called from the look system's hook list). */
  offer(pk: LightPicker, night: number, reduce = false): void {
    const T = combatLightTuning;
    this.placed = 0;
    const lights = renderQuality.lights;
    if (lights <= 0) return;
    const low = lights <= 2;
    const mood = T.day + (T.night - T.day) * night;
    // What the frame asks for, before any cap.
    let want = 0;
    for (let i = 0; i < SLOTS; i++) {
      if (this.power[i] <= 0 || (low && this.kind[i] !== GLOW)) continue;
      want += this.level(i) * mood;
    }
    if (!low) {
      for (let i = 0; i < this.frame; i++) want += (this.fBolt[i] ? T.bolt : T.missile) * this.fk[i] * mood;
    }
    if (want <= 0.001) return;
    const budget = T.budgetDay + (T.budgetNight - T.budgetDay) * night;
    const all = Math.min(1, budget / want) * mood;
    // Budget at normal brightness. Dimming the requests before normalization
    // lets a crowded frame use the freed budget and defeats Reduce Flashing.
    const dim = reduce ? T.reduce : 1;
    const tiles = renderQuality.level >= 3 && clusterAvailable();
    for (let i = 0; i < SLOTS; i++) {
      if (this.power[i] <= 0 || (low && this.kind[i] !== GLOW)) continue;
      let k = this.level(i) * all;
      if (k <= 0.004) continue;
      const x = this.x[i];
      const z = this.z[i];
      if (tiles) k *= combatHeadroom(cluster.loadAt(x, z), k, T.tileCap, T.floor);
      k *= dim;
      const c = this.kind[i] !== GLOW ? KILL : this.cold[i] ? COLD : WARM;
      pk.add(x, T.height, z, this.radius[i], c[0], c[1], c[2], k, this.kind[i] === GLOW ? 1.5 : 0.5);
      this.placed += k;
    }
    if (low) return;
    for (let i = 0; i < this.frame; i++) {
      const bolt = this.fBolt[i] === 1;
      let k = (bolt ? T.bolt : T.missile) * this.fk[i] * all;
      const x = this.fx[i];
      const z = this.fz[i];
      if (tiles) k *= combatHeadroom(cluster.loadAt(x, z), k, T.tileCap, T.floor);
      k *= dim;
      if (bolt) pk.add(x, T.height, z, T.boltRadius, BOLT[0], BOLT[1], BOLT[2], k, 2);
      else pk.addSmall(x, 1.5, z, T.missileRadius, TRAIL[0], TRAIL[1], TRAIL[2], k);
      this.placed += k;
    }
  }
}

/** One per process, like the light grid it feeds (a page runs one Game). */
export const combatLights = new CombatLights();

import type * as THREE from 'three';
import type { Weapon } from './weapons/base';
import type { Missiles } from './weapons/missiles';
import type { FusionWeapon } from './weapons/fusion';
import type { Lightning } from './weapons/lightning';
import { noiseFor, type NoiseGovernor } from '../render/noiseGovernor';
import { trails, TrailStyle } from './trails';

/** Cosmetic dispatch follows the same behaviour IDs as createWeapon.
 * Both native and fused children draw their own snapshot-backed paths. */
export function effectWeapon(w: Weapon, id: 'missiles'): Missiles | undefined;
export function effectWeapon(w: Weapon, id: 'lightning'): Lightning | undefined;
export function effectWeapon(w: Weapon, id: string): Weapon | undefined {
  if ((w.def.behavior ?? w.def.id) === id) return w;
  if (w.def.fusion) {
    for (const child of (w as FusionWeapon).parts) {
      if ((child.def.behavior ?? child.def.id) === id) return child;
    }
  }
}

/**
 * Motion streaks behind fast things (discs, missiles, bounce drones, charge
 * shots). Weapons add a piece from where a thing was drawn last frame to
 * where it is now; the pieces are glowing ribbon segments (src/game/trails.ts)
 * that join up into a trail and taper away. Cosmetic and local: weapons and
 * bullets add them from render(), so every machine draws its own from synced
 * positions.
 */
export type StreakStyle = 'missile' | 'ribbon';

class Streaks {
  // A direct, unscoped rocket stroke remains available to presentation
  // fixtures. Live weapons always set the style before drawing.
  private style: StreakStyle = 'missile';
  private launcher?: Missiles;
  private index = 0;
  private originX = 0;
  private originZ = 0;

  beginWeapon(w: Weapon, x: number, z: number): void {
    this.launcher = effectWeapon(w, 'missiles');
    this.style = this.launcher ? 'missile' : 'ribbon';
    this.originX = x;
    this.originZ = z;
    this.index = 0;
  }

  endWeapon(): void {
    this.launcher = undefined;
    this.style = 'ribbon';
  }

  private noise?: NoiseGovernor;
  /** Current missile positions and unit headings, read by the flat wake pool
   * after Weapon.draw. No per-shot lookup, packet or persistent references. */
  readonly rockets = new Float32Array(24 * 4);
  rocketFloats = 0;
  readonly ignition = new Uint8Array(24);
  /** Off for players who turn effects down (LOW quality). */
  get enabled(): boolean {
    return trails.enabled;
  }
  set enabled(v: boolean) {
    trails.enabled = v;
  }

  attach(scene: THREE.Scene): void {
    this.noise = noiseFor(scene);
    trails.attach(scene);
  }

  /** A streak from (x0, z0) to (x1, z1) at height y. */
  add(x0: number, z0: number, x1: number, z1: number, y: number, width: number, color: THREE.ColorRepresentation, life = 0.18, style: StreakStyle = this.style): void {
    if (!trails.enabled) return;
    if (style === 'missile') {
      // Missiles.render submits one streak per slot. A new client snapshot
      // clears lx/lz, but retains px/pz for interpolation. Reuse those same
      // endpoints and reject jumps on slot recycling. Never write weapon state.
      const m = this.launcher?.['list']?.[this.index++];
      if (m && m.lx === undefined) {
        x0 = m.px;
        z0 = m.pz;
        if (x0 === x1 && z0 === z1 && (x1 - this.originX) ** 2 + (z1 - this.originZ) ** 2 < 1.44) {
          x0 = this.originX;
          z0 = this.originZ;
        }
      }
      const d2 = (x1 - x0) ** 2 + (z1 - z0) ** 2;
      if (d2 > 9) return; // snapshot slot reused for a different missile
      const noise = this.noise;
      const rich = noise && !noise.calm && noise.pressure < 0.55 && this.rocketFloats < this.rockets.length;
      const a = 1 - 0.42 * (noise?.pressure ?? 0);
      if (d2 < 0.000001) return;
      if (rich && d2 > 0.0001) {
        const i = this.rocketFloats;
        this.rocketFloats += 4;
        this.ignition[i / 4] = Number((x1 - this.originX) ** 2 + (z1 - this.originZ) ** 2 < 2.56);
        const dist = Math.sqrt(d2);
        this.rockets[i] = x1;
        this.rockets[i + 1] = z1;
        this.rockets[i + 2] = (x1 - x0) / dist;
        this.rockets[i + 3] = (z1 - z0) / dist;
        trails.seg(x0, y, z0, x1, y, z1, 0.42 * a, 0.45 * a, 0xff4810, 0.38, TrailStyle.Glow);
      }
      trails.seg(x0, y, z0, x1, y, z1, 0.15 * a, 0.18 * a, 0xffcb42, rich ? 0.18 : 0.25, TrailStyle.Glow);
      return;
    }
    trails.ribbon(x0, z0, x1, z1, y, width, color, life * 1.3, TrailStyle.Glow);
  }

  render(dt: number): void {
    this.rocketFloats = 0;
    trails.render(dt);
  }

  clear(): void {
    this.rocketFloats = 0;
    trails.clear();
  }
}

export const streaks = new Streaks();

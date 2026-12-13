import type * as THREE from 'three';
import { noiseFor, type NoiseGovernor } from '../render/noiseGovernor';
import { trails, TrailStyle } from './trails';

/**
 * Motion streaks behind fast things (discs, missiles, bounce drones, charge
 * shots). Weapons add a piece from where a thing was drawn last frame to
 * where it is now; the pieces are glowing ribbon segments (src/game/trails.ts)
 * that join up into a trail and taper away. Cosmetic and local: weapons and
 * bullets add them from render(), so every machine draws its own from synced
 * positions.
 */
class Streaks {
  private noise?: NoiseGovernor;
  /** Current missile positions and unit headings, read by the flat wake pool
   * after Weapon.draw. No per-shot lookup, packet or persistent references. */
  readonly rockets = new Float32Array(24 * 4);
  rocketFloats = 0;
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
  add(x0: number, z0: number, x1: number, z1: number, y: number, width: number, color: THREE.ColorRepresentation, life = 0.18): void {
    if (!trails.enabled) return;
    // The missile renderer supplies the same narrow 220 ms streak on both peers.
    // Keep the warm core slim. The wider, cooler exhaust follows actual turns.
    if (life === 0.22 && width === 0.16 && y === 1) {
      const d2 = (x1 - x0) ** 2 + (z1 - z0) ** 2;
      if (d2 > 9) return; // snapshot slot reused for a different missile
      const noise = this.noise;
      const rich = noise && !noise.calm && noise.pressure < 0.55 && this.rocketFloats < this.rockets.length;
      const a = noise?.alpha(x1, z1) ?? 1;
      if (a < 0.26) return;
      if (rich && d2 > 0.0001) {
        const i = this.rocketFloats;
        this.rocketFloats += 4;
        const dist = Math.sqrt(d2);
        this.rockets[i] = x1;
        this.rockets[i + 1] = z1;
        this.rockets[i + 2] = (x1 - x0) / dist;
        this.rockets[i + 3] = (z1 - z0) / dist;
        trails.ribbon(x0, z0, x1, z1, y, 0.32 * a, 0xff5f12, 0.38, TrailStyle.Glow);
      }
      trails.ribbon(x0, z0, x1, z1, y, 0.15 * a, 0xffdb62, rich ? 0.18 : 0.25, TrailStyle.Glow);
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

import { bossLike } from '../bossRules';
import type { Enemy } from '../enemies';
import type { Hero } from '../hero';

/** Short movement catches never interrupt a wind-up or prolong a stronger slow. */
export function catchFoe(e: Enemy, amount: number, seconds: number): void {
  if (e.hp <= 0 || bossLike(e) || e.elite || e.def.behavior === 'reaper' || e.pvpOwner >= 0) return;
  if (e.slowT > 0 && e.slowAmt > amount) return;
  e.slowT = amount === e.slowAmt ? Math.max(e.slowT, seconds) : seconds;
  e.slowAmt = amount;
}

/** Shared by host-simulated hits. The client's existing enemy snapshot carries
 * displacement/freeze, and the same contact cues play on the effects bus. */
export function rankHit(h: Hero, e: Enemy, source: string, dx: number, dz: number): void {
  if (e.hp <= 0 || e.shield > 0 || bossLike(e) || e.def.behavior === 'reaper' || e.pvpOwner >= 0) return;
  if (source === 'buster') {
    const gun = h.weapons[0];
    // Leave a movement window between shots even at the stock 12.4 Hz cap.
    if (gun?.def.id === source && gun.p.stagger && e.radius < 0.75) catchFoe(e, 1, 0.055);
    return;
  }
  if (source !== h.special.id) return;
  const p = h.specialP;
  const x = e.x - h.player.x, z = e.z - h.player.z;
  const distance = Math.hypot(x, z) || 1;
  const near = distance <= 5;
  const collapse = source === 'blackhole' && !!(dx || dz);
  if (p.mark && e.exposeT < 0.8) {
    e.exposeT = 0.8;
    h.ctx.fx.ring(e.x, e.z, 1.8, 0.3, '#ffcd75', 0.18);
  }
  if (p.snare && (source === 'blizzard' || source === 'blackhole' || !near))
    catchFoe(e, 0.38, source === 'blizzard' ? p.freeze + 0.65 : 0.55);
  if (p.stagger || (p.pin && near && (source !== 'blackhole' || collapse))) catchFoe(e, 1, 0.19);
  if (collapse && p.ice) e.frozen = Math.max(e.frozen, 0.45);
  const kick = (p.ram && near) || (p.kick && (source !== 'blackhole' || collapse));
  const spin = p.spin && !collapse;
  if (kick || spin) {
    const strength = (1 - e.def.knockbackResist) * (kick ? 7 : 3);
    e.kx += strength * (spin ? -z / distance : dx || dz ? dx : x / distance);
    e.kz += strength * (spin ? x / distance : dx || dz ? dz : z / distance);
  }
}

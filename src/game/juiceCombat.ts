// Feedback shares the existing effects records and the enemy squash snapshot.
import type { Game } from './game';
import type { Enemy } from './enemies';
import type { Hero } from './hero';
import type { DamageOpts } from './weapons';
import type { BurstOptions } from './particles';
import { combatJuiceTuning } from '../data/juice';
import { damage } from './systems/combat';
import { stealthHidden } from './systems/stealth';
import { settings } from './settings';

/** A transient colour for the material contact star. Nested Mod/status hits restore their caller. */
export function damageWithFeedback(this: Game, e: Enemy, base: number, o: DamageOpts, by: Hero): number {
  const previousBase = this.incomingBase;
  this.incomingBase = base;
  const previous = this.vfx.contact;
  const previousContact = this.vfx.contactPending;
  this.vfx.contact = o.loud ? o : undefined;
  this.vfx.contactPending = false;
  try {
    const dealt = damage.call(this, e, base, o, by);
    if (dealt > 0 && e.alive && e.hp > 0 && e.pvpOwner < 0) {
      // Beams hit before the enemy timer tick, pooled rounds after it.
      // Night Raid reads this latch after the timer tick. A late shot must
      // still be visible to the next patrol scan, including between updates.
      e.flash = this.juice.enemyStep === this.stepN && !stealthHidden(e) ? 1 / 60 : 1.5 / 60;
      if (!e.roarT && !e.frozen && e.state !== 'windup') {
        const weight = e.def.knockbackResist;
        const duration = combatJuiceTuning.lightFlinch * (1 - weight) + combatJuiceTuning.heavyFlinch * weight;
        const depth = (0.10 + 0.10 * Math.min(1, dealt / Math.max(1, e.maxHp * 0.32))) * (1 - 0.55 * weight);
        // Compensate for damping in the enemy spring. At 60 Hz the first
        // neutral crossing ranges from about 2.4 to 3.6 steps.
        e.sq = -depth;
        e.sqV = 1.28 * depth / duration;
      }
    }
    return dealt;
  } finally {
    this.incomingBase = previousBase;
    this.vfx.contact = previous;
    this.vfx.contactPending = previousContact;
  }
}

const escapeDust: BurstOptions = {
  count: 7, color: '#73eff7', color2: '#94b0c2', speed: [1.8, 3.2],
  size: [0.09, 0.17], life: [0.22, 0.42], up: 1.4, drag: 2, shape: 'chip',
};

export function escapeBeat(g: Game, h: Hero): void {
  const p = h.player;
  if (p.hp <= 0 || p.hp > p.maxHp * combatJuiceTuning.criticalLife) return;
  g.vfx.burst(p.x, 0.18, p.z, escapeDust);
  g.vfx.ring(p.x, p.z, 0.9, 3.8, '#73eff7', 0.42);
}

/** Resolve the affected hero on the authority. Replay receives just the resulting shake and ring. */
export function hurtBeat(g: Game, x: number, z: number, amount: number): void {
  for (const h of g.heroes) {
    const p = h.player;
    if (p.x !== x || p.z !== z || h.left) continue;
    const fraction = Math.min(1, amount / p.maxHp);
    if (fraction < combatJuiceTuning.heavyHurtFraction) return;
    g.vfx.ring(x, z, 0.9, 2.8 + 4 * fraction, '#ef7d57', 0.24);
    g.vfx.shake(x, z, 0.12 + fraction * 0.38);
    if (!g.online && !g.race && !g.pvp && settings.slowMo !== false && !settings.reduceFlash && !settings.reduceScreenEffects) g.juice.freeze(Math.min(0.105, 0.05 + fraction * 0.15));
    return;
  }
}

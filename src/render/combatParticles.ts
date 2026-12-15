import * as THREE from 'three';
import { Particles, type BurstOptions } from '../game/particles';
import { debrisTuning } from '../game/debris';
import { fxFor, type RingStyle } from '../game/fx';
import { noiseFor } from './noiseGovernor';
import { renderQuality } from './quality';

// The particle system exposes these presentation knobs independently of the
// pooled debris capacity. Give pieces time for one bounce before sinking.
Object.assign(debrisTuning, { life: 0.38, lifeRand: 0.24, sink: 0.23 });

// A zero-particle template travels through Vfx.burst's existing extras codec.
export const chargeKillFrame: BurstOptions & { chargeKill: true } = {
  count: 0, speed: [0, 0], size: [0, 0], life: [0, 0], color: '#ffffff', chargeKill: true,
};

export function ringCue(size: number, grow: number, color: string, life: number, style: RingStyle): BurstOptions {
  const cue: BurstOptions & { ringStyle: RingStyle } = {
    count: 0, speed: [0, 0], size: [size, grow], life: [life, life], color, ringStyle: style,
  };
  return cue;
}

/** Both live and replayed VFX enter here. Never edit the shared burst template. */
export class CombatParticles extends Particles {
  constructor(private readonly stage: THREE.Scene) { super(stage); noiseFor(stage).arena = true; }

  override burst(x: number, y: number, z: number, o: BurstOptions, rand = Math.random) {
    if ('ringStyle' in o && (o.ringStyle === 'friendly' || o.ringStyle === 'danger' || o.ringStyle === 'countdown')) {
      fxFor(this.stage)?.ring(x, z, o.size[0], o.size[1], o.color, o.life[0], o.ringStyle);
      return;
    }
    if ('chargeKill' in o || (o.count === 60 && o.speed[1] === 20 && o.gravity === 8 && o.up === 10)) {
      fxFor(this.stage)?.impact.comic();
      if (!o.count) return;
    }
    // deathFx follows the casing with extra bolts, goo or crystal cubes.
    // Keep the scar and ring events and the casing's single coloured hit.
    if ((o.gravity === 22 && o.drag === 1 &&
         ((o.up === 8 && o.speed[1] === 7) || (o.up === 7 && o.speed[1] === 6))) ||
        (o.gravity === 24 && o.drag === 1 && o.up === 10 && o.speed[1] === 5) ||
        (o.gravity === 16 && o.up === 6 && o.count === 14 && o.speed[1] === 9)) return;
    // killEnemy's body-coloured casing burst (also sent for enemies with
    // no corpse). Avoid paying for a fan of GPU copies plus a debris pile.
    if (o.debris && !o.smoke && o.gravity === 18 && o.up === 5 && o.speed[1] === 9) {
      const fx = fxFor(this.stage);
      if (fx) {
        fx.impact.add('kill', x, y, z, o.count >= 40 ? 1.3 : .83, o.color, .24);
        if (renderQuality.worldEffects && o.count >= 12) this.decals.scorch(x, z, .47, rand);
        return;
      }
    }
    super.burst(x, y, z, o, rand);
  }
}

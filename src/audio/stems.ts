import { degreeMidi, type Patch, type Style } from './music/composition';
import type { MusicSynth } from './music/synth';
import { FUSIONS } from '../data/fusions';

export const stemTuning = { slots: 8, gain: 0.032, maxLevel: 10 };
export interface StemWeapon { readonly def: { readonly id: string }; readonly level: number; readonly evolved: boolean; readonly gain?: number; readonly pan?: number }
interface Instrument { patch: Patch; steps: readonly number[]; degrees: readonly number[]; octave: number; length: number; cutoff: number; pan: number; sweep?: boolean }
/** Each weapon has its own rhythm/register, including the two click slots. */
const BASE_STEMS: Readonly<Record<string, Instrument>> = {
  crosswind: { patch: 'pluck', steps: [0, 3, 8, 11], degrees: [0, 7, 4, 2], octave: 24, length: 1.1, cutoff: 6600, pan: -0.28 },
  tesla: { patch: 'square', steps: [2, 5, 10, 13], degrees: [2, 4, 7, 4], octave: 12, length: 0.35, cutoff: 3300, pan: 0.26 },
  swarm: { patch: 'sawtooth', steps: [0, 1, 2, 8, 9, 10], degrees: [0, 2, 4, 7], octave: 0, length: 0.5, cutoff: 2100, pan: -0.18, sweep: true },
  prism: { patch: 'bell', steps: [1, 6, 9, 14], degrees: [7, 2, 4, 0], octave: 24, length: 1.7, cutoff: 7500, pan: 0.36 },
  whip: { patch: 'wide', steps: [0, 6, 8, 14], degrees: [0, 4, 2, 7], octave: 12, length: 1.2, cutoff: 3800, pan: -0.24, sweep: true },
  sentry: { patch: 'triangle', steps: [0, 4, 7, 10, 12], degrees: [0, 0, 4, 2], octave: 12, length: 0.45, cutoff: 2400, pan: 0.18 },
  buster: { patch: 'triangle', steps: [0, 6, 10, 14], degrees: [0, 2, 4, 2], octave: 12, length: 0.8, cutoff: 5200, pan: -0.12 },
  charge: { patch: 'bell', steps: [4, 12], degrees: [4, 7], octave: 12, length: 2.8, cutoff: 4200, pan: 0.15 },
  drones: { patch: 'triangle', steps: [0, 2, 4, 6, 8, 10, 12, 14], degrees: [0, 2, 4, 7], octave: 24, length: 0.8, cutoff: 7000, pan: -0.3 },
  aura: { patch: 'sine', steps: [0, 8], degrees: [2, 4], octave: 12, length: 6, cutoff: 2200, pan: 0.22 },
  lightning: { patch: 'square', steps: [1, 4, 7, 10, 13, 15], degrees: [7, 4, 2, 4], octave: 24, length: 0.28, cutoff: 4800, pan: 0.32 },
  discs: { patch: 'pluck', steps: [2, 6, 10, 14], degrees: [4, 2, 0, 2], octave: 24, length: 1.4, cutoff: 8000, pan: -0.35 },
  missiles: { patch: 'sawtooth', steps: [0, 7, 12], degrees: [0, 4, 7], octave: 12, length: 1.5, cutoff: 1500, pan: 0.2, sweep: true },
  mines: { patch: 'triangle', steps: [3, 11], degrees: [0, 4], octave: 0, length: 0.65, cutoff: 800, pan: -0.2 },
  nova: { patch: 'bell', steps: [2, 10], degrees: [7, 4], octave: 24, length: 3, cutoff: 6000, pan: 0.38 },
  fire: { patch: 'sawtooth', steps: [0, 3, 6, 8, 11, 14], degrees: [0, 0, 4, 2], octave: -12, length: 1.2, cutoff: 900, pan: 0 },
  scatter: { patch: 'square', steps: [4, 12], degrees: [0, 4], octave: 12, length: 0.5, cutoff: 1800, pan: -0.2 },
  laser: { patch: 'wide', steps: [0, 8], degrees: [4, 2], octave: 12, length: 6, cutoff: 4200, pan: 0.25, sweep: true },
  orb: { patch: 'bell', steps: [1, 5, 9, 13], degrees: [0, 4, 2, 7], octave: 12, length: 2, cutoff: 3200, pan: -0.25 },
  grenade: { patch: 'square', steps: [6, 14], degrees: [4, 0], octave: 0, length: 1, cutoff: 1100, pan: 0.12 },
  well: { patch: 'wide', steps: [0], degrees: [0, 2], octave: 0, length: 12, cutoff: 900, pan: -0.18, sweep: true },
  shield: { patch: 'bell', steps: [4, 10], degrees: [2, 4], octave: 12, length: 2, cutoff: 2400, pan: 0.18 },
  rail: { patch: 'pluck', steps: [3, 11], degrees: [7, 4], octave: 24, length: 0.6, cutoff: 9000, pan: -0.3 },
  orbital: { patch: 'sawtooth', steps: [0, 10], degrees: [0, 7], octave: 12, length: 2, cutoff: 1800, pan: 0.3, sweep: true },
  sweeper: { patch: 'wide', steps: [4, 12], degrees: [2, 4], octave: 12, length: 3, cutoff: 3000, pan: -0.22, sweep: true },
  pellets: { patch: 'square', steps: [2, 6, 10, 14], degrees: [0, 2, 4, 2], octave: 12, length: 0.3, cutoff: 2000, pan: 0.22 },
  bouncer: { patch: 'pluck', steps: [0, 5, 8, 13], degrees: [0, 4, 7, 4], octave: 12, length: 1.3, cutoff: 5500, pan: -0.38 },
  starfall: { patch: 'bell', steps: [3, 7, 11, 15], degrees: [7, 4, 2, 0], octave: 24, length: 2, cutoff: 6500, pan: 0.35 },
  // Hero kits (heroes3 lane)
  katana: { patch: 'pluck', steps: [0, 3, 6, 12], degrees: [0, 4, 7, 4], octave: 12, length: 0.5, cutoff: 7000, pan: -0.1 },
  iaido: { patch: 'wide', steps: [8], degrees: [7], octave: 12, length: 3, cutoff: 5200, pan: 0.15, sweep: true },
  beacon: { patch: 'square', steps: [2, 6, 10, 14], degrees: [4, 4, 7, 4], octave: 24, length: 0.4, cutoff: 3600, pan: 0.2 },
  // Hero kits (heroes4 lane)
  medbeam: { patch: 'bell', steps: [0, 4, 8, 12], degrees: [0, 2, 4, 7], octave: 24, length: 0.8, cutoff: 6000, pan: -0.2 },
  revdrone: { patch: 'pluck', steps: [6, 14], degrees: [4, 7], octave: 24, length: 1, cutoff: 5000, pan: 0.25 },
  fists: { patch: 'square', steps: [0, 2, 8, 10], degrees: [0, 0, 3, 0], octave: 0, length: 0.25, cutoff: 1800, pan: -0.15 },
  grab: { patch: 'wide', steps: [12], degrees: [5], octave: 0, length: 1.5, cutoff: 2400, pan: 0.15, sweep: true },
};
/** A fused weapon plays its first part's rhythm through its second part's patch, merged rhythms, an octave up. */
function fusedStem(a: Instrument, b: Instrument): Instrument {
  const steps = [...new Set([...a.steps, ...b.steps])].sort((x, y) => x - y).slice(0, 8);
  return { ...a, patch: b.patch, steps, octave: Math.min(24, a.octave + 12), cutoff: Math.max(a.cutoff, b.cutoff), sweep: a.sweep || b.sweep };
}
export const WEAPON_STEMS: Readonly<Record<string, Instrument>> = {
  ...BASE_STEMS,
  ...Object.fromEntries(FUSIONS.filter((f) => BASE_STEMS[f.parts[0]] && BASE_STEMS[f.parts[1]]).map((f) => [f.id, fusedStem(BASE_STEMS[f.parts[0]], BASE_STEMS[f.parts[1]])])),
};
export function stemIntensity(level: number): number {
  return 0.4 + 0.6 * (Math.max(1, Math.min(stemTuning.maxLevel, Number.isFinite(level) ? level : 1)) - 1) / (stemTuning.maxLevel - 1);
}
/** Sparse ranks keep the instrument's first hit; later ranks fill its rhythm. */
export function stemHit(instrument: Instrument, step: number, intensity: number): number {
  const index = instrument.steps.indexOf(step);
  return index >= 0 && (index === 0 || index % 2 === 0 || intensity >= 0.6) ? index : -1;
}

/** Fixed slots, copied only at downbeats. Retiring songs retain their own build. */
export class WeaponStems {
  private readonly slots;
  constructor(ctx: AudioContext, out: AudioNode, nodes: AudioNode[]) {
    this.slots = Array.from({ length: stemTuning.slots }, () => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      const pan = ctx.createStereoPanner();
      gain.connect(filter).connect(pan).connect(out);
      nodes.push(gain, filter, pan);
      return { instrument: null as Instrument | null, intensity: 0, evolved: false, gain, filter, pan };
    });
  }
  /** `mul` scales every stem (the boss duel makes your stems answer louder, then pulls them back). */
  commit(weapons: readonly StemWeapon[], t: number, mul = 1): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      const w = mul > 0 ? weapons[i] : undefined;
      slot.instrument = w ? WEAPON_STEMS[w.def.id] ?? null : null;
      slot.intensity = w ? stemIntensity(w.level) : 0;
      slot.evolved = w?.evolved ?? false;
      slot.gain.gain.setTargetAtTime(slot.instrument ? mul * (w?.gain ?? 1) * stemTuning.gain * slot.intensity / Math.sqrt(Math.max(1, weapons.length / 2)) : 0, t, 0.025);
      if (slot.instrument) {
        slot.pan.pan.setValueAtTime(Math.max(-1, Math.min(1, slot.instrument.pan + (w?.pan ?? 0))), t);
        slot.filter.frequency.setValueAtTime(slot.instrument.cutoff, t);
      }
    }
  }
  play(synth: MusicSynth, style: Style, chord: number, transpose: number, step: number, t: number, d: number): void {
    for (const slot of this.slots) {
      const inst = slot.instrument;
      if (!inst) continue;
      const index = stemHit(inst, step % 16, slot.intensity);
      if (index >= 0) {
        if (inst.sweep) {
          slot.filter.frequency.setValueAtTime(inst.cutoff * 0.25, t);
          slot.filter.frequency.exponentialRampToValueAtTime(inst.cutoff, t + d * inst.length * 0.65);
        }
        synth.note(slot.gain, inst.patch, degreeMidi(style, chord + inst.degrees[index % inst.degrees.length], transpose) + inst.octave, t, d * inst.length, 0.7);
      }
      // One upper-register turnaround flourish per evolved instrument, every other bar.
      if (slot.evolved && step % 32 === 31) synth.note(slot.gain, 'bell', degreeMidi(style, chord + 7, transpose) + 24, t, d * 0.8, 0.45);
    }
  }
}

export const bandTuning = { near: 10, range: 28, slots: 8 };
export interface BandPlayer {
  readonly index: number; readonly left: boolean;
  readonly player: { readonly x: number; readonly z: number; readonly dead: boolean };
  readonly weapons: readonly StemWeapon[];
}
interface BandStem extends StemWeapon { def: { id: string }; level: number; evolved: boolean; gain: number; pan: number; owner: number }
export function bandGain(distance: number): number {
  return Math.max(0, Math.min(1, (bandTuning.range - distance) / (bandTuning.range - bandTuning.near)));
}
/** One fixed mixer per listener. At most eight layers, fair round-robin across nearby players.
 * Loadouts bigger than their slot share rotate on bar boundaries; duplicate weapons stay distinct. */
export class BandMixer {
  private readonly pool: BandStem[] = Array.from({ length: 8 }, () => ({ def: { id: '' }, level: 1, evolved: false, gain: 1, pan: 0, owner: 0 }));
  private readonly audible: BandPlayer[] = [];
  readonly weapons: BandStem[] = [];
  mix(players: readonly BandPlayer[], listener: BandPlayer, bar: number): readonly StemWeapon[] {
    const near = this.audible;
    near.length = 0;
    if (!listener.left && !listener.player.dead) near.push(listener);
    for (const p of players) {
      if (p === listener || p.left || p.player.dead || !p.weapons.length) continue;
      if (bandGain(Math.hypot(p.player.x - listener.player.x, p.player.z - listener.player.z)) > 0 && near.length < 8) near.push(p);
    }
    this.weapons.length = 0;
    const limit = Math.min(this.pool.length, bandTuning.slots);
    for (let pass = 0; pass < 8 && this.weapons.length < limit; pass++) {
      for (const p of near) {
        if (pass >= p.weapons.length || this.weapons.length >= limit) continue;
        const w = p.weapons[(Math.max(0, Math.floor(bar)) + pass) % p.weapons.length];
        if (!WEAPON_STEMS[w.def.id]) continue;
        const slot = this.pool[this.weapons.length];
        slot.def.id = w.def.id; slot.level = w.level; slot.evolved = w.evolved; slot.owner = p.index;
        slot.gain = p === listener ? 1 : bandGain(Math.hypot(p.player.x - listener.player.x, p.player.z - listener.player.z));
        slot.pan = p === listener ? 0 : Math.max(-0.75, Math.min(0.75, (p.player.x - listener.player.x) / bandTuning.range));
        this.weapons.push(slot);
      }
    }
    return this.weapons;
  }
}

import { FEATURE_CUES } from './featureSamples';
import { BIOME_BY_ID, biomeForStage } from '../data/biomes';
import { laneCuePriority } from './featureCues';
/** Pure mix policy shared by samples and synth voices. */
export const soundTuning = {
  voices: 32,
  // Reserve transient headroom when hits, death accents and blasts pile up.
  overlapStart: 10,
  overlapFull: 25,
  thumpFloor: 0.42,
  detailFloor: 0.72,
  sampleGain: 0.5,
  synthLayer: 0.42,
  crossfade: 1.6,
  stepStride: 3.2,
};
export const weaponSamples: Readonly<Record<string, string>> = {
  shoot: 'w_buster',
  buster: 'w_buster',
  scatter: 'w_scatter',
  pellets: 'w_scatter',
  zap: 'w_lightning',
  lightning: 'w_lightning',
  laser: 'w_laser',
  sweeper: 'w_laser',
  disc: 'w_disc',
  drone: 'w_drone',
  bouncer: 'w_drone',
  missile: 'w_missile',
  mine: 'w_mine',
  freeze: 'w_freeze',
  nova: 'w_nova',
  aura: 'w_nova',
  flame: 'w_flame',
  chargeFull: 'w_charge_full',
  chargeShot: 'w_charge_shot',
  orb: 'w_charge_shot',
  lob: 'w_grenade',
  vortex: 'w_vortex',
  blackhole: 'w_blackhole',
  shieldUp: 'w_shield_up',
  block: 'hit_metal',
  uplink: 'w_orbital',
  beam: 'w_orbital',
  rail: 'w_rail',
  meteor: 'w_meteor',
  storm: 'w_storm',
  swordSlash: 'sword_slash',
  swordCombo: 'sword_combo',
  swordDash: 'sword_dash',
  summon: 'summon',
  minionZap: 'minion_zap',
  // heroes4 lane: the Brawler's fists and grab (the Medic's beam is synth only).
  punchHeavy: 'finisher_hit',
  grab: 'carry_lift',
  throw: 'finisher_whoosh',
  explode: 'explode_small',
};
export const cueSamples: Readonly<Record<string, string>> = {
  ...Object.fromEntries(Object.entries(FEATURE_CUES).map(([cue, def]) => [cue, def.sample])),
  'menu:flip': 'page_turn',
  pumpkinSquish: 'pumpkin_squish', witchCackle: 'witch_cackle', ghostWail: 'ghost_wail', halloweenBats: 'bats',
  spookySting: 'spooky_sting', halloweenVoice: 'vo_halloween', pumpkingRoar: 'roar_pumpking',
  pumpkingIntro: 'boss_pumpking_intro', pumpkingPhase: 'boss_pumpking_phase', pumpkingDefeat: 'boss_pumpking_defeat',
  shoot: 'w_buster',
  hit: 'hit_flesh',
  hitMetal: 'hit_metal',
  crit: 'crit',
  die: 'enemy_die',
  eliteDie: 'elite_die',
  shieldBreak: 'shield_break',
  explode: 'explode_small',
  bomb: 'explode_big',
  chest: 'chest_open',
  lvl: 'level_up',
  evolve: 'evolve',
  fusion: 'fusion',
  dash: 'dash',
  cwind: 'charger_windup',
  boss: 'boss_roar',
  bossRoar: 'boss_roar',
  bossSlam: 'boss_slam',
  bossPhase: 'boss_phase',
  portal: 'spawn_portal',
  eshoot: 'turret',
  perfectDash: 'perfect_dash',
  parry: 'parry',
  jumpPad: 'jump_pad',
  coverBreak: 'cover_break',
  goldenLaugh: 'golden_laugh',
  burrow: 'burrow',
  mirrorCopy: 'mirror_copy',
  swarmScreech: 'swarm_screech',
  petLevel: 'pet_level',
  teamCharge: 'team_charge',
  highFive: 'high_five',
  swordSlash: 'sword_slash',
  swordCombo: 'sword_combo',
  swordDash: 'sword_dash',
  summon: 'summon',
  minionZap: 'minion_zap',
  // heroes4 lane: Field Hospital, Wrecking Ball, the revive drone's pickup.
  fieldHospital: 'team_charge',
  wreckingBall: 'boss_slam',
  droneRevive: 'pet_level',
};
/**
 * 0 swarm noise .. 4 big moments, then the sound lane's bands: 6 = off-screen
 * threat telegraphs (outrank everything but the announcer, which plays at 10+),
 * 5 = hero voice, 1 = enemy family calls (just above swarm hits and deaths).
 */
export function cuePriority(name: string): number {
  if (/^(threat|cwind|bwind)/.test(name)) return 6;
  if (name.startsWith('s2:')) return laneCuePriority(name); // the sound lane's cues (featureCues.ts)
  if (name.startsWith('voice:')) return 5;
  if (name.startsWith('call:')) return 1;
  if (name.startsWith('evo:')) return 3;
  if (/^(boss|bomb|elite|chest|lvl|evolve|legendary|clear|pdie|hurt|parry|perfect)/.test(name))
    return 4;
  if (name.startsWith('w:') || /^(dash|gem|coin|gear|menu)/.test(name)) return 3;
  if (/^(die|hit|step|casing|eshoot|spawn)/.test(name)) return 0;
  return 2;
}
/** Scale only the overlapping layers of busy hits. The dry weapon attack,
 * threat cues, boss slams and one-off heavy blasts retain their full dynamics. */
export function impactGain(name: string, voices: number): number {
  const t = soundTuning;
  if (voices <= t.overlapStart) return 1;
  let floor: number;
  if (name === 'impact') floor = t.thumpFloor;
  else if (name === 'die' || (name.startsWith('die:') && name !== 'die:boss') ||
    name === 'hit' || name === 'hitMetal' || name.startsWith('hit:') || name === 'explode' || name === 'w:explode') floor = t.detailFloor;
  else return 1;
  const pressure = Math.min(1, (voices - t.overlapStart) / Math.max(1, t.overlapFull - t.overlapStart));
  return 1 - (1 - floor) * pressure;
}

/**
 * While a telegraph starts, new swarm detail (hits, deaths, small blasts and their weight layers)
 * comes in quieter, so the warning is the loudest new thing in its band. Sounds already ringing
 * are left alone: nothing pumps. `until` is in performance seconds (sfx sets it).
 */
export const threatHush = { until: 0, gain: 0.7, hold: 0.45 };
export function hushGain(name: string, now: number): number {
  if (now >= threatHush.until) return 1;
  return name === 'impact' || name === 'explode' || name === 'w:explode' || name === 'die' || name === 'hit' || name === 'hitMetal' ||
    name.startsWith('hit:') || (name.startsWith('die:') && name !== 'die:boss') ? threatHush.gain : 1;
}

export function swarmGap(enemies: number): number {
  return 0.07 + Math.min(1, Math.max(0, enemies) / 150) * 0.17;
}
export function distanceCutoff(gain: number): number {
  return 2800 + 17200 * Math.max(0, Math.min(1, gain)) ** 2;
}
/** The area id for a stage (ambience 'amb_<id>', room reverb): the stage's biome's ambience bed. */
export function biomeAudio(stage: number): string {
  return biomeForStage(stage).ambience;
}
/** Footstep surface for a biome id (from its data). */
export function groundAudio(biome: string): string {
  return BIOME_BY_ID[biome]?.footstep ?? 'grass';
}
export function comboLine(combo: number): string | null {
  return combo >= 150 ? 'unstoppable' : combo >= 100 ? 'awesome' : combo >= 50 ? 'great' : null;
}

interface Voice {
  id: string;
  priority: number;
  light: boolean;
  stop(): void;
}
/**
 * Quiet foley and tonal layers (v3r6-audio): shell casings, footsteps, the gem harp and the chord
 * sweeteners. They hold voices like anything else, but they must not count as swarm pressure, or
 * every casing would thin the hard hits (`impactGain`) that they sit under.
 */
export function lightVoice(id: string): boolean {
  return id.startsWith('step_') || id === 'synth:casing' || id === 'synth:step' || id.startsWith('synth:gem') || id.startsWith('synth:sweet:');
}
/** Lower-priority voices can be stolen; equal priorities never churn at the cap. */
export class VoiceBudget {
  private voices: Voice[] = [];
  private lightN = 0;
  constructor(readonly limit = soundTuning.voices) {}
  get count(): number {
    return this.voices.length;
  }
  /** Voices that make the swarm dense: `count` without the quiet foley and tonal layers. */
  get dense(): number {
    return this.voices.length - this.lightN;
  }
  acquire(id: string, priority: number, perSound: number, stop: () => void): (() => void) | null {
    let matching = 0;
    let weakest = -1;
    for (let i = 0; i < this.voices.length; i++) {
      const v = this.voices[i];
      if (v.id === id) matching++;
      if (v.priority < priority && (weakest < 0 || v.priority < this.voices[weakest].priority))
        weakest = i;
    }
    if (matching >= perSound) return null;
    if (this.voices.length >= this.limit) {
      if (weakest < 0) return null;
      const [old] = this.voices.splice(weakest, 1);
      if (old.light) this.lightN--;
      old.stop();
    }
    const voice = { id, priority, light: lightVoice(id), stop };
    this.voices.push(voice);
    if (voice.light) this.lightN++;
    return () => {
      const i = this.voices.indexOf(voice);
      if (i >= 0) {
        this.voices.splice(i, 1);
        if (voice.light) this.lightN--;
      }
    };
  }
}

/** Snap a requested bed re-entry to a nearby beat, never delaying it by more than 80 ms. */
export function silenceDuration(seconds: number, now: number, lastBeat: number, period: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  const duration = Math.min(0.6, seconds);
  if (!(period > 0) || !Number.isFinite(period) || lastBeat < 0 || !Number.isFinite(now)) return duration;
  const beat = lastBeat + Math.round((now + duration - lastBeat) / period) * period;
  const candidate = beat - now;
  return candidate >= 0.3 && candidate <= 0.6 && Math.abs(candidate - duration) <= 0.08 ? candidate : duration;
}

/**
 * Co-op weapon mix (eightp lane). With up to 8 heroes firing, every
 * teammate's weapon cue would play and the mix turns into noise. Your own
 * weapons (cues at your position) always play in full; teammates' weapon cues
 * ('w:' names) are thinned per cue: a minimum gap that grows with the number
 * of other heroes and with distance, a lower gain the more heroes there are,
 * the TEAMMATE WEAPONS volume, and a short duck right after your own shot.
 * Pure policy with an injected clock, so it is unit-tested (tests/eightp.test.ts).
 */
export const teamMixTuning = {
  /** A weapon cue this close to the listener counts as yours (m). */
  ownRadius: 1.4,
  /** Minimum gap between plays of one teammate cue (s) = (gap + gapPerMate x mates) x (1 + dist / gapDist). */
  gap: 0.035,
  gapPerMate: 0.018,
  gapDist: 18,
  /** Teammate weapon gain: 1 - perMate x (mates - 1), never below minGain. */
  perMate: 0.07,
  minGain: 0.5,
  /** After your own weapon fires, teammates' weapons duck to this for duckTime (s). */
  duck: 0.7,
  duckTime: 0.09,
  /** Teammate weapon cues playing at once across all cues (per 100 ms window). */
  window: 0.1,
  windowMax: 6,
};

export class TeamWeaponMix {
  /** Other heroes in the run (0 = solo: nothing is thinned). Set every frame. */
  mates = 0;
  /** TEAMMATE WEAPONS setting, 0-1. */
  volume = 0.8;
  private last = new Map<string, number>();
  private ownAt = -Infinity;
  private winStart = -Infinity;
  private winCount = 0;

  /** Gain multiplier for a weapon cue `name` heard `dist` m away at time `now` (s); 0 = skip it. */
  gain(name: string, dist: number, now: number): number {
    const T = teamMixTuning;
    if (dist < T.ownRadius) {
      this.ownAt = now;
      return 1;
    }
    if (this.mates <= 0) return 1;
    const bar = name.indexOf('|');
    const key = bar < 0 ? name : name.slice(0, bar);
    const gap = (T.gap + T.gapPerMate * this.mates) * (1 + dist / T.gapDist);
    const prev = this.last.get(key) ?? -Infinity;
    if (now - prev < gap) return 0;
    if (now - this.winStart >= T.window) {
      this.winStart = now;
      this.winCount = 0;
    }
    if (this.winCount >= T.windowMax) return 0;
    this.winCount++;
    this.last.set(key, now);
    let g = Math.max(T.minGain, 1 - T.perMate * (this.mates - 1)) * this.volume;
    if (now - this.ownAt < T.duckTime) g *= T.duck;
    return g;
  }
}

export const teamWeaponMix = new TeamWeaponMix();

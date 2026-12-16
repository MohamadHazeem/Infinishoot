/**
 * Evolution sound layers: every evolved loadout item (track evolutions, keyed
 * "<item id>.<evo id>") and every auto weapon's partner evolution
 * ("<weapon id>.evo") adds a synth layer on top of its base cue, so an evolved
 * weapon sounds different from across the arena.
 *
 * Weapons send `w:<cue>|<key>` through the effects bus (src/game/systems/sound.ts
 * `weaponCue`), so clients hear the layer exactly where they hear the base cue;
 * specials and the Bomb send `evo:<key>` next to their own cue.
 */
import type { SynthKit } from './sfx';

/** Sound characters. Each evolution picks one, plus a pitch so siblings differ. */
export type EvoChar =
  | 'fire'
  | 'shock'
  | 'frost'
  | 'blast'
  | 'prism'
  | 'mirror'
  | 'void'
  | 'heavy'
  | 'swarm'
  | 'radiant'
  | 'cluster'
  | 'thunder';

export interface EvoLayer {
  char: EvoChar;
  /** Multiplies the character's frequencies (siblings of one character stay apart). */
  pitch: number;
  /** Layer loudness, 1 = default. */
  gain?: number;
}

export const evoTuning = {
  /** Overall layer gain on top of the base cue. */
  gain: 1,
};

export const EVO_LAYERS: Readonly<Record<string, EvoLayer>> = {
  'crosswind.evo': { char: 'swarm', pitch: 1.65, gain: 0.7 },
  'tesla.evo': { char: 'thunder', pitch: 1.6, gain: 0.65 },
  'swarm.evo': { char: 'cluster', pitch: 1.6, gain: 0.65 },
  'prism.evo': { char: 'prism', pitch: 1.7, gain: 0.75 },
  'whip.sunlash': { char: 'fire', pitch: 1.4, gain: 0.8 },
  'whip.twinlash': { char: 'shock', pitch: 1.5, gain: 0.8 },
  'sentry.cryo': { char: 'frost', pitch: 1.4, gain: 0.6 },
  'sentry.ember': { char: 'fire', pitch: 1.7, gain: 0.6 },
  // Left click
  'buster.flare': { char: 'fire', pitch: 1.2 },
  'buster.volt': { char: 'shock', pitch: 1.25 },
  'scatter.dragon': { char: 'fire', pitch: 0.8, gain: 1.2 },
  'scatter.flak': { char: 'cluster', pitch: 1 },
  'laser.prism': { char: 'prism', pitch: 1 },
  'laser.scorch': { char: 'fire', pitch: 0.65 },
  'orb.storm': { char: 'shock', pitch: 0.8 },
  'orb.cryo': { char: 'frost', pitch: 0.9 },
  'rail.ion': { char: 'blast', pitch: 1.3 },
  'rail.storm': { char: 'thunder', pitch: 1.2 },
  // Right click
  'charge.star': { char: 'radiant', pitch: 0.9, gain: 1.2 },
  'charge.lance': { char: 'shock', pitch: 0.6, gain: 1.2 },
  'grenade.cluster': { char: 'cluster', pitch: 0.8 },
  'grenade.thunder': { char: 'thunder', pitch: 0.9 },
  'well.horizon': { char: 'void', pitch: 0.8 },
  'well.cryo': { char: 'frost', pitch: 0.7 },
  'shield.mirror': { char: 'mirror', pitch: 1 },
  'shield.pyre': { char: 'fire', pitch: 1 },
  'orbital.sun': { char: 'radiant', pitch: 0.7 },
  'orbital.barrage': { char: 'thunder', pitch: 0.75 },
  // Specials (Q/E)
  'bomb.cluster': { char: 'cluster', pitch: 0.6, gain: 1.3 },
  'bomb.implode': { char: 'void', pitch: 0.6, gain: 1.3 },
  'storm.supercell': { char: 'thunder', pitch: 0.6, gain: 1.3 },
  'storm.firestorm': { char: 'fire', pitch: 0.55, gain: 1.3 },
  'blizzard.iceage': { char: 'frost', pitch: 0.55, gain: 1.3 },
  'blizzard.glacier': { char: 'blast', pitch: 0.7, gain: 1.2 },
  'meteor.extinction': { char: 'fire', pitch: 0.45, gain: 1.4 },
  'meteor.comet': { char: 'frost', pitch: 1.2, gain: 1.2 },
  'blackhole.supermassive': { char: 'void', pitch: 0.45, gain: 1.4 },
  'blackhole.whitehole': { char: 'radiant', pitch: 1.2, gain: 1.3 },
  // Auto weapons (partner-item evolutions)
  'drones.evo': { char: 'heavy', pitch: 1.4, gain: 0.7 },
  'aura.evo': { char: 'thunder', pitch: 1.1, gain: 0.7 },
  'lightning.evo': { char: 'thunder', pitch: 1.4 },
  'discs.evo': { char: 'swarm', pitch: 1.3, gain: 0.8 },
  'missiles.evo': { char: 'blast', pitch: 0.9 },
  'mines.evo': { char: 'cluster', pitch: 1.3, gain: 0.8 },
  'nova.evo': { char: 'frost', pitch: 1.1 },
  'fire.evo': { char: 'radiant', pitch: 1.5, gain: 0.7 },
  'sweeper.evo': { char: 'prism', pitch: 1.25, gain: 0.8 },
  'pellets.evo': { char: 'fire', pitch: 1.5, gain: 0.8 },
  'bouncer.evo': { char: 'swarm', pitch: 0.9, gain: 0.8 },
  'starfall.evo': { char: 'prism', pitch: 0.75 },
  // Hero kits (heroes3 lane): the Ronin's katana and dash-strike, the Tinker's beacon.
  'katana.tempest': { char: 'swarm', pitch: 1.4, gain: 0.8 },
  'katana.crimson': { char: 'fire', pitch: 1.35, gain: 0.9 },
  'iaido.phantom': { char: 'mirror', pitch: 0.85 },
  'iaido.raijin': { char: 'thunder', pitch: 1.1 },
  'beacon.fortress': { char: 'shock', pitch: 0.9 },
  'beacon.medbay': { char: 'radiant', pitch: 1.3, gain: 0.8 },
  // Hero kits (heroes4 lane): the Medic's beam and drone, the Brawler's fists and grab.
  'medbeam.surge': { char: 'shock', pitch: 1.2 },
  'medbeam.lifeline': { char: 'radiant', pitch: 1.1, gain: 0.8 },
  'revdrone.guardian': { char: 'thunder', pitch: 1.3, gain: 0.8 },
  'revdrone.phoenix': { char: 'fire', pitch: 1.1 },
  'fists.thunder': { char: 'thunder', pitch: 0.9 },
  'fists.meteor': { char: 'fire', pitch: 0.8, gain: 0.9 },
  'grab.suplex': { char: 'swarm', pitch: 0.7 },
  'grab.cyclone': { char: 'mirror', pitch: 0.9, gain: 0.8 },
};

/** Fallback for evolutions added later without a layer entry: a bright sparkle. */
const DEFAULT: EvoLayer = { char: 'prism', pitch: 1.1, gain: 0.7 };

export function evoLayerOf(key: string): EvoLayer {
  return EVO_LAYERS[key] ?? DEFAULT;
}

/** Add `key`'s layer to the voice the kit is building. `scale` lowers it when riding a weapon cue. */
export function playEvoLayer(k: SynthKit, key: string, scale: number): void {
  if (playMoment(k, key, scale * evoTuning.gain)) return;
  const L = evoLayerOf(key);
  const p = L.pitch;
  const v = (L.gain ?? 1) * scale * evoTuning.gain;
  if (v <= 0) return;
  switch (L.char) {
    case 'fire':
      // Crackle: three short band-passed pops over a low roar.
      for (let i = 0; i < 3; i++) k.noise(0.03, 0.22 * v, 2600 * p, 1400 * p, 3, i * 0.035 + Math.random() * 0.015);
      k.noise(0.22, 0.2 * v, 500 * p, 1500 * p, 1);
      k.tone('sawtooth', 110 * p, 70 * p, 0.2, 0.06 * v);
      break;
    case 'shock':
      // Buzzy zap: two detuned squares diving, plus a hiss.
      k.tone('square', 2200 * p, 700 * p, 0.09, 0.05 * v);
      k.tone('square', 2330 * p, 760 * p, 0.09, 0.04 * v, 0.01);
      k.noise(0.07, 0.18 * v, 6500, 3500, 3);
      break;
    case 'frost':
      // Glassy chime: high inharmonic sines and a sparkle.
      k.tone('sine', 2637 * p, 2600 * p, 0.28, 0.06 * v);
      k.tone('sine', 3520 * p, 3480 * p, 0.2, 0.04 * v, 0.03);
      k.noise(0.15, 0.08 * v, 8000, 9000, 6, 0.02);
      break;
    case 'blast':
      // Sub thump under the report.
      k.tone('sine', 110 * p, 34, 0.26, 0.24 * v);
      k.noise(0.18, 0.22 * v, 420 * p, 90, 0.8);
      break;
    case 'prism':
      // Bright rising triad.
      [1047, 1319, 1568].forEach((f, i) => k.tone('triangle', f * p, f * p, 0.09, 0.05 * v, i * 0.03));
      break;
    case 'mirror':
      // Metallic ring (inharmonic partials).
      k.tone('square', 1400 * p, 1380 * p, 0.16, 0.04 * v);
      k.tone('triangle', 1980 * p, 1960 * p, 0.22, 0.05 * v);
      k.tone('sine', 3070 * p, 3050 * p, 0.28, 0.03 * v, 0.02);
      break;
    case 'void':
      // Down-sweep into a rumble: the pull of a singularity.
      k.tone('sine', 700 * p, 55, 0.45, 0.12 * v);
      k.noise(0.4, 0.18 * v, 300 * p, 70, 2, 0.05);
      break;
    case 'heavy':
      // Octave-down saw thud.
      k.tone('sawtooth', 160 * p, 80 * p, 0.12, 0.07 * v);
      k.tone('sine', 90 * p, 45, 0.15, 0.12 * v);
      break;
    case 'swarm':
      // Chorus of three detuned triangles: a buzzing pack.
      for (let i = 0; i < 3; i++) k.tone('triangle', (440 + i * 9) * p, (880 + i * 13) * p, 0.14, 0.035 * v, i * 0.012);
      break;
    case 'radiant':
      // Shimmering rise: two sines climbing an octave.
      k.tone('sine', 1200 * p, 2400 * p, 0.24, 0.05 * v);
      k.tone('sine', 1800 * p, 3600 * p, 0.24, 0.03 * v, 0.02);
      k.noise(0.2, 0.07 * v, 5000, 9000, 4);
      break;
    case 'cluster':
      // A ripple of small pops after the main report.
      for (let i = 0; i < 4; i++) k.noise(0.05, 0.22 * v, (900 - i * 90) * p, 200, 1.2, 0.05 + i * 0.05);
      break;
    case 'thunder':
      // Lightning crack: a sharp noise snap and a falling square.
      k.noise(0.09, 0.3 * v, 4200 * p, 700, 1.5);
      k.tone('square', 1600 * p, 200 * p, 0.12, 0.05 * v);
      k.noise(0.3, 0.12 * v, 260, 90, 1, 0.06);
      break;
  }
}

// ---------------------------------------------------------------- reward moments (lane v3r6-fever)

/**
 * FEVER BREAK and the jackpot chest reveal ride the same `evo:<key>` effects-bus name as the
 * evolution layers, so the host can place them in the world and clients hear them where they
 * happen without a new message: `evo:fever.start`, `evo:fever.release`, `evo:fever.pop0`..`pop4`
 * (chained star pops climb a pentatonic run), `evo:jackpot.<common|uncommon|rare|legendary|evo>`
 * (a rising chord that grows with the tier; legendary and evolution add the fanfare).
 */
export const momentTuning = {
  /** Loudness of the FEVER cues and the chest chords (x the evolution layer gain). */
  fever: 1,
  jackpot: 1,
};

/** C major pentatonic, two octaves (Hz): star pops and chest chords walk it. */
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
/** Chest tiers: how many chord notes rise, and whether the fanfare plays. */
const JACKPOT_TIER: Record<string, { notes: number; fanfare: boolean; gain: number }> = {
  common: { notes: 3, fanfare: false, gain: 0.8 },
  uncommon: { notes: 4, fanfare: false, gain: 0.9 },
  rare: { notes: 5, fanfare: false, gain: 1 },
  legendary: { notes: 6, fanfare: true, gain: 1.15 },
  evo: { notes: 6, fanfare: true, gain: 1.15 },
};

/** Play a reward moment if `key` names one; false for ordinary evolution keys. */
export function playMoment(k: SynthKit, key: string, scale: number): boolean {
  if (key.startsWith('fever.')) {
    playFever(k, key.slice(6), scale * momentTuning.fever);
    return true;
  }
  if (key.startsWith('jackpot.')) {
    const tier = JACKPOT_TIER[key.slice(8)] ?? JACKPOT_TIER.common;
    playJackpot(k, tier.notes, tier.fanfare, scale * momentTuning.jackpot * tier.gain);
    return true;
  }
  return false;
}

function playFever(k: SynthKit, what: string, v: number): void {
  if (v <= 0) return;
  if (what === 'start') {
    // A riser into a bright major-ninth stab: the world flips gold on the hit.
    k.noise(0.42, 0.16 * v, 900, 9000, 1.2, 0, 0.36);
    k.swell('sawtooth', 220, 440, 0.4, 0.05 * v, 0.34);
    [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((f, i) => {
      k.tone('square', f, f, 0.5, 0.05 * v, 0.4 + i * 0.012);
      k.tone('triangle', f * 2, f * 2, 0.7, 0.03 * v, 0.4 + i * 0.012);
    });
    k.tone('sine', 130.8, 65.4, 0.45, 0.22 * v, 0.4);
    k.noise(0.8, 0.18 * v, 6000, 3000, 0.7, 0.4);
    return;
  }
  if (what === 'release') {
    // The release: a deep boom, a falling sparkle and one wide chord that rings out.
    k.tone('sine', 120, 38, 0.6, 0.3 * v);
    k.noise(0.5, 0.26 * v, 1400, 120, 0.8);
    [1568, 1319, 1175, 1047, 880, 784].forEach((f, i) => k.tone('triangle', f, f, 0.16, 0.045 * v, 0.05 + i * 0.045));
    [261.63, 329.63, 392, 523.25].forEach((f) => k.swell('triangle', f, f, 1.3, 0.05 * v, 0.06, 0.1));
    return;
  }
  if (what.startsWith('pop')) {
    // A popped star: a bell on the next pentatonic step plus a coin glint.
    const n = Math.max(0, Math.min(4, Number(what.slice(3)) || 0));
    const f = PENTA[n + 3];
    k.tone('triangle', f, f, 0.22, 0.09 * v);
    k.tone('sine', f * 2, f * 2, 0.3, 0.04 * v, 0.01);
    k.tone('square', f * 1.5, f * 1.5, 0.06, 0.03 * v, 0.06);
    k.noise(0.12, 0.06 * v, 7000, 9000, 4, 0.02);
  }
}

function playJackpot(k: SynthKit, notes: number, fanfare: boolean, v: number): void {
  if (v <= 0) return;
  // Starts as the capsule pops (after the chest's own opening jingle, ~0.4 s in): a pop, then
  // the chord rises note by note as the finds roll out, then coins spill.
  const d0 = 0.38;
  k.noise(0.05, 0.2 * v, 700, 300, 1.5, d0);
  k.tone('sine', 420, 900, 0.08, 0.08 * v, d0 + 0.02);
  const step = 0.075;
  for (let i = 0; i < notes; i++) {
    const f = PENTA[[0, 2, 3, 5, 7, 8][i] ?? 8];
    k.tone('triangle', f, f, 0.28 + (i === notes - 1 ? 0.4 : 0), 0.07 * v, d0 + 0.08 + i * step);
    k.tone('square', f * 2, f * 2, 0.05, 0.02 * v, d0 + 0.08 + i * step);
  }
  for (let i = 0; i < 3; i++) k.tone('square', 1976, 1976, 0.04, 0.025 * v, d0 + 0.16 + notes * step * 0.6 + i * 0.07);
  if (!fanfare) return;
  // Fanfare: a brassy three-chord cadence (IV - V - I) and a shimmer on top.
  const at = d0 + 0.1 + notes * step;
  const chords = [[349.23, 440, 523.25], [392, 493.88, 587.33], [523.25, 659.25, 783.99]];
  chords.forEach((c, j) => {
    for (const f of c) {
      k.tone('sawtooth', f, f, j === 2 ? 0.9 : 0.16, 0.028 * v, at + j * 0.15);
      k.tone('square', f * 2, f * 2, j === 2 ? 0.7 : 0.12, 0.018 * v, at + j * 0.15);
    }
  });
  k.tone('sine', 65.4, 65.4, 0.8, 0.16 * v, at + 0.3);
  k.noise(1, 0.1 * v, 5000, 10000, 3, at + 0.3, 0.05);
}

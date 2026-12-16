import { playsRefrain } from './refrains';
import { degreeMidi, type Patch, type Style, type Section } from './composition';

export function bassLength(pattern: (number | null)[], s: number): number {
  let end = s + 1;
  while (end < 16 && pattern[end] === null) end++;
  return Math.min(5.8, end - s - 0.17);
}

export function bassMidi(midi: number): number {
  // Fold the key, never the intervals of its riff.
  return midi - 12 * Math.floor((midi - 32) / 12);
}

/** Nearest inversion in a one-octave corridor, with a high colour tone
 * voiced separately. Keeping common tones still makes the changes sing. */
export function padMidi(st: Style, chord: number, part: number, transpose: number): number {
  const note = degreeMidi(st, chord + 2 * part, transpose);
  const floor = part === 3 ? 62 : 50;
  return floor + ((((note - floor) % 12) + 12) % 12);
}

/** Counter-based microtiming. No dependency on how many render frames ran,
 * and no consumption of the stage's random stream. */
export function feel(step: number, seed: number): number {
  let x = Math.imul(step ^ seed, 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return x / 2147483648;
}

const colours: Record<string, Patch> = {
  title: 'brass',
  titleRemix: 'brass',
  meadow: 'reed',
  dunes: 'pluck',
  frost: 'tine',
  magma: 'brass',
  neon: 'pulse',
  factory: 'mallet',
  sky: 'brass',
  ruins: 'flute',
  candy: 'tine',
  boss: 'brass',
  rex: 'growl',
  queen: 'reed',
  omega: 'brass',
  architect: 'organ',
  glitch: 'square',
  halloween: 'organ',
  kraken: 'reed',
  raid: 'brass',
  gauntlet: 'pulse',
};
const answers: Record<string, Patch> = {
  titleRemix: 'flute', meadow: 'flute', dunes: 'reed', frost: 'flute',
  magma: 'pulse', neon: 'tine', factory: 'organ', sky: 'reed', candy: 'mallet',
  ruins: 'tine', halloween: 'pluck',
};

export function soloist(st: Style, section: Section, bar: number): Patch {
  if (st.name === 'shop') return playsRefrain(section, bar) ? 'pluck' : 'tine';
  if (section === 'bridge') return st.arp;
  if (playsRefrain(section, bar) && answers[st.name]) return answers[st.name];
  if ((section === 'intro' || section === 'verse') && bar % 4 >= 2) {
    // A second player completes the phrase. Rotate the answer on returns.
    return bar < 4 ? st.arp : bar % 12 < 4 ? st.lead : bar % 12 < 8 ? colours[st.name] ?? st.lead : st.arp;
  }
  return colours[st.name] ?? st.lead;
}

// Live battles have to clear the effects bed, especially after the phase
// sting. Lift the existing rhythmic accents and answering melody on the
// next downbeat. Keep the sustained pad and low end out of their way.
export const bossMixTuning = {
  drums: [1, 1.54, 1.68],
  melody: [1, 1.48, 1.58],
  bass: [0.94, 1.08, 1.12],
  hat: [0.9, 1.16, 1.25],
} as const;

export function bossLayerGain(layer: string, phase: number): number {
  const i = phase >= 3 ? 2 : phase >= 2 ? 1 : 0;
  const t = bossMixTuning;
  switch (layer) {
    case 'drums': return t.drums[i];
    case 'bass': return t.bass[i];
    case 'hat': return t.hat[i];
    case 'lead':
    case 'counter':
    case 'arp':
    case 'duel': return t.melody[i];
    default: return 1;
  }
}

// Correct the relative weight of the players, upstream of the track fader.
// The hammered and syncopated patches have short duty cycles. Bring their
// attacks forward, leaving bass, pads, stems and the release solo alone.
export const islandMixTuning: Readonly<Record<string, readonly [number, number]>> = {
  // soloist, kit
  meadow: [1.28, 1.2], dunes: [1.32, 1.2], frost: [1, 1],
  magma: [1.53, 1.31], neon: [1.56, 1.35], factory: [1.46, 1.26],
  sky: [1.44, 1.27], candy: [1.47, 1.31], ruins: [1.27, 1.17],
  halloween: [1.52, 1.32],
};

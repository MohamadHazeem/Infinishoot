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
  titleRemix: 'reed',
  meadow: 'reed',
  dunes: 'pluck',
  frost: 'bell',
  magma: 'brass',
  neon: 'square',
  factory: 'mallet',
  sky: 'brass',
  ruins: 'reed',
  candy: 'mallet',
  boss: 'brass',
  rex: 'growl',
  queen: 'reed',
  omega: 'brass',
  architect: 'organ',
  glitch: 'square',
};
export function soloist(st: Style, section: Section, bar: number): Patch {
  if (section === 'bridge') return 'mallet';
  if (section === 'verse' && bar % 8 >= 4) return st.arp;
  return colours[st.name] ?? st.lead;
}

// Live battles have to clear the effects bed, especially after the phase
// sting. Lift the existing rhythmic accents and answering melody on the
// next downbeat. Keep the sustained pad and low end out of their way.
export const bossMixTuning = {
  drums: [1.12, 1.52, 1.62],
  melody: [1.09, 1.38, 1.46],
  bass: [1, 1.13, 1.18],
  hat: [1, 1.22, 1.28],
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

import type { Section, Theme, ThemeNote } from './composition';

// B sections. The hook is the A section in themes.ts. Each answer has its own
// changes and breath marks. The numbers are sixteenth, scale degree, duration.
// The title resolves the rising call by descending back through the fifth.
const title: Theme = { chords: [3, 0, 1, 4], notes: [
  [0,10,5], [6,9,2], [8,7,4], [14,5,2],
  [16,4,2], [18,4,1], [19,5,1], [20,7,7], [30,4,2],
  [32,5,5], [38,7,2], [40,8,5], [46,7,2],
  [48,6,3], [51,5,1], [52,4,7], [60,1,2], [62,2,2],
] };

export const refrains: Readonly<Record<string, Theme | undefined>> = {
  // The original jukebox cut keeps the hero changes throughout.
  titleRemix: title,
  // Pocket Change B. A long plucked answer falls through the tonic, then
  // a clipped echo leaves the last beat clear for the tine to return.
  shop: { chords: [3, 2, 1, 4], notes: [
    [0,10,5], [6,9,2], [8,7,3], [13,5,2],
    [16,6,3], [19,7,1], [20,9,4], [26,6,2], [29,4,2],
    [32,8,5], [38,7,2], [40,5,3], [45,3,2],
    [48,4,2], [51,6,1], [52,8,3], [56,4,4],
  ] },
  // The pickup is now a falling third. The last G hangs over the turnaround.
  meadow: { chords: [3, 0, 1, 4], notes: [
    [0,10,5], [6,9,1], [7,7,5], [14,5,2],
    [16,4,3], [19,2,1], [20,4,3], [23,7,6],
    [32,8,3], [35,7,1], [36,5,3], [39,3,5], [46,5,2],
    [48,6,3], [51,5,1], [52,4,7], [62,1,2],
  ] },
  // Hold the flat second while the bass steps beneath it.
  dunes: { chords: [3, 6, 1, 0], notes: [
    [0,5,6], [7,6,1], [8,7,5], [14,5,2],
    [16,6,4], [22,7,1], [23,8,6], [30,6,2],
    [32,8,4], [36,5,3], [39,3,5], [45,2,1], [46,1,2],
    [48,2,3], [51,1,1], [52,0,9],
  ] },
  // The raised fourth returns twice, suspended above a much slower pulse.
  frost: { chords: [1, 2, 5, 0], notes: [
    [0,8,9], [10,5,2], [12,3,4],
    [16,4,6], [23,6,2], [26,9,6],
    [32,7,7], [40,5,4], [44,3,4],
    [48,4,9], [58,2,2], [60,0,4],
  ] },
  // Invert the octave hammer into a long cry and short, low answers.
  magma: { chords: [3, 0, 6, 4], notes: [
    [0,7,7], [8,5,2], [11,5,2], [14,3,2],
    [16,4,7], [24,2,2], [27,2,2], [30,0,2],
    [32,6,3], [35,8,3], [38,10,5], [44,8,3],
    [48,6,3], [51,5,1], [52,4,7], [62,1,2],
  ] },
  // Leave the kick exposed. Two short pickups answer each other across the bar.
  neon: { chords: [3, 5, 2, 6], notes: [
    [2,5,1], [3,7,1], [4,10,5], [11,7,2], [14,5,2],
    [18,7,1], [19,9,1], [20,7,5], [27,5,2],
    [32,4,3], [38,6,1], [39,7,1], [40,9,5], [46,6,2],
    [50,8,1], [51,6,1], [52,3,3], [58,1,4],
  ] },
  // A spring uncoils through the octave. The second half winds it back.
  factory: { chords: [6, 3, 0, 4], notes: [
    [0,3,2], [4,6,1], [6,8,1], [8,10,4], [14,8,1],
    [16,7,2], [20,5,1], [22,3,1], [24,7,5],
    [32,2,2], [36,4,1], [38,7,1], [40,9,2], [44,7,2],
    [48,8,2], [52,6,1], [54,4,1], [56,1,3], [62,4,1],
  ] },
  sky: { chords: [0, 6, 3, 0], notes: [
    [0,4,3], [3,5,1], [4,7,4], [8,9,7],
    [16,8,7], [24,6,3], [27,5,1], [28,3,4],
    [32,5,3], [35,6,1], [36,7,4], [40,10,6], [46,9,2],
    [48,7,11], [60,4,4],
  ] },
  candy: { chords: [5, 1, 4, 0], notes: [
    [0,9,2], [3,7,1], [6,5,2], [10,7,2], [13,9,1],
    [16,8,2], [19,5,1], [22,3,2], [26,5,4],
    [32,4,2], [35,6,1], [38,8,2], [42,6,2], [45,4,1],
    [48,7,3], [54,4,2], [58,2,5],
  ] },
  ruins: { chords: [6, 3, 4, 0], notes: [
    [0,6,6], [7,8,8], [16,7,6], [23,5,7],
    [32,4,5], [39,1,5], [45,3,3], [48,2,5], [55,0,9],
  ] },
  halloween: { chords: [3, 1, 4, 0], notes: [
    [0,3,3], [3,4,1], [4,5,5], [12,7,3],
    [16,8,3], [19,7,1], [20,5,6], [28,3,3],
    [32,4,3], [35,5,1], [36,6,5], [44,8,4],
    [48,7,5], [54,4,2], [56,0,7],
  ] },
};

// Three 48-bar movements after the four-bar statement. The second opens in
// breakdown, the last reprises A before a longer climb. Even the fastest
// island (140 BPM) takes over four minutes to return to the first movement.
const form: readonly Section[] = [
  'verse', 'chorus', 'verse', 'chorus', 'bridge', 'verse', 'turnaround', 'chorus', 'bridge', 'final', 'final', 'turnaround',
  'bridge', 'verse', 'verse', 'chorus', 'turnaround', 'chorus', 'verse', 'bridge', 'turnaround', 'final', 'verse', 'chorus',
  'verse', 'turnaround', 'chorus', 'bridge', 'verse', 'chorus', 'verse', 'turnaround', 'verse', 'final', 'final', 'chorus',
];

export function islandSection(bar: number): Section {
  return bar < 4 ? 'intro' : form[(Math.floor(bar / 4) - 1) % form.length];
}

// An extended final trades B back to A at the same lifted pitch.
export function playsRefrain(section: Section, bar: number): boolean {
  return section === 'chorus' || (section === 'final' && islandSection(bar - 4) !== 'final');
}

// Replace just the last two beats, never the opening cell. Choose a different
// pair of half/whole cadences on each four-bar return. Negative values are
// lower neighbours of the root. Rests keep the line clear of the drum fill.
const endings: readonly (readonly ThemeNote[])[] = [
  [], [[0,4,5], [6,2,2]], [[0,2,3], [3,1,1], [4,0,3]],
  [[0,0,6]], [[0,4,2], [3,2,3]], [[0,2,2], [2,4,5]],
  [[0,0,3], [4,-1,1], [5,0,2]],
];
const tails = endings.map(notes => {
  const at: (ThemeNote | null)[] = Array(8).fill(null);
  for (const n of notes) at[n[0]] = n;
  return at;
});

export function cadence(bar: number): readonly (ThemeNote | null)[] | undefined {
  if (bar < 12 || !(bar & 1)) return;
  const visit = Math.floor(bar / 4) - 2;
  const index = bar % 4 === 1 ? Math.floor(visit / 7) % 7 : visit % 7;
  return index ? tails[index] : undefined;
}


// Two-bar variations for the second pass through each boss tune. Keep the
// outgoing harmony and bar grid, including DJ and Maestro's attack clocks.
// Steps 32..63 answer the opening pair of bars. No new simultaneous part.
function reply(...notes: ThemeNote[]): readonly (ThemeNote | null)[] {
  const at: (ThemeNote | null)[] = Array(64).fill(null);
  for (const n of notes) at[n[0]] = n;
  return at;
}
export const bossReplies: Readonly<Record<string, ReturnType<typeof reply> | undefined>> = {
  // King bounces up through the chord, then lands a beat early.
  boss: reply([32,3,2], [35,5,1], [36,7,2], [40,10,3], [43,7,1], [44,5,3],
    [48,4,2], [51,2,1], [52,0,2], [55,7,7]),
  rex: reply([32,9,5], [38,7,1], [40,5,3], [44,5,1], [46,7,1],
    [48,8,5], [54,6,1], [56,4,3], [60,3,1], [62,4,2]),
  queen: reply([32,9,3], [35,8,1], [36,7,2], [38,6,1], [39,7,1], [40,5,6],
    [48,4,4], [52,6,2], [54,7,1], [55,6,1], [56,8,5], [62,6,2]),
  // Mirror the hero rhythm between Omega and the Architect.
  omega: reply([32,4,2], [34,4,1], [35,5,1], [36,7,4], [40,9,6], [46,7,2],
    [48,6,2], [50,6,1], [51,7,1], [52,8,4], [56,6,7]),
  architect: reply([32,10,2], [34,10,1], [35,9,1], [36,7,4], [40,5,6], [46,3,2],
    [48,8,2], [50,8,1], [51,7,1], [52,6,4], [56,4,7]),
  glitch: reply([32,9,1], [35,9,1], [38,7,1], [39,7,1], [40,5,3], [46,7,1],
    [48,6,1], [51,6,1], [54,8,1], [55,8,1], [56,10,3], [62,8,1]),
  boxer: reply([32,0,2], [34,2,2], [36,4,3], [40,7,2], [42,9,2], [44,7,3],
    [48,8,2], [50,6,2], [52,4,3], [56,4,2], [58,6,2], [60,8,3]),
  gale: reply([32,10,3], [35,9,1], [36,7,3], [40,5,6], [46,4,2],
    [48,2,3], [51,3,1], [52,4,3], [55,7,9]),
  cake: reply([32,4,1], [34,2,2], [38,4,1], [40,6,3], [44,8,2],
    [48,9,1], [50,7,2], [54,4,1], [56,2,2], [59,4,1], [60,7,3]),
  kraken: reply([32,8,7], [39,6,1], [40,5,7],
    [48,4,6], [54,6,2], [56,8,6], [62,6,2]),
  raid: reply([32,5,2], [35,5,1], [36,7,3], [40,9,6],
    [48,8,2], [51,8,1], [52,6,3], [56,4,4], [60,1,4]),
  pumpking: reply([32,3,6], [38,4,2], [40,5,4], [44,7,4],
    [48,8,6], [54,7,2], [56,6,4], [60,4,4]),
  maestro: reply([32,8,3], [36,6,3], [40,4,3], [44,1,3],
    [48,0,3], [52,2,3], [56,4,3], [60,7,4]),
};

import { ok } from './check';
import { PeakGuard } from '../src/audio/peak.worklet.js';
import { TRACKS, makeSong } from '../src/audio/music/composition';
import { bassLength, bassMidi, feel, padMidi } from '../src/audio/music/arranger';
import { drumDuration, drumSamples, type Drum } from '../src/audio/music/drums';
import { bedChannel, impulseChannel, roomFor, roomTuning } from '../src/audio/space';
import { deathVoice, FAMILIES } from '../src/audio/families';
import { blast, contact, report } from '../src/audio/foley';
import type { SynthKit } from '../src/audio/sfx';

const themes = TRACKS.filter((t) => t.stage > 0 || t.boss);
ok(
  themes.every((t) => !!t.theme),
  'all islands and bosses carry an authored melody',
);
for (const track of themes) {
  const theme = track.theme!;
  const song = makeSong(track.style, 42, theme);
  ok(
    theme.notes.every(
      ([s, d, len], i) => s >= 0 && d >= 0 && len > 0 && s + len <= (theme.notes[i + 1]?.[0] ?? 64),
    ),
    track.id + ' melody has no overlaps',
  );
  ok(
    song.bass.length === 16 &&
      song.bass[0] === 0 &&
      song.bass.every((v, i) => v === null || (Number.isFinite(v) && bassLength(song.bass, i) > 0)),
    track.id + ' bass line spans exactly one bar',
  );
  ok(
    song.chords.every((c) =>
      [0, 1, 2, 3].every((k) => {
        const note = padMidi(track.style, c, k, 14);
        return note >= 50 && note < 74;
      }),
    ),
    track.id + ' pad voicings stay within two octaves even in the lifted final',
  );
}
ok(
  Array.from({ length: 90 }, (_, i) => bassMidi(i)).every(
    (m, i) => m >= 32 && m < 44 && (m - i) % 12 === 0,
  ),
  'bass register preserves pitch class',
);
ok(
  Array.from({ length: 512 }, (_, i) => feel(i, 42)).every(
    (f, i) => f === feel(i, 42) && Math.abs(f) <= 1,
  ),
  'microtiming is reproducible and bounded',
);

const energy = (x: Float32Array) => x.reduce((n, v) => n + v * v, 0);
for (const drum of Object.keys(drumDuration) as Drum[]) {
  const data = new Float32Array(Math.ceil(48000 * drumDuration[drum]));
  drumSamples(drum, data, 48000);
  ok(
    data[0] === 0 && data.at(-1) === 0 && energy(data) > 1 && data.every(Number.isFinite),
    drum + ' is audible and windowed',
  );
}
ok(
  roomFor('meadow', 'candy') === 'candy' &&
    roomFor('raid', 'candy') === 'raid' &&
    roomFor('peaks', 'ruins') === 'ruins',
  'shared ambiences get their island spaces and raids override',
);
for (const [id, room] of Object.entries(roomTuning)) {
  const a = new Float32Array(Math.ceil(48000 * room.seconds)),
    b = new Float32Array(a.length);
  impulseChannel(a, 48000, room, 0);
  impulseChannel(b, 48000, room, 1);
  ok(
    energy(a) > 0.8 &&
      energy(a) < 1.15 &&
      a.some((v, i) => v !== b[i]) &&
      !a.slice(0, Math.floor(48000 * room.pre)).some(Boolean),
    id + ' impulse is decorrelated with bounded energy and predelay',
  );
  const air = new Float32Array(93216);
  bedChannel(air, 12000, id, 1);
  ok(
    air[0] === 0 && air.at(-1) === 0 && energy(air) > 0.1 && air.every((x) => Math.abs(x) < 0.3),
    id + ' ambience is audible and closes at zero',
  );
}

const calls: unknown[][] = [];
const count = (...args: unknown[]) => {
  calls.push(args);
};
const kit: SynthKit = { noise: count, tone: count, swell: count, vowel: count };
const signature = (fn: () => void) => {
  calls.length = 0;
  fn();
  return JSON.stringify(calls);
};
ok(
  new Set(FAMILIES.map((f) => signature(() => deathVoice(kit, f, 1)))).size === FAMILIES.length,
  'distinct death recipes for all families',
);
ok(
  new Set(
    (['metal', 'flesh', 'stone', 'slime', 'shield'] as const).map((m) =>
      signature(() => contact(kit, m, 1, 1)),
    ),
  ).size === 5,
  'five distinct synth impact materials',
);
signature(() => blast(kit, true, 1));
ok(calls.length >= 10, 'heavy blast includes a trail of debris');
(globalThis as any).window = { addEventListener() {} };
const { weaponSamples } = await import('../src/audio/mix');
for (const cue of Object.keys(weaponSamples)) {
  signature(() => report(kit, cue, 1));
  ok(calls.length >= 3, cue + ' has a layered synth fallback');
}

for (const rate of [44100, 48000, 96000]) {
  const guard = new PeakGuard(rate);
  const l = new Float32Array(8192),
    r = new Float32Array(8192);
  // Quarter-rate, pi/4 phase. Every sample is below the ceiling, but the
  // reconstructed sine peaks at sqrt(2) times that level.
  for (let i = 0; i < l.length; i++) {
    l[i] = (i < 512 ? 0.2 : 0.8) * (i % 4 < 2 ? 1 : -1);
    r[i] = l[i] / 2;
  }
  const a = new Float32Array(l.length),
    b = new Float32Array(l.length);
  for (let j = 0; j < l.length; j += 128) {
    guard.render(...[l, r, a, b].map((x) => x.subarray(j, j + 128)));
  }
  ok(
    a.every((x, i) => x === 2 * b[i]) && a[guard.delay] === l[0],
    rate + ' stereo link and unity below threshold',
  );
  ok(
    a.slice(1024).every((x) => Math.abs(x) * Math.SQRT2 < 0.89),
    rate + ' detects inter-sample peaks across rendering quanta',
  );
}

// Peak release must follow the current signal after a sudden level change.
{
  const limiter = new PeakGuard(48000);
  const input = Float32Array.from({ length: 48000 }, (_, i) => (i < 1024 ? 10 : 1.2) * Math.sin(i));
  const output = new Float32Array(input.length);
  limiter.render(input, input, output, new Float32Array(input.length));
  ok(
    output.every((x) => Math.abs(x) < 0.89) && output.slice(-512).some((x) => Math.abs(x) > 0.75),
    'a sustained overload releases the attenuation of an earlier, much higher peak',
  );
}

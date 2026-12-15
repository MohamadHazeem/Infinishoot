import { ok } from './check';
import { TRACK_BY_ID, chordAt, makeSong } from '../src/audio/music/composition';
import { soloist } from '../src/audio/music/arranger';
import { drumDuration, drumSamples, type Drum } from '../src/audio/music/drums';
import { bedChannel, roomTuning } from '../src/audio/space';
import { releaseBar } from '../src/audio/music/pressure';

const shop = TRACK_BY_ID.shop;
const song = makeSong(shop.style, 42, shop.theme);
ok([song.theme, song.refrain].every(theme => theme && theme.chords.length === 4 &&
  theme.notes.every(([s, degree, length], i) =>
    s >= 0 && length > 0 && s + length <= (theme.notes[i + 1]?.[0] ?? 64) &&
    (s % 8 !== 0 || [0, 2, 4].includes((degree + 7 - theme.chords[s >> 4]) % 7)))),
  'both shop phrases leave rests and spell their chords on strong beats');
ok(song.themeAt?.[0]?.[1] !== song.refrainAt?.[0]?.[1] &&
  chordAt(song, 'verse', 0) !== chordAt(song, 'chorus', 4) &&
  soloist(shop.style, 'verse', 0) === 'tine' && soloist(shop.style, 'chorus', 4) === 'pluck' &&
  4 * 240 / shop.style.bpm < 10 && song.kick.filter(Boolean).length === 1 &&
  song.bass.length === 16 && song.bass[7] === 7, 'Pocket Change hands the hook to a new player within ten seconds');

for (const bpm of [108, 112, 120, 128, 132, 140]) {
  const d = 240 / bpm;
  let pickups = 0;
  for (let bar = 0; bar * d < 240; bar++) {
    const t = bar * d;
    if (releaseBar(t, d) !== -1) continue;
    pickups++;
    ok(releaseBar(t - d, d) === 0 && releaseBar(t + d, d) === 1 &&
      Math.abs(t + d - 42 * pickups) <= d / 2 + 1e-6, bpm + ' bpm pickup lands on the nearest downbeat');
  }
  ok(pickups === 5, bpm + ' bpm has five pickups, no extra break during the last climb');
}

// Goertzel power in fixed windows. Catch a bright-but-inaudible kit whose
// energy lives above 16 kHz, or a click without a drum underneath it.
function power(x: Float32Array, rate: number, hz: number, samples: number) {
  const a = 2 * Math.cos(2 * Math.PI * hz / rate);
  let v1 = 0, v2 = 0;
  for (let i = 0; i < samples; i++) {
    const next = x[i] + a * v1 - v2;
    v2 = v1;
    v1 = next;
  }
  return (v1 * v1 + v2 * v2 - a * v1 * v2) / samples ** 2;
}
for (const id of ['kick', 'snare', 'hat', 'open', 'crash'] as Drum[]) {
  const x = new Float32Array(48000 * drumDuration[id]);
  drumSamples(id, x, 48000);
  if (id === 'kick') {
    ok(power(x, 48000, 3860, 384) > 0.001 && power(x, 48000, 55, 6000) > 0.004,
      'kick has a short beater and sustained chest note');
  } else {
    let wire = 0;
    for (let f = 6000; f < 10000; f += 25) wire += power(x, 48000, f, 1920);
    ok(wire > 0.0006 && (id !== 'snare' || power(x, 48000, 201, 1920) > 0.002),
      id + ' carries audible 6–10 kHz metal over the shell');
  }
}
for (const id of Object.keys(roomTuning)) {
  const x = new Float32Array(93216), y = new Float32Array(x.length);
  bedChannel(x, 12000, id, 0);
  bedChannel(y, 12000, id, 1);
  let xy = 0, xx = 0, yy = 0;
  for (let i = 0; i < x.length; i++) {
    xy += x[i] * y[i];
    xx += x[i] ** 2;
    yy += y[i] ** 2;
  }
  ok(xx > 0.1 && xx < 90 && Math.abs(xy / Math.sqrt(xx * yy)) < 0.12,
    id + ' has independent, bounded stereo air');
}
(globalThis as any).window = { addEventListener() {} };
const { fieldLevel } = await import('../src/audio/ambienceAudio');
ok(Math.abs(20 * Math.log10(fieldLevel(false, 24) / 0.57) - 7) < 0.25 &&
  fieldLevel(false, 100) < fieldLevel(false, 40) && fieldLevel(true, 0) < 0.18,
  'field recordings gain seven dB in play and retreat during peaks and menus');

// Preserve space for the quiet layer under the normalised dry score. The
// absolute levels must also be checked against the 20-second render in the
// lane notes whenever the patch spectrum or any instrument gain changes.
const { islandMixTuning } = await import('../src/audio/music/arranger');
ok(['meadow','magma','dunes','sky','frost','neon','factory','halloween','candy','ruins'].every(id => {
  const [solo, kit] = islandMixTuning[id];
  return kit >= 1 && kit <= solo && solo <= 1.6;
}), 'every island balances its soloist and kit without multiplying the full bus');

import { ok } from './check';
import { TRACK_BY_ID, chordAt, makeSong, type TrackId } from '../src/audio/music/composition';
import { islandSection, refrains } from '../src/audio/music/refrains';

const islands = ['meadow', 'dunes', 'frost', 'magma', 'neon', 'factory', 'sky', 'candy', 'ruins', 'halloween'] as const;
const stages = [1, 2, 3, 4, 5, 6, 7, 9, 10, 2];
const hooks = new Set<string>();
for (const id of [...islands, 'titleRemix'] as const) {
  const track = TRACK_BY_ID[id];
  const song = makeSong(track.style, 42, track.theme);
  const b = refrains[id]!;
  const a = song.theme!;
  hooks.add(JSON.stringify(a.notes.filter(n => n[0] < 16)));
  ok(song.refrainAt?.filter(Boolean).length === b.notes.length &&
    b.chords.length === 4 && b.chords.some((c, i) => c !== a.chords[i]) &&
    b.notes.every(([s, degree, len], i) => s >= 0 && degree >= 0 && len > 0 &&
      s + len <= (b.notes[i + 1]?.[0] ?? 64) &&
      (s % 8 !== 0 || [0, 2, 4].includes((degree - b.chords[s >> 4] + 7) % 7))),
    id + ' refrain changes harmony, fits four bars and anchors strong beats');
}
ok(hooks.size === islands.length + 1, 'distinct first-bar hooks for every island and title');
const original = TRACK_BY_ID.title;
const jukebox = makeSong(original.style, 42, original.theme);
ok(original.theme!.chords.every((c, i) => chordAt(jukebox, 'chorus', i) === c),
  'original title keeps its hero progression in the jukebox');
ok([0, 4, 8, 20, 28, 40].map(islandSection).join() === 'intro,verse,chorus,bridge,turnaround,final',
  'first movement states A and B, breaks down, rebuilds and lifts');

// Exercise the audible scheduler with its original step timing. Only the
// WebAudio objects are doubled. Capture actual lead events and graph load.
(globalThis as any).window = { addEventListener() {} };
const { Music } = await import('../src/audio/music');
const { sfx } = await import('../src/audio/sfx');
class Param {
  value = 0;
  setValueAtTime(v: number) { this.value = v; }
  setTargetAtTime(v: number) { this.value = v; }
  linearRampToValueAtTime(v: number) { this.value = v; }
  exponentialRampToValueAtTime(v: number) { this.value = v; }
  cancelScheduledValues() {}
  cancelAndHoldAtTime() {}
}
class Node {
  gain = new Param(); frequency = new Param(); detune = new Param(); pan = new Param(); Q = new Param();
  threshold = new Param(); knee = new Param(); ratio = new Param(); attack = new Param(); release = new Param();
  connect(n: Node) { return n; }
  disconnect() {}
  start() {}
  stop() {}
}
function rig(track: TrackId, stage = 1) {
  const create = () => new Node();
  const ctx = {
    currentTime: 0, sampleRate: 8000, state: 'running',
    createGain: create, createOscillator: create, createBufferSource: create, createBiquadFilter: create,
    createStereoPanner: create, createDynamicsCompressor: create,
    createBuffer(_: number, length: number) { return { getChannelData: () => new Float32Array(length) }; },
  };
  (sfx as any).output = () => ({ ctx, node: create() });
  const m = new Music();
  const state = m as any;
  const want = { track, seed: 42, stage, intensity: 0.12, duck: false };
  const tick = () => {
    m.update(1 / 30, want);
    ctx.currentTime += 1 / 30;
  };
  return { m, state, ctx, want, tick };
}
for (const [index, id] of islands.entries()) {
  const { state, want, tick, ctx } = rig(id, stages[index]);
  let rests = 0, resting = false;
  sfx.crowd = 0;
  const phrases: string[] = [];
  tick();
  const synth = state.synth;
  const note = synth.note.bind(synth);
  synth.note = (dest: Node, patch: string, midi: number, t: number, d: number, v: number) => {
    const p = state.cur;
    if (dest === p.layers.lead) {
      const i = Math.floor(p.step / 64);
      phrases[i] = (phrases[i] ?? '') + [p.step % 64, patch, midi].join('/') + ' ';
    }
    note(dest, patch, midi, t, d, v);
  };
  while (ctx.currentTime < 240) {
    sfx.crowd = Math.floor(10 + ctx.currentTime);
    want.intensity = Math.min(1, 0.12 + sfx.crowd / 140 + ctx.currentTime / 720);
    tick();
    if (state.cur.rest && !resting) rests++;
    resting = state.cur.rest;
  }
  ok(rests === 5 && state.cur.section === 'final' && state.cur.energy > 0.99,
    id + ' plays five releases and reaches its final lift even with clipped crowd input');
  const sections = new Set<string>();
  for (let i = 1; i + 2 < phrases.length; i++) sections.add(phrases[i] + phrases[i + 1]);
  ok(sections.size === phrases.length - 3 && !synth.droppedVoices && synth.peakVoices < 48,
    id + ' four-minute take has no repeated eight-bar lead and no dropped voices (' + synth.peakVoices + ' peak)');
}

const { pressureAt, releaseAt, scoreSeconds } = await import('../src/audio/music/pressure');
for (let cycle = 0; cycle < 5; cycle++) {
  const t = 42 * cycle;
  ok(pressureAt(t, 100) < pressureAt(t + 19, 100) &&
     pressureAt(t + 19, 100) < pressureAt(t + 27, 100) &&
     !releaseAt(t + 34.99) && releaseAt(t + 35) && releaseAt(t + 41.9) &&
     pressureAt(t + 38, 300) < 0.1 && !releaseAt(t + 42),
     'cycle ' + (cycle + 1) + ' builds into the ring and drops even at maximum crowd');
}
ok(pressureAt(210, 200) < pressureAt(225, 200) && pressureAt(231, 0) === 1 &&
   pressureAt(239.9, 0) === 1, 'last ring leads directly into the boss');
ok(Math.abs(scoreSeconds(0, 1, 0.12 + 34 / 140 + 126 / 720, 34, false) - 126) < 1e-6 &&
   scoreSeconds(126, 1, 1, 180, false) === 127 && scoreSeconds(127, 1, 1, 180, true) === 127 &&
   scoreSeconds(127, 1, 0.3, 0, true) === 127, 'recover the director fraction, coast at the ceiling, freeze during menus');
{
  const { m, state, tick, want } = rig('boss');
  want.intensity = 1;
  tick();
  const advance = (frames: number, legacy: number) => {
    for (let i = 0; i < frames; i++) {
      m.setBossPhase(legacy);
      tick();
    }
  };
  m.setBossPhase(2);
  advance(50, 1);
  ok(state.cur.phase === 2 && state.cur.transpose === 2, 'P2 edge survives stale health on subsequent frames');
  m.setBossPhase(3);
  m.setDuel(true);
  advance(48, 2);
  ok(state.cur.phase === 3 && state.cur.transpose === 4 && m.duelTurn === 'boss',
    'P3 starts on the call even at bar two of the original song');
  advance(96, 2);
  ok(m.duelTurn === 'hero' && state.cur.call.some((v: number) => v >= 0),
    'hero answers a populated two-bar phrase');
  m.setBossPhase(0);
  m.setDuel(false);
  advance(49, 1);
  ok(state.cur.phase === 1, 'zero clears a completed encounter');
}

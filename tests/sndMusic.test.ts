import { ok } from './check';
import { TRACKS, TRACK_BY_ID, chordAt, degreeMidi, makeSong, type TrackId } from '../src/audio/music/composition';
import { bossReplies, islandSection, refrains } from '../src/audio/music/refrains';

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
const replies = new Set<string>();
for (const track of TRACKS.filter(t => t.boss)) {
  const notes = bossReplies[track.id]!.filter(n => n !== null);
  const theme = track.theme!;
  replies.add(JSON.stringify(notes));
  ok(notes[0][0] === 32 && notes.every(([s, deg, len], i) => len > 0 &&
    s + len <= (notes[i + 1]?.[0] ?? 64) &&
    (s % 8 !== 0 || [0, 2, 4].includes((deg - theme.chords[s >> 4] + 7) % 7))) &&
    JSON.stringify(notes) !== JSON.stringify(theme.notes.filter(n => n[0] >= 32)),
    track.id + ' answers its hook in time over the original changes');
}
ok(replies.size === TRACKS.filter(t => t.boss).length, 'every boss has a distinct second ending');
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
// Cover both the composition seed used in the original tests and the
// stage-mixed seed delivered by updateMusic for a seed-42 run.
for (const [index, id] of islands.entries()) for (const seed of [42, (42 ^ Math.imul(stages[index], 0x9e3779b1)) >>> 0]) {
  const { state, want, tick, ctx } = rig(id, stages[index]);
  want.seed = seed;
  const take = id + ' seed ' + seed;
  let rests = 0, resting = false;
  sfx.crowd = 0;
  const phrases: string[] = [];
  tick();
  const synth = state.synth;
  const note = synth.note.bind(synth);
  let attacks = 0, arpInOrder = true;
  synth.note = (dest: Node, patch: string, midi: number, t: number, d: number, v: number) => {
    const p = state.cur;
    if (dest === p.layers.arp) {
      const st = p.song.style;
      const chord = chordAt(p.song, p.section, Math.floor(p.step / 16));
      const offset = [0, 2, 4, 7][p.song.arp[attacks++ % 16]];
      arpInOrder &&= midi === degreeMidi(st, chord + offset, p.transpose) + (st.root + p.transpose >= 44 ? 12 : 24);
    }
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
  ok(attacks > 16 && arpInOrder, take + ' keeps the arpeggio in sequence across skipped attacks');
  ok(rests === 5 && state.cur.section === 'final' && state.cur.energy > 0.99,
    take + ' plays five releases and reaches its final lift even with clipped crowd input');
  const sections = new Set<string>();
  for (let i = 1; i + 2 < phrases.length; i++) sections.add(phrases[i] + phrases[i + 1]);
  ok(sections.size === phrases.length - 3 && !synth.droppedVoices && synth.peakVoices < 48,
    take + ' four-minute take has no repeated eight-bar lead and no dropped voices (' + synth.peakVoices + ' peak)');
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
  const layers = state.cur.layers;
  const openingDrums = layers.drums.gain.value;
  m.setBossPhase(2);
  advance(50, 1);
  const secondDrums = layers.drums.gain.value;
  const secondCounter = layers.counter.gain.value;
  ok(state.cur.phase === 2 && state.cur.transpose === 2, 'P2 edge survives stale health on subsequent frames');
  m.setBossPhase(3);
  m.setDuel(true);
  advance(48, 2);
  ok(state.cur.phase === 3 && state.cur.transpose === 4 && m.duelTurn === 'boss',
    'P3 starts on the call even at bar two of the original song');
  ok(openingDrums < secondDrums && secondDrums < layers.drums.gain.value &&
     secondCounter > 0 && secondCounter < layers.counter.gain.value,
    'King lifts drums and harmony on both phase edges before the voice sidechain');
  advance(96, 2);
  ok(m.duelTurn === 'hero' && state.cur.call.some((v: number) => v >= 0),
    'hero answers a populated two-bar phrase');
  m.setBossPhase(0);
  m.setDuel(false);
  advance(49, 1);
  ok(state.cur.phase === 1, 'zero clears a completed encounter');
}

ok(scoreSeconds(31, 0.5, 0.12 + 40 / 140, 40, false) === 31.5 &&
   scoreSeconds(31, 0.5, 0.12 + 40 / 140, 40, true) === 31,
   'crowd-only guest input coasts during play and pauses under a menu');
{
  const { state, tick, want } = rig('shop');
  want.intensity = 0.3;
  tick();
  want.track = 'meadow';
  for (let i = 0; i < 90; i++) tick();
  ok(state.cur.id === 'shop', 'portal fade never restarts the cleared stage');
  want.track = 'dunes';
  want.stage++;
  want.seed++;
  for (let i = 0; i < 90; i++) tick();
  ok(state.cur.id === 'dunes', 'a new stage can enter during its fade');
}
{
  const { state, tick, want, ctx } = rig('boss');
  want.intensity = 1;
  tick();
  const synth = state.synth;
  const note = synth.note.bind(synth);
  const steps: number[] = [];
  synth.note = (dest: Node, ...args: unknown[]) => {
    const p = state.cur;
    if (dest === p.layers.lead && p.step >= 96 && p.step < 128) steps.push(p.step - 64);
    note(dest, ...args);
  };
  while (ctx.currentTime < 13) tick();
  ok(steps.join() === bossReplies.boss!.filter(n => n !== null).map(n => n[0]).join(),
    'King plays the authored reply in bars seven and eight');
}

// The higher phase wins within a frame, even on entry. It must not latch
// into the next encounter when a rush changes just the seed or just the score.
{
  const { m, state, tick, want } = rig('boss');
  m.setBossPhase(3);
  m.setBossPhase(1);
  tick();
  ok(state.cur.phase === 3, 'direct entry honours a phase received before playback');
  for (const seedOnly of [true, false]) {
    if (seedOnly) want.seed++;
    else want.track = 'rex';
    for (let i = 0; i < 60; i++) tick();
    ok(state.cur.id === want.track && state.cur.seed === want.seed && state.cur.phase === 1,
      seedOnly ? 'same boss with a new seed resets' : 'new boss with the same seed resets');
    m.setBossPhase(3);
    for (let i = 0; i < 60; i++) tick();
  }
}
{
  const { m, state, tick, want, ctx } = rig('meadow');
  m.setWeapons([{ def: { id: 'drones' }, level: 10, evolved: true }]);
  m.setInstruments(31);
  m.setStyleRank(5);
  sfx.crowd = 90;
  tick();
  const synth = state.synth;
  const drum = synth.drum.bind(synth), note = synth.note.bind(synth);
  let offGrid = 0, solo = 0, reentry = 0;
  const fill: string[] = [];
  synth.drum = (dest: Node, id: string, ...args: number[]) => {
    const p = state.cur;
    if (p.rest) {
      if (p.pickup) fill.push(id + (p.step % 16));
      else offGrid++;
    }
    if (p.returning && id === 'crash' && p.step % 16 === 0) reentry++;
    drum(dest, id, ...args);
  };
  synth.note = (dest: Node, ...args: unknown[]) => {
    const p = state.cur;
    if (p.rest) {
      if (dest === p.layers.lead) solo++;
      else if (dest !== p.layers.pad) offGrid++;
    }
    note(dest, ...args);
  };
  while (ctx.currentTime < 45) {
    want.intensity = 0.12 + sfx.crowd / 140 + ctx.currentTime / 720;
    tick();
  }
  ok(!offGrid && solo > 0 && m.instruments === 31 &&
    fill.join() === 'tom8,tom11,snare12,snare13,snare14,snare15' && reentry === 1,
    'SS, evolved stems and a full band leave room for the solo, pickup and return');
  want.duck = true;
  tick();
  ok(state.cur.filter.frequency.value === 2400 && state.cur.menu.gain.value === 0.58,
    'level-up keeps the melody present');
  sfx.crowd = 0;
}
{
  const { state, tick, want, ctx } = rig('shop');
  want.intensity = 0.3;
  tick();
  const p = state.cur;
  const synth = state.synth, note = synth.note.bind(synth);
  const players = new Set<string>();
  let lowest = 127;
  synth.note = (dest: Node, patch: string, midi: number, ...args: number[]) => {
    if (dest === p.layers.lead) players.add(patch);
    if (dest === p.layers.bass) lowest = Math.min(lowest, midi);
    note(dest, patch, midi, ...args);
  };
  while (ctx.currentTime < 13) tick();
  ok(p.section === 'chorus' && players.has('tine') && players.has('pluck') && lowest >= 43 && lowest < 55,
    'shop plays A and B even when the stage clock is frozen, with no sub-octave descent');
}
{
  const { m, want, state, tick } = rig('boss');
  m.conductorBpm = 140;
  m.setBossPhase(3);
  for (let i = 0; i < 90; i++) tick();
  ok(state.cur.id === 'maestro' && state.cur.phase === 3,
    'a conductor substitution is not a new encounter on every frame');
  want.seed++;
  for (let i = 0; i < 90; i++) tick();
  ok(state.cur.phase === 1, 'a new seed resets a substituted boss too');
}
{
  const { state, tick } = rig('titleRemix');
  tick();
  const synth = state.synth;
  const live = synth.voices.filter((v: { until: number }) => v.until > 0);
  ok(live.some((v: { nodes: Node[] }) => v.nodes.some(n => n.pan.value > 0.8) &&
    v.nodes.some(n => n.detune.value > 0 && n.detune.value < 10)) &&
    live.some((v: { nodes: Node[] }) => v.nodes.some(n => n.frequency.value >= 3800)),
    'the opening brass has a quiet detuned side and a separate breath transient');
}

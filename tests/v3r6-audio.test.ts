// v3 round 6, audio lane: combat in tune with the score, impact weight, foley and the slow-motion dive.
import { ok } from './check';
import { TRACKS, TRACK_BY_ID, chordAt, degreeMidi, makeSong } from '../src/audio/music/composition';
import {
  GemHarp, HARP_GLISS, HARP_MERGED, HARP_NOTE, THREAT_BAND, chordHz, chordMidi, chordRun, chordSnap, clearRatio, glint, glissCount, glissMidi,
  harmonyTuning, harpChime, harpGliss, harpMidi, harpNote, harpStep, liveHarmony, midiHz, pentaMidi, pentatonic, playSweet, setHarmonySource,
  tonalTrim, tuneRatio, under, type Harmony, type SweetKind,
} from '../src/audio/harmony';
import { SURFACES, bigDeath, blast, casing, heavyHit, report, step, surfaceFor, weightTuning } from '../src/audio/foley';
import { deathTuning, deathWeight, weightClass } from '../src/audio/families';
import { diveTuning } from '../src/audio/master';
import { VoiceBudget, cuePriority, hushGain, impactGain, lightVoice, threatHush } from '../src/audio/mix';
import { playThreat } from '../src/audio/threats';
import type { SynthKit } from '../src/audio/sfx';

// ---------------------------------------------------------------- a kit that writes down what it is asked to play
interface Ev { kind: 'tone' | 'noise' | 'swell'; f0: number; f1: number; dur: number; vol: number; delay: number }
function recorder(): { k: SynthKit; ev: Ev[] } {
  const ev: Ev[] = [];
  const k: SynthKit = {
    tone: (_w, f0, f1, dur, vol, delay = 0) => void ev.push({ kind: 'tone', f0, f1, dur, vol, delay }),
    noise: (dur, vol, hz, hzEnd = hz, _q = 1, delay = 0) => void ev.push({ kind: 'noise', f0: hz, f1: hzEnd, dur, vol, delay }),
    swell: (_w, f0, f1, dur, vol, _a, delay = 0) => void ev.push({ kind: 'swell', f0, f1, dur, vol, delay }),
    vowel: () => {},
  };
  return { k, ev };
}

// The 45 ms pips and simultaneous mortar peaks disappeared behind weapon attacks.
{
  const { k, ev } = recorder();
  playThreat(k, 'sniper');
  ok(ev.length === 4 && ev[0].delay === 0 && ev.slice(0, 3).every((e, i) =>
    e.dur >= 0.08 && e.delay + e.dur <= ev[i + 1].delay && e.vol >= 0.1 && e.f0 < ev[i + 1].f0),
    'sniper lock keeps three distinct rising pips audible through a short transient before the held tone');
  ev.length = 0;
  let peakAt = 0;
  const swell = k.swell;
  k.swell = (...args) => { peakAt = args[5]; swell(...args); };
  playThreat(k, 'mortar');
  ok(ev.length === 2 && ev[0].kind === 'tone' && ev[0].delay === 0 && ev[1].kind === 'swell' &&
    peakAt >= 0.05 && peakAt <= 0.09 && ev[1].vol >= ev[0].vol * 0.7 && ev.every(e => e.f1 < e.f0),
    'mortar keeps its immediate falling whistle and a second audible crest after the impact');
}

const inBand = (hz: number) => hz >= THREAT_BAND[0] && hz <= THREAT_BAND[1];
const pc = (midi: number) => ((Math.round(midi) % 12) + 12) % 12;
const hzMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440);

// Every harmony the score can publish: each track's scale (tense variants included), keys across an octave, all seven chords.
const scales = new Map<string, readonly number[]>();
for (const t of TRACKS) scales.set(t.style.scale.join(), t.style.scale);
const harmonies: Harmony[] = [];
for (const scale of scales.values()) for (let key = 30; key < 42; key++) for (let chord = 0; chord < 7; chord++) harmonies.push({ key, scale, chord, bpm: 120, untilStep: 0.05 });
ok(scales.size >= 3 && harmonies.length >= 250, `covering ${scales.size} scales, ${harmonies.length} key and chord combinations`);

// ---------------------------------------------------------------- 1. harp notes
{
  let clean = true, inScale = true, rising = true, capped = true, rooted = true, glissClear = true;
  for (const h of harmonies) {
    const p = pentatonic(h.scale);
    for (let i = 0; i < p.length; i++) for (let j = 0; j < p.length; j++) if (i !== j && [1, 11].includes((((p[i] - p[j]) % 12) + 12) % 12)) clean = false;
    const allowed = new Set(p.map((s) => pc(h.key + s)));
    const first = pentaMidi(h, 0);
    const chordRoot = pc(h.key + h.scale[h.chord]);
    if (allowed.has(chordRoot) && pc(first) !== chordRoot) rooted = false;
    if (first < harmonyTuning.harpBase || first >= harmonyTuning.harpBase + 12) rooted = false;
    let prev = -Infinity;
    for (let i = 0; i < 40; i++) {
      const m = harpMidi(h, i);
      if (!allowed.has(pc(m))) inScale = false;
      if (m < harmonyTuning.harpBase || m > harmonyTuning.harpBase + harmonyTuning.harpTop) capped = false;
      if (i <= harmonyTuning.harpSpan && harpStep(i) === i) { if (pentaMidi(h, i) <= prev) rising = false; prev = pentaMidi(h, i); }
    }
    for (let turn = 0; turn < 3; turn++) {
      let last = -Infinity;
      for (let i = 0; i < glissCount(h); i++) {
        const m = glissMidi(h, i, turn);
        if (!allowed.has(pc(m)) || m <= last || inBand(midiHz(m))) glissClear = false;
        last = m;
      }
    }
  }
  ok(clean, 'the safe scale never holds two notes a semitone apart, in any scale the score uses');
  ok(inScale && capped, 'every harp note is a safe note of the live scale, inside two octaves above its base');
  ok(rising && rooted, 'a run starts on the bar\'s chord root (or the next safe note) and climbs');
  ok(glissClear, 'a glissando rises through safe notes and never enters the telegraph band');
}

// ---------------------------------------------------------------- 2. the harp's state machine
{
  const t = harmonyTuning;
  const harp = new GemHarp();
  ok(harp.pick(10) === HARP_NOTE && harp.index === 0, 'the first gem plays the first note');
  ok(harp.pick(10.1) === HARP_NOTE && harp.index === 1 && harp.pick(10.2) === HARP_NOTE && harp.index === 2, 'each gem inside the window plays the next note up');
  ok(harp.pick(10.2 + t.harpGap * 0.4) === HARP_MERGED && harp.pick(10.2 + t.harpGap * 0.8) === HARP_MERGED, 'gems closer than the gap merge');
  ok(harp.pick(10.3) === HARP_NOTE && harp.index === 5, 'and the next note climbs past the merged ones (a sweep, not a stutter)');
  ok(!harp.settle(10.3 + t.chimeWait * 0.5) && harp.settle(10.3 + t.chimeWait + 0.01) && !harp.settle(11), 'a run of four or more resolves once, after its last pickup');
  ok(harp.pick(11.2) === HARP_NOTE && harp.index === 0, 'the next gem starts a new run on the root');
  ok(!harp.settle(12), 'a single gem gets no chime');

  // A magnet vacuum: 80 gems in 1.2 s.
  const vac = new GemHarp();
  let notes = 0, sweeps = 0, sounding = 0, peak = 0;
  const ends: number[] = [];
  for (let i = 0; i < 80; i++) {
    const now = 20 + i * 0.015;
    const v = vac.pick(now);
    if (v === HARP_NOTE) { notes++; ends.push(now + t.harpDur + 0.02); }
    if (v === HARP_GLISS) sweeps++;
    sounding = ends.filter((e) => e > now).length;
    peak = Math.max(peak, sounding);
  }
  ok(sweeps >= 2 && sweeps <= 3, `a vacuum becomes glissandi, spaced out (${sweeps} in 1.2 s)`);
  ok(notes + sweeps < 30 && peak <= 4, `80 gems make ${notes} notes and ${sweeps} sweeps, never more than four notes ringing (${peak})`);
  ok(vac.index >= t.harpSpan - 2, 'after a sweep the run stays at the top of its range');
  // The harp never allocates per pickup beyond its own fixed buffer: 10,000 pickups leave it bounded.
  const long = new GemHarp();
  for (let i = 0; i < 10000; i++) long.pick(100 + i * 0.05);
  ok(harpStep(long.index) <= t.harpSpan && harpStep(long.index) >= t.harpSpan - 2 && harpMidi(harmonies[0], long.index) <= t.harpBase + t.harpTop, 'a long run rocks over its top notes instead of climbing forever');
}

// ---------------------------------------------------------------- 3. chord tones, tuned samples
{
  let triads = true, snapped = true, cleared = true, near = true, low = true;
  for (const h of harmonies) {
    const chordPcs = [0, 2, 4].map((d) => pc(h.key + h.scale[(h.chord + d) % 7]));
    for (let tone = -1; tone <= 7; tone++) if (!chordPcs.includes(pc(chordMidi(h, tone, 55)))) triads = false;
    if (chordMidi(h, 0, 60) < 60 || chordMidi(h, 0, 60) >= 72 || chordMidi(h, 3, 60) !== chordMidi(h, 0, 60) + 12) triads = false;
    for (const midi of [50, 61, 72, 96]) for (const s of [-1, 0, 1, 2]) {
      const m = chordSnap(h, midi, s);
      if (!chordPcs.includes(pc(m))) snapped = false;
      if (s === 0 && Math.abs(m - midi) > 6) snapped = false;
      if (s === 1 && !(m > chordSnap(h, midi, 0) && m - chordSnap(h, midi, 0) <= 6)) snapped = false;
    }
    for (const stepUp of [0, 1]) {
      const hz = midiHz(96) * clearRatio(h, 96, stepUp);
      if (hz <= THREAT_BAND[1] || hz > 5000 || !chordPcs.includes(pc(hzMidi(hz)))) cleared = false;
    }
    for (const native of [0, 5]) for (const open of [false, true]) {
      const r = tuneRatio(native, h, open);
      if (r < Math.pow(2, -3 / 12) - 1e-9 || r > Math.pow(2, 3 / 12) + 1e-9) near = false;
    }
    if (under(chordHz(h, 7, 55)) >= THREAT_BAND[0] || inBand(glint(chordHz(h, 3, 60)))) low = false;
  }
  ok(triads, 'chord tones are the bar\'s root, third and fifth in the octave asked for');
  ok(snapped, 'a recorded pitch snaps to the nearest chord tone, and steps through the triad');
  ok(cleared, 'the crit and the streak bell (C7 recordings) are lifted onto a chord tone above the telegraph band');
  ok(near && low, 'tuned fanfares move at most three semitones; held notes and glints stay out of the band');
}

// ---------------------------------------------------------------- 4. every tonal recipe, in every harmony
{
  const kinds: SweetKind[] = ['crit', 'streak', 'streak2', 'multi', 'parry', 'dash'];
  let outOfBand = true, inKey = true, quiet = true, quantized = true;
  let worst = '';
  for (const h of harmonies) {
    const allowed = new Set(h.scale.map((s) => pc(h.key + s)));
    const { k, ev } = recorder();
    for (let i = 0; i < 12; i++) harpNote(k, midiHz(harpMidi(h, i)), harmonyTuning.harpVol);
    harpGliss(k, h, harmonyTuning.glissVol, 0);
    harpGliss(k, h, harmonyTuning.glissVol, 2);
    harpChime(k, h, harmonyTuning.chimeVol);
    for (const kind of kinds) for (let n = 0; n < 4; n++) playSweet(k, kind, h, n, 1);
    for (const run of [[0, 1, 2, 3, 4, 5, 6], [-1, 0, 1, 2], [1, 2, 3, 2, 4]]) chordRun(k, h, 'square', run, 55, 0.1, 0.09, 0.05);
    chordRun(k, h, 'square', [0, 1, 2, 3], 67, 0.07, 0.08, 0.045);
    for (const e of ev) {
      if (inBand(e.f0) || inBand(e.f1)) { outOfBand = false; worst = `${e.f0.toFixed(0)} Hz in key ${h.key} chord ${h.chord}`; }
      if (!allowed.has(pc(hzMidi(e.f0))) || Math.abs(hzMidi(e.f0) - Math.round(hzMidi(e.f0))) > 0.01) inKey = false;
      if (e.vol > 0.1) quiet = false;
    }
    const strum: Ev[] = [];
    playSweet({ ...k, tone: (_w, f0, f1, dur, vol, delay = 0) => void strum.push({ kind: 'tone', f0, f1, dur, vol, delay }), swell: (_w, f0, f1, dur, vol, _a, delay = 0) => void strum.push({ kind: 'swell', f0, f1, dur, vol, delay }) }, 'multi', h, 0, 1);
    if (Math.min(...strum.map((e) => e.delay)) !== h.untilStep) quantized = false;
  }
  ok(outOfBand, 'no harp note, sweep, chime, sweetener or fanfare puts a partial in the telegraph band' + (worst && ': ' + worst));
  ok(inKey, 'every one of those notes is a note of the live scale, in tune');
  ok(quiet, 'tonal layers stay under the impact they ride on (no partial above 0.1)');
  ok(quantized, 'a multi-kill strum waits for the next sixteenth when it is close');
  const late: Ev[] = [];
  playSweet({ ...recorder().k, tone: (_w, f0, f1, dur, vol, delay = 0) => void late.push({ kind: 'tone', f0, f1, dur, vol, delay }), swell: (_w, f0, f1, dur, vol, _a, delay = 0) => void late.push({ kind: 'swell', f0, f1, dur, vol, delay }) }, 'multi', { ...harmonies[0], untilStep: harmonyTuning.quantize + 0.05 }, 0, 1);
  ok(Math.min(...late.map((e) => e.delay)) === 0, 'and plays at once when the sixteenth is too far to wait for');
  ok(tonalTrim(4, false) === 1 && tonalTrim(4, true) === harmonyTuning.threatDuck && Math.abs(tonalTrim(40, false) - harmonyTuning.crowdFloor) < 1e-9 &&
    tonalTrim(18, false) < 1 && tonalTrim(18, false) > tonalTrim(25, false) && tonalTrim(40, true) < tonalTrim(40, false),
    'tonal layers step back under a telegraph and thin out as the voice pool fills');
  ok(cuePriority('sweet:crit') < cuePriority('w:shoot') && cuePriority('gem') < cuePriority('threat:sniper') && cuePriority('casing') === 0 && cuePriority('step') === 0,
    'sweeteners rank under weapons, the harp under telegraphs, and foley with the swarm noise');
}

// ---------------------------------------------------------------- 5. impact weight
{
  const play = (fn: (k: SynthKit) => void) => { const r = recorder(); fn(r.k); return r.ev; };
  const lowest = (ev: Ev[]) => Math.min(...ev.filter((e) => e.kind !== 'noise').map((e) => Math.min(e.f0, e.f1)));
  const energy = (ev: Ev[], pick: (e: Ev) => boolean) => ev.filter(pick).reduce((a, e) => a + e.vol * e.vol * e.dur, 0);
  const light = play((k) => heavyHit(k, 1, 1)), mid = play((k) => heavyHit(k, 2, 1)), big = play((k) => heavyHit(k, 3, 1)), farBig = play((k) => heavyHit(k, 3, 0.4));
  const sub = (e: Ev) => e.kind === 'tone' && e.f0 < 80;
  ok(light.length >= 4 && !light.some(sub) && mid.some(sub) && big.some(sub), 'a hard hit is a smack, a body and a tail; the sub thump joins from 50 damage');
  ok(energy(big, () => true) > energy(mid, () => true) && energy(mid, () => true) > energy(light, () => true) &&
    Math.max(...big.map((e) => e.dur)) > Math.max(...light.map((e) => e.dur)), 'weight grows and lengthens with damage');
  ok(energy(farBig, (e) => e.f0 > 3000) < 0.05 * energy(big, (e) => e.f0 > 3000) + 1e-12 && energy(farBig, sub) < energy(big, sub), 'a distant hit loses its smack and half its thump');
  ok([...light, ...big].every((e) => !inBand(e.f0) || e.kind === 'noise' && e.f1 > THREAT_BAND[1]), 'hit weight keeps its tones out of the telegraph band');

  const own = play((k) => report(k, 'shoot', 1, 1)), mate = play((k) => report(k, 'shoot', 1, 0.5)), drone = play((k) => report(k, 'drone', 1, 1));
  ok(own.length === mate.length + 1 && drone.length === mate.length, 'the hero\'s own gun adds a mechanical snap; teammates\' and drones\' do not');
  ok(own.filter((e) => !mate.some((m) => m.f0 === e.f0)).every((e) => e.kind === 'noise' && e.dur < 0.02 && e.f0 > 6000), 'the snap is a short air tick: no low punch per shot (it raised the bed under the hard hits)');
  const follow = play((k) => heavyHit(k, 3, 1, false)), followBlast = play((k) => blast(k, false, 1, 1, false));
  ok(!follow.some(sub) && energy(follow, (e) => e.f0 > 3000) === 0 && !followBlast.some((e) => e.kind === 'tone' && e.f0 < 80), 'a follow-up hit or blast has no sub thump and no crack: one accent at a time');
  ok(Math.max(...mate.map((e) => e.dur)) > Math.max(...own.map((e) => e.dur)), 'a distant report is mostly tail');
  const charge = play((k) => report(k, 'chargeShot', 1, 1)), orb = play((k) => report(k, 'orb', 1, 1));
  ok(charge.length === orb.length + 3 && lowest(charge) < 40 && charge.some((e) => e.kind === 'noise' && e.f0 > 6000 && e.dur < 0.02), 'the charge shot releases with a crack, a whomp below 40 Hz and an air tail');

  const nearBlast = play((k) => blast(k, false, 1, 1)), farBlast = play((k) => blast(k, false, 1, 0.3)), bomb = play((k) => blast(k, true, 1, 1));
  ok(nearBlast.some((e) => e.kind === 'tone' && e.f0 < 80 && e.delay < 0.02) && !farBlast.some((e) => e.kind === 'tone' && e.f0 < 80), 'a blast next to you lands a thump; a distant one does not');
  ok(Math.min(...farBlast.map((e) => e.delay)) >= weightTuning.blastLag * 0.99 && Math.min(...nearBlast.map((e) => e.delay)) === 0, 'a distant blast arrives late');
  ok(Math.max(...farBlast.map((e) => e.dur)) > Math.max(...nearBlast.map((e) => e.dur)) && bomb.length > nearBlast.length && Math.max(...bomb.map((e) => e.dur)) > 1, 'far blasts rumble longer; the bomb adds a long low tail');
  const elite = play((k) => bigDeath(k, 1));
  ok(elite.length >= 7 && lowest(elite) < 30, 'an elite comes apart in layers down to a sub drop');

  ok(weightClass(0.3) === 0 && weightClass(deathTuning.light) === 1 && weightClass(0.7) === 1 && weightClass(deathTuning.heavy) === 2 && weightClass(2) === 2, 'bodies sort into light, medium and heavy');
  const pop = play((k) => deathWeight(k, 0.3, 1)), crunch = play((k) => deathWeight(k, 0.7, 1)), fall = play((k) => deathWeight(k, 1.2, 1));
  ok(pop.length < crunch.length + 1 && crunch.length < fall.length && lowest(pop) > lowest(crunch) && lowest(crunch) > lowest(fall), 'deaths deepen by weight class: a pop, a crunch and thud, a fall with debris');
  ok(Math.max(...pop.map((e) => e.dur)) < 0.08 && Math.max(...fall.map((e) => e.dur)) >= 0.26, 'a light death is over in a blink; a heavy one has a tail');
  threatHush.until = 100;
  ok(hushGain('hit:metal', 99.9) === threatHush.gain && hushGain('impact', 99.9) === threatHush.gain && hushGain('die:bug', 99.9) === threatHush.gain && hushGain('explode', 99.9) === threatHush.gain &&
    hushGain('die:boss', 99.9) === 1 && hushGain('w:shoot', 99.9) === 1 && hushGain('threat:sniper', 99.9) === 1 && hushGain('bossSlam', 99.9) === 1 && hushGain('hit', 100) === 1,
    'while a telegraph starts, new swarm detail comes in quieter; the gun, bosses and the telegraph itself do not');
  threatHush.until = 0;
  ok(impactGain('impact', 30) < impactGain('impact', 5) && impactGain('die:robot', 30) < 1 && impactGain('die:boss', 30) === 1, 'weight layers still thin out when hits pile up; bosses keep theirs');
}

// ---------------------------------------------------------------- 6. foley: surfaces, steps, casings
{
  ok(surfaceFor('meadow', 'grass', 'grass') === 'grass' && surfaceFor('dunes', 'sand', 'sand') === 'sand' && surfaceFor('peaks', 'snow', 'snow') === 'snow' &&
    surfaceFor('magma', 'metal', 'metal') === 'stone' && surfaceFor('neon', 'metal', 'metal') === 'stone' && surfaceFor('sky', 'grass', 'grass') === 'wood' &&
    surfaceFor('factory', 'metal', 'metal') === 'metal', 'each island has its own floor: grass, sand, snow, stone, wood and metal');
  ok(surfaceFor('meadow', 'metal', 'grass') === 'metal' && surfaceFor('sky', 'metal', 'grass') === 'metal' && surfaceFor(undefined, 'snow') === 'snow' && surfaceFor(undefined, 'lava') === 'grass',
    'a conveyor belt rings like metal on any island; unknown ground falls back safely');
  const sig = new Set<string>();
  let stepsOk = true, casingsOk = true;
  for (const s of SURFACES) {
    const a = recorder(), b = recorder(), c = recorder(), under2 = recorder();
    step(a.k, s, 0, 1); step(b.k, s, 1, 1); step(under2.k, s, 0, weightTuning.stepUnder);
    casing(c.k, s, 1, false);
    sig.add(a.ev.map((e) => e.kind + Math.round(e.f0 / 100)).join());
    if (a.ev.length < 2 || a.ev.some((e) => e.vol > 0.1 || e.dur > 0.12) || a.ev[0].f0 === b.ev[0].f0 && a.ev[1].f0 === b.ev[1].f0) stepsOk = false;
    if (Math.max(...under2.ev.map((e) => e.vol)) >= Math.max(...a.ev.map((e) => e.vol))) stepsOk = false;
    if (!c.ev.length || c.ev.some((e) => e.delay < 0.15 || e.vol > 0.06 || inBand(e.f0) || inBand(e.f1) || e.dur > 0.08)) casingsOk = false;
  }
  ok(sig.size === SURFACES.length && stepsOk, 'six distinct footsteps, short and quiet, left and right feet differ, quieter under a recorded step');
  ok(casingsOk, 'casings land after the shot, as a whisper, outside the telegraph band');
  const metal = recorder(), grass = recorder();
  casing(metal.k, 'metal', 1); casing(grass.k, 'grass', 1);
  ok(new Set(metal.ev.map((e) => e.delay)).size >= 3 && grass.ev.length === 1 && Math.max(...metal.ev.map((e) => e.f0)) > 4000 && grass.ev[0].f0 < 1000, 'brass rings and bounces on metal, and thuds once in grass');
}

// ---------------------------------------------------------------- 7. the wired engine, on a doubled WebAudio graph
(globalThis as any).window = { addEventListener() {} };
(globalThis as any).fetch = async () => ({ ok: false });
const { sfx, audioSettings } = await import('../src/audio/sfx');
const { samples } = await import('../src/audio/samples');
const { Music } = await import('../src/audio/music');
type Call = [string, number, number];
class Param {
  value: number;
  calls: Call[] = [];
  constructor(v = 0) { this.value = v; }
  setValueAtTime(v: number, t: number) { this.value = v; this.calls.push(['set', v, t]); }
  setTargetAtTime(v: number, t: number) { this.calls.push(['target', v, t]); }
  linearRampToValueAtTime(v: number, t: number) { this.value = v; this.calls.push(['lin', v, t]); }
  exponentialRampToValueAtTime(v: number, t: number) { this.value = v; this.calls.push(['exp', v, t]); }
  cancelScheduledValues() {}
  cancelAndHoldAtTime() {}
}
const live: Node[] = [];
class Node {
  gain = new Param(1); frequency = new Param(350); detune = new Param(); pan = new Param(); Q = new Param(1); delayTime = new Param();
  threshold = new Param(); knee = new Param(); ratio = new Param(); attack = new Param(); release = new Param();
  positionX = new Param(); positionY = new Param(); positionZ = new Param();
  buffer: unknown = null; onended: (() => void) | null = null; stopAt = Infinity; type = '';
  connect(n: Node) { return n; }
  disconnect() {}
  start() { live.push(this); }
  stop(t?: number) { this.stopAt = t ?? ctx.currentTime; }
}
const create = () => new Node();
const ctx = {
  currentTime: 5, sampleRate: 8000, state: 'running', destination: create(), listener: {},
  createGain: create, createOscillator: create, createBufferSource: create, createBiquadFilter: create, createStereoPanner: create,
  createDynamicsCompressor: create, createDelay: create, createConvolver: create, createPanner: create,
  createBuffer(_: number, length: number) { return { getChannelData: () => new Float32Array(length) }; },
};
function advance(dt: number): void {
  ctx.currentTime += dt;
  for (let i = live.length - 1; i >= 0; i--) if (live[i].stopAt <= ctx.currentTime) { live.splice(i, 1)[0].onended?.(); }
}
const engine = sfx as any;
engine.ctx = ctx;
engine.connect(ctx);
audioSettings.volume = 0.6;
const tones: { f0: number; vol: number; delay: number; at: number }[] = [];
const tone = engine.tone.bind(engine);
engine.tone = (c: unknown, wave: string, f0: number, f1: number, dur: number, vol: number, delay = 0) => { tones.push({ f0, vol, delay, at: ctx.currentTime }); tone(c, wave, f0, f1, dur, vol, delay); };
const flush = () => new Promise<void>((r) => setTimeout(r, 0));

// The game registers the music as the source; here a fixed harmony stands in: A minor-ish key 33, chord iv.
const fixed: Harmony = { key: 33, scale: [0, 2, 3, 5, 7, 8, 10], chord: 3, bpm: 120, untilStep: 0 };
setHarmonySource(() => fixed);
ok(liveHarmony().key === 33 && liveHarmony().chord === 3, 'the effects read the registered harmony');
setHarmonySource(() => null);
ok(liveHarmony().key === 33 && liveHarmony().untilStep === 0, 'with no song playing they keep the last one heard');
setHarmonySource(() => fixed);

{
  // A trail of gems: notes of the scale, rising, never more than four leases.
  tones.length = 0;
  let peak = 0;
  for (let i = 0; i < 60; i++) {
    sfx.gem();
    peak = Math.max(peak, samples.budget.count);
    advance(0.02);
    await flush();
  }
  const allowed = new Set(pentatonic(fixed.scale).map((s) => pc(fixed.key + s)));
  const bodies = tones.filter((t) => t.f0 < 1100);
  ok(tones.length > 12 && bodies.every((t) => allowed.has(pc(hzMidi(t.f0)))) && tones.every((t) => !inBand(t.f0)), 'gem pickups play safe notes of the live scale through the real engine');
  ok(peak <= 5 && tones.length < 60 * 2.5, `harp voices are capped (${peak} leases at most while 60 gems arrive in 1.2 s)`);
  const first = tones.findIndex((t) => t.delay > 0);
  ok(first > 0, 'a fast trail turns into a glissando (scheduled notes) instead of sixty chirps');
  advance(1);
  await flush();
  tones.length = 0;
  sfx.listener(0, 0, 0, 1);
  ok(tones.length === 3 && pc(hzMidi(tones[0].f0)) === pc(fixed.key + fixed.scale[fixed.chord]), 'the run resolves on a chime on the bar\'s chord root, once');
  sfx.listener(0, 0, 0, 1);
  ok(tones.length === 3, 'and only once');
  advance(2);
  await flush();
}
{
  // Sweeteners: crit bells walk up the chord and step back under a telegraph.
  tones.length = 0;
  sfx.sweeten('crit'); advance(0.12); sfx.sweeten('crit'); advance(0.12); sfx.sweeten('crit');
  const roots = tones.filter((t) => t.vol > 0.05).map((t) => t.f0);
  ok(roots.length === 3 && roots[0] < roots[1] && roots[1] < roots[2], 'chained crits ring root, third, fifth');
  advance(1); await flush();
  tones.length = 0;
  sfx.sweeten('crit');
  const open = tones[0].vol;
  advance(0.2); await flush();
  sfx.threat('sniper');
  tones.length = 0;
  sfx.sweeten('crit');
  const ducked = tones.find((t) => t.f0 < 1300)!.vol;
  ok(Math.abs(ducked / open - harmonyTuning.threatDuck) < 0.02, 'a telegraph ducks the tonal layer to ' + harmonyTuning.threatDuck);
  advance(1); await flush();
  // A burst of kills strums once.
  tones.length = 0;
  for (let i = 0; i < 12; i++) { sfx.enemyDie(1); advance(0.02); }
  const strums = tones.filter((t) => t.f0 > 250 && t.f0 < 1300 && t.delay > 0 && t.delay < 0.1).length;
  ok(strums >= 3 && strums <= 4, 'six kills in 0.3 s strum the chord once, not twice');
  advance(3); await flush();
}
{
  // The dive.
  const d = diveTuning;
  const f = engine.muffler.frequency as Param, q = engine.muffler.Q as Param, delay = engine.diveDelay.delayTime as Param, wet = engine.diveWet.gain as Param, dry = engine.diveDry.gain as Param;
  ok(wet.value === 0 && delay.value === 0, 'at rest the sagging path is silent and the delay is zero');
  f.calls.length = 0; delay.calls.length = 0;
  sfx.muffle(0.08);
  ok(f.calls.some((c) => c[0] === 'exp' && c[1] === d.dip) && !delay.calls.length && f.calls.at(-1)![1] === 20000, 'a short hit-stop only dips the filter and opens it again');
  advance(1);
  f.calls.length = 0; q.calls.length = 0; wet.calls.length = 0; dry.calls.length = 0;
  const t0 = ctx.currentTime;
  tones.length = 0;
  sfx.muffle(0.3);
  const end = t0 + d.sweep + 0.3;
  ok(f.calls.some((c) => c[0] === 'exp' && Math.abs(c[1] - d.floor) < 1 && Math.abs(c[2] - (t0 + d.sweep)) < 1e-6) && f.calls.at(-1)![1] === 20000 && Math.abs(f.calls.at(-1)![2] - (end + d.restore)) < 1e-6,
    'a long hit-stop sweeps the low-pass to the floor and restores it smoothly');
  ok(q.calls.some((c) => c[0] === 'lin' && c[1] === d.q) && q.calls.at(-1)![1] === 1, 'with resonance at the bottom, back to flat afterwards');
  const ramp = delay.calls.find((c) => c[0] === 'lin')!;
  ok(Math.abs(ramp[1] / (end - t0) - d.drop) < 1e-6 && delay.calls.at(-1)![1] === 0 && delay.calls.at(-1)![2] > end, `the pitch sags ${(d.drop * 100).toFixed(1)}% while it lasts, then the delay rewinds out of earshot`);
  ok(wet.calls.at(-1)![1] === 0 && dry.calls.at(-1)![1] === 1 && Math.abs(dry.calls.at(-1)![2] - (end + d.snap)) < 1e-6, 'and the mix crosses back to the straight path');
  ok(tones.some((t) => t.f0 < 90 && t.vol >= d.thump * 0.99), 'a full dive lands a sub thump');
  // A longer dive extends it; a shorter one is ignored; the boss finisher opens it early.
  advance(0.1);
  const before = f.calls.length;
  sfx.dive(0.1, 1);
  ok(f.calls.length === before, 'a shorter dive never cuts a running one short');
  sfx.dive(1.2, 1);
  ok(Math.abs(f.calls.at(-1)![2] - (ctx.currentTime + d.sweep + 1.2 + d.restore)) < 1e-6 && delay.calls.filter((c) => c[0] === 'lin').every((c) => c[1] <= d.maxDelay + 1e-9), 'a longer one extends it, and the delay stays bounded');
  advance(0.5);
  sfx.bossFinisher();
  ok(Math.abs(f.calls.at(-1)![2] - (ctx.currentTime + d.finisher)) < 1e-6 && f.calls.at(-1)![1] === 20000 && d.finisher < 0.51 && dry.calls.at(-1)![1] === 1,
    'the boss finisher opens the mix before the last blast lands (0.51 s later)');
  advance(3); await flush();
  let threw = false;
  try { sfx.dive(NaN); sfx.dive(-1); sfx.dive(1, 0); sfx.muffle(0); sfx.resurface(0.3); } catch { threw = true; }
  ok(!threw && engine.diveUntil <= ctx.currentTime, 'bad input and an idle resurface are ignored');
}
{
  // Footsteps alternate and follow the room.
  sfx.setReverb({} as AudioBuffer, 0.1, 'sky');
  tones.length = 0;
  sfx.footstep('grass'); advance(0.3); await flush();
  const left = tones.map((t) => t.f0).join();
  tones.length = 0;
  sfx.footstep('grass'); advance(0.3); await flush();
  ok(engine.surface === 'wood' && left !== tones.map((t) => t.f0).join() && tones.length > 0, 'steps on the sky deck are wooden and the feet differ');
  sfx.footstep('metal');
  ok(engine.surface === 'metal', 'a belt underfoot switches the surface to metal');
  advance(1); await flush();
}

// ---------------------------------------------------------------- 8. the music's read-only harmony export
{
  (sfx as any).output = () => ({ ctx, node: create() });
  for (const id of ['meadow', 'magma', 'boss'] as const) {
    const track = TRACK_BY_ID[id];
    const m = new Music();
    const want = { track: id, seed: 42, stage: 1, intensity: 0.5, duck: false };
    ok(m.harmony() === null, id + ': no harmony before a song plays');
    let agree = 0, checks = 0, changes = 0, lastChord = -1, mutated = false;
    for (let i = 0; i < 30 * 40; i++) {
      (m as any).update(1 / 30, want);
      ctx.currentTime += 1 / 30;
      const p = (m as any).cur;
      if (!p) continue;
      const snapshot = [p.step, p.nextTime, p.section, p.transpose, p.energy].join();
      const h = m.harmony();
      if (snapshot !== [p.step, p.nextTime, p.section, p.transpose, p.energy].join()) mutated = true;
      if (!h) continue;
      checks++;
      const st = p.tense && p.tenseStyle ? p.tenseStyle : p.song.style;
      const dur = 60 / h.bpm / 4;
      const audible = Math.max(0, p.step - Math.ceil(Math.max(0, p.nextTime - ctx.currentTime) / dur));
      if (h.key === degreeMidi(st, 0, p.transpose) && h.scale === st.scale && h.chord === chordAt(p.song, p.section, Math.floor(audible / 16)) && h.untilStep >= 0 && h.untilStep <= dur + 1e-6) agree++;
      if (h.chord !== lastChord) { changes++; lastChord = h.chord; }
    }
    ok(checks > 1000 && agree === checks, `${id}: the export reports the key, scale and chord being heard (${checks} frames)`);
    ok(changes >= 4 && !mutated, `${id}: it follows the chord changes (${changes}) and writes nothing to the song`);
    ok(m.harmony() === m.harmony(), id + ': and reuses one result object (no per-call allocation)');
    void track;
    void makeSong;
  }
}

// ---------------------------------------------------------------- quiet layers are not swarm pressure
{
  ok(['synth:casing', 'synth:step', 'step_grass', 'synth:gem', 'synth:gemGliss', 'synth:gemChime', 'synth:sweet:crit'].every(lightVoice) &&
    !['synth:impact', 'synth:explode', 'synth:die', 'synth:cwind', 'w_missile', 'synth:hit'].some(lightVoice), 'casings, steps, the harp and sweeteners are light voices; hits, blasts and telegraphs are not');
  const b = new VoiceBudget(6);
  const rel: (() => void)[] = [];
  for (const id of ['synth:die', 'synth:casing', 'synth:step', 'synth:hit']) rel.push(b.acquire(id, id === 'synth:die' ? 2 : 0, 4, () => {})!);
  ok(b.count === 4 && b.dense === 2, 'dense leaves the light voices out of the count');
  rel[1]();
  rel[1]();
  ok(b.count === 3 && b.dense === 2, 'releasing a light voice (twice) keeps the light count right');
  for (let i = 0; i < 3; i++) b.acquire('synth:sweet:crit', 1, 4, () => {});
  b.acquire('synth:impact', 3, 4, () => {}); // full: steals the weakest (a priority-0 voice)
  ok(b.count === 6 && b.dense === 3, 'stealing a light voice (the step) keeps the counts consistent');
  ok(impactGain('impact', 30) < impactGain('impact', 12), 'the hard hit still thins when the swarm itself is dense');
}

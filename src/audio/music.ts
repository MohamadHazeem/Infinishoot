import { bassLength, bassMidi, bossLayerGain, feel, islandMixTuning, padMidi, soloist } from './music/arranger';
import { bossReplies, cadence, islandSection, playsRefrain } from './music/refrains';
import { scoreSeconds, pressureAt, releaseBar, scoreTuning } from './music/pressure';
import { sfx, audioSettings } from './sfx';
import { MUSIC_GAINS } from './loudness';
import { silenceDuration } from './mix';
import { WeaponStems, type StemWeapon } from './stems';
import {
  TRACKS, TRACK_BY_ID, makeSong, stageTranspose, sectionAt, chordAt, degreeMidi, phaseAt, inBeatWindow,
  type TrackId, type Song, type Section,
} from './music/composition';
import { MusicSynth, musicTuning } from './music/synth';
import { InstrumentLayers } from './instruments';
import { answerDegree, duelTuning, duelTurnAt, minorScale, tensionTuning, type DuelTurn } from './musicDuel';
import type { Style } from './music/composition';
export { TRACKS, makeSong, bossTrack, trackUnlocked } from './music/composition';
export type { TrackId } from './music/composition';
export { musicTuning } from './music/synth';

export interface MusicWant {
  track: TrackId | null;
  seed: number;
  intensity: number;
  duck: boolean;
  /** Legacy caller support; new callers should use setBossPhase. */
  keyUp?: boolean;
  stage?: number;
  cue?: 'victory' | 'gameover';
}

type LayerId = 'pad' | 'hat' | 'bass' | 'drums' | 'lead' | 'arp' | 'counter' | 'style' | 'duel';
const LAYERS: readonly LayerId[] = ['pad', 'hat', 'bass', 'drums', 'lead', 'arp', 'counter', 'style', 'duel'];
/** `duel`: the boss duel's call/answer and accents, and the comeback heartbeat (src/audio/musicDuel.ts). */
const VOLUME: Record<LayerId, number> = { pad: 0.072, hat: 0.081, bass: 0.174, drums: 0.178, lead: 0.125, arp: 0.038, counter: 0.065, style: 0.05, duel: 0.06 };
const PAN: Record<LayerId, number> = { pad: -0.49, hat: 0.3, bass: 0, drums: 0, lead: -0.19, arp: 0.52, counter: -0.46, style: 0.24, duel: 0.1 };
const NO_CALL = -999;
/**
 * Style-rank layer (playing well sounds better). Ranks are the style meter's
 * 0 = D .. 5 = SS; it changes on the next bar.
 *   B: off-beat shaker. A: a harmony a third over the lead. S: drum fills every
 *   two bars and a high octave arp. SS: crash on every bar and a doubled bass.
 */
export const styleLayerTuning = { shakerAt: 2, harmonyAt: 3, fillsAt: 4, crashAt: 5, gain: 1 };
const TONES = [0, 2, 4, 7];
const VICTORY = [0, 2, 4, 7, 6, 7];
const GAMEOVER = [7, 4, 2, 1, 0];

interface Playing {
  id: TrackId;
  seed: number;
  stage: number;
  song: Song;
  out: GainNode;
  filter: BiquadFilterNode;
  menu: GainNode;
  layers: Record<LayerId, GainNode>;
  nodes: AudioNode[];
  padDuck: GainNode;
  stems: WeaponStems;
  step: number;
  arpStep: number;
  nextTime: number;
  section: Section;
  transpose: number;
  phase: number;
  energy: number;
  rest: boolean;
  pickup: boolean;
  returning: boolean;
  phaseStart: number;
  end: number;
  finished: boolean;
  /** Style rank in effect this bar (set by arrange). */
  rank: number;
  /** Instrument pickups' layers (src/audio/instruments.ts). */
  instruments: InstrumentLayers;
  /** Boss duel phrase this bar, comeback tension this bar, the minor style and the boss's last called phrase. */
  duel: DuelTurn;
  duelStart: number;
  tense: boolean;
  tenseStyle: Style | null;
  call: Int16Array;
}

/** Procedural songs with bar-quantized transitions and an audio-clock beat API. */
export class Music {
  pulse = 0;
  beats = 0;
  /** Authoritative encounter tempo, zero outside Maestro. The jukebox uses the written tempo. */
  conductorBpm = 0;
  private tempo(p: Playing): number {
    return p.id === 'maestro' && !this.jukebox && this.conductorBpm > 0 ? this.conductorBpm : p.song.style.bpm;
  }
  jukebox: TrackId | null = null;
  readonly heard = new Set<TrackId>(['title']);
  /** Scheduled, not-yet-audible beats. Entries are recycled; don't retain them. */
  readonly beatTimes: { t: number; down: boolean; duration: number }[] = [];
  private readonly beatPool = Array.from({ length: 32 }, () => ({ t: 0, down: false, duration: 0 }));
  private beatSerial = 0;
  private lastBeat = -1;
  private beatDuration = 0;
  private beatEnd = 0;
  private cur: Playing | null = null;
  private old: Playing[] = [];
  private synth: MusicSynth | null = null;
  private intensity = 0;
  private elapsed = 0;
  private bossPhase = 1;
  private framePhase = 1;
  private encounter: TrackId | null = null;
  private encounterSeed = 0;
  private styleRank = 0;
  private desiredTrack: TrackId | null = null;
  private desiredSeed = 0;
  private desiredStage = 1;
  private cue: 'victory' | 'gameover' | null = null;
  private cueSeed = 0;
  private cueStage = 1;
  private lastCue: MusicWant['cue'];
  private lastCueSeed = 0;
  private lastJukebox: TrackId | null = null;
  private duck = false;
  private weapons: readonly StemWeapon[] = [];
  private readonly noWeapons: readonly StemWeapon[] = [];
  private duelOn = false;
  private accent = 0;
  private tension = false;
  private band = 0;
  private talk = false;

  /** Boss music duel on/off (sound lane: a boss's last phase or the ring-of-fire duel). Takes effect next bar. */
  setDuel(on: boolean): void { this.duelOn = on; }
  /** Your hits/kills during your phrase: accent strength (decays). */
  duelAccent(amount: number): void {
    if (amount > 0 && Number.isFinite(amount)) this.accent = Math.min(duelTuning.accentMax, this.accent + amount);
  }
  /** Whose phrase is playing now: 'boss', 'hero' or null (no duel). */
  get duelTurn(): 'boss' | 'hero' | null {
    const d = this.cur?.duel ?? 0;
    return d === 1 ? 'boss' : d === 2 ? 'hero' : null;
  }
  /** Comeback mode: the song turns minor and muffled (next bar; the filter moves at once). */
  setTension(on: boolean): void { this.tension = on; }
  get tense(): boolean { return this.cur?.tense ?? false; }
  /** The run's band (bitmask of src/audio/instruments.ts INSTRUMENT_IDS), committed at the next bar. */
  setInstruments(mask: number): void { this.band = Number.isFinite(mask) ? mask | 0 : 0; }
  get instruments(): number { return this.cur?.instruments.active ?? 0; }
  /** Pull the music back while the radio DJ talks. */
  setTalkover(on: boolean): void { this.talk = on; }

  /** Borrow the local build; it is sampled only on the next scheduled downbeat. */
  setWeapons(weapons: readonly StemWeapon[]): void { this.weapons = weapons; }

  /** Brief music/ambience vacuum; audio-clock release keeps the re-entry sharp. */
  silence(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    const now = this.synth?.ctx.currentTime ?? 0;
    sfx.silenceBeds(silenceDuration(seconds, now, this.clockActive(now) ? this.lastBeat : -1, this.beatDuration));
  }

  get playing(): TrackId | null { return this.cur?.id ?? null; }
  get section(): Section | null { return this.cur?.section ?? null; }

  /** Phases 2/3 add counterpoint/arps and raise the key by 2/4 semitones next bar. */
  setBossPhase(phase: number): void {
    // renderBossFight sends a phase edge on host and guests, then
    // updateMusic sends a legacy HP estimate every frame. A lower estimate
    // must not erase the edge. Zero means that the encounter has ended.
    // The authoritative phase can arrive just before the requested song,
    // followed in the same frame by an older estimate from the HP bar.
    if (phase > 0 && Number.isFinite(phase))
      this.framePhase = Math.max(this.framePhase, Math.min(3, Math.floor(phase)));
    else this.bossPhase = this.framePhase = 1;
  }

  /**
   * FEVER BREAK (lane v3r6-fever, src/game/systems/fever.ts): while on, any in-run song gets
   * double-time kicks, sixteenth hats and a brass chorus doubling its lead in thirds (playFever).
   */
  setFever(on: boolean): void { this.fever = on; }
  private fever = false;

  /** The local hero's style rank (0 = D .. 5 = SS); the style layer follows on the next bar. */
  setStyleRank(rank: number): void {
    this.styleRank = Number.isFinite(rank) ? Math.max(0, Math.min(5, Math.floor(rank))) : 0;
  }

  get style(): number {
    return this.cur?.rank ?? 0;
  }

  /**
   * Read-only live harmony for tuned effects (v3r6-audio, src/audio/harmony.ts): what the listener
   * hears now, not what is scheduled ahead. `key` is the MIDI root (bass octave, transposition in),
   * `scale` its seven semitone offsets, `chord` the bar's chord root as a scale degree, `untilStep`
   * the seconds to the next 16th. Null with no song, a stinger or a stopped clock. Writes nothing to
   * the music; the result object is reused, so copy what you keep.
   */
  harmony(): { readonly key: number; readonly scale: readonly number[]; readonly chord: number; readonly bpm: number; readonly untilStep: number } | null {
    const p = this.cur;
    const ctx = this.synth?.ctx;
    if (!p || !ctx || ctx.state !== 'running' || TRACK_BY_ID[p.id].bars) return null;
    const bpm = this.tempo(p);
    const dur = 60 / bpm / 4;
    const ahead = Math.max(0, p.nextTime - ctx.currentTime);
    const steps = Math.ceil(ahead / dur);
    const st = p.tense && p.tenseStyle ? p.tenseStyle : p.song.style;
    const h = this.harmonyOut;
    h.key = degreeMidi(st, 0, p.transpose);
    h.scale = st.scale;
    h.chord = chordAt(p.song, p.section, Math.floor(Math.max(0, p.step - steps) / 16));
    h.bpm = bpm;
    h.untilStep = ahead - (steps - 1) * dur;
    return h;
  }
  private readonly harmonyOut = { key: 36, scale: [0, 2, 4, 5, 7, 9, 11] as readonly number[], chord: 0, bpm: 120, untilStep: 0 };

  beatPhase(): number {
    const now = this.synth?.ctx.currentTime ?? 0;
    if (!this.clockActive(now)) return 0;
    const next = this.beatTimes[0];
    if (next && now >= next.t) return phaseAt(now, next.t, next.duration);
    return this.lastBeat < 0 ? 0 : phaseAt(now, this.lastBeat, this.beatDuration);
  }

  onBeatWindow(ms: number): boolean {
    const now = this.synth?.ctx.currentTime ?? 0;
    if (!this.clockActive(now)) return false;
    // The next queued beat may belong to a different tempo after a transition.
    const next = this.beatTimes[0];
    if (next && Math.abs(next.t - now) * 1000 <= ms) return ms >= 0 && Number.isFinite(ms);
    if (next && now >= next.t) return inBeatWindow(now, next.t, next.duration, ms);
    return this.lastBeat >= 0 && inBeatWindow(now, this.lastBeat, this.beatDuration, ms);
  }

  /**
   * Rhythm stages (modes lane, src/game/systems/modes.ts): pull the beat grid toward the game's own
   * deterministic beat clock. `phase` is where that clock's beat is now, in [0, 1). Moves future
   * scheduling by at most `maxShift` seconds per call (call once per frame), so the tempo bends
   * slightly while it locks on. No-op without a playing song. Gameplay never reads the audio.
   */
  alignBeat(phase: number, maxShift = 0.002, barPosition?: number): void {
    const p = this.cur;
    const ctx = this.synth?.ctx;
    if (!p || !ctx || ctx.state !== 'running' || TRACK_BY_ID[p.id].bars || !Number.isFinite(phase)) return;
    const beat = 60 / this.tempo(p);
    const now = ctx.currentTime;
    const audio = ((((p.step % 4) / 4 - (p.nextTime - now) / beat) % 1) + 1) % 1;
    let err = phase - audio;
    err -= Math.round(err);
    if (barPosition !== undefined && p.id === 'maestro') {
      const scheduled = Math.round(barPosition + (p.nextTime - now) / beat - p.step / 4);
      p.step += ((scheduled % 4 + 4) % 4) * 4;
    }
    const shift = Math.max(-maxShift, Math.min(maxShift, err * beat));
    p.nextTime = Math.max(now + 0.005, p.nextTime - shift);
  }

  private clockActive(now: number): boolean {
    return this.synth?.ctx.state === 'running' && now <= this.beatEnd && (this.lastBeat >= 0 || this.beatTimes.length > 0);
  }

  update(dt: number, want: MusicWant): void {
    // Track the requested encounter independently of jukebox/conductor
    // substitutions and of the outgoing song waiting for its downbeat.
    const encounter = want.track && TRACK_BY_ID[want.track].boss ? want.track : null;
    if (encounter !== this.encounter || this.encounterSeed !== want.seed) {
      this.bossPhase = 1;
      this.encounter = encounter;
      this.encounterSeed = want.seed;
    }
    if (encounter) this.bossPhase = Math.max(this.bossPhase, this.framePhase);
    this.framePhase = 1;
    this.pulse *= Math.exp(-Math.max(0, dt) * 7);
    const output = sfx.output('music');
    if (!output) return;
    const { ctx } = output;
    this.synth ??= new MusicSynth(ctx, output.node);
    this.synth.reap();
    for (let i = this.old.length - 1; i >= 0; i--) {
      if (ctx.currentTime >= this.old[i].end) {
        this.dispose(this.old[i]);
        this.old.splice(i, 1);
      }
    }
    if (want.track !== this.desiredTrack || want.seed !== this.desiredSeed) this.elapsed = 0;
    this.desiredTrack = this.jukebox ?? (this.conductorBpm && want.track && TRACK_BY_ID[want.track].boss ? 'maestro' : want.track);
    this.desiredSeed = this.jukebox ? 7 + TRACKS.findIndex((t) => t.id === this.jukebox) : want.seed;
    this.desiredStage = this.jukebox || want.track === 'title' ? 1 : want.stage ?? 1;
    // The portal briefly requests the cleared island again during the fade.
    // Keep the shop until the next stage arrives, even after a quick purchase.
    const island = !this.jukebox && want.track && TRACK_BY_ID[want.track].stage > 0 &&
      !TRACK_BY_ID[want.track].boss && !TRACK_BY_ID[want.track].bars;
    if (island && want.intensity === 0.3 && this.cur &&
        (this.cur.id === 'victory' || this.cur.id === 'shop') &&
        this.desiredStage === this.cur.stage && this.desiredSeed === this.cur.seed)
      this.desiredTrack = 'shop';
    this.duck = !this.jukebox && want.duck;
    let energy = this.jukebox ? 0.95 : want.intensity;
    if (island) {
      this.elapsed = scoreSeconds(this.elapsed, dt, energy, sfx.crowd, this.duck);
      energy = pressureAt(this.elapsed, sfx.crowd);
    }
    this.intensity += (energy - this.intensity) * Math.min(1, Math.max(0, dt) * 2);
    if (!this.jukebox && want.cue && (want.cue !== this.lastCue || want.seed !== this.lastCueSeed)) {
      this.cue = want.cue;
      this.cueSeed = want.seed;
      this.cueStage = want.stage ?? 1;
    }
    // Level-up can temporarily interrupt `cleared`; don't replay its victory on return.
    if (want.cue) { this.lastCue = want.cue; this.lastCueSeed = want.seed; }
    if (want.track === 'title' || want.track === 'titleRemix') this.lastCue = undefined;
    if (this.jukebox || want.track === 'title' || want.track === 'titleRemix') this.cue = null;
    // Clicking another jukebox entry should also interrupt an auditioned stinger.
    if (this.jukebox !== this.lastJukebox && this.cur?.finished) this.cur.seed = -1;
    this.lastJukebox = this.jukebox;
    if (!this.cur && (this.cue || this.desiredTrack)) this.switchTrack(ctx.currentTime + 0.04);
    let p = this.cur;
    if (!p) { this.consumeBeats(ctx.currentTime); return; }
    this.accent *= Math.exp(-Math.max(0, dt) * 1.2);
    const tenseNow = this.tension && !this.jukebox && p.id !== 'shop' && p.id !== 'title' && p.id !== 'titleRemix' && !TRACK_BY_ID[p.id].bars;
    p.filter.frequency.setTargetAtTime(this.duck ? musicTuning.menuCut : tenseNow ? tensionTuning.cutoff : 16000, ctx.currentTime, tenseNow ? 0.4 : 0.15);
    p.menu.gain.setTargetAtTime((this.duck ? musicTuning.menuLevel : 1) * (this.talk ? 0.5 : 1), ctx.currentTime, 0.12);
    if (p.nextTime < ctx.currentTime - 0.25) {
      // Tab sleep: skip backlog, resume a fresh bar, discard stale bonus windows.
      p.step = Math.ceil(p.step / 16) * 16;
      p.nextTime = ctx.currentTime + 0.04;
      this.resetBeats();
    }
    while (p.nextTime < ctx.currentTime + musicTuning.lookahead) {
      if (p.step % 16 === 0) {
        const bars = TRACK_BY_ID[p.id].bars;
        if (bars && p.step >= bars * 16) p.finished = true;
        const changed = p.id !== this.desiredTrack || p.seed !== this.desiredSeed || p.stage !== this.desiredStage;
        if (this.cue || (changed && (!bars || p.finished || this.desiredTrack === 'title'))) {
          this.switchTrack(p.nextTime);
          p = this.cur!;
          if (!p) break;
        }
        if (p.finished) break;
        this.arrange(p, p.nextTime, want.keyUp ?? false);
      }
      const dur = 60 / this.tempo(p) / 4;
      const step = p.step % 16;
      this.playStep(p, p.nextTime + (step % 2 ? p.song.style.swing * dur : 0), dur);
      if (step % 4 === 0) {
        const beat = this.beatPool[this.beatSerial++ % this.beatPool.length];
        beat.t = p.nextTime;
        beat.down = step === 0;
        beat.duration = dur * 4;
        this.beatTimes.push(beat);
        this.beatEnd = beat.t + beat.duration;
      }
      p.step++;
      p.nextTime += dur;
    }
    this.consumeBeats(ctx.currentTime);
  }

  private consumeBeats(now: number): void {
    while (this.beatTimes.length && this.beatTimes[0].t <= now) {
      const beat = this.beatTimes.shift()!;
      this.lastBeat = beat.t;
      this.beatDuration = beat.duration;
      this.pulse = (beat.down ? 1 : 0.6) * Math.exp(-(now - beat.t) * 7);
      this.beats++;
    }
  }

  private resetBeats(): void {
    this.beatTimes.length = 0;
    this.lastBeat = -1;
    this.beatDuration = this.beatEnd = this.pulse = 0;
  }

  stop(): void {
    this.jukebox = null;
    this.bossPhase = this.framePhase = 1;
    this.cue = null;
    if (this.cur && this.synth) this.fadeOut(this.cur, this.synth.ctx.currentTime);
    this.cur = null;
    this.resetBeats();
  }

  private switchTrack(t: number): void {
    if (this.cur) this.fadeOut(this.cur, t);
    const id = this.cue ?? this.desiredTrack;
    const seed = this.cue ? this.cueSeed : this.desiredSeed;
    const stage = this.cue ? this.cueStage : this.desiredStage;
    this.cue = null;
    this.cur = id ? this.start(id, seed, stage, t) : null;
    if (id) this.heard.add(id);
  }

  private start(id: TrackId, seed: number, stage: number, t: number): Playing {
    const ctx = this.synth!.ctx;
    const out = ctx.createGain();
    const quickAttack = id === 'shop' || id === 'title' || id === 'titleRemix' || id === 'victory' || TRACK_BY_ID[id].boss;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(MUSIC_GAINS[id] ?? 1, t + (quickAttack ? musicTuning.pickup : musicTuning.crossfade));
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 16000;
    const menu = ctx.createGain();
    menu.gain.value = this.duck ? musicTuning.menuLevel : 1;
    out.connect(menu).connect(filter).connect(this.synth!.output);
    const padDuck = ctx.createGain();
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = TRACK_BY_ID[id].style.padCut;
    padDuck.connect(padFilter).connect(out);
    const nodes: AudioNode[] = [out, filter, menu, padDuck, padFilter];
    const layers = {} as Record<LayerId, GainNode>;
    for (const layer of LAYERS) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const pan = ctx.createStereoPanner();
      pan.pan.value = PAN[layer];
      gain.connect(pan).connect(layer === 'pad' ? padDuck : out);
      layers[layer] = gain;
      nodes.push(gain, pan);
    }
    // A short stereo double on chords. Two tempo-locked, low-passed answers
    // give melodic notes depth without a feedback path across track switches.
    if (ctx.createDelay) {
      const sixteenth = 15 / TRACK_BY_ID[id].style.bpm;
      const tap = (input: AudioNode, seconds: number, pan: number, level: number, cutoff: number) => {
        const delay = ctx.createDelay();
        delay.delayTime.value = seconds;
        const tone = ctx.createBiquadFilter();
        tone.type = 'lowpass';
        tone.frequency.value = cutoff;
        const width = ctx.createStereoPanner(), gain = ctx.createGain();
        width.pan.value = pan;
        gain.gain.value = level;
        input.connect(delay).connect(tone).connect(width).connect(gain).connect(out);
        nodes.push(delay, tone, width, gain);
      };
      tap(padFilter, 0.0187, 0.91, 0.63, 4100);
      tap(layers.lead, sixteenth * 3, 0.8, 0.27, 3100);
      tap(layers.lead, sixteenth * 5, -0.82, 0.15, 2200);
    }
    const stems = new WeaponStems(ctx, out, nodes);
    const instruments = new InstrumentLayers(ctx, out, nodes);
    return { stems, id, seed, stage, song: makeSong(TRACK_BY_ID[id].style, seed, TRACK_BY_ID[id].theme), out, filter, menu, layers, nodes, padDuck,
      step: 0, arpStep: 0, nextTime: t, section: 'intro', transpose: 0, phase: 1, energy: 0, rest: false, pickup: false, returning: false, phaseStart: 0, end: Infinity, finished: false, rank: 0,
      instruments, duel: 0, duelStart: 0, tense: false, tenseStyle: null, call: new Int16Array(32).fill(NO_CALL) };
  }

  private fadeOut(p: Playing, t: number): void {
    p.out.gain.cancelAndHoldAtTime(t);
    p.out.gain.linearRampToValueAtTime(0, t + musicTuning.crossfade);
    p.end = t + musicTuning.crossfade + 0.03;
    this.old.push(p);
    // Even rapid stop/play spam has a bounded graph; never schedule retiring songs.
    if (this.old.length > 2) this.dispose(this.old.shift()!);
  }

  private dispose(p: Playing): void {
    for (const node of p.nodes) node.disconnect();
  }

  private arrange(p: Playing, t: number, legacyKeyUp: boolean): void {
    const bar = Math.floor(p.step / 16);
    const boss = TRACK_BY_ID[p.id].boss;
    const inRun = !this.jukebox && p.id !== 'shop' && p.id !== 'title' && p.id !== 'titleRemix' && !TRACK_BY_ID[p.id].bars;
    if (!p.duel) p.duelStart = bar;
    p.duel = boss && inRun && this.duelOn ? duelTurnAt(bar - p.duelStart) : 0;
    p.tense = this.tension && inRun;
    const liveIsland = inRun && !!p.song.refrain;
    const release = liveIsland ? releaseBar(this.elapsed + musicTuning.lookahead, 240 / this.tempo(p)) : 1;
    const rest = release !== 1;
    p.returning = p.rest && !rest;
    p.pickup = release === -1;
    p.rest = rest;
    const left = scoreTuning.seconds - this.elapsed;
    // Leave the centre free at the crest, then hand the foreground to the
    // players for their answer. A silent slot schedules no notes.
    const busy = Math.min(1, Math.max(0, sfx.crowd - 24) / 60);
    const stemMul = rest ? 0 : p.duel === 1 ? duelTuning.bossStems : p.duel === 2 ? duelTuning.heroStems : 1 - busy * 0.55;
    const bandMul = rest ? 0 : p.duel === 1 ? duelTuning.bossBand : p.duel === 2 ? duelTuning.heroBand : 1 - busy * 0.52;
    p.stems.commit(audioSettings.interactiveMusic && inRun ? this.weapons : this.noWeapons, t, stemMul);
    p.instruments.commit(inRun ? this.band : 0, t, bandMul);
    const lastPhase = p.phase;
    p.phase = boss && !this.jukebox ? Math.max(this.bossPhase, legacyKeyUp ? 2 : 1) : 1;
    if (p.phase !== lastPhase) p.phaseStart = bar;
    p.energy = rest ? scoreTuning.rest : p.returning ? scoreTuning.returnEnergy : Math.max(0, Math.min(1, this.intensity));
    p.rank = inRun ? this.styleRank : 0;
    if (p.id === 'shop') {
      p.section = bar % 8 < 4 ? 'verse' : 'chorus';
    } else if (p.song.refrain) {
      p.section = islandSection(bar);
      if (rest) p.section = 'bridge';
      else if (p.returning && p.section === 'bridge') p.section = 'verse';
      else if (liveIsland && left <= scoreTuning.finale)
        p.section = left <= scoreTuning.lastRing ? 'final' : left <= 21 ? 'chorus' : 'turnaround';
    } else if (bar % 4 === 0) p.section = sectionAt(bar, p.energy);
    p.transpose = stageTranspose(p.stage) + (p.phase - 1) * 2 + (p.section === 'final' || (p.id === 'shop' && bar % 48 >= 40) ? 2 : 0);
    const full = !!TRACK_BY_ID[p.id].bars || p.section === 'chorus' || p.section === 'final';
    const intro = p.section === 'intro' && !boss && !TRACK_BY_ID[p.id].bars;
    const bridge = p.section === 'bridge';
    for (const layer of LAYERS) {
      let k = 1;
      if (layer === 'pad') k = bridge ? 1 : 0.8;
      if (layer === 'hat') k = intro ? 0.45 : 0.6 + p.energy * 0.4;
      if (layer === 'bass') k = intro ? 0.65 : 1;
      if (layer === 'drums') k = intro || bridge ? 0.45 : 0.6 + p.energy * 0.4;
      if (layer === 'lead') k = intro ? 0.85 : full ? 1 : 0.9;
      if (layer === 'arp') k = intro || bridge ? 0 : full ? 0.85 : p.energy * 0.45;
      if (layer === 'counter') k = full ? 0.78 : bridge ? 0.7 : 0;
      if (boss && layer === 'counter') k = p.phase >= 2 ? 0.85 : 0;
      if (boss && layer === 'arp') k = p.phase >= 3 ? 1 : p.phase >= 2 ? 0.65 : 0.25;
      if (layer === 'style') k = p.rank >= styleLayerTuning.shakerAt ? (0.55 + 0.09 * p.rank) * styleLayerTuning.gain : 0;
      // Boss duel: the boss calls (its lead louder), then the boss lead and counter drop out while you answer.
      if (p.duel === 2 && (layer === 'lead' || layer === 'counter')) k = 0;
      if (p.duel === 2 && layer === 'arp') k *= 0.3;
      if (p.duel === 1 && layer === 'lead') k *= 1.15;
      if (layer === 'duel') k = p.duel === 2 ? 1.86 : p.duel ? 1 : p.tense ? 0.8 : 0;
      if (p.id === 'shop') {
        if (layer === 'bass') k = 0.76;
        if (layer === 'pad') k = 0.62;
        if (layer === 'drums') k = 0.74;
        if (layer === 'hat') k = 1.42;
        if (layer === 'lead') k = full ? 2.19 : 1.8;
        if (layer === 'counter') k = 0.38;
      }
      if (boss && inRun) k *= bossLayerGain(layer, p.phase);
      if (p.id === 'titleRemix' && layer === 'hat') k *= 1.45;
      if (liveIsland) {
        const balance = islandMixTuning[p.id];
        if (balance && !rest) {
          if (layer === 'lead') k *= balance[0];
          if (layer === 'drums' || layer === 'hat') k *= balance[1];
        }
        // Crowd can add urgency but never defeat the release. Preserve the
        // upper melody through the drop so the stage retains its identity.
        if (layer === 'drums' || layer === 'hat') k *= rest ? (p.pickup ? 1.45 : 0) : 0.76 + 0.4 * p.energy;
        if (layer === 'pad') k *= rest ? 0.46 : 1;
        if (layer === 'bass') k *= rest ? 0 : 0.78 + 0.24 * p.energy;
        if (layer === 'style' || layer === 'counter') k *= rest ? 0 : 0.8;
        if (layer === 'lead') k *= rest ? 0.86 : 1.03 + 0.14 * p.energy;
      }
      if (bar === 0) p.layers[layer].gain.setValueAtTime(VOLUME[layer] * k, t);
      else p.layers[layer].gain.setTargetAtTime(VOLUME[layer] * k, t, 0.06);
    }
  }

  private playStep(p: Playing, t: number, d: number): void {
    if (TRACK_BY_ID[p.id].bars) { this.playStinger(p, t, d); return; }
    const synth = this.synth!;
    const song = p.song;
    const st = p.tense ? (p.tenseStyle ??= { ...song.style, scale: minorScale(song.style.scale) }) : song.style;
    const s = p.step % 16;
    const bar = Math.floor(p.step / 16);
    const chord = chordAt(song, p.section, bar);
    const key = degreeMidi(st, 0, p.transpose);
    const L = p.layers;
    const intro = p.section === 'intro' && !TRACK_BY_ID[p.id].boss;
    const bridge = p.section === 'bridge';
    const rest = p.rest;
    const full = p.section === 'chorus' || p.section === 'final';
    const drift = feel(p.step, p.seed);
    const loose = t + 0.006 * drift;
    const accent = (s % 4 === 0 ? 1 : s % 2 === 0 ? 0.89 : 0.76) + drift * 0.045;
    const phrase = bar % 4;
    const shop = p.id === 'shop';
    const fill = !shop && phrase === 3 && s >= 12 && !bridge;
    const movement = Math.floor(Math.max(0, bar - 4) / 48) % 3;
    const light = intro && bar < 2;
    const lead = soloist(st, p.section, bar);
    const pulse = st.drums === 'gallop';
    if (s === 0) {
      for (let k = 0; k < (pulse || light ? 3 : 4); k++) {
        synth.note(L.pad, 'wide', padMidi(st, chord, k, p.transpose), t + k * 0.013, d * 15.4, k === 3 ? 0.24 : 0.4);
      }
      if ((!shop && !intro && !rest && (phrase === 0 || p.returning)) || (p.phase >= 2 && bar === p.phaseStart)) synth.drum(L.hat, 'crash', t, 0.91);
    }
    // Leave the gallop's off-beat air for the bass. Open up to running
    // sixteenths only in the answering half of a full phrase.
    const skipHat = pulse && s % 2 !== 0 && !(full && phrase >= 2 || p.phase >= 2);
    if (!rest && !skipHat && song.hat[s] && (!light || s % 4 === 2) && (!bridge || s % 8 === 2)) {
      const open = (s === 14 && phrase % 2 === 1) || (full && s === 6 && phrase % 2 === 0);
      synth.drum(L.hat, open ? 'open' : 'hat', loose + 0.003, (open ? 0.66 : 0.48) * accent, 1 + drift * 0.055);
    }
    const b = song.bass[s];
    if (!rest && b !== null && (!light && !bridge || s % 8 === 0)) {
      const walk = p.section === 'turnaround' && s >= 12;
      const note = degreeMidi(st, walk ? 6 - (s - 12) : chord + b, p.transpose);
      const length = light || bridge ? 6.8 : bassLength(song.bass, s);
      // Keep the shop's walking fifth and octave above the sub register.
      const bass = shop ? bassMidi(note) + (b === 7 ? 24 : 12) : note + bassMidi(key) - key;
      synth.note(L.bass, st.bass === 'sawtooth' ? 'growl' : 'finger', bass, t + 0.005, d * length, 0.84 * accent);
    }
    const kick = movement === 1 && phrase % 2 === 1 && st.drums === 'four'
      ? s === 0 || s === 6 || s === 10 : song.kick[s];
    if (kick && !rest && (!light && !bridge || s === 0 || s === 8)) {
      synth.drum(L.drums, 'kick', t, accent, pulse ? 1.13 : st.drums === 'half' ? 0.94 : 1);
      p.padDuck.gain.cancelScheduledValues(t);
      p.padDuck.gain.setValueAtTime(musicTuning.padDuck, t);
      p.padDuck.gain.linearRampToValueAtTime(1, t + Math.min(0.18, d * 1.8));
    }
    if (p.pickup && (s === 8 || s === 11 || s >= 12)) {
      synth.drum(L.drums, s < 12 ? 'tom' : 'snare', loose, 0.32 + (s - 8) * 0.087, 0.82 + (s - 8) * 0.047);
    }
    if (song.snare[s] && !light && !fill && !rest) synth.drum(L.drums, 'snare', loose + 0.009, bridge ? 0.34 : 0.84 * accent, 1 + drift * 0.025);
    if (fill && (s % 2 === 0 || full || p.phase >= 2)) {
      synth.drum(L.drums, s === 12 ? 'snare' : 'tom', loose, 0.47 + (s - 12) * 0.08,
        bar % 8 === 3 ? 1.25 - (s - 12) * 0.17 : 0.78 + (s - 12) * 0.15);
    } else if (!shop && !light && !bridge && (full || p.energy > 0.6) && s === 11 && phrase % 2) {
      synth.drum(L.drums, 'snare', loose, 0.21, 1.13);
    }

    // Keep the pickup intact, even over the sparse introduction. Change the
    // harmony and the melody together. Leave the bridge to the seeded player.
    const reprise = bar % 8 >= 6 && !bridge && p.section !== 'turnaround' ? bossReplies[p.id] : undefined;
    const line = reprise ?? (playsRefrain(p.section, bar) ? song.refrainAt ?? song.themeAt : song.themeAt);
    const th = line?.[p.step % 64];
    const tail = !shop && song.refrain ? cadence(bar) : undefined;
    const answer = !song.refrain && !reprise && p.section === 'verse' && bar % 8 >= 6;
    let leadDeg: number | null = null;
    let length = 1;
    if (tail && s >= 8) {
      const n = tail[s - 8];
      if (n) {
        leadDeg = chord + n[1] + (chord < 2 ? 7 : 0);
        length = n[2];
      }
    } else if (line && !bridge && !answer && p.section !== 'turnaround') {
      if (th) {
        leadDeg = th[1];
        length = tail ? Math.min(th[2], 8 - s) : th[2];
      }
    } else {
      const n = song.melody[p.step % 64];
      if (n && (!bridge || s < 9)) {
        leadDeg = n.deg - song.chords[phrase] + chord;
        // Two-step pickups can follow a long generated note.
        length = song.melody[(p.step + 2) % 64] ? 2 : Math.min(n.len, (tail ? 8 : 16) - s);
      }
    }
    if (leadDeg !== null && p.duel !== 2) {
      // Pick the octave for the whole phrase. A high note must never fold
      // below the lower neighbour that led into it.
      const octave = st.root + stageTranspose(p.stage) >= 48 ? 12 : 24;
      const midi = degreeMidi(st, leadDeg, p.transpose) + octave;
      synth.note(L.lead, lead, midi, loose + 0.005, d * length * (length > 2 ? 0.97 : 0.82), 0.79 * accent, true);
      if (!shop && (full || p.phase >= 2) && (length > 3 || p.phase === 3)) {
        const third = degreeMidi(st, leadDeg - 2, p.transpose) + octave;
        synth.note(L.counter, p.phase >= 2 ? 'organ' : 'reed', third, loose + 0.018, d * length * 0.89, 0.58);
      }
    }
    if (!rest && p.rank >= styleLayerTuning.shakerAt) this.playStyle(p, t, d, s, bar, chord, leadDeg, b);
    if (this.fever && !this.jukebox && !TRACK_BY_ID[p.id].bars && p.id !== 'title' && p.id !== 'titleRemix') this.playFever(p, st, t, d, s, chord, leadDeg);
    if (p.duel) this.playDuel(p, st, t, d, s, chord, leadDeg);
    // Comeback: a heartbeat under the tense song.
    else if (!rest && p.tense && (s === 0 || s === 3)) synth.kick(L.duel, t);
    // Give the lead attack first claim on the midrange. Let the arpeggiator
    // answer between attacks, with the counter on the other off-beat.
    const reply = leadDeg === null && s % 8 === 2 && (bridge || full || p.phase >= 2) &&
      (!TRACK_BY_ID[p.id].boss || p.phase >= 2) && !rest && p.duel !== 2;
    if (!shop && leadDeg === null && !reply && !intro && !bridge && (full || p.energy > 0.45) &&
        (s % 2 === 0 || (p.phase === 3 && phrase % 2)) && (p.phase !== 1 || !TRACK_BY_ID[p.id].boss || s % 4 === 2)) {
      // A lead or counter attack leaves a hole, without skipping a pitch.
      const arp = degreeMidi(st, chord + TONES[song.arp[p.arpStep++ % 16]], p.transpose);
      synth.note(L.arp, st.arp, arp + (st.root + p.transpose >= 44 ? 12 : 24), loose, d * 0.85, 0.5 * accent);
    }
    if (reply) {
      synth.note(L.counter, st.lead === 'bell' ? 'pluck' : 'bell', degreeMidi(st, chord + TONES[3 - Math.floor(s / 4)], p.transpose) + 12, t, d * 2.8, 0.65);
    }
    p.stems.play(synth, st, chord, p.transpose, p.step, t, d);
    p.instruments.play(synth, st, chord, p.transpose, p.step, p.section, t, d);
    // Phase 3 adds an octave pulse without changing the tempo/bonus grid.
    if (p.phase === 3 && s % 4 === 3 && b === null) synth.note(L.bass, 'triangle', bassMidi(degreeMidi(st, chord, p.transpose)) + 12, t, d * 0.8, 0.4);
  }

  /** Boss duel for one step: record the boss's call, or answer it (src/audio/musicDuel.ts). */
  private playDuel(p: Playing, st: Style, t: number, d: number, s: number, chord: number, leadDeg: number | null): void {
    const synth = this.synth!;
    const L = p.layers.duel;
    const i = (p.step - p.duelStart * 16) % p.call.length;
    if (p.duel === 1) {
      p.call[i] = leadDeg ?? NO_CALL;
      // The boss's voice: its lead doubled an octave down, gritty.
      if (leadDeg !== null) synth.note(L, 'sawtooth', degreeMidi(st, leadDeg, p.transpose) + 12, t, d * 1.5, 0.4);
      return;
    }
    const a = this.accent;
    const c = p.call[i];
    if (c !== NO_CALL) {
      const octave = st.root + stageTranspose(p.stage) >= 48 ? 12 : 24;
      synth.note(L, 'reed', degreeMidi(st, answerDegree(c), p.transpose) + octave,
        t, d * 1.9, Math.min(1, duelTuning.answerVol * (0.86 + a * 0.34)), true);
    }
    if (a > 0.05 && s % 2 === 0) {
      synth.note(L, 'bell', degreeMidi(st, chord + TONES[(s / 2) % 4], p.transpose) + 36, t, d * 0.9, Math.min(0.7, 0.25 + a * 0.3));
      this.accent *= duelTuning.accentDecay;
    }
  }

  /** FEVER BREAK for one step: double-time drums and a brass chorus on layers that are always up. */
  private playFever(p: Playing, st: Style, t: number, d: number, s: number, chord: number, leadDeg: number | null): void {
    const synth = this.synth!;
    const L = p.layers;
    const oct = st.root + p.transpose > 52 ? 12 : 24; // the lead's octave: brass doubles it with a third under
    if (s % 4 === 2) synth.drum(L.drums, 'kick', t, 0.62, 1.08);
    if (s % 2 === 1) synth.drum(L.hat, 'hat', t + 0.004, 0.34, 1.12);
    if (s === 4 || s === 12) synth.drum(L.drums, 'snare', t + 0.006, 0.42, 1.18);
    if (leadDeg !== null) {
      synth.note(L.lead, 'brass', degreeMidi(st, leadDeg, p.transpose) + oct, t + 0.01, d * 1.6, 0.36);
      synth.note(L.lead, 'brass', degreeMidi(st, leadDeg - 2, p.transpose) + oct, t + 0.016, d * 1.5, 0.26);
    } else if (s % 4 === 0) synth.note(L.lead, 'brass', degreeMidi(st, chord + TONES[(s / 4) % 4], p.transpose) + oct + 12, t + 0.01, d * 1.4, 0.24);
  }

  /** The style-rank layer for one step (see styleLayerTuning). */
  private playStyle(p: Playing, t: number, d: number, s: number, bar: number, chord: number, leadDeg: number | null, bass: number | null): void {
    const synth = this.synth!;
    const st = p.song.style;
    const L = p.layers.style;
    const T = styleLayerTuning;
    if (s % 2 === 1) synth.noiseHit(L, t, 0.03, 0.28, 9000, true);
    if (p.rank >= T.harmonyAt && leadDeg !== null) synth.note(L, 'pluck', degreeMidi(st, leadDeg + 2, p.transpose) + 24, t, d * 1.3, 0.4);
    if (p.rank >= T.fillsAt) {
      if (bar % 2 === 1 && s >= 12) synth.snare(L, t, 0.3 + (s - 12) * 0.1);
      else if (s % 4 === 2) synth.note(L, 'bell', degreeMidi(st, chord + TONES[p.song.arp[s]], p.transpose) + 36, t, d * 0.7, 0.3);
    }
    if (p.rank >= T.crashAt) {
      if (s === 0) synth.noiseHit(L, t, 0.6, 0.45, 5200, true);
      if (bass !== null && s % 4 === 0) synth.note(L, 'triangle', degreeMidi(st, chord + bass, p.transpose) + 12, t, d * 1.4, 0.45);
    }
  }

  private playStinger(p: Playing, t: number, d: number): void {
    const synth = this.synth!;
    const win = p.id === 'victory';
    const s = p.step;
    if (win && p.song.themeAt) {
      // Authored fanfare (quotes the title's leitmotif).
      const th = p.song.themeAt[s % 64];
      if (th) {
        synth.note(p.layers.lead, 'brass', degreeMidi(p.song.style, th[1], p.transpose) + 12, t, d * th[2] * 0.95, 0.88, true);
        synth.note(p.layers.counter, 'bell', degreeMidi(p.song.style, th[1], p.transpose) + 24, t, d * Math.min(3, th[2]), 0.48);
      }
    } else {
      const notes = win ? VICTORY : GAMEOVER;
      const index = s / 2;
      if (s % 2 === 0 && index < notes.length) {
        const last = index === notes.length - 1;
        synth.note(p.layers.lead, win ? 'square' : 'bell', degreeMidi(p.song.style, notes[index], p.transpose) + 24, t, last ? d * 12 : d * 1.7, 0.7);
        if (win) synth.note(p.layers.counter, 'bell', degreeMidi(p.song.style, notes[index], p.transpose) + 36, t, d * 3, 0.4);
      }
    }
    if (s === 0 || s === 16) {
      if (win) synth.drum(p.layers.hat, 'crash', t, s ? 1 : 0.62);
      // Suspend the fourth over a dominant pedal, then open out to a
      // rolled tonic. The last bell can decay into the shop handoff.
      const suspended = win && s === 0;
      for (let k = 0; k < 3; k++) {
        const degree = suspended ? (k === 0 ? 1 : k === 1 ? 4 : 7) : k * 2;
        synth.note(p.layers.pad, 'wide', degreeMidi(p.song.style, degree, p.transpose) + 12,
          t + (win ? k * 0.016 : 0), d * 14, 0.5);
      }
      const bass = bassMidi(p.song.style.root + p.transpose + (suspended ? 7 : 0));
      synth.note(p.layers.bass, 'finger', bass, t, d * 12, win ? 0.79 : 0.7);
      if (win) synth.kick(p.layers.drums, t);
    }
    if (win && s >= 12 && s < 16) synth.snare(p.layers.drums, t, 0.32 + (s - 12) * 0.15);
  }
}

export const music = new Music();

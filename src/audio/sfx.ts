/** Recorded layers with immediate synthesized attacks and offline fallback. */
import { diveTuning, eq, masterChain, mixTuning, RoomSend } from './master';
import { synthMasterGain } from './loudness';
import { playBanter } from './teammateVoice';
import { FEATURE_CUES } from './featureSamples';
import { healthCutoff } from './lowHealth';
import { listenerState, spatialRoute, spatialTuning, updateListener } from './spatial';
import type { Rarity } from '../data/rarity';
import { samples } from './samples';
import { announcer } from './announcer';
import { cuePriority, cueSamples, distanceCutoff, groundAudio, hushGain, impactGain, soundTuning, swarmGap, threatHush, weaponSamples } from './mix';
import { playEvoLayer } from './evoLayers';
import { bigDeath, blast, casing, contact, heavyHit, report, step, STEP_SAMPLES, surfaceFor, weightTuning, type Surface } from './foley';
import { chordHz, chordRun, clearRatio, GemHarp, HARP_GLISS, HARP_MERGED, harmonyTuning, harpChime, harpGliss, harpMidi, harpNote, liveHarmony, midiHz, playSweet, tonalTrim, tuneRatio, type SweetKind, under } from './harmony';
import type { EnemyDef, Material } from '../data/enemies';
import { callPitch, deathVoice, enemyFamily, playCall, type Family } from './families';
import { playThreat, threatTuning, type ThreatId } from './threats';
import { speakSyllables, type Utterance } from './voice';
import { playUi, type UiCue } from './uiKit';
import { LANE_CUES, laneHooks } from './featureCues';

/** `voice` is the hero-voice volume (VOICE setting). */
export const audioSettings = { volume: 0.5, sfx: 1, music: 0.7, ui: 0.8, voice: 0.8, muted: false, interactiveMusic: true, adaptiveSilence: true, lowHealth: true };

type Wave = OscillatorType;
/**
 * `threat`: off-screen danger telegraphs. Follows the Effects volume but skips
 * the announcer duck and the hit-stop muffle, so it is never buried.
 * `voice`: hero barks (VOICE volume), ducked under the announcer like effects.
 */
export type Bus = 'sfx' | 'music' | 'ui' | 'threat' | 'voice';

/** Building blocks the cue recipes (evolution layers, calls, telegraphs, voice, UI) play with. */
export interface SynthKit {
  tone(wave: Wave, f0: number, f1: number, dur: number, vol: number, delay?: number): void;
  noise(dur: number, vol: number, hz: number, hzEnd?: number, q?: number, delay?: number, attack?: number): void;
  /** A tone that swells in over `attack` seconds (rumbles, drones, brass). */
  swell(wave: Wave, f0: number, f1: number, dur: number, vol: number, attack: number, delay?: number): void;
  /** A sung vowel: glottal wave at f0a -> f0b through two formant band-passes (F1, F2) gliding from `from` to `to`. */
  vowel(wave: Wave, f0a: number, f0b: number, dur: number, from: readonly [number, number], to: readonly [number, number], vol: number, delay?: number): void;
}

// Chromium can insert a zero-valued sample when cancelAndHoldAtTime
// interrupts a setTargetAtTime release. Anchor the next ramp to the audible value.
function anchor(param: AudioParam, at: number): void {
  const level = param.value;
  param.cancelScheduledValues(at);
  param.setValueAtTime(level, at);
}

function busLevel(bus: Bus): number {
  return bus === 'threat' ? audioSettings.sfx : audioSettings[bus];
}

class Sfx {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private buses!: Record<Bus, GainNode>;
  private duckGain!: GainNode;
  private duckUntil = 0;
  private musicBed!: GainNode;
  private ambienceBed!: GainNode;
  private healthFilter!: BiquadFilterNode;
  private healthPressure = -1;
  private silenceUntil = 0;
  private silenceStarted = -Infinity;
  private sourceX = NaN;
  private sourceZ = NaN;
  private room?: RoomSend;
  private fader?: GainNode;
  private musicKey?: GainNode;
  private talkKey?: GainNode;
  private keyUntil = 0;
  private keyDepth = 1;
  limiterReady = Promise.resolve(false);
  private voice: { pending: number; release(): void; nodes: AudioNode[]; sources: AudioScheduledSourceNode[] } | null = null;
  crowd = 0;
  private muffler!: BiquadFilterNode;
  private noiseBuf!: AudioBuffer;
  private lastPlay = new Map<string, number>();
  /** Where the next sound plays from: stereo pan (-1..1) and distance gain. Set by `at()`. */
  private pan = 0;
  private posGain = 1;
  /** Input node for the sound being built (set by `begin`). */
  private route!: AudioNode;
  // Slow-motion dive: the muffler sweeps, and a second path through a growing delay drops the pitch.
  /** The pitch-sag path; null where the context can't make a delay (test fakes): the dive then only filters. */
  private diveDry: GainNode | null = null;
  private diveWet: GainNode | null = null;
  private diveDelay: DelayNode | null = null;
  private diveUntil = 0;
  private diveIdle = 0;
  private diveClear = 0;
  private diveDepth = 0;
  /** Combat in tune (src/audio/harmony.ts). */
  private readonly harp = new GemHarp();
  private threatUntil = 0;
  private critN = 0;
  private lastSweetCrit = -Infinity;
  private readonly kills = new Float64Array(8).fill(-Infinity);
  private killHead = 0;
  private lastMulti = -Infinity;
  /** Accents: when the last full-weight hit and blast landed, and the level of the follow-up being built. */
  private lastAccent = -Infinity;
  private lastAccentW = 0;
  private lastBlast = -Infinity;
  private mechUntil = -Infinity;
  private follow = 1;
  /** Foley: the room the reverb was set for, the surface last walked on and which foot is next. */
  private roomId: string | undefined;
  private surface: Surface = 'grass';
  private foot = 0;
  // Combo hum: two detuned saws through a low-pass, faded with the combo.
  private hum: { gain: GainNode; filter: BiquadFilterNode; a: OscillatorNode; b: OscillatorNode } | null = null;

  constructor() {
    const unlock = () => {
      this.ensure();
      if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {});
    };
    // Headless tests import render modules that reach this singleton without a window (15 Dec 2026 integration).
    if (typeof window === 'undefined') return;
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      this.ctx = new AudioContext();
    } catch {
      return null;
    }
    this.connect(this.ctx);
    return this.ctx;
  }

  private connect(ctx: AudioContext): void {
    this.master = ctx.createGain();
    this.fader = ctx.createGain();
    this.limiterReady = masterChain(ctx, this.master, this.fader);
    this.muffler = ctx.createBiquadFilter();
    this.muffler.type = 'lowpass';
    this.muffler.frequency.value = 20000;
    this.healthFilter = ctx.createBiquadFilter();
    this.healthFilter.type = 'lowpass';
    this.healthFilter.frequency.value = 20000;
    // The dive's pitch drop is a delay that grows while it lasts (src/audio/master.ts diveTuning). At rest the
    // delayed path is silent and the dry one is the old straight wire.
    if (typeof ctx.createDelay === 'function') {
      this.diveDry = ctx.createGain();
      this.diveWet = ctx.createGain();
      this.diveWet.gain.value = 0;
      this.diveDelay = ctx.createDelay(diveTuning.maxDelay + 0.05);
      this.diveDelay.delayTime.value = 0;
      this.muffler.connect(this.diveDry).connect(this.healthFilter);
      this.muffler.connect(this.diveDelay).connect(this.diveWet).connect(this.healthFilter);
    } else this.muffler.connect(this.healthFilter);
    this.healthFilter.connect(this.master);
    this.buses = { sfx: ctx.createGain(), music: ctx.createGain(), ui: ctx.createGain(), threat: ctx.createGain(), voice: ctx.createGain() };
    this.duckGain = ctx.createGain();
    this.buses.sfx.connect(this.duckGain).connect(this.muffler);
    this.buses.voice.connect(eq(ctx, 'highpass', 85, 0)).connect(eq(ctx, 'peaking', 2400, 1.6)).connect(this.duckGain);
    this.musicBed = ctx.createGain();
    this.ambienceBed = ctx.createGain();
    this.musicKey = ctx.createGain();
    this.talkKey = ctx.createGain();
    this.buses.music.connect(eq(ctx, 'peaking', 2250, -1.4)).connect(this.musicBed).connect(this.talkKey).connect(this.musicKey).connect(this.muffler);
    this.ambienceBed.connect(this.buses.sfx);
    this.buses.ui.connect(this.master);
    // Telegraphs bypass the duck and the muffle, but still pass through the master.
    this.buses.threat.connect(this.master);
    this.applyVolumes();
    // 1 s of white noise, reused by every noisy sound.
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    samples.init(ctx, this.buses, (bus) => !audioSettings.muted && audioSettings.volume > 0 && busLevel(bus) > 0);
    announcer.configure(() => performance.now() / 1000, (seconds) => this.duck(seconds, 0.4, true));
  }

  /** Push audioSettings into the bus gains. */
  applyVolumes(): void {
    if (!this.ctx) return;
    if (!audioSettings.lowHealth) this.setLowHealth(0);
    if (!audioSettings.adaptiveSilence) this.silenceBeds(0);
    (this.fader ?? this.master).gain.value = audioSettings.muted ? 0 : audioSettings.volume;
    this.buses.sfx.gain.value = audioSettings.sfx;
    this.buses.music.gain.value = audioSettings.music * mixTuning.music;
    this.buses.ui.gain.value = audioSettings.ui;
    this.buses.threat.gain.value = audioSettings.sfx * threatTuning.gain;
    this.buses.voice.gain.value = audioSettings.voice;
  }

  /** The running context and a bus input, for the music player. */
  output(bus: Bus | 'ambience'): { ctx: AudioContext; node: AudioNode } | null {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return null;
    return { ctx, node: bus === 'ambience' ? this.ambienceBed : this.buses[bus] };
  }

  /** A parallel send: the dry signal is preserved, including in dry desert rooms. */
  setReverb(impulse: AudioBuffer, wet: number, room?: string): void {
    this.roomId = room;
    if (!this.ctx) return;
    this.room ??= new RoomSend(this.ctx, this.buses.sfx, this.musicKey!, this.duckGain);
    this.room.change(impulse, wet);
  }

  /** Event-keyed sidechain. Keep separate from the announcer, menu and hit-stop
   * envelopes so overlapping releases never open the mix early. */
  private keyMusic(seconds: number, depth: number): void {
    if (!this.musicKey || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (t < this.keyUntil && depth >= this.keyDepth) return;
    this.keyDepth = depth;
    this.keyUntil = Math.max(this.keyUntil, t + seconds);
    const gain = this.musicKey.gain;
    anchor(gain, t);
    gain.linearRampToValueAtTime(depth, t + 0.014);
    gain.setValueAtTime(depth, this.keyUntil);
    gain.setTargetAtTime(1, this.keyUntil, 0.092);
  }

  /** Position the next sound: pan -1 (left) .. 1 (right), gain 0..1 for distance. Reset with at(0, 1). */
  at(pan: number, gain: number, x = NaN, z = NaN): void {
    this.sourceX = x;
    this.sourceZ = z;
    this.pan = Math.max(-1, Math.min(1, pan));
    this.posGain = Math.max(0, Math.min(1, gain));
  }

  /** Returns a ready context, or null if muted / locked / rate-limited. */
  private begin(name: string, minGap: number, bus: Bus = 'sfx', samplePitch = 1): AudioContext | null {
    const follow = this.follow;
    this.follow = 1;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || audioSettings.muted) return null;
    const now = ctx.currentTime;
    if (name === 'w:mechCannon' || name === 'w:drone' || name === 'w:flame' || name === 'w:laser' || name === 'w:aura') minGap = Math.max(minGap, 0.18);
    if (name === 'die' || name === 'hit' || name === 'hitMetal') minGap = Math.max(minGap, swarmGap(this.crowd));
    if (now - (this.lastPlay.get(name) ?? -Infinity) < minGap) return null;
    this.lastPlay.set(name, now);
    // Tonal layers step back while a telegraph sounds.
    const wall = performance.now() / 1000;
    if (bus === 'threat') {
      this.threatUntil = now + harmonyTuning.threatHold;
      threatHush.until = wall + threatHush.hold;
    }
    const dip = name === 'bwind' ? 0.4 : name === 'bossPhase' ? 0.5 : name === 'bomb' ? 0.35 : 0;
    if (dip) this.silenceBeds(dip);
    const line = ({ boss: 'boss', elite: 'elite', evolve: 'evolution', legendaryPick: 'legendary', lvl: 'level_up' } as Record<string, string>)[name];
    if (line) announcer.say(line);
    if (audioSettings.volume <= 0 || busLevel(bus) <= 0) return null;
    // Telegraphs stay audible off-screen: their distance fade has a floor.
    const posGain = bus === 'threat' ? Math.max(this.posGain, threatTuning.minGain) : this.posGain;
    const priority = cuePriority(name) - (name.startsWith('w:') && posGain < 0.7 ? 1 : 0);
    const nodes: AudioNode[] = [];
    const sources: AudioScheduledSourceNode[] = [];
    let spatial: ReturnType<typeof spatialRoute> | null = null;
    const cleanup = () => { spatial?.dispose(); for (const node of nodes) node.disconnect(); };
    const release = samples.budget.acquire('synth:' + name, priority, priority === 0 ? 2 : 4, () => {
      for (const source of sources) source.stop();
      cleanup();
    });
    if (!release) return null;
    this.applyVolumes();
    let node: AudioNode = this.buses[bus];
    // Effects and hero voices share the bounded HRTF route; threat telegraphs keep stereo pan.
    const placed = bus !== 'ui' && bus !== 'music';
    if (placed) {
      if (bus === 'sfx' || bus === 'voice') {
        spatial = spatialRoute(ctx, node, this.pan, this.sourceX, this.sourceZ);
        node = spatial.node;
      } else {
        const p = ctx.createStereoPanner();
        p.pan.value = this.pan;
        p.connect(node);
        nodes.push(p);
        node = p;
      }
      const rear = spatial?.rear ?? 0;
      if (posGain < 0.95 || rear > 0) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = Math.min(distanceCutoff(posGain), 20000 - rear * (20000 - spatialTuning.rearCutoff));
        filter.connect(node);
        nodes.push(filter);
        node = filter;
      }
    }
    // A close salvo also triggers several heavy hits and small blasts per
    // second. Trim only their new layers for the flight of the rounds.
    if (posGain >= 0.7 && (name === 'w:mechCannon' || name === 'w:mechMissile' || name === 's2:mechBoot')) {
      this.mechUntil = now + 0.45;
    }
    let trim = impactGain(name, samples.budget.dense) * hushGain(name, wall) * follow;
    if (now < this.mechUntil) {
      if (name === 'impact') trim *= 0.35;
      else if (name === 'explode' || name === 'w:explode') trim *= 0.54;
    }
    const sample = name.startsWith('w:') ? weaponSamples[name.slice(2)] : cueSamples[name];
    const layered = sample ? samples.play(sample, { bus: bus === 'ui' ? 'ui' : 'sfx', pan: this.pan,
      gain: soundTuning.sampleGain * trim, distance: posGain, x: this.sourceX, z: this.sourceZ, pitch: samplePitch, priority, cooldown: minGap, limit: priority === 0 ? 2 : 3 }) : null;
    const g = ctx.createGain();
    // A telegraph's synth stays at full level: its sample rides the (duckable) effects bus.
    g.gain.value = trim * synthMasterGain(name) * (placed ? posGain : 1) * (layered && bus !== 'threat' ? soundTuning.synthLayer : 1);
    g.connect(node);
    nodes.push(g);
    this.route = g;
    this.voice = { pending: 0, release: () => { release(); cleanup(); }, nodes, sources };
    if (name === 'bomb' || name === 'bossSlam' || name === 'bossPhase') this.keyMusic(0.29, 0.45);
    else if (name === 'hurt' || name === 'eliteDie' || name === 'evolve' || name === 'parry' || name === 'w:beam') this.keyMusic(0.14, 0.68);
    else if ((name === 'explode' || name === 'w:explode') && posGain > 0.7) this.keyMusic(0.08, 0.84);
    // Sample-only cues can release their empty synth lease.
    const voice = this.voice;
    queueMicrotask(() => { if (voice.pending === 0) voice.release(); });
    return ctx;
  }

  /** The listener follows only this machine's hero, including on clients. */
  listener(x: number, z: number, fx: number, fz: number): void {
    updateListener(this.ctx, x, z, fx, fz);
    // Once per frame: a gem run that just ended resolves on the bar's chord.
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.harp.settle(ctx.currentTime)) return;
    const vol = harmonyTuning.chimeVol * this.tonal(ctx.currentTime);
    if (vol > 0 && this.begin('gemChime', 0.3)) harpChime(this.kit, liveHarmony(), vol);
  }

  /** Level for a tonal layer right now: lower during telegraphs and in a full voice pool. */
  private tonal(now: number): number {
    return harmonyTuning.sweet * tonalTrim(samples.budget.count, now < this.threatUntil);
  }

  /** A short layer tuned to the bar's chord, under whatever impact it rides on (src/audio/harmony.ts). */
  sweeten(kind: SweetKind): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const gain = this.tonal(now);
    if (gain <= 0) return;
    if (kind === 'crit') {
      if (now - this.lastSweetCrit > harmonyTuning.critReset) this.critN = 0;
      if (!this.begin('sweet:crit', 0.09)) return;
      this.lastSweetCrit = now;
      playSweet(this.kit, kind, liveHarmony(), this.critN++, gain);
    } else if (this.begin(SWEET_CUE[kind], kind === 'multi' ? harmonyTuning.multiGap : 0.25)) playSweet(this.kit, kind, liveHarmony(), 0, gain);
  }

  setLowHealth(pressure: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    pressure = audioSettings.lowHealth ? pressure : 0;
    if (pressure === this.healthPressure || (pressure > 0 && Math.abs(pressure - this.healthPressure) < 0.005)) return;
    this.healthPressure = pressure;
    this.healthFilter.frequency.setTargetAtTime(healthCutoff(pressure), ctx.currentTime, pressure ? 0.12 : 0.18);
  }

  /** Dedicated bed gains leave effects/UI readable and preserve all volume controls. */
  silenceBeds(seconds: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !Number.isFinite(seconds)) return;
    const t = ctx.currentTime;
    if (seconds > 0 && (!audioSettings.adaptiveSilence || t - this.silenceStarted < 0.65)) return;
    seconds = Math.max(0, Math.min(0.6, seconds));
    if (seconds === 0 && this.silenceUntil === 0) return;
    this.silenceUntil = seconds ? t + seconds : 0;
    if (seconds > 0) this.silenceStarted = t;
    for (const node of [this.musicBed, this.ambienceBed]) {
      const gain = node.gain;
      gain.cancelAndHoldAtTime(t);
      gain.linearRampToValueAtTime(seconds ? 0.035 : 1, t + 0.018);
      if (seconds) {
        gain.setValueAtTime(0.035, this.silenceUntil);
        gain.linearRampToValueAtTime(1, this.silenceUntil + 0.018);
      }
    }
  }

  /** Faint, short ring after a substantial local hit; uses the effects bus/voice cap. */
  tinnitus(): void {
    if (!audioSettings.lowHealth) return;
    const ctx = this.begin('tinnitus', 3);
    if (ctx) this.tone(ctx, 'sine', 3100, 2600, 0.65, 0.018);
  }

  private track(source: AudioScheduledSourceNode, nodes: AudioNode[]): void {
    const voice = this.voice!;
    voice.pending++;
    voice.sources.push(source);
    voice.nodes.push(...nodes);
    source.onended = () => { for (const node of nodes) node.disconnect(); if (--voice.pending === 0) voice.release(); };
  }

  /** Dedicated gain automation survives volume changes and overlapping big moments. */
  duck(seconds: number, depth = 0.4, replace = false): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const until = now + seconds;
    if (!replace && until < this.duckUntil) return;
    this.duckUntil = until;
    const score = this.talkKey?.gain;
    if (score) {
      anchor(score, now);
      score.linearRampToValueAtTime(seconds > 0 ? Math.max(0.6, depth) : 1, now + 0.025);
      if (seconds > 0) score.setTargetAtTime(1, Math.max(until, now + 0.025), 0.12);
    }
    const gain = this.duckGain.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(seconds > 0 ? depth : 1, now + 0.025);
    if (seconds > 0) {
      gain.setValueAtTime(depth, Math.max(until, now + 0.025));
      gain.linearRampToValueAtTime(1, until + 0.35);
    }
  }

  private tone(ctx: AudioContext, wave: Wave, f0: number, f1: number, dur: number, vol: number, delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.route);
    this.track(o, [o, g]);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(ctx: AudioContext, dur: number, vol: number, filterHz: number, filterEnd = filterHz, q = 1, delay = 0, attack = 0) {
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    // Longer than the 1 s buffer (rumbles, drones): loop it.
    if (dur > 0.5) src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(filterHz, t);
    f.frequency.exponentialRampToValueAtTime(filterEnd, t + dur);
    const g = ctx.createGain();
    if (attack > 0) {
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t + Math.min(attack, dur * 0.9));
    } else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.route);
    this.track(src, [src, f, g]);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  private swell(ctx: AudioContext, wave: Wave, f0: number, f1: number, dur: number, vol: number, attack: number, delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(Math.max(1, f0), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t + Math.min(attack, dur * 0.9));
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.route);
    this.track(o, [o, g]);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private vowel(ctx: AudioContext, wave: Wave, f0a: number, f0b: number, dur: number, from: readonly [number, number], to: readonly [number, number], vol: number, delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(f0a, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f0b), t + dur);
    const f1 = ctx.createBiquadFilter();
    const f2 = ctx.createBiquadFilter();
    f1.type = f2.type = 'bandpass';
    f1.Q.value = 4;
    f2.Q.value = 7;
    f1.frequency.setValueAtTime(from[0], t);
    f1.frequency.linearRampToValueAtTime(to[0], t + dur);
    f2.frequency.setValueAtTime(from[1], t);
    f2.frequency.linearRampToValueAtTime(to[1], t + dur);
    const g2 = ctx.createGain();
    g2.gain.value = 0.6;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.015, dur / 4));
    env.gain.setValueAtTime(vol, t + dur * 0.62);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f1).connect(env);
    o.connect(f2).connect(g2).connect(env);
    env.connect(this.route);
    this.track(o, [o, f1, f2, g2, env]);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /** The recipe kit, bound to whatever voice `begin` opened last. */
  private readonly kit: SynthKit = {
    tone: (wave, f0, f1, dur, vol, delay = 0) => {
      if (this.ctx) this.tone(this.ctx, wave, f0, f1, dur, vol, delay);
    },
    noise: (dur, vol, hz, hzEnd = hz, q = 1, delay = 0, attack = 0) => {
      if (this.ctx) this.noise(this.ctx, dur, vol, hz, hzEnd, q, delay, attack);
    },
    swell: (wave, f0, f1, dur, vol, attack, delay = 0) => {
      if (this.ctx) this.swell(this.ctx, wave, f0, f1, dur, vol, attack, delay);
    },
    vowel: (wave, f0a, f0b, dur, from, to, vol, delay = 0) => {
      if (this.ctx) this.vowel(this.ctx, wave, f0a, f0b, dur, from, to, vol, delay);
    },
  };

  /**
   * Play a recipe as one rate-limited, budgeted voice group. `name` drives
   * priority (src/audio/mix.ts cuePriority) and the per-name rate limit.
   */
  play(name: string, minGap: number, bus: Bus, recipe: (k: SynthKit) => void): boolean {
    const ctx = this.begin(name, minGap, bus);
    if (!ctx) return false;
    recipe(this.kit);
    return true;
  }

  /** Any cue by name: an sfx method, `w:<weapon>[|<evo key>]`, `evo:<key>` or `call:<family>`. Used by the effects bus. */
  named(name: string, pitch = 1): void {
    if (name.startsWith('banter:')) { playBanter(name, this.sourceX, this.sourceZ, this.pan, this.posGain); return; }
    const feature = FEATURE_CUES[name];
    if (feature) { this.play(name, feature.gap, feature.bus, feature.recipe); return; }
    if (name === 'halloweenVoice') { announcer.say('halloween'); return; }
    if (name === 'vo_raid') { announcer.say('raid'); return; }
    if (['raid_alarm', 'raid_horn'].includes(name)) { samples.play(name, { gain: 0.7, priority: 3, cooldown: 1, limit: 1 }); return; }
    if (name.startsWith('w:')) return this.weapon(name.slice(2));
    if (name.startsWith('s2:')) return this.laneCue(name, pitch);
    if (name.startsWith('evo:')) return this.evoLayer(name.slice(4));
    if (name.startsWith('call:')) return this.call(name.slice(5) as Family, pitch);
    if (name in cueSamples && /^(pumpkin|pumpking|witch|ghostWail|halloween|spooky)/.test(name)) { this.play(name, 0.3, 'sfx', () => {}); return; }
    const fn = (this as unknown as Record<string, unknown>)[name];
    if (typeof fn === 'function') (fn as (p?: number) => void).call(this, pitch);
  }

  /** A sound-lane cue ('s2:<name>', src/audio/featureCues.ts), plus its surround stinger if it has one. */
  laneCue(name: string, pitch = 1): void {
    const c = LANE_CUES[name.slice(3)];
    if (!c) return;
    if (this.play(name, c.gap, c.bus ?? 'sfx', (k) => c.recipe(k, pitch)) && c.surround) laneHooks.surround?.(c.surround);
  }

  /** An evolved item's extra layer on its own (specials, the Bomb). */
  evoLayer(key: string): void {
    this.play('evo:' + key, 0.08, 'sfx', (k) => playEvoLayer(k, key, 1));
  }

  /** Enemy family call (robots beep, slimes squelch, frogs croak, bugs buzz, bosses roar). */
  call(family: Family, pitch = 1): void {
    this.play('call:' + family, 0.12, 'sfx', (k) => playCall(k, family, pitch));
  }

  private lastDeath = -Infinity;
  corpse(def: EnemyDef | undefined, x: number, z: number, scale: number): void {
    if (!def || !this.ctx || this.ctx.state !== 'running') return;
    const listener = listenerState();
    const dist = Math.hypot(x - listener.x, z - listener.z);
    if (dist > 32) return;
    const f = enemyFamily(def);
    if (f !== 'boss' && this.ctx.currentTime - this.lastDeath < swarmGap(this.crowd)) return;
    this.at((x - listener.x) / 14, 1 - Math.max(0, dist - 6) * 0.7 / 26, x, z);
    if (this.begin(DIE_CUE[f], 0)) {
      this.lastDeath = this.ctx.currentTime;
      deathVoice(this.kit, f, callPitch(def.radius * scale, scale > 1.2), def.radius * scale);
    }
    this.at(0, 1);
    // A boss falls in slow motion: the mix dives with it and opens again for the last blast.
    if (f === 'boss') this.dive(def.boss ? diveTuning.bossHold : diveTuning.miniHold, def.boss ? 1 : 0.7);
  }

  /** End a dive early: the filter opens over `seconds` from wherever it is, and the pitch crosses back now. */
  resurface(seconds: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (t >= this.diveClear) return;
    const d = diveTuning;
    const f = this.muffler.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(Math.max(d.floor * 0.5, Math.min(20000, f.value)), t);
    f.exponentialRampToValueAtTime(20000, t + seconds);
    const q = this.muffler.Q;
    anchor(q, t);
    q.linearRampToValueAtTime(1, t + seconds * 0.6);
    if (t < this.diveIdle && this.diveDry && this.diveWet && this.diveDelay) {
      const dry = this.diveDry.gain;
      const wet = this.diveWet.gain;
      const delay = this.diveDelay.delayTime;
      anchor(dry, t);
      anchor(wet, t);
      anchor(delay, t);
      dry.linearRampToValueAtTime(1, t + d.snap);
      wet.linearRampToValueAtTime(0, t + d.snap);
      delay.setValueAtTime(0, t + d.snap + 0.01);
      this.diveIdle = t + d.snap + 0.03;
    }
    this.room?.settle(seconds);
    this.diveUntil = t;
    this.diveClear = t + seconds;
  }

  material(material: Material, pitch: number, level: number): void {
    if (this.begin('hit:' + material, 0.025)) contact(this.kit, material, pitch, level);
  }

  /** Off-screen danger telegraph on the reserved band. */
  threat(id: ThreatId): void {
    this.play('threat:' + id, 0.12, 'threat', (k) => playThreat(k, id));
  }
  threatSniper(): void {
    this.threat('sniper');
  }
  threatMortar(): void {
    this.threat('mortar');
  }
  threatLeap(): void {
    this.threat('leap');
  }
  threatElite(): void {
    this.threat('elite');
  }
  threatReaper(): void {
    this.threat('reaper');
  }

  /** Hero voice bark (already composed into syllables by src/audio/voice.ts). */
  speak(u: Utterance): boolean {
    return this.play('voice:' + u.speaker, 0.05, 'voice', (k) => speakSyllables(k, u));
  }

  /** The shared UI kit (menu bus). `value` is 0..1 (slider position, toggle state). */
  ui(cue: UiCue, value = 0): void {
    this.play('menu:' + cue, cue === 'tick' ? 0.03 : cue === 'move' || cue === 'hover' ? 0.035 : 0.07, 'ui', (k) => playUi(k, cue, value));
  }

  /** Hit-stop: close the low-pass on effects and music, then open it again. Long ones dive. */
  muffle(seconds: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !(seconds > 0)) return;
    const d = diveTuning;
    if (seconds >= d.from) {
      this.dive(seconds, 1);
      return;
    }
    const t = ctx.currentTime;
    if (t < this.diveClear) return; // A dive owns the filter until it has opened again.
    const f = this.muffler.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(Math.max(d.dip, Math.min(20000, f.value)), t);
    f.exponentialRampToValueAtTime(d.dip, t + d.dipIn);
    f.setValueAtTime(d.dip, t + seconds);
    f.exponentialRampToValueAtTime(20000, t + seconds + 0.25);
  }

  /**
   * Slow-motion dive (bullet time, long hit-stops, boss kills): effects and music sweep down
   * through a resonant low-pass, sag in pitch and swell into the room for `hold` seconds, then
   * open again. Telegraphs and menus stay outside it. `depth` 0..1 scales how far it goes;
   * a longer dive extends a running one.
   */
  dive(hold: number, depth = 1): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !(hold > 0) || !(depth > 0)) return;
    const d = diveTuning;
    const t = ctx.currentTime;
    const end = t + d.sweep + Math.min(d.maxHold, hold);
    if (end <= this.diveUntil) return;
    const running = t < this.diveUntil;
    const fresh = t >= this.diveIdle;
    depth = Math.min(1, running ? Math.max(depth, this.diveDepth) : depth);
    this.diveDepth = depth;
    this.diveUntil = end;
    this.diveClear = end + d.restore;
    const floor = d.top * Math.pow(d.floor / d.top, depth);
    const peak = 1 + (d.q - 1) * depth;
    const f = this.muffler.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(Math.max(floor, Math.min(f.value, d.top)), t);
    f.exponentialRampToValueAtTime(floor, t + d.sweep);
    f.setValueAtTime(floor, end);
    f.exponentialRampToValueAtTime(20000, end + d.restore);
    const q = this.muffler.Q;
    anchor(q, t);
    q.linearRampToValueAtTime(peak, t + d.sweep);
    q.setValueAtTime(peak, end);
    q.linearRampToValueAtTime(1, end + d.restore * 0.6);
    // Pitch: play through a delay that keeps growing (a tape slowing down), then cross back to the
    // straight path and rewind the idle delay. A dive that starts while the last one is still
    // crossing back only sweeps the filter.
    if (d.drop > 0 && (fresh || running) && this.diveDry && this.diveWet && this.diveDelay) {
      const delay = this.diveDelay.delayTime;
      const dry = this.diveDry.gain;
      const wet = this.diveWet.gain;
      let from = 0;
      if (fresh) {
        delay.cancelScheduledValues(t);
        delay.setValueAtTime(0, t);
        dry.cancelScheduledValues(t);
        dry.setValueAtTime(1, t);
        wet.cancelScheduledValues(t);
        wet.setValueAtTime(0, t);
      } else {
        from = delay.value;
        anchor(delay, t);
        anchor(dry, t);
        anchor(wet, t);
      }
      dry.linearRampToValueAtTime(0, t + 0.02);
      wet.linearRampToValueAtTime(1, t + 0.02);
      delay.linearRampToValueAtTime(Math.min(d.maxDelay, from + d.drop * depth * (end - t)), end);
      dry.setValueAtTime(0, end);
      dry.linearRampToValueAtTime(1, end + d.snap);
      wet.setValueAtTime(1, end);
      wet.linearRampToValueAtTime(0, end + d.snap);
      delay.setValueAtTime(0, end + d.snap + 0.01);
      this.diveIdle = end + d.snap + 0.03;
    }
    this.room?.swell(d.swell * depth, end - t, d.restore);
    if (!running && depth >= 0.6 && this.begin('dive', 0.4)) {
      this.tone(ctx, 'sine', 84, 33, 0.44, d.thump * depth);
      this.noise(ctx, 0.3, d.thump * 0.5 * depth, 240, 60, 0.8, 0, 0.02);
    }
  }

  /** Combo hum: 0 = silent, 1 = a loud, bright buzz. Call every frame. */
  setHum(level: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (!this.hum) {
      if (level <= 0) return;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 4;
      const a = ctx.createOscillator();
      const b = ctx.createOscillator();
      a.type = b.type = 'sawtooth';
      a.frequency.value = 55;
      b.frequency.value = 55.6;
      a.connect(filter);
      b.connect(filter);
      filter.connect(gain).connect(this.buses.sfx);
      a.start();
      b.start();
      this.hum = { gain, filter, a, b };
    }
    const h = this.hum;
    const t = ctx.currentTime;
    const k = Math.max(0, Math.min(1, level));
    h.gain.gain.setTargetAtTime(k * k * 0.06, t, 0.15);
    h.filter.frequency.setTargetAtTime(160 + k * 1400, t, 0.15);
    h.a.frequency.setTargetAtTime(55 * (1 + k * 0.5), t, 0.3);
    h.b.frequency.setTargetAtTime(55.6 * (1 + k * 0.5), t, 0.3);
  }

  // ---------------------------------------------------------------- new cues

  /** Low thump layered under big hits; `weight` 1..3 deepens and lengthens it. */
  impact(weight = 1): void {
    const accent = this.accent(weight);
    const ctx = this.begin('impact', 0.05);
    if (!ctx) return;
    heavyHit(this.kit, weight, this.posGain, accent);
    // A close accent clears a 60 ms pocket in the score for its body; the biggest push it back further.
    if (accent && this.posGain > 0.7) this.keyMusic(weight >= weightTuning.subFrom ? 0.11 : 0.06, weight >= weightTuning.subFrom ? 0.74 : 0.84);
  }

  /** Is this hard hit the accent, or a follow-up to one that just landed? Sets the follow-up's level for `begin`. */
  private accent(weight: number): boolean {
    const now = this.ctx?.currentTime ?? 0;
    const w = weightTuning;
    if (now - this.lastAccent >= w.accentGap || weight > this.lastAccentW + 0.75) {
      this.lastAccent = now;
      this.lastAccentW = weight;
      return true;
    }
    this.follow = w.follow;
    return false;
  }

  /** The same for blasts next to the listener; distant ones are already tails. */
  private blastAccent(): boolean {
    const now = this.ctx?.currentTime ?? 0;
    if (this.posGain < 0.55 || now - this.lastBlast >= weightTuning.blastGap) {
      if (this.posGain >= 0.55) this.lastBlast = now;
      return true;
    }
    this.follow = weightTuning.follow;
    return false;
  }

  /** Rising whine while a charger lines up its charge. */
  chargerWindup(): void {
    const ctx = this.begin('cwind', 0.15, 'threat');
    if (!ctx) return;
    this.tone(ctx, 'sawtooth', 180, 900, 0.5, 0.07);
    // Keep the immediate growl. Let its upper partial crest after the
    // impact transient instead of fading away below the gun's attack.
    this.swell(ctx, 'triangle', 760, 2350, 0.46, 0.093, 0.075);
  }

  /** Fuse tick; `pitch` climbs as the fuse burns down. */
  fuseTick(pitch = 1): void {
    const ctx = this.begin('fuse', 0.04);
    if (!ctx) return;
    this.tone(ctx, 'square', 1500 * pitch, 1500 * pitch, 0.025, 0.06);
  }

  evolve(): void {
    const ctx = this.begin('evolve', 0.6);
    if (!ctx) return;
    // Two octaves up the bar's chord, then its root and third held over the sparkle.
    const h = liveHarmony();
    chordRun(this.kit, h, 'square', EVOLVE_RUN, 55, 0.1, 0.09, 0.055);
    const top = under(chordHz(h, 6, 55));
    const third = under(chordHz(h, 7, 55));
    this.tone(ctx, 'triangle', top, top, 0.6, 0.12, 0.4);
    this.tone(ctx, 'triangle', third, third, 0.6, 0.08, 0.4);
    this.noise(ctx, 0.5, 0.15, 3000, 8000, 2, 0.35);
  }

  /** Weapon fusion (src/data/fusions.ts): two rising arpeggios that meet in one chord, under the 'fusion' sample. */
  fusion(): void {
    const ctx = this.begin('fusion', 0.6);
    if (!ctx) return;
    [196, 262, 330, 392].forEach((f, i) => this.tone(ctx, 'square', f, f * 1.01, 0.09, 0.07, i * 0.06));
    [1568, 1319, 1047, 784].forEach((f, i) => this.tone(ctx, 'square', f, f * 0.99, 0.09, 0.05, i * 0.06));
    this.tone(ctx, 'triangle', 523, 523, 0.7, 0.12, 0.3);
    this.tone(ctx, 'triangle', 659, 659, 0.7, 0.09, 0.3);
    this.tone(ctx, 'triangle', 784, 784, 0.7, 0.08, 0.3);
    this.noise(ctx, 0.45, 0.16, 2000, 9000, 2, 0.28);
  }

  /** A short pickup chime at 12 / 25 kills, below the voiced milestones. */
  streakStep(pitch = 1): void {
    // The bell rings on C7, inside the telegraphs' band: lift it onto the bar's chord above the band,
    // one chord tone higher for the second tier.
    const tuned = clearRatio(liveHarmony(), 96, pitch > 1 ? 1 : 0);
    samples.play('round_bell', { gain: 0.55, pan: this.pan, x: this.sourceX, z: this.sourceZ, distance: this.posGain, pitch: tuned, priority: 1, cooldown: 0.12, limit: 1 });
    this.sweeten(pitch > 1 ? 'streak2' : 'streak');
    if (pitch > 1) announcer.say('combo');
  }

  /** Every 50 combo. */
  comboUp(): void {
    const ctx = this.begin('combo', 0.3);
    if (!ctx) return;
    chordRun(this.kit, liveHarmony(), 'square', COMBO_RUN, 67, 0.07, 0.08, 0.045);
  }

  /** Low-life heartbeat (local player only). */
  heartbeat(): void {
    if (!audioSettings.lowHealth) return;
    const ctx = this.begin('heart', 0.3);
    if (!ctx) return;
    // The existing sine pair is below many laptop speakers' range. Give the first pulse a quiet overtone.
    this.tone(ctx, 'triangle', 146, 86, 0.085, 0.035 + 0.035 * Math.max(0, this.healthPressure));
    this.tone(ctx, 'sine', 70, 40, 0.12, 0.2);
    this.tone(ctx, 'sine', 60, 35, 0.14, 0.14, 0.18);
  }

  /** A chest-style jingle for big moments (stage events, challenges). */
  jingle(): void {
    const ctx = this.begin('jingle', 0.4);
    if (!ctx) return;
    chordRun(this.kit, liveHarmony(), 'triangle', JINGLE_RUN, 60, 0.1, 0.1, 0.07);
  }

  /** Something bad starts (curse, event). */
  ominous(): void {
    const ctx = this.begin('ominous', 0.5);
    if (!ctx) return;
    this.tone(ctx, 'sawtooth', 220, 110, 0.6, 0.12);
    this.tone(ctx, 'sawtooth', 233, 116, 0.6, 0.08);
    this.noise(ctx, 0.6, 0.15, 400, 100, 1);
  }

  shoot(): void {
    const ctx = this.begin('shoot', 0.03);
    if (!ctx) return;
    const p = 1 + (Math.random() - 0.5) * 0.12;
    report(this.kit, 'shoot', p, this.posGain);
    this.shell(p, false);
  }

  /** A spent casing from the hero's own gun, on the surface underfoot. Sparse by design. */
  private shell(p: number, heavy: boolean): void {
    const w = weightTuning;
    if (w.casing <= 0 || this.posGain < 0.9 || samples.budget.count > w.casingBusy) return;
    if (this.begin('casing', w.casingGap)) casing(this.kit, this.surface, p, heavy);
  }

  /** `pitch` rises with the combo so long chains sound increasingly frantic. */
  hit(pitch = 1): void {
    const ctx = this.begin('hit', 0.025);
    if (!ctx) return;
    this.noise(ctx, 0.07, 0.35, 1800 * pitch, 600, 2);
    this.tone(ctx, 'triangle', 320 * pitch, 160 * pitch, 0.06, 0.2);
  }

  crit(): void {
    const ctx = this.begin('crit', 0.04);
    if (!ctx) return;
    this.tone(ctx, 'square', 1400, 2400, 0.07, 0.1);
    this.noise(ctx, 0.1, 0.3, 4000, 1500, 3);
  }

  enemyDie(pitch = 1): void {
    this.killed();
    const ctx = this.begin('die', 0.03, 'sfx', Math.min(1.5, pitch));
    if (!ctx) return;
    this.tone(ctx, 'sine', 222 * pitch, 79, 0.145, 0.191);
    this.noise(ctx, 0.19, 0.34, 1180, 194, 0.83);
  }

  /** Every kill in earshot: a burst of them strums the bar's chord, on the next sixteenth when one is close. */
  private killed(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = harmonyTuning;
    const now = ctx.currentTime;
    const n = Math.max(2, Math.min(this.kills.length, t.multiKills));
    this.kills[this.killHead] = now;
    this.killHead = (this.killHead + 1) % this.kills.length;
    if (now - this.lastMulti < t.multiGap) return;
    if (now - this.kills[(this.killHead - n + this.kills.length) % this.kills.length] > t.multiWindow) return;
    this.lastMulti = now;
    this.sweeten('multi');
  }

  /** An elite's shield shatters: glassy crack plus a falling chime. */
  shieldBreak(): void {
    const ctx = this.begin('shieldBreak', 0.08);
    if (!ctx) return;
    this.noise(ctx, 0.3, 0.45, 6000, 1200, 2);
    this.tone(ctx, 'triangle', 1800, 600, 0.25, 0.18);
    this.tone(ctx, 'square', 900, 300, 0.2, 0.08, 0.05);
  }

  // heroes3 lane: the Ronin's sword and the Tinker's bots (samples sword_*, summon, minion_zap in mix.ts cueSamples).
  swordSlash(pitch = 1): void {
    const ctx = this.begin('swordSlash', 0.04);
    if (!ctx) return;
    this.noise(ctx, 0.11, 0.3, 3200 * pitch, 900, 1.5);
    this.tone(ctx, 'triangle', 1900 * pitch, 700 * pitch, 0.08, 0.08);
  }

  swordCombo(pitch = 1): void {
    const ctx = this.begin('swordCombo', 0.12);
    if (!ctx) return;
    this.noise(ctx, 0.2, 0.42, 2600 * pitch, 500, 1.2);
    this.tone(ctx, 'sawtooth', 420 * pitch, 110, 0.18, 0.14);
    this.tone(ctx, 'triangle', 2400 * pitch, 1200, 0.12, 0.07, 0.03);
  }

  swordDash(pitch = 1): void {
    const ctx = this.begin('swordDash', 0.1);
    if (!ctx) return;
    this.noise(ctx, 0.28, 0.35, 700 * pitch, 4200, 2);
    this.tone(ctx, 'triangle', 2800 * pitch, 1500, 0.1, 0.08, 0.2);
  }

  summon(pitch = 1): void {
    const ctx = this.begin('summon', 0.15);
    if (!ctx) return;
    for (let i = 0; i < 4; i++) this.tone(ctx, 'square', (520 + i * 180) * pitch, (560 + i * 200) * pitch, 0.06, 0.05, i * 0.05);
    this.noise(ctx, 0.15, 0.12, 5000, 2500, 3, 0.18);
  }

  // heroes4 lane: Field Hospital, Wrecking Ball and the revive drone's pickup (samples in mix.ts cueSamples).
  fieldHospital(pitch = 1): void {
    const ctx = this.begin('fieldHospital', 0.4);
    if (!ctx) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(ctx, 'triangle', f * pitch, f * pitch, 0.3, 0.07, i * 0.07));
    this.noise(ctx, 0.5, 0.1, 4000, 8000, 3, 0.1);
  }

  wreckingBall(pitch = 1): void {
    const ctx = this.begin('wreckingBall', 0.25);
    if (!ctx) return;
    this.tone(ctx, 'sawtooth', 110 * pitch, 45, 0.4, 0.3);
    this.noise(ctx, 0.5, 0.45, 900, 80, 0.7);
  }

  droneRevive(pitch = 1): void {
    const ctx = this.begin('droneRevive', 0.3);
    if (!ctx) return;
    [392, 523, 784].forEach((f, i) => this.tone(ctx, 'square', f * pitch, f * pitch * 1.02, 0.1, 0.06, i * 0.06));
  }

  minionZap(pitch = 1): void {
    const ctx = this.begin('minionZap', 0.05);
    if (!ctx) return;
    this.tone(ctx, 'square', 1500 * pitch, 2600 * pitch, 0.05, 0.05);
    this.noise(ctx, 0.05, 0.1, 6000, 3000, 4);
  }

  explode(): void {
    const accent = this.blastAccent();
    const ctx = this.begin('explode', 0.05);
    if (!ctx) return;
    blast(this.kit, false, 0.94 + 0.12 * Math.random(), this.posGain, accent);
  }

  bomb(): void {
    const ctx = this.begin('bomb', 0.3);
    if (!ctx) return;
    blast(this.kit, true, 0.98, this.posGain);
  }

  heal(): void {
    const ctx = this.begin('heal', 0.15);
    if (!ctx) return;
    this.tone(ctx, 'triangle', 660, 990, 0.12, 0.08);
  }

  /** UI kit (src/audio/uiKit.ts): one palette for every menu. */
  menuMove(): void {
    this.ui('move');
  }

  menuSelect(): void {
    this.ui('confirm');
  }

  menuBack(): void {
    this.ui('back');
  }

  powerUp(): void {
    const ctx = this.begin('powerUp', 0.2);
    if (!ctx) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(ctx, 'square', f, f, 0.09, 0.1, i * 0.06));
  }

  /** Gear pickup: a quick ratchet. */
  gear(): void {
    const ctx = this.begin('gear', 0.08);
    if (!ctx) return;
    for (let i = 0; i < 3; i++) this.noise(ctx, 0.025, 0.3, 4000, 2500, 4, i * 0.04);
    this.tone(ctx, 'square', 990, 1320, 0.08, 0.08, 0.12);
  }

  /** A legendary card appears: a rising shimmer. */
  legendary(): void {
    const ctx = this.begin('legendary', 0.4);
    if (!ctx) return;
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(ctx, 'triangle', f, f, 0.5, 0.07, i * 0.05));
    this.tone(ctx, 'sine', 2093, 2093, 0.9, 0.06, 0.3);
  }

  /** Slot reel passing an item: a soft click. */
  reelTick(): void {
    const ctx = this.begin('reelTick', 0.035);
    if (!ctx) return;
    const p = 1 + (Math.random() - 0.5) * 0.1;
    this.noise(ctx, 0.015, 0.1, 3800 * p, 2600, 3);
    this.tone(ctx, 'square', 1700 * p, 1500, 0.012, 0.02);
  }

  /** Slot reel landing: a thunk, plus a sparkle that grows with the tier. */
  reelLand(rarity: Rarity = 'common'): void {
    const ctx = this.begin('reelLand', 0.03);
    if (!ctx) return;
    if (rarity === 'legendary') {
      this.tone(ctx, 'sine', 150, 45, 0.35, 0.3);
      this.noise(ctx, 0.25, 0.3, 900, 150, 0.8);
      return;
    }
    this.tone(ctx, 'triangle', 330, 200, 0.07, 0.12);
    this.noise(ctx, 0.04, 0.12, 1400, 700, 2);
    if (rarity === 'uncommon') [988, 1319].forEach((f, i) => this.tone(ctx, 'square', f, f, 0.06, 0.06, 0.04 + i * 0.05));
    if (rarity === 'rare') [1319, 1760, 2637].forEach((f, i) => this.tone(ctx, 'triangle', f, f, 0.45, 0.08, 0.04 + i * 0.06));
  }

  /** Picking a legendary: a big fanfare. */
  legendaryPick(): void {
    const ctx = this.begin('legendaryPick', 0.4);
    if (!ctx) return;
    [392, 523, 659, 784].forEach((f, i) => this.tone(ctx, 'square', f, f, 0.08, 0.1, i * 0.06));
    [1047, 1319, 1568].forEach((f) => this.tone(ctx, 'square', f, f, 0.6, 0.07, 0.26));
    this.noise(ctx, 0.6, 0.25, 6000, 2000, 1, 0.26);
  }

  // Shop: cash-register jingles.
  shopOpen(): void {
    const ctx = this.begin('shopOpen', 0.5);
    if (!ctx) return;
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(ctx, 'square', f, f, 0.07, 0.08, i * 0.05));
    this.tone(ctx, 'triangle', 2093, 2093, 0.5, 0.12, 0.22);
    this.tone(ctx, 'triangle', 2637, 2637, 0.4, 0.06, 0.24);
  }

  buy(): void {
    this.ui('purchase');
  }

  sell(): void {
    const ctx = this.begin('sell', 0.08);
    if (!ctx) return;
    [1568, 1175, 880].forEach((f, i) => this.tone(ctx, 'square', f, f, 0.06, 0.09, i * 0.05));
    this.noise(ctx, 0.08, 0.2, 2500, 1200, 2, 0.15);
  }

  reroll(): void {
    this.ui('flip');
  }

  deny(): void {
    this.ui('error');
  }

  stageClear(): void {
    const ctx = this.begin('clear', 0.5);
    if (!ctx) return;
    [392, 523, 659, 784, 659, 1047].forEach((f, i) =>
      this.tone(ctx, i === 5 ? 'triangle' : 'square', f, f, i === 5 ? 0.4 : 0.1, 0.12, i * 0.09),
    );
  }

  wave(): void {
    const ctx = this.begin('wave', 0.3);
    if (!ctx) return;
    this.tone(ctx, 'sawtooth', 220, 440, 0.25, 0.12);
    this.tone(ctx, 'sawtooth', 330, 660, 0.25, 0.08, 0.05);
  }

  /**
   * Weapon sounds, routed by name from the weapon context. `name|<evo key>`
   * (an evolved weapon's cue) adds that evolution's layer on top.
   */
  weapon(full: string): void {
    const bar = full.indexOf('|');
    const name = bar < 0 ? full : full.slice(0, bar);
    const accent = name !== 'explode' || this.blastAccent();
    const ctx = this.begin('w:' + name, name === 'shoot' ? 0.03 : 0.06);
    if (!ctx) return;
    if (bar >= 0) playEvoLayer(this.kit, full.slice(bar + 1), 0.8);
    const p = 1 + (Math.random() - 0.5) * 0.1;
    if (name === 'explode') blast(this.kit, false, p, this.posGain, accent);
    else report(this.kit, name, p, this.posGain);
    if (name === 'shoot' || name === 'buster') this.shell(p, false);
    else if (name === 'scatter' || name === 'pellets' || name === 'rail') this.shell(p * 0.92, true);
  }

  enemyShoot(): void {
    const ctx = this.begin('eshoot', 0.06);
    if (!ctx) return;
    this.tone(ctx, 'sine', 700, 350, 0.1, 0.07);
  }

  /**
   * Gem harp: every pickup plays the next rising note of the score's scale, starting on the bar's
   * chord. Pickups that come too fast merge (the run climbs further instead), a vacuum becomes one
   * glissando, and a run that ends resolves on a chime (see `listener`). At most four notes ring at once.
   */
  gem(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const verdict = this.harp.pick(ctx.currentTime);
    if (verdict === HARP_MERGED || audioSettings.muted) return;
    const trim = this.tonal(ctx.currentTime);
    if (verdict === HARP_GLISS) {
      if (this.begin('gemGliss', 0)) harpGliss(this.kit, liveHarmony(), harmonyTuning.glissVol * trim, this.harp.glisses - 1);
    } else if (this.begin('gem', 0)) harpNote(this.kit, midiHz(harpMidi(liveHarmony(), this.harp.index)), harmonyTuning.harpVol * trim);
  }

  /** The coin's two notes are the bar's fifth and the root above it. */
  coin(): void {
    const ctx = this.begin('coin', 0.05);
    if (!ctx) return;
    const h = liveHarmony();
    const a = chordHz(h, 2, 67);
    const b = chordHz(h, 3, 67);
    this.tone(ctx, 'square', a, a, 0.05, 0.07);
    this.tone(ctx, 'square', b, b, 0.12, 0.07, 0.05);
  }

  chest(): void {
    const h = liveHarmony();
    // The recording opens on C and G: move it onto the chord's root or fifth.
    const ctx = this.begin('chest', 0.3, 'sfx', tuneRatio(0, h, true));
    if (!ctx) return;
    chordRun(this.kit, h, 'triangle', CHEST_RUN, 60, 0.12, 0.1, 0.05);
  }

  levelUp(): void {
    const h = liveHarmony();
    // The recorded fanfare sits on F with its second and fifth: tune it to the bar, then run up the chord.
    const ctx = this.begin('lvl', 0.2, 'sfx', tuneRatio(5, h, true));
    if (!ctx) return;
    chordRun(this.kit, h, 'square', LEVEL_RUN, 60, 0.08, 0.09, 0.05);
    const top = chordHz(h, 3, 60);
    this.tone(ctx, 'triangle', top, top, 0.3, 0.1, 0.2);
  }

  elite(): void {
    const ctx = this.begin('elite', 0.5);
    if (!ctx) return;
    laneHooks.surround?.('elite'); // a swoosh around you (src/audio/surround.ts)
    this.tone(ctx, 'sawtooth', 160, 120, 0.4, 0.15);
    this.tone(ctx, 'sawtooth', 240, 180, 0.4, 0.1, 0.1);
  }

  boss(): void {
    const ctx = this.begin('boss', 1);
    if (!ctx) return;
    [0, 0.35, 0.7].forEach((d) => this.tone(ctx, 'sawtooth', 110, 70, 0.3, 0.2, d));
    this.noise(ctx, 1.2, 0.3, 200, 80, 0.7);
  }

  bossWindup(): void {
    const ctx = this.begin('bwind', 0.3, 'threat');
    if (!ctx) return;
    // The simultaneous family call already supplies the low roar.
    this.swell(ctx, 'sawtooth', 285, 720, 0.4, 0.15, 0.044);
  }

  portal(): void {
    const ctx = this.begin('portal', 0.5);
    if (!ctx) return;
    this.tone(ctx, 'sine', 200, 1600, 0.5, 0.15);
    this.noise(ctx, 0.5, 0.25, 300, 4000, 2);
  }

  burrow(): void {
    const ctx = this.begin('burrow', 0.7);
    if (ctx) this.noise(ctx, 0.35, 0.12, 220, 70);
  }
  mirrorCopy(): void {
    const ctx = this.begin('mirrorCopy', 0.6);
    if (ctx) this.tone(ctx, 'triangle', 380, 950, 0.3, 0.08);
  }
  swarmScreech(): void {
    const ctx = this.begin('swarmScreech', 1.5);
    if (ctx) this.tone(ctx, 'triangle', 650, 340, 0.4, 0.1);
  }

  telegraph(): void {
    const ctx = this.begin('tele', 0.08);
    if (!ctx) return;
    this.tone(ctx, 'sine', 500, 1100, 0.15, 0.08);
  }

  playerHurt(): void {
    const ctx = this.begin('hurt', 0.1);
    if (!ctx) return;
    this.tone(ctx, 'sawtooth', 420, 90, 0.3, 0.25);
    this.noise(ctx, 0.2, 0.3, 700, 200, 1);
  }

  dash(): void {
    const ctx = this.begin('dash', 0.05);
    if (!ctx) return;
    this.noise(ctx, 0.18, 0.35, 600, 3500, 3);
  }

  spawn(): void {
    const ctx = this.begin('spawn', 0.1);
    if (!ctx) return;
    this.tone(ctx, 'triangle', 200, 400, 0.12, 0.06);
  }

  parry(): void {
    const ctx = this.begin('parry', 0.2);
    if (ctx) { this.tone(ctx, 'triangle', 2300, 900, 0.18, 0.17); this.noise(ctx, 0.1, 0.2, 5000, 1600); }
    this.sweeten('parry');
  }

  perfectDash(): void {
    const ctx = this.begin('perfectDash', 0.3);
    if (ctx) { this.noise(ctx, 0.22, 0.2, 700, 3200); this.tone(ctx, 'sine', 1200, 2400, 0.2, 0.09); }
    this.sweeten('dash');
  }

  jumpPad(): void {
    const ctx = this.begin('jumpPad', 0.2);
    if (ctx) this.tone(ctx, 'triangle', 160, 950, 0.22, 0.14);
  }

  coverBreak(): void {
    const ctx = this.begin('coverBreak', 0.15);
    if (ctx) this.noise(ctx, 0.25, 0.25, 1200, 180);
  }

  goldenLaugh(): void {
    const ctx = this.begin('goldenLaugh', 2);
    if (ctx) { this.tone(ctx, 'square', 700, 950, 0.1, 0.07); this.tone(ctx, 'square', 1000, 650, 0.15, 0.07, 0.12); }
  }

  petLevel(): void {
    const ctx = this.begin('petLevel', 0.3);
    if (ctx) [784, 988, 1175, 1568].forEach((f, i) => this.tone(ctx, 'square', f, f, 0.09, 0.07, i * 0.07));
  }

  teamCharge(pitch = 1): void {
    const ctx = this.begin('teamCharge', 0.4);
    if (ctx) { this.tone(ctx, 'triangle', 300 * pitch, 900 * pitch, 0.35, 0.12); this.tone(ctx, 'sine', 600 * pitch, 1800 * pitch, 0.3, 0.06, 0.05); }
  }

  highFive(): void {
    const ctx = this.begin('highFive', 0.3);
    if (ctx) { this.noise(ctx, 0.06, 0.3, 3000, 1200); [1047, 1319, 1568].forEach((f, i) => this.tone(ctx, 'square', f, f, 0.12, 0.06, 0.05 + i * 0.06)); }
  }

  hitMetal(): void {
    const ctx = this.begin('hitMetal', 0.06);
    if (ctx) { this.tone(ctx, 'triangle', 1700, 600, 0.08, 0.1); this.noise(ctx, 0.06, 0.15, 5000, 1800); }
  }

  eliteDie(): void {
    const ctx = this.begin('eliteDie', 0.18);
    if (ctx) bigDeath(this.kit, this.posGain);
  }

  /** The final three boss explosions lead into its finishing blast. */
  bossFinisher(): void {
    this.silenceBeds(0.51);
    // The boss's dive opens through its last explosions and is clear when the big one lands.
    this.resurface(diveTuning.finisher);
  }

  bossSlam(): void {
    const ctx = this.begin('bossSlam', 0.3);
    if (ctx) { this.noise(ctx, 0.45, 0.45, 350, 60); this.tone(ctx, 'sine', 100, 28, 0.4, 0.4); }
  }

  /** Thunder after a lightning flash: later and quieter when the strike is far (0 = overhead .. 1 = far). */
  thunder(dist: number): void {
    setTimeout(() => {
      if (samples.play('w_storm', { gain: 0.55 * (1 - dist * 0.6), priority: 2, cooldown: 1, limit: 1, variation: 0.15 })) return;
      const ctx = this.begin('thunder', 1);
      if (ctx) this.noise(ctx, 1.2, 0.3 * (1 - dist * 0.6), 400, 60, 1);
    }, 150 + dist * 1600);
  }

  bossRoar(): void {
    const ctx = this.begin('bossRoar', 0.8);
    if (ctx) { this.noise(ctx, 0.7, 0.35, 500, 120, 2); this.tone(ctx, 'sawtooth', 90, 55, 0.7, 0.2); }
  }

  bossPhase(): void {
    const ctx = this.begin('bossPhase', 1);
    if (ctx) this.tone(ctx, 'sawtooth', 110, 660, 0.6, 0.14);
  }

  /** One footfall on what is really underfoot (grass, stone, metal, wood, sand, snow), feet alternating. */
  footstep(ground: string): void {
    const surface = surfaceFor(this.roomId, ground, this.roomId ? groundAudio(this.roomId) : undefined);
    this.surface = surface;
    const id = STEP_SAMPLES[surface];
    const foot = (this.foot ^= 1);
    const recorded = id ? samples.play(id, { gain: weightTuning.stepSample, pan: foot ? 0.1 : -0.1, priority: 0, cooldown: 0.2, limit: 2, variation: 0.12 }) : null;
    this.at(foot ? 0.1 : -0.1, 1);
    if (this.begin('step', 0.2)) step(this.kit, surface, foot, recorded ? weightTuning.stepUnder : 1);
    this.at(0, 1);
  }

  whoosh(pan: number): void {
    this.at(pan, 0.7);
    const ctx = this.begin('whoosh', 0.35);
    if (ctx) this.noise(ctx, 0.13, 0.1, 500, 2600, 1.5);
    this.at(0, 1);
  }

  playerDie(): void {
    const ctx = this.begin('pdie', 0.5);
    if (!ctx) return;
    [523, 392, 330, 262].forEach((f, i) => this.tone(ctx, 'square', f, f * 0.97, 0.18, 0.15, i * 0.16));
  }
}

/** Prebuilt names so hot cues never build strings. */
const SWEET_CUE: Readonly<Record<SweetKind, string>> = { crit: 'sweet:crit', streak: 'sweet:streak', streak2: 'sweet:streak2', multi: 'sweet:multi', parry: 'sweet:parry', dash: 'sweet:dash' };
const DIE_CUE: Readonly<Record<Family, string>> = { robot: 'die:robot', slime: 'die:slime', frog: 'die:frog', bug: 'die:bug', boss: 'die:boss', ghost: 'die:ghost' };
/** Chord tones (0 root, 1 third, 2 fifth, 3 the root above, -1 the fifth below) of the tuned fanfares. */
const EVOLVE_RUN = [0, 1, 2, 3, 4, 5, 6];
const COMBO_RUN = [0, 1, 2, 3];
const JINGLE_RUN = [1, 2, 3, 2, 4];
const CHEST_RUN = [0, 1, 2, 3, 4];
const LEVEL_RUN = [-1, 0, 1, 2];

export const sfx = new Sfx();

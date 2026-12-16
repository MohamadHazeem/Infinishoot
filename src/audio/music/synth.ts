import type { Patch } from './composition';
import { makeKit, drumDuration, type Drum } from './drums';

// Amplitude of the fundamental and each overtone. Zero DC throughout.
const toneColours: Partial<Record<Patch, number[]>> = {
  // A hollow flute, struck electric tine and narrow pulse. Reuse the existing
  // wavetable oscillator and envelope budget for contrasting solo colours.
  flute: [0, 1, 0.23, 0.09, 0.04, 0.035, 0.013, 0.028, 0, 0.024, 0.014, 0.009],
  tine: [0, 1, 0.11, 0.31, 0.04, 0.09, 0, 0.068, 0.025, -0.07, 0, -0.062, 0.028, 0.048, 0, -0.035, 0, 0.02],
  pulse: [0, 1, 0.71, 0.34, 0, -0.2, -0.22, -0.12, 0, 0.08, 0.07, 0.05, 0, -0.07, -0.09, -0.05, 0, 0.048, 0.056, 0.036],
  wide: [0, 1, 0.34, 0.29, 0.13, 0.12, 0.08, 0.045, 0.05, 0.03, 0.014],
  pluck: [0, 1, 0.62, 0.21, 0.4, 0.22, 0.12, 0.06, 0.14, 0.09, 0.04, -0.09, -0.06, -0.045, 0, 0.064, 0.038, 0, -0.032],
  organ: [0, 1, 0.55, 0.34, 0.26, 0, 0.12, 0, 0.09],
  square: [0, 1, 0.06, 0.39, 0.04, 0.18, 0, 0.085, 0, 0.045],
  sawtooth: [0, 1, 0.52, 0.33, 0.25, 0.18, 0.15, 0.12, 0.1, 0.09, 0.075, 0.06],
  brass: [0, 1, 0.68, 0.49, 0.38, 0.29, 0.21, 0.15, 0.12, 0.096, 0.075, -0.068, -0.085, -0.075, -0.05, -0.03, 0, 0.032, 0.026, 0.02],
  reed: [0, 1, 0.18, 0.53, 0.14, 0.22, 0.22, 0.12, 0.06, 0.095, 0.02, -0.09, -0.026, -0.058, 0, 0.052, 0.018, 0.036, 0, -0.022],
  finger: [0, 1, 0.39, 0.22, 0.045, 0.11, 0.06, 0.015],
  growl: [0, 1, 0.55, 0.61, 0.37, 0.21, 0.14, 0.17, 0.12, 0.08, 0.04],
};

export const musicTuning = {
  lookahead: 0.15,
  crossfade: 0.65,
  pickup: 0.07,
  maxVoices: 96,
  padDuck: 0.38,
  menuCut: 2400,
  menuLevel: 0.58,
  doubleLevel: 0.32,
  doubleCents: 5,
};

const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12);
interface Voice {
  until: number;
  nodes: AudioNode[];
}

/** Fixed voice bookkeeping, one reusable noise buffer, no timers or per-note closures. */
export class MusicSynth {
  private readonly voices: Voice[] = Array.from({ length: musicTuning.maxVoices }, () => ({
    until: 0,
    nodes: [],
  }));
  private readonly noise: AudioBuffer;
  private readonly kit: Record<Drum, AudioBuffer>;
  readonly output: DynamicsCompressorNode;
  peakVoices = 0;
  droppedVoices = 0;

  constructor(
    readonly ctx: AudioContext,
    dest: AudioNode,
  ) {
    this.kit = makeKit(ctx);
    this.output = ctx.createDynamicsCompressor();
    this.output.threshold.value = -9;
    this.output.knee.value = 6;
    this.output.ratio.value = 4;
    this.output.attack.value = 0.003;
    this.output.release.value = 0.12;
    this.output.connect(dest);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    let seed = 42;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      data[i] = (seed >>> 0) / 0x80000000 - 1;
    }
  }

  reap(): void {
    for (const voice of this.voices) {
      if (voice.until > 0 && voice.until <= this.ctx.currentTime) {
        for (const node of voice.nodes) node.disconnect();
        voice.nodes.length = 0;
        voice.until = 0;
      }
    }
  }

  private reserve(end: number): Voice | null {
    let free: Voice | null = null;
    let count = 0;
    for (const voice of this.voices) {
      if (voice.until > 0) count++;
      else if (!free) free = voice;
    }
    if (!free) {
      this.droppedVoices++;
      return null;
    }
    free.until = end + 0.03;
    this.peakVoices = Math.max(this.peakVoices, count + 1);
    return free;
  }

  private readonly waves = new Map<Patch, PeriodicWave>();

  /** Tables encode instrument spectra, not rendered notes. WebAudio supplies the
   * band-limited octaves. Dynamics, brightness, articulation and pitch stay live. */
  private carrier(osc: OscillatorNode, patch: Patch): void {
    const partials = toneColours[patch];
    if (!partials || !this.ctx.createPeriodicWave) {
      osc.type =
        patch === 'triangle' || patch === 'sawtooth' || patch === 'square' ? patch : 'sine';
      return;
    }
    let wave = this.waves.get(patch);
    if (!wave) {
      wave = this.ctx.createPeriodicWave(
        new Float32Array(partials.length),
        new Float32Array(partials),
      );
      this.waves.set(patch, wave);
    }
    osc.setPeriodicWave(wave);
  }

  note(dest: AudioNode, patch: Patch, midi: number, t: number, dur: number, vol: number, solo = false): void {
    const pad = patch === 'wide';
    const bass = patch === 'finger' || patch === 'growl';
    const tine = patch === 'tine';
    const struck = tine || patch === 'bell' || patch === 'pluck' || patch === 'mallet';
    const end = t + dur + (pad ? 0.23 : struck ? 0.11 : 0.028);
    const voice = this.reserve(end);
    if (!voice) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator(),
      env = ctx.createGain();
    const hz = midiHz(midi);
    const attack = Math.min(dur / 4, pad ? 0.105 : patch === 'flute' ? 0.032 : struck || bass ? 0.003 : 0.014);
    const peak = vol * (pad ? 0.48 : solo ? 0.92 : 1);
    this.carrier(osc, patch);
    osc.frequency.value = hz;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(peak, t + attack);
    env.gain.exponentialRampToValueAtTime(
      peak * (tine ? 0.53 : struck ? 0.3 : pad ? 0.84 : 0.73),
      t + dur * 0.53,
    );
    env.gain.exponentialRampToValueAtTime(peak * (tine ? 0.24 : struck ? 0.095 : bass ? 0.36 : 0.61), t + dur);
    env.gain.exponentialRampToValueAtTime(0.00001, end);
    // A quiet, late second player, through the same envelope and filter.
    // Keep the centre strong on mono speakers. Pads and bass already have
    // their own articulation, and the FM bells need no doubling.
    if (solo && !pad && !bass && patch !== 'bell' && patch !== 'mallet') {
      const double = ctx.createOscillator(), trim = ctx.createGain(), side = ctx.createStereoPanner();
      this.carrier(double, patch);
      double.frequency.value = hz;
      double.detune.setValueAtTime(-9, t);
      double.detune.linearRampToValueAtTime(musicTuning.doubleCents, t + Math.min(0.06, dur * 0.45));
      trim.gain.value = musicTuning.doubleLevel;
      side.pan.value = 0.94;
      double.connect(trim).connect(side).connect(env);
      double.start(t + Math.min(0.009, dur * 0.1));
      double.stop(end);
      voice.nodes.push(double, trim, side);
    }
    if (solo && (patch === 'brass' || patch === 'reed' || patch === 'flute')) {
      const flute = patch === 'flute';
      this.noiseHit(dest, t, Math.min(dur, flute ? 0.15 : 0.076), peak * (flute ? 0.42 : 0.34), flute ? 5200 : 3900);
    }
    osc.connect(env);
    voice.nodes.push(osc, env);
    if (bass || patch === 'pluck' || patch === 'brass' || patch === 'reed') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = bass ? 2.2 : 1.4;
      filter.frequency.setValueAtTime(Math.min(10500, hz * (bass ? 15 : 16)), t);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(200, hz * (bass ? 1.65 : patch === 'brass' ? 4.5 : 3.25)),
        t + dur * 0.86,
      );
      env.connect(filter).connect(dest);
      voice.nodes.push(filter);
    } else env.connect(dest);
    if (pad || patch === 'bell' || patch === 'mallet') {
      const second = ctx.createOscillator();
      voice.nodes.push(second);
      if (pad) {
        this.carrier(second, patch);
        second.frequency.value = hz;
        osc.detune.value = -5;
        second.detune.setValueAtTime(3, t);
        second.detune.linearRampToValueAtTime(8, t + dur);
        second.connect(env);
      } else {
        const mod = ctx.createGain();
        const bell = patch === 'bell';
        second.frequency.value = hz * (bell ? 2.008 : 3.996);
        mod.gain.setValueAtTime(hz * (bell ? 2.9 : 4.1), t);
        mod.gain.exponentialRampToValueAtTime(hz * 0.024, t + Math.min(bell ? 0.39 : 0.088, dur));
        second.connect(mod).connect(osc.frequency);
        voice.nodes.push(mod);
      }
      second.start(t);
      second.stop(end);
    } else if (patch !== 'organ') {
      // Tongued attacks approach pitch from below. A delayed vibrato only blooms on held notes.
      osc.detune.setValueAtTime(tine ? 9 : bass || struck ? 27 : patch === 'flute' ? -19 : -38, t);
      osc.detune.linearRampToValueAtTime(0, t + Math.min(0.044, dur * 0.22));
      if (!bass && !struck && dur > 0.28) {
        const lfo = ctx.createOscillator(),
          depth = ctx.createGain();
        lfo.frequency.value = 4.9 + (midi % 5) * 0.11;
        depth.gain.setValueAtTime(0, t + 0.14);
        depth.gain.linearRampToValueAtTime(patch === 'reed' ? 23 : 12, t + dur * 0.86);
        lfo.connect(depth).connect(osc.detune);
        lfo.start(t);
        lfo.stop(end);
        voice.nodes.push(lfo, depth);
      }
    }
    osc.start(t);
    osc.stop(end);
  }

  drum(dest: AudioNode, id: Drum, t: number, accent = 1, rate = 1): void {
    const buffer = this.kit[id];
    const voice = this.reserve(t + drumDuration[id] / rate);
    if (!voice) return;
    const src = this.ctx.createBufferSource(),
      gain = this.ctx.createGain();
    src.buffer = buffer;
    if (src.playbackRate) src.playbackRate.value = rate;
    gain.gain.value = accent;
    src.connect(gain).connect(dest);
    voice.nodes.push(src, gain);
    src.start(t);
  }
  noiseHit(
    dest: AudioNode,
    t: number,
    dur: number,
    vol: number,
    hz: number,
    highpass = false,
  ): void {
    const voice = this.reserve(t + dur);
    if (!voice) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = highpass ? 'highpass' : 'bandpass';
    filter.frequency.value = hz;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(vol, t + Math.min(0.0015, dur / 4));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(env).connect(dest);
    src.start(t, (t * 0.137) % 0.5);
    src.stop(t + dur);
    voice.nodes.push(src, filter, env);
  }

  kick(dest: AudioNode, t: number): void {
    this.drum(dest, 'kick', t);
  }

  snare(dest: AudioNode, t: number, accent = 1): void {
    this.drum(dest, 'snare', t, accent);
  }
}

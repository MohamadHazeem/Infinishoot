import { sfx } from './sfx';
import { samples } from './samples';
import { soundTuning } from './mix';

export const ambienceSettings = { volume: 0.45 };
export { roomTuning } from './space';
import { bedChannel, impulseChannel, roomFor, roomTuning } from './space';
// The recordings are normalized to -30 LUFS on decode. Let the local
// recording carry the scene. Wind, weather and menu levels stay separate.
export const ambienceTuning = { field: 1.28, air: 0.62, rain: 0.57, quiet: 0.17, crowded: 0.82 };

export function fieldLevel(quiet: boolean, crowd: number): number {
  const t = ambienceTuning;
  if (quiet) return t.quiet;
  // Three steps keep small count changes from restarting the crossfade.
  return t.field * (crowd >= 80 ? t.crowded : crowd >= 48 ? (1 + t.crowded) / 2 : 1);
}

interface Loop {
  source: AudioBufferSourceNode;
  gain: GainNode;
  target: number;
}
class AmbienceAudio {
  areaMusic = '';
  private rain = 0;
  private loops = new Map<string, Loop>();
  private ids: string[] = [];
  private room = '';
  private areaId = 'amb_meadow';
  private textureId = '';
  private textures = new Map<string, AudioBuffer>();
  private impulses = new Map<string, AudioBuffer>();
  private ctx: AudioContext | null = null;
  private node: AudioNode | null = null;
  /** Graphics/weather can call this on every machine; zero stops the rain bed. */
  setRain(amount: number): void {
    this.rain = Number.isFinite(amount) ? Math.max(0, Math.min(1, amount)) : 0;
  }

  update(bed: string, active: boolean, quiet: boolean): void {
    if (!this.ctx) {
      const output = sfx.output('ambience');
      if (!output) return;
      this.ctx = output.ctx;
      this.node = output.node;
    }
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const biome = roomFor(bed, this.areaMusic);
    if (this.room !== biome) {
      const tuning = roomTuning[biome] ?? roomTuning.meadow;
      let impulse = this.impulses.get(biome);
      if (!impulse) {
        impulse = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * tuning.seconds), ctx.sampleRate);
        for (let channel = 0; channel < 2; channel++) {
          impulseChannel(impulse.getChannelData(channel), ctx.sampleRate, tuning, channel);
        }
        this.impulses.set(biome, impulse);
      }
      sfx.setReverb(impulse, tuning.wet, biome);
      this.room = biome;
      this.areaId = 'amb_' + bed;
      this.textureId = 'air:' + biome;
    }
    const volume = active ? ambienceSettings.volume : 0;
    const field = volume * fieldLevel(quiet, sfx.crowd);
    const air = volume * (quiet ? ambienceTuning.quiet : ambienceTuning.air);
    const rain = volume * this.rain * (quiet ? ambienceTuning.quiet : ambienceTuning.rain);
    const areaId = this.areaId;
    if (volume > 0) {
      this.start(areaId);
      if (!this.loops.has(this.textureId)) {
        let texture = this.textures.get(biome);
        if (!texture) {
          texture = ctx.createBuffer(2, 93216, 12000);
          for (let ch = 0; ch < 2; ch++) bedChannel(texture.getChannelData(ch), 12000, biome, ch);
          this.textures.set(biome, texture);
        }
        this.start(this.textureId, texture);
      }
    }
    if (rain > 0) this.start('amb_rain');
    for (let i = this.ids.length - 1; i >= 0; i--) {
      const id = this.ids[i];
      const loop = this.loops.get(id);
      if (!loop) continue;
      const target = id === areaId ? field : id === this.textureId ? air : id === 'amb_rain' ? rain : 0;
      if (target !== loop.target) {
        const gain = loop.gain.gain;
        gain.cancelScheduledValues(ctx.currentTime);
        gain.setValueAtTime(gain.value, ctx.currentTime);
        gain.linearRampToValueAtTime(target, ctx.currentTime + soundTuning.crossfade);
        loop.target = target;
      }
      if (target === 0 && loop.gain.gain.value < 0.0001) {
        loop.source.stop();
        loop.source.disconnect();
        loop.gain.disconnect();
        this.loops.delete(id);
        this.ids.splice(i, 1);
      }
    }
  }

  private start(id: string, generated?: AudioBuffer): void {
    if (this.loops.has(id)) return;
    const buffer = generated ?? samples.buffer(id);
    if (!buffer) return;
    const source = this.ctx!.createBufferSource();
    const gain = this.ctx!.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = 0;
    source.connect(gain).connect(this.node!);
    source.start();
    this.ids.push(id);
    this.loops.set(id, { source, gain, target: -1 });
  }
}
export const ambience = new AmbienceAudio();

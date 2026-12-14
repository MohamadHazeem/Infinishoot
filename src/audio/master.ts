import { limiterCurve } from './loudness';

export const mixTuning = {
  drive: 2.1,
  music: 1.35,
  space: 0.42,
  glueDb: -16,
  glueRatio: 2.1,
  attack: 0.022,
  release: 0.16,
};

export function eq(
  ctx: BaseAudioContext,
  type: BiquadFilterType,
  hz: number,
  db: number,
  q = 0.71,
) {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = hz;
  filter.Q.value = q;
  filter.gain.value = db;
  return filter;
}

/** Short punch through the glue stage, followed by a linked inter-sample limiter.
 * The oversampled safety path is audible immediately, including on older hosts. */
export async function masterChain(
  ctx: BaseAudioContext,
  master: GainNode,
  fader: GainNode,
): Promise<boolean> {
  const drive = ctx.createGain();
  drive.gain.value = mixTuning.drive;
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = mixTuning.glueDb;
  glue.knee.value = 9;
  glue.ratio.value = mixTuning.glueRatio;
  glue.attack.value = mixTuning.attack;
  glue.release.value = mixTuning.release;
  // Put compression before the user fader so turning down preserves the balance.
  const safe = ctx.createWaveShaper ? ctx.createWaveShaper() : ctx.createDynamicsCompressor();
  if ('curve' in safe) {
    safe.curve = limiterCurve();
    safe.oversample = '4x';
  } else {
    safe.threshold.value = -2;
    safe.knee.value = 0;
    safe.ratio.value = 20;
    safe.attack.value = 0;
    safe.release.value = 0.05;
  }
  master
    .connect(eq(ctx, 'highpass', 26, 0))
    .connect(eq(ctx, 'peaking', 320, -1.3))
    .connect(eq(ctx, 'highshelf', 8400, 1))
    .connect(drive)
    .connect(glue);
  glue.connect(fader).connect(safe).connect(ctx.destination);
  if (!ctx.audioWorklet) return false;
  try {
    await ctx.audioWorklet.addModule(new URL('./peak.worklet.js', import.meta.url).href);
    const limit = new AudioWorkletNode(ctx, 'infinishoot-peak', {
      outputChannelCount: [2],
      channelCount: 2,
      channelCountMode: 'explicit',
    });
    limit.onprocessorerror = () => {
      limit.disconnect();
      fader.connect(safe).connect(ctx.destination);
    };
    fader.connect(limit).connect(ctx.destination);
    safe.disconnect();
    fader.disconnect(safe);
    // Passive observation only. The dev recorder owns the tap and its lifetime.
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      const dev = window as Window & { __listenMaster?: (out: AudioNode, pre: AudioNode, glue: DynamicsCompressorNode) => void };
      dev.__listenMaster?.(limit, fader, glue);
    }
    return true;
  } catch (error) {
    if (import.meta.env?.DEV) console.error(String(error));
    return false;
  }
}

/** Two crossfading convolution returns. Retire the old IR after its input decays.
 * Bass stays dry. Music joins downstream of its own sidechain and volume fader. */
export class RoomSend {
  private readonly feed: BiquadFilterNode;
  private active = 0;
  private readonly returns;

  constructor(
    private ctx: BaseAudioContext,
    effects: AudioNode,
    score: AudioNode,
    dest: AudioNode,
  ) {
    this.feed = eq(ctx, 'highpass', 185, 0);
    const bleed = ctx.createGain();
    bleed.gain.value = mixTuning.space;
    score.connect(bleed).connect(this.feed);
    effects.connect(this.feed);
    this.returns = [0, 1].map(() => {
      const verb = ctx.createConvolver(),
        level = ctx.createGain();
      level.gain.value = 0;
      verb.normalize = false;
      verb.connect(level).connect(dest);
      return { verb, level };
    });
  }

  change(impulse: AudioBuffer, wet: number): void {
    const t = this.ctx.currentTime;
    const old = this.returns[this.active];
    if (old.verb.buffer) {
      this.feed.disconnect(old.verb);
      old.level.gain.setTargetAtTime(0, t, 0.19);
    }
    this.active ^= 1;
    const { verb, level } = this.returns[this.active];
    verb.buffer = impulse;
    this.feed.connect(verb);
    level.gain.setTargetAtTime(wet, t, 0.08);
  }
}

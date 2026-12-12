/** Generate one kit at unlock. Short envelopes are written into PCM so a snare
 * with two shells, wires and clap reflections still costs one scheduled source. */
export type Drum = 'kick' | 'snare' | 'hat' | 'open' | 'crash' | 'tom';
export const drumDuration = {
  kick: 0.36,
  snare: 0.32,
  hat: 0.065,
  open: 0.24,
  crash: 0.94,
  tom: 0.38,
};
const tau = Math.PI * 2;

export function drumSamples(id: Drum, data: Float32Array, rate: number): void {
  let seed = 182,
    last = 0,
    pink = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const noise = seed / 2147483648;
    const bright = noise - last;
    last = noise;
    pink += 0.34 * (noise - pink);
    let y;
    if (id === 'kick' || id === 'tom') {
      const kick = id === 'kick';
      // Integrated exponential drop with a short click, followed by the shell resonance.
      const phase = tau * ((kick ? 49 : 109) * t + (kick ? 2.4 : 1.65) * (1 - Math.exp(-t * 46)));
      const shell = Math.sin(phase) + (kick ? 0.21 : 0.38) * Math.sin(phase * (kick ? 2 : 1.56));
      y = Math.tanh(shell * 1.75) * Math.exp(-t * 14) + bright * 0.26 * Math.exp(-t * 340);
    } else if (id === 'snare') {
      const membranes =
        Math.sin(tau * (181 * t + 0.81 * (1 - Math.exp(-90 * t)))) + 0.56 * Math.sin(tau * 324 * t);
      const flam = t < 0.023 ? Math.exp(-(t % 0.011) * 215) : Math.exp(-(t - 0.023) * 43);
      y =
        0.4 * membranes * Math.exp(-t * 28) +
        (noise - pink * 0.75) * (0.41 * Math.exp(-t * 21) + 0.31 * flam);
    } else {
      const shimmer =
        Math.sin(tau * 4371 * t + Math.sin(tau * 2401 * t) * 2.2) +
        Math.sin(tau * 7583 * t + Math.sin(tau * 3373 * t) * 1.6);
      const decay = id === 'crash' ? 6 : id === 'open' ? 24 : 86;
      y = (0.37 * bright + 0.14 * shimmer * Math.exp(-32 * t)) * Math.exp(-t * decay);
    }
    data[i] = y * Math.min(1, i / (0.0006 * rate), (data.length - i - 1) / (0.009 * rate));
  }
}

export function makeKit(ctx: BaseAudioContext): Record<Drum, AudioBuffer> {
  const kit = {} as Record<Drum, AudioBuffer>;
  for (const id of Object.keys(drumDuration) as Drum[]) {
    const buf = ctx.createBuffer(1, Math.ceil(drumDuration[id] * ctx.sampleRate), ctx.sampleRate);
    drumSamples(id, buf.getChannelData(0), ctx.sampleRate);
    kit[id] = buf;
  }
  return kit;
}

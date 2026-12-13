// Standalone Web Audio module. No imports, messages, locks or allocations on the render thread.
// 4x polyphase windowed sinc detector, stereo-linked 2 ms lookahead, linear attack and
// 85 ms release. Leave reconstruction margin for resamplers with a different kernel.
export class PeakGuard {
  constructor(rate) {
    this.ceiling = 10 ** (-1.8 / 20);
    this.attack = Math.ceil(rate * 0.002);
    this.delay = this.attack + 32;
    this.release = 1 - Math.exp(-1 / (rate * 0.085));
    this.mask = 2 ** Math.ceil(Math.log2(this.delay + 2)) - 1;
    this.left = new Float32Array(this.mask + 1);
    this.right = new Float32Array(this.mask + 1);
    this.kernel = new Float32Array(96);
    let bound = 1;
    for (let p = 0; p < 3; ++p) {
      let sum = 0,
        absolute = 0;
      for (let i = 0; i < 32; ++i) {
        const x = Math.PI * (i - 15 - (p + 1) / 4);
        const w = (Math.sin(x) / x) * (0.42 + 0.5 * Math.cos(x / 16) + 0.08 * Math.cos(x / 8));
        this.kernel[32 * p + i] = w;
        sum += w;
        absolute += Math.abs(w);
      }
      for (let i = 0; i < 32; ++i) this.kernel[32 * p + i] /= sum;
      bound = Math.max(bound, absolute / sum);
    }
    // If the last 32 samples are all this small no phase can exceed the ceiling.
    this.safe = this.ceiling / bound;
    // Monotonic queue of pending peaks. A smaller sustained overload must
    // not keep a much louder transient's attenuation latched indefinitely.
    this.values = new Float64Array(this.mask + 1);
    this.expires = new Float64Array(this.mask + 1);
    this.start = this.end = this.frame = 0;
    this.check = this.head = this.slope = 0;
    this.gain = this.goal = 1;
  }

  render(l, r, outL, outR) {
    const mask = this.mask,
      left = this.left,
      right = this.right,
      fir = this.kernel;
    for (let frame = 0; frame < outL.length; frame++) {
      const h = this.head;
      const a = (left[h] = l ? l[frame] : 0);
      const b = (right[h] = r ? r[frame] : a);
      let peak = Math.max(Math.abs(a), Math.abs(b));
      if (peak > this.safe) this.check = 32;
      if (this.check > 0) {
        this.check--;
        for (let phase = 0; phase < 96; phase += 32) {
          let sumL = 0,
            sumR = 0;
          for (let i = 0; i < 32; ++i) {
            const j = (h - i) & mask;
            sumL += fir[phase + i] * left[j];
            sumR += fir[phase + i] * right[j];
          }
          peak = Math.max(peak, Math.abs(sumL), Math.abs(sumR));
        }
      }
      if (this.start !== this.end && this.expires[this.start] <= this.frame) {
        this.start = (this.start + 1) & mask;
      }
      if (peak > this.ceiling) {
        while (this.end !== this.start && this.values[(this.end - 1) & mask] <= peak) {
          this.end = (this.end - 1) & mask;
        }
        this.values[this.end] = peak;
        this.expires[this.end] = this.frame + this.delay + 1;
        this.end = (this.end + 1) & mask;
      }
      this.frame++;
      const target = this.start === this.end ? 1 : this.ceiling / this.values[this.start];
      if (target < this.goal) this.slope = Math.max(this.slope, (this.gain - target) / this.attack);
      this.goal = target;
      if (this.gain > target) this.gain = Math.max(target, this.gain - this.slope);
      else {
        this.slope = 0;
        this.gain += (target - this.gain) * this.release;
      }
      const read = (h - this.delay) & mask;
      outL[frame] = left[read] * this.gain;
      outR[frame] = right[read] * this.gain;
      this.head = (h + 1) & mask;
    }
  }
}

if (typeof registerProcessor === 'function') {
  registerProcessor(
    'infinishoot-peak',
    class extends AudioWorkletProcessor {
      constructor() {
        super();
        this.guard = new PeakGuard(sampleRate);
      }

      process(inputs, outputs) {
        this.guard.render(inputs[0][0], inputs[0][1], outputs[0][0], outputs[0][1]);
        return true;
      }
    },
  );
}

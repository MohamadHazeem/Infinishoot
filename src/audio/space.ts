/** The room belongs to the arena even when a boss takes over the score. Some
 * islands share a field recording. Their reflections and local beds differ. */
const separate: ReadonlySet<string> = new Set(['factory', 'ruins', 'candy']);
export function roomFor(bed: string, areaMusic: string): string {
  return bed !== 'raid' && separate.has(areaMusic) ? areaMusic : bed;
}

interface Room {
  seconds: number;
  decay: number;
  wet: number;
  dark: number;
  pre: number;
}
export const roomTuning: Readonly<Record<string, Room>> = {
  raid: { seconds: 1.8, decay: 2.4, wet: 0.16, dark: 0.7, pre: 0.032 },
  meadow: { seconds: 0.39, decay: 3.2, wet: 0.095, dark: 0.22, pre: 0.019 },
  dunes: { seconds: 0.19, decay: 4, wet: 0.058, dark: 0.5, pre: 0.028 },
  peaks: { seconds: 1.62, decay: 2.6, wet: 0.19, dark: 0.22, pre: 0.061 },
  magma: { seconds: 0.85, decay: 3, wet: 0.12, dark: 0.78, pre: 0.021 },
  neon: { seconds: 1.05, decay: 2.8, wet: 0.14, dark: 0.41, pre: 0.026 },
  sky: { seconds: 0.54, decay: 3.5, wet: 0.075, dark: 0.1, pre: 0.045 },
  factory: { seconds: 0.68, decay: 2.5, wet: 0.16, dark: 0.24, pre: 0.012 },
  ruins: { seconds: 1.92, decay: 2.7, wet: 0.18, dark: 0.72, pre: 0.035 },
  candy: { seconds: 0.49, decay: 3.4, wet: 0.11, dark: 0.3, pre: 0.016 },
  halloween: { seconds: 1.31, decay: 2.4, wet: 0.17, dark: 0.65, pre: 0.041 },
};

function noise(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) | 0) / 2147483648;
}

/** First reflections arrive at unequal times on each side. The diffuse field
 * loses high frequencies as it decays. Unit energy keeps long spaces in check. */
export function impulseChannel(
  data: Float32Array,
  rate: number,
  room: Room,
  channel: number,
): void {
  const random = noise(811 + channel * 197);
  const pre = Math.round(rate * room.pre);
  let low = 0,
    energy = 0;
  for (let i = pre; i < data.length; i++) {
    const u = (i - pre) / (data.length - pre);
    const damping = room.dark + (1 - room.dark) * u;
    low += (random() - low) * (1 - damping);
    const y = low * Math.min(1, u * 22) * (1 - u) ** room.decay;
    data[i] = y;
    energy += y * y;
  }
  const scale = 0.79 / Math.sqrt(energy || 1);
  for (let i = pre; i < data.length; i++) data[i] *= scale;
  for (let k = 0; k < 5; k++) {
    const i = pre + Math.round(rate * (k * 0.009 + (1 + random()) * 0.0028));
    data[i] += (k % 2 ? -1 : 1) * 0.44 * 0.72 ** k;
  }
}

// Wind centre / level / rustle centre / duration / events per loop.
// The field recording supplies birds and other pitched details.
const textures: Record<string, readonly [number, number, number, number, number]> = {
  meadow: [630, 0.015, 1820, 0.44, 6], // leaves
  dunes: [330, 0.035, 3510, 0.023, 22], // sand grains
  peaks: [1160, 0.018, 1870, 0.46, 3], // ice
  magma: [136, 0.055, 460, 0.24, 16], // bubbling vents
  factory: [181, 0.036, 710, 0.078, 16], // ratchet
  neon: [124, 0.038, 1290, 0.18, 4],
  candy: [640, 0.016, 545, 0.09, 9],
  ruins: [211, 0.04, 1060, 0.39, 6],
  sky: [420, 0.036, 1520, 0.36, 2],
  halloween: [275, 0.03, 490, 0.67, 3],
  raid: [123, 0.04, 92, 0.58, 4],
};

/** A second, seamless clock under the recordings. Works with the sample pack
 * offline. Wind and short bursts of filtered noise, generated once per room. */
export function bedChannel(data: Float32Array, rate: number, id: string, channel: number): void {
  const [hz, gain, strike, duration, count] = textures[id] ?? textures.meadow;
  const random = noise(553 + channel * 13 + hz);
  const pole = 2 * Math.sin((Math.PI * hz) / rate);
  let low = 0,
    band = 0,
    level = 0,
    target = 0;
  for (let i = 0; i < data.length; i++) {
    if (i % 1024 === 0) target = (random() * 0.4 + 0.6) * gain;
    level += (target - level) * 0.002;
    low += pole * band;
    band += pole * (random() - low - 0.45 * band);
    data[i] = band * level;
  }
  for (let k = 0; k < count; k++) {
    const at = Math.floor(
      ((k + 0.5 + random() * (id === 'factory' ? 0.02 : 0.39)) * data.length) / count,
    );
    const freq = strike * (1 + 0.19 * random());
    // Excite a damped resonator with fresh noise. Keep the poles inside
    // the unit circle even for a very short, high sand tick.
    const radius = Math.exp(-Math.PI * freq * 0.48 / rate);
    const a = 2 * radius * Math.cos(2 * Math.PI * freq / rate);
    const b = radius * radius;
    let prev = 0, older = 0, input = 0;
    for (let i = 0; i < duration * rate; i++) {
      const u = i / (duration * rate);
      const sample = random();
      const y = a * prev - b * older + (1 - radius) * (sample - input);
      input = sample;
      older = prev;
      prev = y;
      data[(at + i) % data.length] += y * 0.085 * Math.min(1, u * 12) * (1 - u) ** 2;
    }
  }
  for (let i = 0; i < rate / 4; i++) {
    data[i] *= (i * 4) / rate;
    data[data.length - 1 - i] *= (i * 4) / rate;
  }
}

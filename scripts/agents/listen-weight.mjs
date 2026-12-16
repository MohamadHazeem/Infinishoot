// node scripts/agents/listen-weight.mjs shots/v3r6-audio/before shots/v3r6-audio/after
// Impact weight and tonal-layer evidence from listen.mjs recordings (WAV + capture sidecar), no browser.
// Per scene: how far hard hits, blasts and big deaths rise out of the mix (broadband and below 120 Hz),
// how much energy sits in the band the telegraphs own, and how often each new cue played.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const IMPACTS = { hit: ['impact'], blast: ['explode', 'w:explode', 'bomb'], charge: ['w:chargeShot'], big: ['eliteDie', 'die:boss', 'bossSlam'] };
const COUNTS = ['gem', 'gemGliss', 'gemChime', 'sweet:crit', 'sweet:streak', 'sweet:streak2', 'sweet:multi', 'sweet:parry', 'sweet:dash', 'casing', 'step', 'dive', 'impact', 'explode', 'lvl', 'combo', 'coin'];

export function readWav(file) {
  const b = readFileSync(file);
  let at = 12, fmt = null, data = null;
  while (at + 8 <= b.length && !(fmt && data)) {
    const id = b.toString('latin1', at, at + 4), size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') fmt = { tag: b.readUInt16LE(at + 8), ch: b.readUInt16LE(at + 10), rate: b.readUInt32LE(at + 12), bits: b.readUInt16LE(at + 22) };
    if (id === 'data') data = b.subarray(at + 8, Math.min(b.length, at + 8 + size));
    at += 8 + size + (size & 1);
  }
  if (!fmt || !data || fmt.bits !== 32) throw Error('expected a 32-bit float WAV: ' + file);
  const n = Math.floor(data.length / 4 / fmt.ch);
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let c = 0; c < fmt.ch; c++) s += data.readFloatLE((i * fmt.ch + c) * 4);
    mono[i] = s / fmt.ch;
  }
  return { rate: fmt.rate, mono };
}

/** RBJ biquad, run in place on a copy. */
export function biquad(x, rate, type, hz, q = Math.SQRT1_2) {
  const w = (2 * Math.PI * hz) / rate, c = Math.cos(w), a = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === 'lowpass') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
  else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  const a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
const twice = (x, rate, type, hz) => biquad(biquad(x, rate, type, hz), rate, type, hz);
const db = (p) => 10 * Math.log10(Math.max(p, 1e-12));
const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : null);
function power(x, from, to) {
  from = Math.max(0, from | 0); to = Math.min(x.length, to | 0);
  let s = 0;
  for (let i = from; i < to; i++) s += x[i] * x[i];
  return to > from ? s / (to - from) : 0;
}
/** Loudest `ms` inside [t - 0.06, t + 0.16] against the 250 ms before it, in dB. Use 8 ms for the smack, 50 ms for the thump. */
export function rise(x, rate, t, ms = 8) {
  const win = Math.round((ms / 1000) * rate);
  let peak = 0;
  for (let i = Math.round((t - 0.06) * rate); i < (t + 0.16) * rate; i += win >> 1) peak = Math.max(peak, power(x, i, i + win));
  const bed = power(x, (t - 0.32) * rate, (t - 0.07) * rate);
  return bed > 0 && peak > 0 ? db(peak) - db(bed) : null;
}

export function weigh(dir, scene) {
  const { rate, mono } = readWav(join(dir, scene + '.wav'));
  const cap = JSON.parse(readFileSync(join(dir, scene + '.capture.json'), 'utf8'));
  const low = twice(mono, rate, 'lowpass', 120);
  const band = twice(twice(mono, rate, 'highpass', 1700), rate, 'lowpass', 3000);
  const counts = {};
  for (const [, name] of cap.events) counts[name] = (counts[name] ?? 0) + 1;
  const out = { scene, seconds: +(mono.length / rate).toFixed(2), threatBandPct: +((100 * power(band, 0, mono.length)) / power(mono, 0, mono.length)).toFixed(2), subPct: +((100 * power(low, 0, mono.length)) / power(mono, 0, mono.length)).toFixed(1), counts: {} };
  for (const name of COUNTS) if (counts[name]) out.counts[name] = counts[name];
  out.counts.deaths = Object.entries(counts).filter(([n]) => n.startsWith('die:')).reduce((a, [, n]) => a + n, 0);
  for (const [kind, names] of Object.entries(IMPACTS)) {
    const times = cap.events.filter(([t, n]) => names.includes(n) && t > 0.4 && t < mono.length / rate - 0.3).map(([t]) => t);
    const wide = times.map((t) => rise(mono, rate, t)).filter((v) => v !== null);
    const sub = times.map((t) => rise(low, rate, t, 50)).filter((v) => v !== null);
    out[kind] = { n: times.length, riseDb: wide.length ? +median(wide).toFixed(2) : null, subRiseDb: sub.length ? +median(sub).toFixed(2) : null };
  }
  // Telegraph onsets: energy of the telegraph band in the 120 ms after each cue against the 250 ms before it.
  const threats = cap.events.filter(([t, n]) => /^(threat:|cwind|bwind)/.test(n) && t > 0.4).map(([t]) => t);
  const lift = threats.map((t) => { const a = power(band, t * rate, (t + 0.12) * rate), b = power(band, (t - 0.3) * rate, (t - 0.05) * rate); return a > 0 && b > 0 ? db(a) - db(b) : null; }).filter((v) => v !== null);
  out.threat = { n: threats.length, bandLiftDb: lift.length ? +median(lift).toFixed(2) : null };
  return out;
}

if (process.argv[1]?.endsWith('listen-weight.mjs')) {
  const dirs = process.argv.slice(2);
  if (!dirs.length) throw Error('Usage: listen-weight.mjs <recording dir> [<recording dir> ...]');
  const all = {};
  for (const dir of dirs) {
    const scenes = readdirSync(dir).filter((f) => f.endsWith('.wav')).map((f) => f.slice(0, -4)).sort();
    all[dir] = scenes.map((s) => weigh(dir, s));
    writeFileSync(join(dir, 'weight.json'), JSON.stringify(all[dir], null, 1));
    console.log('\n' + dir);
    console.log('scene          band%  sub%  hit n/rise/sub     blast n/rise/sub   charge n/rise/sub  big n/rise/sub    threat n/lift');
    const cell = (v) => `${v.n}/${v.riseDb ?? '-'}/${v.subRiseDb ?? '-'}`.padEnd(19);
    for (const r of all[dir]) {
      console.log(r.scene.padEnd(14), String(r.threatBandPct).padEnd(6), String(r.subPct).padEnd(5), cell(r.hit), cell(r.blast), cell(r.charge), cell(r.big), `${r.threat.n}/${r.threat.bandLiftDb ?? '-'}`);
      console.log('  ' + Object.entries(r.counts).map(([k, v]) => k + ' ' + v).join(', '));
    }
  }
}

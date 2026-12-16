import { ok } from './check';
import { margins, parseR128, pcmStats, spectrum } from '../scripts/agents/listen-report.mjs';

const summary = parseR128(`t: 0.5 I: -70.0 LUFS LRA: 0.0 LU
[Parsed_ebur128_0] Summary:
 Integrated loudness:
   I:   -16.1 LUFS
 Loudness range:
   LRA:  3.2 LU
 True peak:
   Peak: -1.8 dBFS`);
ok(summary.lufs === -16.1 && summary.lra === 3.2 && summary.dbtp === -1.8, 'read final BS.1770 summary, ignoring progress');
const stats = pcmStats(new Float32Array([1, -1, 0, 0]));
ok(stats.clippedPct === 50 && stats.crest === 3.01 && stats.rms === -3.01, 'full-scale rail count and peak over stereo RMS');
for (const invalid of [[], [0, 0], [0.25, NaN]]) {
  let threw = false;
  try { pcmStats(invalid); } catch { threw = true; }
  ok(threw, 'silent or corrupt audio cannot pass as a mix');
}
const bands = spectrum(new Float32Array([1,-1,0,0,0,0,0,0, 0,0,0,0,0,0,1,0]), 1);
ok(bands.timeline[0].pct[0] === 100 && bands.timeline[1].pct[3] === 100 && bands.pct[0] === 66.67,
  'opposite phases do not cancel, and band shares are weighted by energy');
const frame = (t: number, gun: number) => ({ t, buses: [[-10,-30],[-20,gun],[-15,-30],[-30,-30]] });
const fixture = { frames: [frame(0,-12),frame(0.03,-36),frame(0.06,-30),frame(0.2,-18)], events: [[0, 'w:shoot']] };
const shot = margins(fixture, false);
ok(shot.count === 1 && shot.medianDb === -4.77 && shot.vsMusic === 0 && shot.riskPct === 0,
  'peak attack frame compared to the summed powers of competing buses within the window');
ok(margins(fixture, true) === null, 'absent cues give no evidence of audibility');

const { impactGain, soundTuning } = await import('../src/audio/mix');
for (const name of ['impact', 'die', 'die:frog', 'hit:metal', 'explode', 'w:explode']) {
  const quiet = impactGain(name, soundTuning.overlapStart);
  const busy = impactGain(name, 18);
  const full = impactGain(name, soundTuning.voices);
  ok(quiet === 1 && busy < quiet && full < busy && full > 0 && impactGain(name, 100) === full,
    name + ' retains its solo gain and approaches a bounded floor');
}
ok(impactGain('impact', 32) < impactGain('hit:shield', 32), 'sub layer makes room for surface detail');
ok(['w:shoot','w:missile','w:zap','bwind','cwind','threat:sniper','bossSlam','bomb','die:boss','menu:tick','voice:ace'].every(
  name => impactGain(name, 32) === 1), 'density trim leaves primary, telegraphs, special moments and speech alone');

const { bossLayerGain } = await import('../src/audio/music/arranger');
for (const layer of ['lead', 'counter', 'duel', 'drums', 'arp', 'hat', 'bass']) {
  const [a, b, c] = [1, 2, 3].map(phase => bossLayerGain(layer, phase));
  // snd-music-world starts hat and bass below unity for a wider lift into phase two.
  const start = layer === 'hat' ? 0.9 : layer === 'bass' ? 0.94 : 1;
  ok(a === start && b > 1 && c > b && c < 1.7, layer + ' escalates in bounded steps');
}
ok(bossLayerGain('pad', 3) === 1 && bossLayerGain('drums', 2) > bossLayerGain('bass', 2),
  'pulse builds without lifting the whole backing track');

const { playThreat } = await import('../src/audio/threats');
const hits: number[] = [];
playThreat({
  tone: () => hits.push(0),
  swell: (_wave, _f0, _f1, _dur, _vol, attack) => hits.push(attack),
  noise() {}, vowel() {},
}, 'leap');
ok(hits.length === 2 && hits[0] === 0 && hits[1] > 0.03 && hits[1] < 0.1,
  'leap keeps the immediate warning and separates its upper accent within the two-oscillator budget');

// node scripts/agents/listen-report.mjs shots/snd-listen/before
// Measure the unnormalised WAVs. Sidecars are optional for imported reference clips.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const db = power => Math.max(-120, 10 * Math.log10(power));
const round = x => +x.toFixed(2);
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const median = xs => {
  xs.sort((a, b) => a - b);
  return round((xs[Math.floor((xs.length - 1) / 2)] + xs[Math.floor(xs.length / 2)]) / 2);
};
const power = level => 10 ** (level / 10);
const rate = 48000;
const targets = { gameplayLUFS: -16, toleranceLU: 2, maxDBTP: -1, reviewMarginDb: -6, reviewRiskPct: 25, reviewPhaseDb: 1 };
const bandsHz = [0, 120, 500, 4000, 24000];

export function parseR128(log) {
  const summary = log.slice(log.lastIndexOf('Summary:'));
  const read = re => {
    const value = summary.match(re)?.[1];
    if (!value) throw Error('Missing EBU R128 summary: ' + summary.slice(-500));
    return value === '-inf' ? -Infinity : Number(value);
  };
  return { lufs: read(/\bI:\s*([-\d.]+) LUFS/), lra: read(/LRA:\s*([-\d.]+) LU/), dbtp: read(/Peak:\s*([-\d.]+|-inf) dBFS/) };
}

export function pcmStats(pcm) {
  let peak = 0, sum = 0, clipped = 0;
  for (const v of pcm) {
    if (!Number.isFinite(v)) throw Error('Non-finite PCM');
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
    if (Math.abs(v) >= 1) clipped++;
  }
  if (!peak) throw Error('Empty or silent recording');
  const rms = db(sum / pcm.length), samplePeak = db(peak * peak);
  return { rms: round(rms), samplePeak: round(samplePeak), crest: round(samplePeak - rms),
    clipped, clippedPct: 100 * clipped / pcm.length, seconds: round(pcm.length / (2 * rate)) };
}

// Four stereo pairs, explicitly ordered by crossover frequency. Sum the two
// powers, never downmix (out-of-phase energy is still audible in headphones).
export function spectrum(pcm, hz = rate) {
  const timeline = [], totals = [0, 0, 0, 0];
  const shares = sums => sums.map(v => round(100 * v / (sums.reduce((a, b) => a + b) || 1)));
  for (let i = 0; i < pcm.length; i += hz * 8) {
    const sums = [0, 0, 0, 0];
    const end = Math.min(i + hz * 8, pcm.length);
    for (let j = i; j < end; j++) sums[(j >> 1) & 3] += pcm[j] ** 2;
    sums.forEach((v, k) => totals[k] += v);
    timeline.push({ t: i / (hz * 8), pct: shares(sums),
      dbfs: sums.map(v => round(db(4 * v / (end - i)))) });
  }
  return { pct: shares(totals), timeline };
}

// Compare a cue at its strongest mid-band frame against the simultaneous
// dry competition. Use actual starts so long release tails don't flood the count.
export function margins(capture, threat) {
  const { frames, events } = capture;
  const values = [];
  for (const [t, cue] of events) {
    if (!(threat ? /^(threat:|bwind|cwind)/.test(cue) : cue === 'w:shoot')) continue;
    // Early captures mirrored the friendly turret too. Exclude contaminated
    // hero attacks there, even though the dry competition sum still includes both.
    if (!threat && !capture.primaryTap && events.some(([ts, id]) => id === 'w:buster' && ts >= t - 0.35 && ts <= t + 0.105)) continue;
    const index = threat ? 2 : 1;
    let best;
    for (const f of frames) {
      if (f.t < t + 0.005) continue;
      if (f.t > t + (threat ? 0.32 : 0.105)) break;
      if (!best || f.buses[index][1] > best.buses[index][1]) best = f;
    }
    if (!best) continue;
    const level = best.buses[index][1];
    const other = best.buses.reduce((p, b, i) => i === index ? p : p + power(b[1]), 0);
    values.push({ t, cue, db: round(level - db(other)), vsMusic: round(level - best.buses[0][1]) });
  }
  if (!values.length) return null;
  const summarize = xs => ({
    count: xs.length, medianDb: median(xs.map(v => v.db)), vsMusic: median(xs.map(v => v.vsMusic)),
    riskPct: round(100 * xs.filter(v => v.db < targets.reviewMarginDb).length / xs.length),
  });
  const byCue = Object.fromEntries(Object.entries(Object.groupBy(values, v => v.cue)).map(([k, xs]) => [k, summarize(xs)]));
  return { ...summarize(values), byCue,
    worst: values.sort((a,b) => a.db - b.db).slice(0, 3) };
}

function telemetry(c) {
  const { frames, reduction: [total, limited, min] } = c;
  const peak = fn => Math.max(...frames.map(fn));
  const musicRms = xs => xs.length ? round(db(mean(xs.map(f => power(f.buses[0][0]))))) : null;
  const changes = [];
  let last;
  for (const f of frames) {
    const key = [f.mode, f.track, f.intro, f.phase, f.musicPhase].join('/');
    if (key !== last) {
      const { t, mode, track, intro, phase, musicPhase } = f;
      changes.push({ t, mode, track, intro, phase, musicPhase });
      last = key;
    }
  }
  const boss = frames.filter(f => f.track === 'boss' && f.t >= 1);
  const first = musicRms(boss.filter(f => f.musicPhase === 1));
  const later = musicRms(boss.filter(f => f.musicPhase >= 2));
  const maxGap = peak((f, i) => f.t - (frames[i - 1]?.t ?? 0));
  return { seed: c.seed, ticks: c.ticks, maxGap: round(maxGap), lostSeconds: round(c.slipped ?? 0), codec: c.mimeType, kills: peak(f => f.kills), damage: c.damage, buys: c.buys,
    voices: { fx: peak(f => f.fx), score: c.peakMusic, simultaneous: peak(f => f.fx + f.score), musicDrops: c.musicDrops },
    limitedPct: round(100 * limited / total), maxReductionDb: round(-db(min * min)), glueDb: round(mean(frames.map(f => f.glue))),
    primary: margins(c, false), threat: margins(c, true), musicDb: musicRms(frames.filter(f => f.t >= 1)),
    first, later, phaseLiftDb: first !== null && later !== null ? round(later - first) : null, changes };
}

function analyze(dir, name) {
  const stem = join(dir, name);
  const run = args => {
    const r = spawnSync('/opt/homebrew/bin/ffmpeg', ['-nostdin', '-hide_banner', '-filter_threads', '1',
      '-filter_complex_threads', '1', '-i', stem + '.wav', ...args], { maxBuffer: 200 << 20 });
    if (r.error || r.status) throw r.error ?? Error(String(r.stderr));
    return { log: String(r.stderr), pcm: new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.length / 4) };
  };
  const { log, pcm } = run(['-af', 'ebur128=peak=true:framelog=verbose', '-ar', '48000', '-ac', '2', '-f', 'f32le', '-']);
  const levels = { ...parseR128(log), ...pcmStats(pcm) };
  const graph = '[0:a]aresample=48000,aformat=channel_layouts=stereo,acrossover=split=120 500 4000:order=8th[a][b][c][d];' +
    '[a][b][c][d]join=inputs=4:channel_layout=7.1:map=0.0-FL|0.1-FR|1.0-FC|1.1-LFE|2.0-BL|2.1-BR|3.0-SL|3.1-SR[bands]';
  const bands = spectrum(run(['-filter_complex', graph, '-map', '[bands]', '-f', 'f32le', '-']).pcm);
  const capture = existsSync(stem + '.capture.json') ? JSON.parse(readFileSync(stem + '.capture.json', 'utf8')) : null;
  if (capture && Math.abs(capture.seconds - levels.seconds) > 0.25) throw Error(name + ': check clip duration');
  const warnings = [];
  if (/fight|boss-king|weapons-fx/.test(name) && Math.abs(levels.lufs - targets.gameplayLUFS) > targets.toleranceLU) warnings.push('level');
  if (levels.dbtp > targets.maxDBTP || levels.clipped) warnings.push('peak');
  const live = capture ? telemetry(capture) : null;
  if (live?.primary?.medianDb < targets.reviewMarginDb || live?.primary?.riskPct >= targets.reviewRiskPct) warnings.push('primary');
  for (const [cue, stats] of Object.entries(live?.threat?.byCue ?? {})) {
    if (stats.medianDb < targets.reviewMarginDb || stats.riskPct >= targets.reviewRiskPct) warnings.push(cue);
  }
  if (live?.phaseLiftDb != null && live.phaseLiftDb < targets.reviewPhaseDb) warnings.push('phase lift');
  if (live?.maxGap > 0.25) warnings.push('clock gap');
  if (live?.voices.musicDrops) warnings.push('music drops');
  return { name, ...levels, bands, live, warnings };
}

function markdown({ clips, liftDb }) {
  const lines = ['# InfiniShoot live mix', '',
    'Play the raw stereo WAV or the 192 kbps MP3. Levels use the WAV at 48 kHz. Gameplay target is −16 ± 2 LUFS and all peaks should stay at or below −1 dBTP.',
    '', '| Clip | s | LUFS | dBTP | LRA | Crest dB | Clip % | Limited % | Voices | Review |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---|'];
  for (const c of clips) {
    const { name, live } = c;
    lines.push(`| [${name}](${name}.wav) · [MP3](${name}.mp3) | ${c.seconds} | ${c.lufs} | ${c.dbtp} | ${c.lra} | ${c.crest} | ${+c.clippedPct.toPrecision(3)} | ${live?.limitedPct ?? '—'} | ${live?.voices.simultaneous ?? '—'} | ${c.warnings.join(', ') || '—'} |`);
  }
  lines.push('', 'FFmpeg ebur128 measures integrated loudness, true peak and range. Crest is sample peak over stereo RMS. Clip counts channel samples at or above full scale. Limited counts stereo frames attenuated over 0.1 dB including release. Voices are peak simultaneous FX and scheduled music leases sampled at 30 Hz. Short clips give approximate ranges. Clock gaps over 250 ms can skew attacks and music scheduling.',
    '', '## Cue competition and musical build', '',
    'Each cue shows median margin in dB over the other dry buses and the percentage below −6 dB. The 500–4000 Hz mono FFT compares peak attack frames with music, other effects and the opposing cue bus. This flags listening risks. Pan, speech, reverb, spectral detail and perceptual masking need an ear check. Dashes mean no observation.',
    '', '| Scene | Buster | Threat | Music dBFS | FX / score peaks | Kills |', '|---|---:|---:|---:|---:|---:|');
  const cue = m => m ? m.medianDb + ' / ' + m.riskPct + '% (' + m.count + ')' : '—';
  for (const { name, live } of clips) if (live) {
    lines.push(`| ${name} | ${cue(live.primary)} | ${cue(live.threat)} | ${live.musicDb} | ${live.voices.fx} / ${live.voices.score} | ${live.kills} |`);
  }
  lines.push('', '### Hostile cues', '', '| Scene | Cue | Starts | vs music dB | vs all dB | Below −6 dB |', '|---|---|---:|---:|---:|---:|');
  for (const { name, live } of clips) {
    for (const [id, m] of Object.entries(live?.threat?.byCue ?? {})) {
      lines.push(`| ${name} | ${id} | ${m.count} | ${m.vsMusic} | ${m.medianDb} | ${m.riskPct}% |`);
    }
  }
  lines.push('', 'Music is estimated post-duck, pre-master RMS after the first second. Title to King change is ' + (liftDb == null ? 'unavailable' : liftDb + ' dB') + '.');
  for (const { live } of clips) if (live?.phaseLiftDb != null)
    lines.push('', `King phase 1 to later phases moves from ${live.first} to ${live.later} dBFS (${live.phaseLiftDb} dB). Review lifts below 1 dB alongside the arrangement.`);
  lines.push('', '## Spectrum through time', '', 'Stereo energy share in percent across four eighth-order crossover bands. Full band levels, transitions and worst cue times are in report.json.');
  for (const { name, bands, live } of clips) {
    lines.push('', '### ' + name, '');
    if (live) lines.push(`${live.ticks} updates. Longest frame gap ${live.maxGap} s. Average compression ${live.glueDb} dB. Maximum limiter reduction ${live.maxReductionDb} dB.`, '');
    if (live) {
      for (const [label, cue] of [['Buster', live.primary], ['Threat', live.threat]]) {
        if (cue) lines.push(label + ' lowest margins at ' + cue.worst.map(v => v.t + 's (' + v.db + ' dB)').join(', ') + '.', '');
      }
    }
    if (live) lines.push(live.changes.map(x => x.t + 's ' + x.mode + ' / ' + (x.track ?? '—') + (x.intro ? ' intro' : '') + (x.phase ? ' P' + x.phase + ' score P' + x.musicPhase : '')).join(' · '), '');
    lines.push('| s | <120 Hz | 120–500 | 500–4000 | ≥4 kHz |', '|---|---:|---:|---:|---:|', '| All | ' + bands.pct.join(' | ') + ' |');
    for (const f of bands.timeline) lines.push('| ' + f.t + ' | ' + f.pct.join(' | ') + ' |');
  }
  return lines.join('\n') + '\n';
}

export function report(dir) {
  const clips = readdirSync(dir).filter(f => f.endsWith('.wav')).sort().map(f => analyze(dir, f.slice(0, -4)));
  if (!clips.length) throw Error('No WAVs in ' + dir);
  const music = name => clips.find(c => c.name === name)?.live?.musicDb;
  const liftDb = music('title') != null && music('boss-king') != null ? round(music('boss-king') - music('title')) : null;
  const data = { targets, bandsHz, liftDb, clips };
  writeFileSync(join(dir, 'report.json'), JSON.stringify(data, null, 2) + '\n');
  writeFileSync(join(dir, 'report.md'), markdown(data));
  console.log(join(dir, 'report.md'), clips.length, 'clips');
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw Error('Usage: listen-report.mjs <outDir>');
  report(process.argv[2]);
}

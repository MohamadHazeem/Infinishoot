// node scripts/agents/listen.mjs shots/snd-listen/before [--only boss-king,weapons-fx] [--seconds 22]
// One unlocked game at a time. No microphone, offline render, post gain or wall-clock fast forward.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { parseArgs } from 'node:util';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { report } from './listen-report.mjs';

const { values, positionals: [dir] } = parseArgs({
  allowPositionals: true, options: { only: { type: 'string' }, seconds: { type: 'string', default: '22' } },
});
const seconds = Number(values.seconds);
const base = '?ci2&seed=42&season=off';
const fight = base + '&test&notips&nolevel&god&quality=low&day';
const scenes = {
  title: base, // screen=title over a test run still plays fight music
  'meadow-fight': fight + '&stage=1&swarm=26&hold=14,2:sniper',
  'magma-fight': fight + '&stage=4&swarm=48&hold=30,3:charger,2:sniper',
  'boss-king': fight + '&stage=1&bossnow',
  'weapons-fx': fight + '&weapons=lightning:4,missiles:4&swarm=66&hold=52,3:charger',
  'level-up': fight + '&swarm=24',
  shop: fight + '&gold=120&swarm=24',
  'stage-clear': fight + '&swarm=36&clear=' + seconds * 0.45,
};
const pick = values.only?.split(',') ?? Object.keys(scenes);
// Probes recorded only when named with --only (v3r6-audio): a boss dying in slow motion, a parry.
Object.assign(scenes, {
  'boss-kill': fight + '&stage=1&bossnow&nointro&killboss=7&swarm=20',
  parry: fight + '&stage=1&swarm=20&parrygo=6',
});
if (!dir || !(seconds >= 1 && seconds <= 120) || pick.some(name => !Object.hasOwn(scenes, name)))
  throw Error('Usage: listen.mjs <outDir> [--seconds 1..120] [--only ' + Object.keys(scenes) + ']');

// Compare the aligned fader and guard outputs, counting real gain reduction
// (including release) instead of counting loud samples near the ceiling.
const meterCode = `
class Reduction extends AudioWorkletProcessor {
  total = 0; limited = 0; min = 1;
  process([[l,r], [a,b]]) {
    if (!l || !r || !a || !b) return true;
    for (let i = 0; i < l.length; i++) {
      const peak = Math.max(Math.abs(l[i]), Math.abs(r[i]));
      if (peak < 0.00001) continue;
      const gain = Math.max(Math.abs(a[i]), Math.abs(b[i])) / peak;
      if (gain < 0.988553) this.limited++; // 0.1 dB
      this.min = Math.min(this.min, gain);
    }
    this.total += l.length;
    if (this.total % 2048 === 0) this.port.postMessage([this.total, this.limited, this.min]);
    return true;
  }
}
registerProcessor('reduction', Reduction);`;

async function record({ name, seconds, meterCode }) {
  const { game, loop, botAuto } = window;
  const { sfx, audioSettings } = await import('/src/audio/sfx.ts');
  const { music } = await import('/src/audio/music.ts');
  const { samples } = await import('/src/audio/samples.ts');
  const { PeakGuard } = await import('/src/audio/peak.worklet.js');
  // Warm menu-bound fixtures before measuring their initial fight.
  if (name === 'level-up' || name === 'stage-clear') {
    botAuto(true);
    loop.cb.update(1 / 60);
    loop.cb.update(1 / 60);
  }
  game.render(1, 0); // settle layout and warm the camera before audio starts
  let tap;
  window.__listenMaster = (out, pre, glue) => { tap = { out, pre, glue }; };
  window.dispatchEvent(new Event('pointerdown'));
  if (!await sfx.limiterReady || !tap) throw Error('Master worklet unavailable');
  const { out, pre, glue } = tap;
  const ctx = out.context;
  await ctx.resume();
  await samples.coreReady;
  // Prioritize the relevant optional recordings through the existing paced loader.
  for (const id of ['w_missile', 'w_lightning', 'boss_phase', 'boss_roar', 'boss_slam', 'charger_windup',
    'amb_meadow', 'amb_magma', 'step_grass', 'step_metal', 'vo_level_up']) samples.buffer(id);
  // Match core/optional readiness across runs without waiting for the full pack.
  const timeout = performance.now() + 60000;
  while (!samples.buffer('w_missile') && performance.now() < timeout)
    await new Promise(resolve => setTimeout(resolve, 150));
  if (!samples.buffer('w_buster') || !samples.buffer('w_missile') || ctx.state !== 'running' || audioSettings.muted) throw Error('Game audio unavailable');
  const dest = ctx.createMediaStreamDestination();
  out.connect(dest);
  const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=pcm') ? 'audio/webm;codecs=pcm' : 'audio/webm;codecs=opus';
  const recorder = new MediaRecorder(dest.stream, { mimeType, audioBitsPerSecond: 256000 });
  const parts = [];
  recorder.ondataavailable = e => parts.push(e.data);
  const finished = new Promise((resolve, reject) => {
    recorder.onstop = resolve;
    recorder.onerror = e => reject(e.error);
  });

  // Parallel dry taps. The hero uses w:shoot. Friendly turrets use w:buster.
  // Mirror both spatial routes at creation (sample and synth), never reroute playback.
  const primary = ctx.createGain();
  const events = [];
  const begin = sfx.begin, connect = AudioNode.prototype.connect;
  let shot = false, start;
  sfx.begin = function (...args) {
    shot = args[0] === 'w:shoot';
    try {
      const result = begin.apply(this, args);
      // Third and fourth fields: the voice's final synth gain and the voice count (busy and dense) it met.
      if (result) events.push([+(ctx.currentTime - start).toFixed(3), args[0], +(sfx.route?.gain.value ?? 0).toFixed(3), samples.budget.count, samples.budget.dense ?? -1]);
      return result;
    } finally { shot = false; }
  };
  AudioNode.prototype.connect = function (...args) {
    if (shot && args[0] === sfx.buses.sfx) connect.call(this, primary);
    return connect.apply(this, args);
  };
  // Estimate mono mid-band competition over the same FFT window. Subtract
  // the dry primary from the effects tap so its own attacks don't mask themselves.
  const rest = ctx.createGain(), invert = ctx.createGain();
  invert.gain.value = -1;
  primary.connect(invert).connect(rest);
  sfx.buses.sfx.connect(rest);
  const meters = [sfx.musicKey, primary, sfx.buses.threat, rest].map(node => {
    const fft = ctx.createAnalyser();
    fft.smoothingTimeConstant = 0;
    fft.fftSize = 2048;
    node.connect(fft);
    const data = new Float32Array(fft.frequencyBinCount);
    return () => {
      fft.getFloatFrequencyData(data);
      let all = 0, mid = 0;
      for (let i = 1; i < data.length; i++) {
        const hz = i * ctx.sampleRate / fft.fftSize, p = 10 ** (data[i] / 10);
        all += p;
        if (hz >= 500 && hz < 4000) mid += p;
      }
      return [all, mid].map(p => +Math.max(-120, 10 * Math.log10(p * 2 / 0.3046)).toFixed(2));
    };
  });
  const moduleUrl = URL.createObjectURL(new Blob([meterCode], { type: 'text/javascript' }));
  await ctx.audioWorklet.addModule(moduleUrl);
  URL.revokeObjectURL(moduleUrl);
  const meter = new AudioWorkletNode(ctx, 'reduction', { numberOfInputs: 2, numberOfOutputs: 0 });
  let reduction;
  meter.port.onmessage = e => { reduction = e.data; };
  const delay = ctx.createDelay();
  delay.delayTime.value = new PeakGuard(ctx.sampleRate).delay / ctx.sampleRate;
  pre.connect(delay).connect(meter);
  out.connect(meter, 0, 1);

  const frames = [];
  let ticks = 0, buys = 0, slipped = 0, maxGap = 0;
  if (name !== 'title') botAuto(true);
  start = ctx.currentTime;
  recorder.start();
  // ci2 holds the loop until the recorder is armed. Step the live input and
  // simulation at 60 Hz against the audio clock, render the game at 30 Hz.
  // Avoid compositing unused frames on a shared GPU.
  const deadline = performance.now() + Math.max(120, seconds * 16) * 1000;
  while (ctx.currentTime - start < seconds) {
    if (performance.now() > deadline) throw Error('Audio clock timeout');
    const t = ctx.currentTime - start;
    if (ctx.state !== 'running') throw Error('Audio stopped at ' + t);
    // The normal loop clamps a slow frame at 250 ms. Do the same rather
    // than playing a long backlog of effects into a single audio quantum.
    const lag = t - ticks / 60 - slipped;
    if (lag > 0.25) slipped += lag - 0.25;
    if (lag >= 0) {
      maxGap = Math.max(maxGap, t - (frames.at(-1)?.t ?? 0));
      const fraction = ticks / (60 * seconds);
      if (name === 'boss-king' && fraction >= 0.42 && !game.bossField.debugPhase)
        game.debugBoss({ phase: 3 });
      if ((name === 'level-up' || name === 'shop') && ticks === 2 * Math.round(seconds * 9)) {
        botAuto(false);
        if (name === 'level-up') game.debugLevelUp();
        else game.openShop();
      }
      if (name === 'level-up' && fraction >= 0.67 && game.mode === 'levelup') botAuto(true);
      if (name === 'shop' && fraction >= 0.48 + buys * 0.18 && buys < 3) {
        const button = document.querySelector('#scr-shop [data-act=buy]:not(.cant):not(.cursed)');
        if (button) { button.click(); buys++; }
      }
      loop.cb.update(1 / 60);
      loop.cb.update(1 / 60);
      ticks += 2;
      game.render(1, 1 / 30);
      const fx = samples.budget.count;
      const score = music.synth?.voices.filter(v => v.until > ctx.currentTime).length ?? 0;
      frames.push({ t: +(ctx.currentTime - start).toFixed(3), mode: game.mode, screen: game.screens.current, kills: game.kills,
        intro: game.bossIntro.active || !!document.querySelector('#bosssplash.in'), phase: game.boss?.phase, track: music.cur?.id, musicPhase: music.cur?.phase,
        fx, score, glue: +glue.reduction.toFixed(2), buses: meters.map(read => read()) });
    }
    const wait = ticks / 60 + slipped - (ctx.currentTime - start);
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, Math.min(32, wait * 1000)));
  }
  recorder.stop();
  await finished;
  for (const track of dest.stream.getTracks()) track.stop();
  AudioNode.prototype.connect = connect;
  sfx.begin = begin;
  if (!reduction) throw Error('No guard measurements');
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob(parts));
  });
  return { data, capture: { name, seconds, url: location.search, sampleRate: ctx.sampleRate, mimeType,
    audioSettings, seed: name === 'title' ? music.cur?.seed : game.seed, primaryTap: 'w:shoot', ticks, slipped, maxGap, buys, damage: game.hero.damageBy, events, frames, reduction,
    peakMusic: music.synth?.peakVoices, musicDrops: music.synth?.droppedVoices } };
}

function validate({ name, frames, damage, buys, seconds, ticks }) {
  if (name !== 'title' && !frames.some(f => f.mode === 'fight')) throw Error('Missing fight');
  if (!frames.some(f => f.track) || ticks < seconds * 48) throw Error('Missing music or stalled scene, ' + ticks + ' updates');
  if (seconds < 15) return; // allow short probes
  const seen = test => frames.some(test);
  if (name === 'title' && !seen(f => f.mode === 'title' && f.track === 'titleRemix')) throw Error('Wrong title music');
  if (name !== 'title' && !Object.values(damage).some(d => d > 0)) throw Error('No player damage');
  // The sky-drop entrance (v3r6-boss) shows the #bosssplash card instead of the old intro close-up.
  if (name === 'boss-king' && !(seen(f => f.intro) && seen(f => f.phase >= 2) && seen(f => f.musicPhase >= 2)))
    throw Error('Missing boss intro or phase change');
  if (name === 'weapons-fx' && !(damage.missiles > 0 && damage.lightning > 0)) throw Error('Missing weapon hits');
  if (name === 'level-up' && !seen(f => f.screen === 'levelup')) throw Error('No level-up');
  if (name === 'shop' && (!buys || !seen(f => f.track === 'shop'))) throw Error('No shopping');
  if (name === 'stage-clear' && !seen(f => f.track === 'victory')) throw Error('No victory');
  if (name.includes('fight') && !seen(f => f.kills > 0)) throw Error('No kills');
}

mkdirSync(dir, { recursive: true });
const server = await createServer({
  server: { port: 0, host: '127.0.0.1', hmr: false, watch: null, headers: { 'Cache-Control': 'public, max-age=600' } },
  envFile: false, logLevel: 'error',
});
let browser;
try {
  await server.listen();
  const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/';
  browser = await chromium.launch({
    headless: true, channel: 'chromium', ignoreDefaultArgs: ['--mute-audio', '--enable-unsafe-swiftshader'],
    args: ['--enable-gpu', '--use-angle=metal', '--disable-software-rasterizer', '--autoplay-policy=no-user-gesture-required'],
  });
  const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  await context.addInitScript(() => localStorage.clear());
  for (const name of pick) {
    const page = await context.newPage();
    const stem = join(dir, name);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    try {
      console.log('Recording', name);
      await page.goto(url + scenes[name], { timeout: 240000 });
      await page.waitForFunction(() => !!window.botAuto && !document.querySelector('.menu-loading:not(.menu-loading-compact)'), null, { timeout: 240000 });
      // Retain layout and menu logic without rasterizing the offscreen HUD.
      await page.addStyleTag({ content: 'body { visibility: hidden }' });
      const { data, capture } = await page.evaluate(record, { name, seconds, meterCode });
      if (errors.length) throw Error(errors.join('\n'));
      validate(capture);
      writeFileSync(stem + '.webm', Buffer.from(data, 'base64'));
      // MediaRecorder can deliver PCM chunks late or with equal timestamps.
      // Preserve every sample and derive both timelines from the sample count.
      const format = ['-af', 'asetpts=N/SR/TB', '-ar', '48000', '-ac', '2'];
      execFileSync('/opt/homebrew/bin/ffmpeg', ['-v', 'error', '-nostdin', '-y', '-filter_threads', '1', '-i', stem + '.webm',
        ...format, '-c:a', 'pcm_f32le', stem + '.wav',
        ...format, '-c:a', 'libmp3lame', '-b:a', '192k', stem + '.mp3']);
      writeFileSync(stem + '.capture.json', JSON.stringify(capture));
      rmSync(stem + '.webm');
      console.log(name, capture.mimeType, capture.ticks, 'ticks', capture.frames.at(-1).kills, 'kills', capture.damage);
    } catch (e) {
      console.error(name, e);
      process.exitCode = 1;
    } finally { await page.close(); }
  }
} finally {
  try { await browser?.close(); } finally { await server.close(); }
}
if (!process.exitCode) report(dir);

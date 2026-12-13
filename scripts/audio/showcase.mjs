// node scripts/audio/showcase.mjs [meadow combat ...]
// node scripts/audio/showcase.mjs adaptive overload   (long loop and extreme mix)
// Real game graph in Chromium, real stereo float output, no post-normalization.
// Suspensions give the live scheduler time to fill its lookahead offline.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const folder = 'shots/v3-audio';
mkdirSync(folder, { recursive: true });
const scenes = [
  'meadow',
  'dunes',
  'frost',
  'magma',
  'neon',
  'factory',
  'sky',
  'candy',
  'ruins',
  'halloween',
  'boss',
  'omega',
  'title',
  'titleRemix',
  'victory',
  'combat',
];
const only = process.argv.slice(2);
const extras = ['adaptive', 'overload'];
const selected = only.length
  ? [...scenes, ...extras].filter((name) => only.includes(name))
  : scenes;
for (const id of only) if (!selected.includes(id)) throw Error('Unknown audio scene ' + id);
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, watch: null },
  logLevel: 'error',
});
let browser;
const temp = mkdtempSync(join(tmpdir(), 'infinishoot-showcase-'));
const raw = join(temp, 'stereo.f32');
try {
  await server.listen();
  const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/audition';
  browser = await chromium.launch({ channel: 'chromium', headless: true });
  const results = [];
  for (const name of selected) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text());
    });
    await page.route('**/audition', (route) =>
      route.fulfill({ body: '<html></html>', contentType: 'text/html' }),
    );
    await page.goto(url);
    const { data, ...meta } = await page.evaluate(async (name) => {
      let seed = 42;
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
      const { sfx, audioSettings } = await import('/src/audio/sfx.ts');
      const { ambience } = await import('/src/audio/ambienceAudio.ts');
      const { samples } = await import('/src/audio/samples.ts');
      const { sampleMasterGain } = await import('/src/audio/loudness.ts');
      const { playVoiceCue, setVoiceClock } = await import('/src/audio/voices.ts');
      const { Music } = await import('/src/audio/music.ts');
      const { TRACK_BY_ID } = await import('/src/audio/music/composition.ts');
      const { BIOMES } = await import('/src/data/biomes.ts');
      const stress = name === 'overload';
      const adaptive = name === 'adaptive';
      const combat = name === 'combat' || stress;
      const id = stress ? 'omega' : combat || adaptive ? 'meadow' : name;
      const track = TRACK_BY_ID[id];
      const stage = track.stage || 1;
      const bar = 240 / track.style.bpm;
      const cut = (track.bars || (track.boss ? 12 : 8)) * bar;
      // 56 bars in Meadow (one trip around the loop plus the returning verse),
      // 12 bars of King Bopper, then victory and some space for the release.
      const bossBar = 240 / TRACK_BY_ID.boss.style.bpm;
      const bossAt = 56 * bar;
      const victoryAt = bossAt + 12 * bossBar;
      const duration = adaptive ? Math.ceil(victoryAt + 6) : cut + 1.85;
      const offline = new OfflineAudioContext(2, Math.ceil(duration * 48000), 48000);
      // The game only schedules while running. At an offline scheduling
      // boundary the context reports suspended, although its clock is valid.
      const ctx = Object.defineProperty(offline, 'state', { value: 'running' });
      setVoiceClock(() => ctx.currentTime);
      const bed =
        id === 'halloween'
          ? id
          : (BIOMES.find((b) => b.music === id)?.ambience ?? (id === 'omega' ? 'magma' : 'meadow'));
      // Preload only the clips used by this montage, with the same decode gains.
      samples.load = async () => {
        if (!combat) return;
        const ids = [
          'amb_meadow',
          'w_buster',
          'hit_metal',
          'enemy_die',
          'w_scatter',
          'hit_slime',
          'w_freeze',
          'w_laser',
          'w_lightning',
          'w_charge_shot',
          'w_rail',
          'w_missile',
          'explode_small',
          'explode_big',
          'dash',
          'parry',
          'hit_shield',
          'boss_slam',
          'crit',
          'hit_stone',
          'hit_flesh',
        ];
        for (const sample of ids) {
          const raw = await (await fetch('/audio/' + sample + '.mp3')).arrayBuffer();
          const buf = await ctx.decodeAudioData(raw);
          const gain = sampleMasterGain(sample);
          for (let c = 0; c < buf.numberOfChannels; c++) {
            const pcm = buf.getChannelData(c);
            for (let i = 0; i < pcm.length; i++) pcm[i] *= gain;
          }
          samples.buffers.set(sample, buf);
        }
      };
      audioSettings.volume = 0.6;
      if (stress) Object.assign(audioSettings, { volume: 1, music: 1, ui: 1, voice: 1 });
      sfx.ctx = ctx;
      sfx.connect(ctx);
      if (!(await sfx.limiterReady)) throw Error('True-peak worklet unavailable');
      await samples.ready;
      const music = new Music();
      // Audition the verse into the chorus. No intro notes underneath.
      const start = music.start.bind(music);
      music.start = (...args) => {
        const playing = start(...args);
        if (!adaptive && !track.bars) playing.step = 64;
        return playing;
      };
      const want = { track: id, stage, seed: 42, intensity: 0.87, duck: false };
      ambience.areaMusic = id;
      ambience.update(bed, combat, false);
      const events = [
        [0.15, 'menuSelect'],
        [0.65, 'call:robot', -0.6],
        [1, 'w:shoot'],
        [1.15, 'w:shoot'],
        [1.3, 'w:shoot'],
        [1.4, 'm:metal', -0.42],
        [1.65, 'enemyDie', -0.42],
        [1.65, 'die:robot', -0.42],
        [2, 'call:slime', 0.6],
        [2.5, 'w:scatter'],
        [2.65, 'm:slime', 0.55],
        [2.7, 'die:slime', 0.55],
        [3, 'w:freeze', -0.4],
        [3.65, 'dash', 0.25],
        [4, 'w:laser'],
        [4.25, 'm:shield', -0.45],
        [4.65, 'w:zap', 0.68],
        [5, 'm:flesh', 0.7],
        [5.35, 'w:chargeShot'],
        [5.65, 'm:stone', 0.4],
        [6, 'w:rail'],
        [6.2, 'm:metal:c', -0.35],
        [6.85, 'threatSniper', 0.7],
        [7.6, 'parry'],
        [8.15, 'w:missile', -0.22],
        [8.55, 'w:missile', 0.26],
        [8.9, 'explode', -0.65],
        [9.15, 'explode', 0.52],
        [9.75, 'call:boss', -0.32],
        [10.55, 'bossSlam'],
        [11.05, 'w:shoot'],
        [11.2, 'w:shoot'],
        [11.35, 'w:shoot'],
        [11.5, 'w:scatter'],
        [11.6, 'm:metal', 0.4],
        [11.85, 'w:zap', -0.6],
        [12.2, 'bomb'],
        [12.45, 'die:boss'],
        [13.8, 'menuSelect'],
      ];
      const { deathVoice } = await import('/src/audio/families.ts');
      let next = 0,
        peakFx = 0;
      const weapons = ['buster', 'lightning', 'drones', 'missiles'].map((id) => ({
        def: { id },
        level: 6,
        evolved: true,
      }));
      const trace = [];
      if (adaptive || stress) {
        const arrange = music.arrange.bind(music);
        music.arrange = (p, t, key) => {
          arrange(p, t, key);
          trace.push([+t.toFixed(3), p.id, p.step / 16, p.section, p.phase, +p.energy.toFixed(2)]);
        };
      }
      const intensity = [
        [9, 0.1],
        [23, 0.51],
        [37, 0.94],
        [48, 0.35],
        [66, 0.84],
        [73, 0.22],
        [Infinity, 0.96],
      ];
      const volley = ['w:shoot', 'w:scatter', 'w:rail', 'w:missile', 'w:zap', 'explode'];
      function schedule(t) {
        if (adaptive) {
          want.intensity = intensity.find(([end]) => t < end)[1];
          music.setInstruments(t < 30 || t > 89 ? 0 : t < 48 ? 4 : t < 66 ? 7 : t < 74 ? 0 : 31);
          music.setWeapons(t > 44 && t < 89 ? weapons : []);
          music.setStyleRank(t >= 74 && t < 89 ? 5 : 0);
          // Allow the live scheduler to commit requests on each next downbeat.
          const request = t + 0.35;
          music.setBossPhase(
            request < bossAt + 4 * bossBar ? 1 : request < bossAt + 8 * bossBar ? 2 : 3,
          );
          if (request > bossAt) want.track = 'boss';
          if (request > victoryAt) {
            want.track = null;
            want.cue = 'victory';
          }
          music.update(0.05, want);
          return;
        }
        if (stress) {
          music.setInstruments(31);
          music.setStyleRank(5);
          music.setWeapons(weapons);
          if (t < 15) {
            const step = Math.round(t * 20);
            sfx.at(0, 1);
            for (let i = 0; i < volley.length; i++) {
              const period = i === 5 ? 8 : i + 2;
              if (step % period === 0) sfx.named(volley[i]);
            }
            if (step % 10 === 0) sfx.named('threatSniper');
            if (step % 12 === 0) sfx.named('bossSlam');
          }
        }
        if (track.boss) music.setBossPhase(1 + Math.floor(t / (4 * bar)));
        // Request silence just before the last bar ends. The normal bar
        // transition retires the track without a stray kick on the edit.
        if (t > cut - 0.38) want.track = null;
        music.update(0.05, want);
        if (combat) {
          while (next < events.length && t + 0.001 >= events[next][0]) {
            const [, cue, pan = 0] = events[next++];
            const distance = 1 - Math.abs(pan) * 0.32;
            sfx.at(pan, distance, pan * 14, 0);
            if (cue.startsWith('die:'))
              sfx.play(cue, 0, 'sfx', (k) => deathVoice(k, cue.slice(4), 1));
            else if (!playVoiceCue(cue, 1, pan, distance)) sfx.named(cue);
            sfx.at(0, 1);
          }
          peakFx = Math.max(peakFx, samples.budget.count);
          if (t > 13.95) ambience.update(bed, false, true);
        }
      }
      schedule(0);
      const waits = [];
      for (let i = 1; i * 0.05 < duration - 0.01; i++) waits.push(offline.suspend(i * 0.05));
      const done = offline.startRendering();
      for (const wait of waits) {
        await wait;
        schedule(offline.currentTime);
        await offline.resume();
      }
      const buf = await done;
      if (music.synth.droppedVoices || peakFx > 32) throw Error('Voice budget exceeded');
      const interleaved = new Float32Array(2 * buf.length);
      for (let c = 0; c < 2; c++) {
        const pcm = buf.getChannelData(c);
        for (let i = 0; i < pcm.length; i++) interleaved[2 * i + c] = pcm[i];
      }
      if (!interleaved.every(Number.isFinite)) throw Error('Nonfinite output');
      const bytes = new Uint8Array(interleaved.buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return {
        data: btoa(binary),
        ...(trace.length ? { trace } : {}),
        stage,
        duration: buf.duration,
        peakMusic: music.synth.peakVoices,
        peakFx,
      };
    }, name);
    await page.close();
    const path = folder + '/' + name + '.wav';
    // A large spawnSync stdin pipe can stall on macOS under load.
    writeFileSync(raw, Buffer.from(data, 'base64'));
    execFileSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-f',
        'f32le',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-i',
        raw,
        '-c:a',
        'pcm_f32le',
        path,
      ],
      { timeout: 30000 },
    );
    const result = spawnSync(
      'ffmpeg',
      ['-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
      { encoding: 'utf8' },
    );
    const summary = result.stderr.split('Summary:').at(-1);
    const LUFS = Number(summary.match(/I:\s*([-\d.]+) LUFS/)?.[1]);
    const dBTP = Number(summary.match(/Peak:\s*([-\d.]+) dBFS/)?.[1]);
    if (result.status || !(LUFS > -48) || !(dBTP <= -1)) throw Error(name + ': ' + summary);
    results.push({ name, LUFS, dBTP, ...meta });
    console.log(
      name,
      LUFS,
      'LUFS',
      dBTP,
      'dBTP',
      meta.peakMusic,
      'music voices',
      meta.peakFx,
      'FX',
    );
  }
  if (!only.length) writeFileSync(folder + '/levels.json', JSON.stringify(results, null, 2) + '\n');
  if (extras.every((id) => only.includes(id))) {
    const extended = results.filter((r) => extras.includes(r.name));
    writeFileSync(folder + '/extended.json', JSON.stringify(extended, null, 2) + '\n');
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
  await browser?.close();
  await server.close();
}

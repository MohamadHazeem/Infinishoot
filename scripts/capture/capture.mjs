// Run after npx vite build. See docs/PRESSKIT.md.
import { parseArgs } from 'node:util';
import { mkdir, mkdtemp, readdir, rename, writeFile, open, rm, link, unlink } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { build, preview } from 'vite';
import { findChrome, GL } from '../fuzz/browser.mjs';
import { captureShot } from './driver.mjs';
import { shots, fps } from './shots.mjs';

const { values } = parseArgs({ options: {
  shot: { type: 'string' }, press: { type: 'boolean' }, verify: { type: 'boolean' },
  list: { type: 'boolean' }, output: { type: 'string' }, chrome: { type: 'string' },
} });
const selected = values.shot ? shots.filter(s => s.id === values.shot) : shots;
if (!selected.length) throw Error('Unknown shot. Use --list for shot IDs.');
const root = fileURLToPath(new URL('../..', import.meta.url));
const destination = values.output ? resolve(values.output)
  : join(root, values.press ? 'marketing/screens' : 'shots/g10-trailer/frames');
const number = n => String(n).padStart(5, '0');
const filename = (s, n) => (values.press ? s.id + '-' : '') + number(n) + '.png';
const folder = s => values.press ? destination : join(destination, s.id);

async function verify(dir, shot) {
  const entries = (await readdir(dir)).filter(f => !values.press || f.startsWith(shot.id + '-'));
  const frames = values.press ? shot.selects : Array.from({ length: shot.frames }, (_, i) => i);
  if (entries.length !== frames.length) throw Error(dir + ': expected ' + frames.length + ' files for ' + shot.id);
  const header = Buffer.alloc(24);
  const tail = Buffer.alloc(12);
  const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex');
  const pngEnd = Buffer.from('0000000049454e44ae426082', 'hex');
  for (const n of frames) {
    const name = join(dir, filename(shot, n));
    const file = await open(name);
    try {
      const { bytesRead } = await file.read(header, 0, 24, 0);
      if (bytesRead !== 24 || !header.subarray(0, 8).equals(pngSignature)
          || header.toString('ascii', 12, 16) !== 'IHDR' || header.readUInt32BE(16) !== 1920
          || header.readUInt32BE(20) !== 1080) throw Error('Invalid 1080p PNG header: ' + name);
      const { size } = await file.stat();
      const end = await file.read(tail, 0, tail.length, size - tail.length);
      if (end.bytesRead !== tail.length || !tail.equals(pngEnd)) throw Error('Incomplete PNG: ' + name);
    } finally { await file.close(); }
  }
}

async function record() {
  const parent = values.press ? dirname(destination) : destination;
  await mkdir(parent, { recursive: true });
  const existing = await readdir(destination).catch(err => {
    if (values.press && err.code === 'ENOENT') return [];
    throw err;
  });
  const targets = selected.flatMap(s => values.press ? s.selects.map(n => filename(s, n)) : [s.id]);
  const conflict = targets.find(name => existing.includes(name));
  if (conflict) throw Error(join(destination, conflict) + ' already exists. Choose another --output.');

  const config = { root, configFile: false, envDir: false, logLevel: 'error' };
  const [bundle] = await build({ ...config, build: { write: false,
    lib: { entry: join(root, 'src/render/cinematicCamera.ts'), formats: ['iife'], name: 'CaptureCamera' } } });
  const camera = bundle.output[0].code;
  let server, browser, stage;
  const abort = new AbortController();
  function interrupt(signal) {
    process.exitCode = signal === 'SIGINT' ? 130 : 143;
    abort.abort(Error('Capture interrupted by ' + signal));
    browser?.close().catch(() => {}); // Interrupt pending page operations; finally awaits shutdown.
  }
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', interrupt);
  // Vite also handles SIGTERM and can exit as soon as its preview closes.
  // Keep that shutdown waiting until our staged files and browser are released.
  const cleanup = Promise.withResolvers();
  try {
    server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 },
      plugins: [{ name: 'capture-cleanup', closePreviewServer: () => cleanup.promise }] });
    abort.signal.throwIfAborted();
    const executablePath = values.chrome ?? findChrome();
    browser = await chromium.launch({ headless: true, executablePath, channel: executablePath ? undefined : 'chromium',
      handleSIGINT: false, handleSIGTERM: false, args: [...GL, '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb'] });
    abort.signal.throwIfAborted();
    const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/';
    if (values.press) stage = await mkdtemp(destination + '.partial-');
    for (const shot of selected) {
      abort.signal.throwIfAborted();
      if (!values.press) stage = await mkdtemp(folder(shot) + '.partial-');
      await captureShot(browser, base, shot, camera, async (page, s, n, state) => {
        const png = await page.screenshot({ type: 'png', caret: 'initial' });
        await writeFile(join(stage, filename(s, n)), png, { flag: 'wx' });
        console.log(s.id, number(n), 'step=' + state.step, 'gameTime=' + state.gameTime);
      }, !!values.press);
      await verify(stage, shot);
      abort.signal.throwIfAborted();
      if (!values.press) {
        await rename(stage, folder(shot));
        stage = undefined;
      }
      console.log(shot.id + ' verified');
    }
    if (values.press) {
      // An existing gallery may contain other takes. Link verified files
      // exclusively and roll back only the links this run actually created.
      await mkdir(destination, { recursive: true });
      const published = [];
      try {
        for (const name of targets) {
          const final = join(destination, name);
          await link(join(stage, name), final);
          published.push(final);
          abort.signal.throwIfAborted();
        }
      } catch (err) {
        await Promise.all(published.map(path => unlink(path)));
        throw err;
      }
    }
  } catch (err) {
    if (!abort.signal.aborted) throw err;
    console.error(abort.signal.reason.message);
  } finally {
    try {
      try { await browser?.close(); }
      finally { if (stage) await rm(stage, { recursive: true, force: true }); }
    } finally {
      cleanup.resolve();
      try { await server?.close(); }
      finally {
        process.off('SIGINT', interrupt);
        process.off('SIGTERM', interrupt);
      }
    }
  }
}

if (values.list) {
  for (const s of selected) console.log(s.id, s.start / fps + 's', s.frames + ' frames', s.subject, s.link);
} else if (values.verify) {
  if (values.press && !values.shot && (await readdir(destination)).length !== selected.reduce((sum, s) => sum + s.selects.length, 0)) {
    throw Error(destination + ': unexpected press gallery file count');
  }
  for (const shot of selected) await verify(folder(shot), shot);
  console.log(selected.length + ' takes verified in ' + destination);
} else await record();

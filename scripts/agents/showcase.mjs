// Showcase captures for the v3 look (docs/parallel-builds/v3/NORTH-STAR.md), cheap enough for a shared Mac:
// one Vite server and one headless Chrome on the real GPU (Metal), every scene in turn, each shot taken once the
// loading screen is gone. Run it through scripts/agents/lite.sh so it stays in the background.
//   node scripts/agents/showcase.mjs [outDir=shots/v3-int] [--size 1920x1080] [--wait 5] [--only meadow-crowd,magma]
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const [w, h] = opt('--size', '1920x1080').split('x').map(Number);
const wait = Number(opt('--wait', '5'));
const only = opt('--only', '');
const outDir = args[0] ?? 'shots/v3-int';
const base = '?test&notips&nolevel&seed=42&god&quality=high'; // nolevel: no level-up menu over the scene
const scenes = {
  'meadow-crowd': `${base}&stage=1&swarm=60&day`,
  'boss-king': `${base}&stage=1&bossnow&nointro`,
  'night-neon': `${base}&biome=neon&night&swarm=40`,
  magma: `${base}&stage=4&swarm=50`,
  'peaks-snow': `${base}&stage=3&swarm=40`,
  'sky-fortress': `${base}&biome=sky&swarm=40`,
  'weapons-fx': `${base}&weapons=lightning:4,missiles:4&swarm=30`,
  title: '?test&notips&screen=title',
};
const pick = only ? only.split(',') : Object.keys(scenes);
mkdirSync(outDir, { recursive: true });

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
const browser = await chromium.launch({
  headless: true,
  channel: 'chromium',
  ignoreDefaultArgs: ['--enable-unsafe-swiftshader'],
  args: ['--enable-gpu', '--use-angle=metal', '--disable-software-rasterizer', '--autoplay-policy=no-user-gesture-required'],
});
const report = {};
for (const name of pick) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text().slice(0, 400)));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`));
  const t0 = Date.now();
  let ok = true;
  try {
    await page.goto(url + scenes[name], { timeout: 120_000 });
    await page.waitForFunction(
      () => !document.querySelector('.menu-loading:not(.menu-loading-compact)') && !!document.querySelector('canvas'),
      null,
      { timeout: 240_000, polling: 500 },
    );
    await page.waitForTimeout(wait * 1000);
    await page.screenshot({ path: join(outDir, `${name}-${h}.png`), timeout: 120_000 });
  } catch (e) {
    ok = false;
    errors.push(`capture: ${e.message.split('\n')[0]}`);
  }
  report[name] = { ok, seconds: Math.round((Date.now() - t0) / 1000), errors: [...new Set(errors)].slice(0, 8) };
  console.log(`${ok ? 'shot' : 'FAIL'} ${name} ${report[name].seconds}s${errors.length ? `  (${errors.length} errors)` : ''}`);
  await page.close();
}
writeFileSync(join(outDir, `report-${h}.json`), JSON.stringify(report, null, 2));
await browser.close();
await server.close();
process.exit(Object.values(report).some((r) => !r.ok || r.errors.length) ? 1 : 0);

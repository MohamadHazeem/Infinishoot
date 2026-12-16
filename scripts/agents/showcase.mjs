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
const wait = Number(opt('--wait', '0'));
const only = opt('--only', '');
const outDir = args[0] ?? 'shots/v3-int';
const quality = process.env.SHOWCASE_LOW === '1' ? 'low' : 'high';
const base = '?test&notips&nolevel&seed=42&god&quality=' + quality + '&ci2'; // nolevel: no level-up menu over the scene
const scenes = {
  'meadow-crowd': `${base}&stage=1&swarm=60&day`,
  'boss-king': `${base}&stage=1&bossnow&nointro`,
  'night-neon': `${base}&biome=neon&night&swarm=40`,
  magma: `${base}&stage=4&swarm=50`,
  'peaks-snow': `${base}&stage=3&swarm=40`,
  'sky-fortress': `${base}&biome=sky&swarm=40`,
  'weapons-fx': `${base}&weapons=lightning:4,missiles:4&swarm=66`,
  title: '?test&notips&showcaseTitle&quality=' + quality,
};
// ci2 leaves the live loop stopped. Step the real input and update callbacks
// at 60 Hz, including ordinary weapon cooldowns, AI, pickups and hit stop.
// Let the view warm at 30 Hz but submit just the final frame to Metal.
function fight({ name, ticks }) {
  const { game, input, loop } = window;
  const pad = input.virtual;
  pad.active = true;
  const p = game.player;
  const strafe = name !== 'boss-king' && name !== 'weapons-fx';
  let firing = 0;
  for (let tick = 1; tick <= ticks; tick++) {
    // Strafe out of the centre of the pack and aim across it. Prefer the
    // boss and then a clear shot in the front arc at medium range.
    pad.move.x = !strafe ? 0 : tick < 66 ? -0.68 : 0;
    pad.move.y = !strafe ? 0 : tick < 66 ? -0.32 : -0.25;
    let best = Infinity;
    for (const e of game.enemies.list) {
      if (!e.targetable || e.def.hidden) continue;
      const dx = e.x - p.x, dz = e.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.01) continue;
      const cost = e.def.boss ? -100 : Math.abs(d - 6) - (dx + 0.6 * dz) / d * 5;
      if (cost >= best) continue;
      best = cost;
      pad.aim.x = dx / d;
      pad.aim.y = dz / d;
    }
    loop.cb.update(1 / 60);
    if (game.hero.ctx.firing) firing++;
    const dt = tick === 1 ? 1 / 60 : 1 / 30;
    if (tick === ticks) loop.cb.render(1, dt);
    else if ((ticks - tick) % 2 === 0) game.render(1, dt);
  }
  if (!game.isCombatMode || !game.enemies.activeCount || !firing) throw Error('No live combat');
  return { ticks, firing, enemies: game.enemies.activeCount, bullets: game.bullets.count, kills: game.kills };
}
const warmup = { 'boss-king': 278, 'night-neon': 158, 'weapons-fx': 147, magma: 176, 'peaks-snow': 158 };
const pick = only ? only.split(',') : Object.keys(scenes);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 0, host: '127.0.0.1', hmr: false, watch: null, headers: { 'Cache-Control': 'public, max-age=600' } },
  logLevel: 'error',
});
const report = {};
let browser;
try {
  await server.listen();
  const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
  browser = await chromium.launch({
    headless: true,
    channel: 'chromium',
    ignoreDefaultArgs: ['--enable-unsafe-swiftshader'],
    args: ['--enable-gpu', '--use-angle=metal', '--disable-software-rasterizer', '--autoplay-policy=no-user-gesture-required'],
  });
  // Share the HTTP / shader caches across navigations. Each page still gets a fresh save.
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  await context.addInitScript(() => localStorage.clear());
  for (const name of pick) {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(name, e.message.slice(0, 250));
    });
    page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text().slice(0, 400)));
    page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`));
    const t0 = Date.now();
    let ok = true, frame;
    try {
      await page.goto(url + scenes[name], { timeout: 240_000 });
      await page.waitForFunction(
        () => !document.querySelector('.menu-loading:not(.menu-loading-compact)') && !!document.querySelector('canvas'),
        null,
        { timeout: 480_000, polling: 500 },
      );
      await page.evaluate(() => document.fonts.ready);
      if (name === 'title') await page.waitForTimeout((wait || 5) * 1000);
      else {
        // Show the real reticle for the active input device.
        const ticks = wait > 0 ? Math.round(wait * 60) : warmup[name] ?? 132;
        frame = await page.evaluate(fight, { name, ticks });
        await page.evaluate(() => document.fonts.ready);
      }
      await page.screenshot({ path: join(outDir, `${name}-${h}.png`), timeout: 240_000 });
    } catch (e) {
      ok = false;
      errors.push(`capture: ${e.message.split('\n')[0]}`);
    }
    report[name] = { ok, frame, seconds: Math.round((Date.now() - t0) / 1000), errors: [...new Set(errors)].slice(0, 8) };
    console.log(`${ok ? 'shot' : 'FAIL'} ${name} ${report[name].seconds}s${errors.length ? `  (${errors.length} errors)` : ''}`);
    await page.close();
  }
  writeFileSync(join(outDir, `report-${h}.json`), JSON.stringify(report, null, 2));
} finally {
  try { await browser?.close(); } finally { await server.close(); }
}
process.exit(Object.values(report).some((r) => !r.ok || r.errors.length) ? 1 : 0);

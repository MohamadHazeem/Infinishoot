/**
 * Lane v3r6-fever: FEVER BREAK (the style meter's climax) and the jackpot chest
 * reveal. Pure rules (the FEVER core, star rewards and hits, the envelope, the
 * runEvents hook that replaced OVERDRIVE, the style spend, the sound cues), then
 * a solo Game (jsdom, no WebGL) that reaches SS and plays a whole FEVER (double
 * damage, gems vacuumed, stars to shoot, the release, the meter spent, the
 * cooldown), keeps a manual cash-in working, starts one from the 500 combo,
 * mirrors it to a client and opens a chest into a reveal.
 */
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import { ok } from './check';

const html = readFileSync(`${process.cwd()}/index.html`, 'utf8');
const dom = new JSDOM(html, { url: 'http://localhost/', pretendToBeVisual: true });
const noop: any = new Proxy(function () {}, {
  get: (_t, k) => (k === 'data' ? new Uint8ClampedArray(4 * 64 * 64) : k === Symbol.toPrimitive ? () => 0 : k === 'measureText' ? () => ({ width: 10 }) : noop),
  apply: () => noop,
  set: () => true,
});
(dom.window.HTMLCanvasElement.prototype as any).getContext = function () {
  return new Proxy(noop, { get: (_t, k) => (k === 'createImageData' || k === 'getImageData' ? (w2: number, h2: number) => ({ data: new Uint8ClampedArray(4 * (w2 || 64) * (h2 || 64)) }) : k === 'canvas' ? this : noop[k as never]) });
};
(dom.window.HTMLCanvasElement.prototype as any).toDataURL = () => 'data:image/png;base64,';
for (const k of ['window', 'document', 'navigator', 'localStorage', 'HTMLElement', 'HTMLCanvasElement', 'HTMLInputElement', 'Event', 'KeyboardEvent', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'innerWidth', 'innerHeight', 'addEventListener', 'dispatchEvent', 'Node', 'MouseEvent', 'PointerEvent']) {
  try { (globalThis as any)[k] = (dom.window as any)[k]; } catch { Object.defineProperty(globalThis, k, { value: (dom.window as any)[k], configurable: true }); }
}
(globalThis as any).Path2D = (dom.window as any).Path2D = class { constructor(_d?: string) {} };
(globalThis as any).__APP_VERSION__ = 'test';
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};
(globalThis as any).matchMedia = (dom.window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
process.on('unhandledRejection', (e) => {
  console.error('FAIL unhandled rejection', e);
  process.exit(1);
});

// Deterministic Math.random (crits, drop and spawn rolls): without it a few checks flaked (a cash-in BOMB with no
// enemy in reach, a kill that didn't roll its blast). The game's own seeded RNG already covers the rest.
let rs = 0x9e3779b9;
Math.random = () => {
  rs = (Math.imul(rs ^ (rs >>> 15), 1 | rs) + 0x6d2b79f5) | 0;
  return ((rs ^ (rs >>> 14)) >>> 0) / 4294967296;
};
const F = await import('../src/game/fever');
const SYS = await import('../src/game/systems/fever');
const { feverTuning, styleTuning, StyleMeter } = await import('../src/game/style');
const { RunEvents } = await import('../src/game/runEvents');
const { Rng } = await import('../src/core/rng');
const { Input } = await import('../src/core/input');
const { Game, cheats } = await import('../src/game/game');
const { settings } = await import('../src/game/settings');
const { PickupType } = await import('../src/game/pickups');
const { Team } = await import('../src/game/bullets');
const { playMoment } = await import('../src/audio/evoLayers');

const shot = (x: number, z: number, team: number) => ({ x, z, dirX: 0, dirZ: 1, speed: 0, life: 5, radius: 0.2, damage: 1, knockback: 0, team, color: '#ffffff', width: 0.2, length: 0.2 });

// ---------------------------------------------------------------- pure rules

const T = feverTuning;
{
  const c = new F.FeverCore();
  const rng = new Rng(7);
  const anchor = () => ({ x: 0, z: 0 });
  const clamp = (v: number) => Math.max(-50, Math.min(50, v));
  ok(c.ready() && c.start(0) && c.on && c.t === T.duration, 'FEVER core: starts with the full timer');
  ok(!c.start(1), 'FEVER core: one at a time');
  let ended = 0;
  let most = 0;
  for (let i = 0; i < Math.ceil(T.duration * 60) + 2; i++) {
    if (c.step(1 / 60, rng, anchor, clamp)) ended++;
    most = Math.max(most, c.stars.length);
  }
  ok(ended === 1 && !c.on && c.stars.length === 0 && c.cd > T.cooldown - 0.1, 'FEVER core: runs out once, then the cooldown holds');
  ok(most >= 4 && most <= T.starMax, `FEVER core: stars fall over time (at most ${most} at once)`);
  ok(!c.start(0), 'FEVER core: no new one during the cooldown');
  for (let i = 0; i < Math.ceil(T.cooldown * 60) + 1; i++) c.step(1 / 60, rng, anchor, clamp);
  ok(c.ready(), 'FEVER core: ready again after the cooldown');
  const a = new F.FeverCore(), b = new F.FeverCore();
  const ra = new Rng(11), rb = new Rng(11);
  a.start(0);
  b.start(0);
  for (let i = 0; i < 300; i++) {
    a.step(1 / 60, ra, anchor, clamp);
    b.step(1 / 60, rb, anchor, clamp);
  }
  ok(JSON.stringify(a.stars) === JSON.stringify(b.stars) && a.stars.length > 0, 'FEVER core: seeded, so the host and replays drop the same stars');
  ok(a.stars.every((s) => Math.hypot(s.x, s.z) >= T.starNear - 1e-6 && Math.hypot(s.x, s.z) <= T.starFar + 1e-6), 'stars land between starNear and starFar of a hero');
}
ok(!F.starLanded(T.starFall - 0.01) && F.starLanded(T.starFall), "a falling star can't be hit until it lands");
ok(F.starHeight(0) > 10 && Math.abs(F.starHeight(T.starFall) - 1.3) < 0.01, 'stars fall from the sky to hover height');
ok(F.starReward(100, 1).xp === T.starXpMin && F.starReward(1000, 3).xp === Math.round(1000 * T.starXp) && F.starReward(1000, 3).score === T.starScore * 3, 'star reward: a share of the level (with a floor) and score x stage');
ok(F.aimHits(0, 0, 1, 0, 8, 0.5, 12, 1) && !F.aimHits(0, 0, 1, 0, -8, 0, 12, 1) && !F.aimHits(0, 0, 1, 0, 8, 2, 12, 1) && !F.aimHits(0, 0, 1, 0, 14, 0, 12, 1), 'aim hits: in front, near the line, within reach');
ok(F.feverEnvelope(0) === 0 && F.feverEnvelope(T.duration) === 0 && F.feverEnvelope(T.duration / 2) === 1 && F.feverEnvelope(0.3) < 1, 'presentation envelope ramps in and out');
ok([0, 1, 2, 3, 4, 5, 6].map(F.popNote).join() === '0,1,2,3,4,0,1', 'chained pops climb the pentatonic scale and wrap');
{
  const m = new StyleMeter();
  m.points = styleTuning.cap;
  m.spendTo(3);
  ok(m.points === styleTuning.thresholds[3] && m.rank === 3, "the starter's meter is spent to A");
  m.points = 100;
  m.spendTo(3);
  ok(m.points === 100, 'spending never raises the meter');
}
{
  // runEvents: the 500 combo climax goes to the FEVER hook; refused, it stays owed.
  const log: string[] = [];
  const host = { rng: new Rng(3), stage: 1, dmgMul: 1, targets: () => [{ x: 0, z: 0 }], ownedWeapons: () => [], meteor() {}, spawnElite() {}, spawnRing() {}, vacuum() {}, banner: (t: string) => log.push(t), toast() {}, sound() {}, reward() {} };
  const r = new RunEvents(host as any);
  r.startStage(240);
  let calls = 0;
  let accept = false;
  r.onFever = () => {
    calls++;
    return accept;
  };
  for (let c = 1; c <= 520; c++) r.onKill('buster', c);
  ok(calls === 21 && r.overdriveT === 0 && !log.includes('OVERDRIVE!'), `combo 500: FEVER asked on every kill while refused, no OVERDRIVE (${calls})`);
  accept = true;
  r.onKill('buster', 521);
  const before = calls;
  for (let c = 522; c <= 749; c++) r.onKill('buster', c);
  ok(calls === before, 'accepted: the 500 step is paid, nothing more until 750');
  r.onKill('buster', 750);
  ok(calls === before + 1, '750: the next climax');
  r.feverT = 3;
  ok(r.damageMul === 2, "FEVER doubles team damage (OVERDRIVE's number)");
}
{
  let n = 0;
  const kit = { tone: () => n++, noise: () => n++, swell: () => n++, vowel: () => n++ } as any;
  const keys = ['fever.start', 'fever.release', 'fever.pop0', 'fever.pop4', 'jackpot.common', 'jackpot.rare', 'jackpot.legendary', 'jackpot.evo'];
  ok(keys.every((k) => playMoment(kit, k, 1)) && !playMoment(kit, 'buster.flare', 1) && n > 60, 'FEVER and jackpot cues ride evo: names');
}

// ---------------------------------------------------------------- a solo game

cheats.god = true;
const canvas = document.getElementById('game') as HTMLCanvasElement;
const g = new Game(new Input(canvas), 16 / 9, document.getElementById('hud')!, document.getElementById('reticle')!);
settings.autoFire = false;
g.startSolo();
if (g.mode === 'shop') g.closeShop();
g.xpNext = 1e12;
const h = g.hero;
const p = h.player;
const fever = SYS.feverState(g);
const step = (n: number) => {
  for (let i = 0; i < n; i++) {
    h.pendingLevels = h.chestsPending = 0;
    if (g.mode === 'levelup') {
      g.screens.show('none');
      g.mode = 'fight';
    }
    g.update(1 / 60);
  }
};
const gems = () => {
  let n = 0;
  for (let i = 0; i < g.pickups.count; i++) if (g.pickups.type[i] === PickupType.Gem) n++;
  return n;
};
step(10);
ok(g.mode === 'fight' && !fever.on && g.runEvents.damageMul === 1, 'a solo fight starts without FEVER');
h.skill.style.points = styleTuning.thresholds[5] + 50;
g.pickups.vacuum = false;
step(1);
ok(fever.on && fever.starter === h.index && g.runEvents.damageMul === 2, 'reaching SS starts FEVER: double damage');
ok(g.pickups.vacuum, 'FEVER vacuums every gem');
const landed = () => fever.stars.find((x) => F.starLanded(x.age));
for (let i = 0; i < 240 && !landed(); i++) step(1); // hit-stops hold the sim clock now and then
ok(fever.stars.length > 0, `fever stars fall (${fever.stars.length})`);
{
  const s = landed()!;
  const gems0 = gems();
  const score0 = g.score;
  const pops0 = fever.pops;
  g.bullets.spawn(shot(s.x, s.z, Team.Player));
  step(1);
  ok(fever.pops === pops0 + 1 && !fever.stars.includes(s), 'a bullet pops a landed star');
  ok(g.score > score0 && (gems() > gems0 || g.xp > 0), 'a popped star pays score and XP');
}
step(Math.ceil(T.starEvery * 2 * 60));
for (let i = 0; i < 240 && !landed(); i++) step(1);
{
  const s = landed();
  if (s) {
    p.teleport(s.x, s.z);
    const pops0 = fever.pops;
    step(1);
    ok(fever.pops > pops0, 'walking into a star pops it');
  } else ok(false, 'a landed star to walk into');
}
g.runEvents.onComboBreak();
step(30);
ok(fever.on, "a combo break doesn't end FEVER");
step(Math.max(0, Math.floor(fever.t * 60) - 3));
for (let i = 0; i < 5; i++) g.bullets.spawn(shot(p.x + 1 + i * 0.3, p.z, Team.Enemy));
h.skill.style.points = styleTuning.cap;
step(6);
let near = 0;
for (let i = 0; i < g.bullets.count; i++) if (g.bullets.team[i] === Team.Enemy && Math.hypot(g.bullets.x[i] - p.x, g.bullets.z[i] - p.z) < T.releaseRadius) near++;
ok(!fever.on && g.runEvents.damageMul === 1, 'FEVER ends after its duration');
ok(near === 0, 'the release clears enemy shots around the hero');
ok(h.skill.style.points <= styleTuning.thresholds[T.spendTo] + 1, "the release spends the starter's meter to A");
ok(!g.pickups.vacuum, 'the vacuum goes back to how it was');
h.skill.style.points = styleTuning.cap;
step(30);
ok(!fever.on, "cooldown: SS again right away doesn't restart it");
// The combo path, with a manual cash-in in between.
fever.cd = 0;
h.skill.style.points = 0;
g.combo = 60;
const cashed = g.gpCashIn(h, 0);
ok(cashed === '' && g.combo === 0 && !fever.on, 'a manual cash-in still works and spends the combo');
g.runEvents.onKill('buster', 500);
ok(fever.on && fever.starter === -1, 'combo 500 starts FEVER too (it replaced OVERDRIVE)');
step(Math.ceil((T.starFirst + T.starFall + T.starEvery * 2) * 60));
{
  const net = SYS.feverNet(g);
  const fake = { stage: g.stage, runTime: 0 } as any;
  SYS.applyFeverNet(fake, JSON.parse(JSON.stringify(net)));
  const mirror = SYS.feverState(fake);
  ok(Math.abs(mirror.t - fever.t) < 0.01 && mirror.stars.length === fever.stars.length && mirror.stars.length > 0 && mirror.stars.every((s, i) => s.id === fever.stars[i].id && Math.abs(s.x - fever.stars[i].x) < 0.01), 'a client mirrors the FEVER timer and stars from gpw.fv');
  const first = mirror.stars[0];
  SYS.applyFeverNet(fake, JSON.parse(JSON.stringify(net)));
  ok(mirror.stars[0] === first, 'the mirror keeps its star objects between snapshots');
}
g.stageClear();
step(1);
ok(!fever.on && g.runEvents.feverT === 0, 'a stage clear stops FEVER');
// Map chest: the usual find plus a reveal on every machine.
g.mode = 'fight';
g.chests.add(p.x + 0.5, p.z, 0);
const ci = g.chests.list.length - 1;
g.openChest(ci, h);
const W = SYS.feverWorld(g);
ok(g.chests.list[ci].openT >= 0 && !!W.reveals && W.reveals.active, 'a map chest opens into a jackpot reveal');
ok(!Object.prototype.hasOwnProperty.call(h, 'chestItem'), 'the chest roll is put back');
// Look: the grade leans toward FEVER from the time of day's target and never compounds on itself
// (feverLook runs every frame after updateSky; a frame that skipped updateSky must not mix twice);
// reduced flashing halves it and drops the speed lines.
{
  const { postfx } = await import('../src/render/postfx');
  const { gfxPostUniforms } = await import('../src/render/graphicsPost');
  const { access } = await import('../src/game/settings');
  const { feverHud } = await import('../src/ui/styleMeter');
  const W2 = SYS.feverWorld(g);
  const base = { lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1], saturation: 1 };
  W2.vis = 1;
  W2.surge = 0;
  W2.base = null;
  postfx.target = { ...base, lift: [...base.lift], gamma: [...base.gamma], gain: [...base.gain] } as any;
  SYS.feverLook(g, 1 / 60);
  const once = postfx.target.gain[0];
  const sat = postfx.target.saturation;
  SYS.feverLook(g, 1 / 60);
  ok(once > 1.1 && sat > 1.3 && Math.abs(postfx.target.gain[0] - once) < 1e-9 && Math.abs(postfx.target.saturation - sat) < 1e-9, 'the FEVER grade is gold and does not compound frame over frame');
  access.reduceFlash = true;
  W2.base = null;
  postfx.target = { ...base, lift: [...base.lift], gamma: [...base.gamma], gain: [...base.gain] } as any;
  SYS.feverLook(g, 1 / 60);
  ok(postfx.target.gain[0] < once && postfx.target.gain[0] > 1, 'reduced flashing keeps a softer FEVER grade');
  gfxPostUniforms.uSpeed.value.x = 0;
  SYS.feverPost(g);
  ok(gfxPostUniforms.uSpeed.value.x === 0, 'reduced flashing drops the FEVER speed lines');
  access.reduceFlash = false;
  W2.vis = 0;
  SYS.feverLook(g, 1 / 60);
  ok(W2.base === null, 'the grade is left to the time of day once FEVER has faded');
  ok(feverHud.k === 0 || !fever.on, 'the meter shows FEVER only while it runs');
}
process.exit(process.exitCode ?? 0);

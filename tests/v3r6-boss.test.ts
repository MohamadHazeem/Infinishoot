// Lane v3r6-boss: the boss as a set piece (sky drop, phase weather, kill-cam).
import assert from 'node:assert/strict';
import { dom, jsdomErrors, seedRandom, simTimers } from './jsdomEnv';

dom.reconfigure({ url: 'http://localhost/?season=off&ci2' });
seedRandom(11);
simTimers.install();
const { Game } = await import('../src/game/game');
const { Input } = await import('../src/core/input');
const { ENEMIES } = await import('../src/data/enemies');
const { settings, access } = await import('../src/game/settings');
const { finisherLength } = await import('../src/game/finisher');
const { gfxPostUniforms } = await import('../src/render/graphicsPost');
const { skyMood } = await import('../src/render/sky');
const D = await import('../src/game/bossSkyDrop');
const { skyDropTuning: T, killCamTuning: K } = D;
settings.hero = 'rookie';
settings.pet = 'none';
settings.cinematics = 'full';
settings.bossIntros = true;
settings.slowMo = true;

// Pure curves.
assert.equal(D.dropHeight(1), T.height, 'up out of view before the fall');
assert.equal(D.dropHeight(0), 0);
assert(D.dropHeight(T.fall * 0.5) > T.height * 0.5, 'the fall accelerates');
assert(D.shadowGrowth(3, 3) < 0.35 && D.shadowGrowth(0, 3) === 1);
assert.equal(D.killCamScale(0.1), K.scale);
assert(finisherLength(false) + 0.3 + K.peak + K.release < 3, 'finisher, hit stop and cascade fit in three seconds');
assert.equal(D.killCamScale(K.peak + K.release), 1);
assert(D.killCamScale(K.peak + K.release * 0.5) > K.scale && D.killCamScale(K.peak + K.release * 0.5) < 1);
assert.equal(D.moodTarget(0, 0, 3), 1);
assert(D.moodTarget(2.9, 3, 0) > 0 && D.moodTarget(0.1, 3, 0) > D.moodTarget(2.9, 3, 0), 'the shadow countdown winds the sky up');
assert(D.skyDrops(ENEMIES.king) && D.skyDrops(ENEMIES.omega) && !D.skyDrops(ENEMIES.titan) && !D.skyDrops(ENEMIES.prince));

const input = new Input(document.querySelector('#game')!);
const g = new Game(input, 16 / 9, document.querySelector('#hud')!, document.querySelector('#reticle')!);
g.startRun({ seed: 11, difficulty: 'normal' });
g.closeShop();
const step = () => g.update(1 / 60);
const frame = () => g.render(1, 1 / 60);

// 1. The shadow appears in the last seconds of the timer, the boss lands on it.
g.enemies.clear();
g.director.time = g.director.duration - T.lead - 0.2;
for (let i = 0; i < 20 && !D.skyDropOf(g); i++) step();
let drop = D.skyDropOf(g);
assert(drop && !drop.uid, 'a landing shadow before the boss spawns');
assert(drop.t > T.lead * 0.8, 'about three seconds of warning');
const spot = { x: drop.x, z: drop.z };
g.vfx.recording = true;
g.vfx.drain();
// Park the hero on the spot: the landing hits whoever stays under it.
let boss = g.boss;
for (let i = 0; i < 400 && !boss; i++) {
  g.player.teleport(spot.x, spot.z);
  g.player.invuln = 0;
  g.player.hp = g.player.maxHp;
  g.enemies.clear(); // only the boss matters here
  step();
  frame();
  boss = g.boss;
}
assert(boss, `the boss spawned: ${JSON.stringify({ mode: g.mode, time: g.director.time, dur: g.director.duration, spawned: g.director.bossSpawned, hold: g.director.hold, screen: g.screens.current, paused: g.paused, drop: D.skyDropOf(g) })}`);
assert.equal(boss.def.id, 'king');
assert(Math.hypot(boss.x - spot.x, boss.z - spot.z) < 0.01, 'the boss falls onto its shadow');
assert(boss.hopY > T.height * 0.5, 'it starts high above the arena');
assert(boss.roarT > 0 && boss.roarT <= T.fall + T.landIdle + 0.05, 'no long idle after the drop');
assert(!g.bossIntro.active, 'no frozen close-up for a dropping boss');
// A crowd around the spot gets thrown clear; the hero underneath takes the landing hit.
const grunt = g.enemies.spawn(ENEMIES.swarmer, spot.x + 1.5, spot.z, { instant: true });
const hp = g.player.hp;
let landed = -1;
for (let i = 0; i < 60; i++) {
  g.player.teleport(spot.x, spot.z);
  step();
  frame();
  if (boss.hopY === 0 && landed < 0) { landed = i; break; }
}
assert(landed >= 0 && landed <= Math.ceil(T.fall * 60) + 1, 'the fall takes about 0.35 s');
assert(g.player.hp < hp, 'landing on a hero hurts');
assert(Math.hypot(grunt.kx, grunt.kz) > 2, 'the landing blows the crowd away');
const fx = g.vfx.drain();
assert(fx.some(f => f[0] === 'r'), 'shockwave rings travel on the effects bus');
const splash = document.getElementById('bosssplash');
assert(splash && !splash.hidden, 'the comic splash card shows at touchdown');
for (let i = 0; i < 50; i++) frame();
assert(splash.hidden, 'the card is gone after about 0.6 s');
for (let i = 0; i < 40 && boss.roarT > 0; i++) step();
assert.equal(boss.roarT, 0, 'the boss acts within half a second of landing');

// 2. Snapshot: clients rebuild the drop from `sd`.
const mirror = { cam: g.cam, role: 'client', netEnemies: new Map([[42, grunt]]) } as unknown as InstanceType<typeof Game>;
D.applySkyDropNet(mirror, { sd: [1, 2, 0.5, 3, 2.6, 42] });
assert.deepEqual({ ...D.skyDropOf(mirror)! }, { x: 1, z: 2, t: 0.5, total: 3, r: 2.6, uid: 42, shown: false });
D.preRenderSkyDrop(mirror, 0.3, false);
assert(grunt.hopY > 0 && grunt.hopY < T.height);
D.preRenderSkyDrop(mirror, 0.21, false);
assert.equal(grunt.hopY, 0, 'interpolated fall reaches the ground between snapshots');
D.applySkyDropNet(mirror, {});
assert.equal(D.skyDropOf(mirror), null);

// 3. Phase weather: the third phase pushes the sky to full storm.
boss.phase = 3;
for (let i = 0; i < 240; i++) frame();
assert(D.skyMoodOf(g) > 0.9, 'phase 3 storm');
assert(skyMood.wind > 3 && skyMood.shafts > 2 && g.ambience.storm > 0.9);

// 4. Kill-cam: the old death explosions become a 0.15x cascade that climbs the boss and peaks once.
g.vfx.drain();
g.bossBoom = { x: boss.x, z: boss.z, r: boss.radius * 2.2, n: 7, t: 0, color: '#ff0000' };
step();
assert.equal(g.bossBoom, null, 'the kill-cam claims the explosions');
assert.equal(g.slowMoScale, K.scale);
D.applySkyDropNet(mirror, g.bossNet());
assert.equal(D.clientKillScale(mirror), K.scale, 'local prediction follows the host speed');
assert.equal(mirror.slowMoScale, K.scale, 'client render speed follows the host');
D.applySkyDropNet(mirror, { kc: [K.peak + 0.04, 0.17] });
const impact = gfxPostUniforms.uImpact.value;
impact.x = 0;
D.lateSkyDropFx(mirror);
assert.equal(impact.x, 1, 'a snapshot jumping over the peak still triggers the impact');
impact.x = 0;
D.applySkyDropNet(mirror, { kc: [K.peak + 0.08, 0.21] });
D.lateSkyDropFx(mirror);
assert.equal(impact.x, 0, 'exactly one impact frame');
D.applySkyDropNet(mirror, {});
assert.equal(D.clientKillScale(mirror), 1);
assert.equal(mirror.slowMoT, 0);
let peakAt = -1, ys: number[] = [];
for (let i = 0; i < 120 && D.killCamOf(g) >= 0; i++) {
  step();
  for (const f of g.vfx.drain()) {
    if (f[0] === 'b' && (f[4] as { color?: string }).color === '#ff0000') ys.push(f[2] as number);
    if (f[0] === 'a' && f[3] === 'bossFinisher' && peakAt < 0) peakAt = i;
  }
}
assert(peakAt > 0, 'one peak');
assert(ys.length >= K.pops, 'a blast per pop plus the peak');
const pops = ys.slice(0, K.pops);
assert(pops.every((y, i) => !i || y > pops[i - 1]), 'the blasts climb the body');
assert.equal(D.killCamOf(g), -1);
assert.equal(g.slowMoT, 0);
assert.equal(g.slowMoScale, 0.35, 'back to the normal slow-motion scale');
assert(peakAt / 60 < K.peak + 0.1, 'peak within about 0.8 s of real time');

// No delayed peak on a host skip, even if the last snapshot was before the peak.
const startCascade = () => {
  g.bossBoom = { x: 0, z: 0, r: 4, n: 7, t: 0, color: '#ff0000' };
  g.cam.killCam(0, 0);
  D.killCamStep(g, 1 / 60);
};
startCascade();
D.applySkyDropNet(mirror, D.skyDropNet(g));
const key = input.keyPressed;
input.keyPressed = code => code === 'Space';
assert(D.killCamStep(g, 0.05), 'ignore a press inside the guard');
input.keyPressed = key;
assert(D.killCamStep(g, K.minSkip), 'early click is not buffered');
input.keyPressed = code => code === 'Space';
assert(!D.killCamStep(g, 1 / 60), 'a fresh press skips');
input.keyPressed = key;
D.applySkyDropNet(mirror, D.skyDropNet(g));
D.preRenderSkyDrop(mirror, 1, false);
D.lateSkyDropFx(mirror);
assert.equal(impact.x, 0);
assert.equal(g.cam.killWeight, 0);
assert.equal(D.clientKillScale(mirror), 1);
access.reduceFlash = true;
startCascade();
assert.equal(g.slowMoScale, K.calmScale);
D.preRenderSkyDrop(g, 1 / 60, false);
assert.equal(g.cam.killWeight, 0);
D.killCamStep(g, K.peak);
D.lateSkyDropFx(g);
assert.equal(impact.x, 0, 'no peak frame with reduced flashes');
access.reduceFlash = false;
g.clearWorld();
assert.equal(D.killCamOf(g), -1);
assert.equal(g.slowMoScale, 0.35);
assert.equal(skyMood.wind, 1);
settings.slowMo = false;
startCascade();
assert.equal(g.slowMoScale, 1);
g.clearWorld();
assert.deepEqual(jsdomErrors, []);
console.log('v3r6-boss ok');

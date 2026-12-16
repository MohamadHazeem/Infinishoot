import { dom, seedRandom, simTimers } from './jsdomEnv';
import assert from 'node:assert/strict';

dom.reconfigure({ url: 'http://localhost/?season=off&ci2' });
const seed = Number(process.env.PACE_SEED ?? 1);
seedRandom(seed);
simTimers.install();
const { Game } = await import('../src/game/game');
const { Input } = await import('../src/core/input');
const { installReplay } = await import('../src/game/systems/ci2');
const { installBot } = await import('../src/dev/bot');
const { settings } = await import('../src/game/settings');
settings.cinematics = 'off';
// jsdom has no layout. Match the skillbot's skip of HUD measurements.
const { HudDock } = await import('../src/ui/hudLayout');
const { MoreCue } = await import('../src/ui/menuFit');
HudDock.prototype.tick = () => {};
MoreCue.prototype.watch = () => {};
const g = new Game(new Input(document.querySelector('canvas')!), 16 / 9, document.getElementById('hud')!, document.getElementById('reticle')!);
installReplay(g);
installBot(g, g.input);
const update = g.update;
g.update = function(dt) {
  simTimers.advance(dt * 1000);
  update.call(this, dt);
};
g.startRun({ seed, difficulty: 'normal' });
const { botRun } = window as unknown as { botRun(s: number, god: boolean): {
  level: number; kills: number; pauses: number[]; stages: string[]; passives: string;
  pace: { second: number; stage: number; alive: number; damage: number; kills: number; low: number; level: number }[];
} };
if (process.env.PACE_SEED) {
  const { level, kills, pace, pauses, stages, passives } = botRun(Number(process.env.PACE_SECONDS ?? 260), !!process.env.PACE_GOD);
  const sum = (f: (row: typeof pace[number]) => number) => pace.reduce((n, row) => n + f(row), 0);
  const gaps = pauses.slice(1).map((p, i) => p - pauses[i]);
  console.log(JSON.stringify({ seed, seconds: pace.length, level, kills, stages, passives, variance: sum(r => (r.kills - kills / pace.length) ** 2) / pace.length,
    low: sum(r => r.low), damage: sum(r => r.damage), pauses: pauses.map(Math.round),
    gaps: [0, 10, 20, 30, 40].map(n => gaps.filter(d => d >= n && (n === 40 || d < n + 10)).length),
    alive: pace.filter((_, i) => i % 10 === 9).map(r => r.alive) }));
  process.exit(0);
}
const { Director, directorTuning } = await import('../src/game/director');
const { Rng } = await import('../src/core/rng');
const d = new Director();
d.start(1);
const rng = new Rng(seed);
let quiet = 0, high = 0, peak = false, last = 0;
for (let second = 1; second <= 240; second++) {
  const requests = d.update(1, 0, () => 0, rng);
  if (requests.some(r => r.kind === 'ring' || (r.kind === 'enemy' && r.elite))) peak = true;
  if (d.releasing) {
    assert.equal(requests.length, 0);
    assert.ok(peak, 'each release follows a peak');
    quiet++;
    if (quiet % 7 === 0) peak = false;
  }
  if (second < 210) high = Math.max(high, d.targetAlive);
  else if (!d.bossSpawned) {
    assert.ok(d.targetAlive >= last);
    last = d.targetAlive;
  }
}
assert.equal(quiet, 35);
assert.ok(last > high && d.bossSpawned);
const baseMagnet = g.hero.stats.magnet;
g.director.time = 38;
g.hero.refreshLive();
assert.equal(g.hero.stats.magnet, baseMagnet * directorTuning.releaseMagnet);
g.director.time = 0;
g.hero.refreshLive();
assert.equal(g.hero.stats.magnet, baseMagnet);
assert.equal(botRun(2, false).pace.length, 2);
const { ENEMIES } = await import('../src/data/enemies');
const fire = { source: 'buster', tags: ['fire'] as import('../src/data/tags').Tag[], noStatus: true };
const fresh = () => {
  const e = g.enemies.spawn(ENEMIES.bopper, 5, 4);
  e.maxHp = e.hp = 100000;
  return e;
};
const first = fresh();
const before = g.damage(first, 100, fire, g.hero);
assert.ok(before > 0);
for (let i = 0; i < 12; i++) {
  g.damage(first, 100, fire, g.hero);
  g.nemesis.step(10);
}
assert.equal(g.damage(fresh(), 100, fire, g.hero), before, '120 seconds of pure Fire cannot penalize new spawns');
assert.ok(!('thresholds' in g.nemesis.snapshot()));
const { PickupType } = await import('../src/game/pickups');
const { xpForLevel } = await import('../src/game/game');
const { nextPassiveRank, passiveMilestones } = await import('../src/data/passives');
assert.equal(passiveMilestones(10, 50, 100), 5);
assert.equal(passiveMilestones(14, 49, 100), 5);
assert.equal(passiveMilestones(14, 50, 100), 6);
assert.equal(passiveMilestones(38, 50, 100), 12);
assert.equal(nextPassiveRank({ heart: 1, armor: 5 }), undefined);
assert.equal(nextPassiveRank({ magnet: 2, armor: 1 })?.id, 'armor');
const mate = g.makeHero(1, 'Mate', []);
g.setHeroes([g.hero, mate]);
g.hero.passives = { magnet: 1 };
mate.passives = { armor: 1 };
g.level = 2;
g.xp = 0;
g.xpNext = xpForLevel(g.level);
const oldCharge = g.hero.banishLeft;
let toast = '';
g.hud.toast = msg => { toast = msg; };
g.collect(mate, PickupType.Gem, g.xpNext * 0.6);
assert.equal(g.hero.passives.magnet, 2);
assert.equal(mate.passives.armor, 2);
assert.ok(toast.includes('Magnet'));
assert.equal(g.hero.needsPick, false);
assert.equal(mate.needsPick, false);
g.xp = 0;
g.collect(mate, PickupType.Gem, g.xpNext * 0.6);
assert.equal(g.hero.passives.magnet, 2, 'rewinding XP cannot duplicate the automatic rank');
g.collect(mate, PickupType.Gem, g.xpNext * 0.5);
assert.equal(g.hero.passives.magnet, 2);
assert.equal(g.hero.pendingLevels, 1);
assert.equal(g.hero.banishLeft, oldCharge);
assert.ok(g.hero.banished.has('p:magnet'));
const { hoverReach } = await import('../src/game/skillHands');
assert.ok(hoverReach(0.44, 0.16, 0, 24, 7) > 6);
assert.equal(hoverReach(0, 0, 0, 7, 7), 0);
g.setHeroes([g.hero]);
g.player.teleport(1.9, 0);
g.arena.hazards.push({ x: 0, z: 0, r: 2, kind: 'lava' });
const hp = g.player.hp;
g.player.invuln = 0;
g.player.hoverT = 0.3;
g.updateHazards(0.1);
assert.equal(g.player.hp, hp);
g.render(1, 1 / 60);
const rings = g.arena.group.getObjectByName('Lava edges and hover landing') as import('three').InstancedMesh;
assert.ok(rings?.count >= 4, 'lava rim, immunity ring and hot landing double ring');
g.player.hoverT = 0;
g.updateHazards(0.51);
assert.equal(g.player.hp, hp, 'first grounded contact is a warning');
g.player.update(1 / 60, null, [], false);
assert.ok(g.player.x > 2, 'first contact pushes outward');
g.player.teleport(1.9, 0);
g.runTime += 0.51;
g.updateHazards(0.51);
assert.ok(g.player.hp < hp, 'walking straight back in still burns');
const { ELITE_MODS, pickEliteMod, championRoll } = await import('../src/data/eliteMods');
const rolled = new Set<string>();
for (let i = 0; i < 100; i++) {
  const id = pickEliteMod(i / 100, false, false);
  rolled.add(id);
  assert.notEqual(pickEliteMod(i / 100, false, false, id), id);
}
assert.equal(rolled.size, 6);
assert.equal(new Set(Object.values(ELITE_MODS).filter(m => m.weight).map(m => m.color)).size, 6);
assert.ok(!championRoll(4, 0) && championRoll(5, 0));
for (let stage = 1; stage <= 8; stage++) {
  d.start(stage);
  d.time = d.duration - 1;
  const patterns = new Set(d.pool().filter(e => e.shoot).map(e => e.shoot!.pattern ?? 'spread'));
  assert.equal(patterns.size, 3);
  assert.ok(patterns.has(stage % 2 ? 'burst' : 'spiral'));
}
g.enemies.clear();
for (const id of ['shooter', 'sniper', 'spinner', 'burster']) g.enemies.spawn(ENEMIES[id], 3, 3);
assert.equal(g.enemies.countOf('burster'), 0);
process.exit(0);

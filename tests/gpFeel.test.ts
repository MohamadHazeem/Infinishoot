import { dom, seedRandom, simTimers } from './jsdomEnv';
import assert from 'node:assert/strict';
import { Input } from '../src/core/input';
import { Game } from '../src/game/game';
import { settings } from '../src/game/settings';
import { installBot } from '../src/dev/bot';
import { installReplay } from '../src/game/systems/ci2';
import { ENEMIES } from '../src/data/enemies';
import { Enemy } from '../src/game/enemies';
import { ImpactBudget } from '../src/game/juice';
import { startWorldEvent, worldEventOf } from '../src/game/systems/worldEvents';
import { stealthHidden, updateStealth } from '../src/game/systems/stealth';
import { timeState } from '../src/game/systems/time';
import { buildMig, restoreRun } from '../src/game/systems/hostmig';
import { killSeconds } from '../src/game/systems/skill';
import { armourFactor, plateLeft } from '../src/game/armour';
import { armourOf, armourTuning } from '../src/data/armour';
import { SPECIALS } from '../src/data/specials';
import { buildKey, buildParams, newBuild, parseBuild } from '../src/data/tracks';
import { createWeapon } from '../src/game/weapons';
import { dashLevelMul, playerTuning } from '../src/game/player';
import { BulletShape } from '../src/game/bulletShapes';
import { WEAPONS } from '../src/data/weapons';

// Optional matched drill, see notes/lanes/gp-feel.
if (process.env.GP_AIM || process.env.GP_OPEN) {
  const seed = Number(process.env.GP_SEED ?? 1);
  dom.reconfigure({ url: 'http://localhost/?season=off&ci2' });
  seedRandom(seed);
  simTimers.install();
  Object.assign(settings, { bossIntros: false, cinematics: 'off', finishers: false, pet: 'none', hero: 'rookie', tips: false, difficulty: 'normal', mode: 'standard', mouseAimAssist: false });
  const input = new Input(document.querySelector('canvas')!);
  const g = new Game(input, 16 / 9, document.querySelector('#hud')!, document.querySelector('#reticle')!);
  installReplay(g);
  installBot(g, input);
  const update = g.update.bind(g);
  let stops = 0;
  g.update = dt => {
    simTimers.advance(dt * 1000);
    if (g.juice.hitStop > 0) stops++;
    update(dt);
  };
  const bot = window as unknown as { skillRun(s: number): unknown; botRun(s: number, god: boolean): unknown };
  if (process.env.GP_OPEN) {
    g.startRun({ seed, difficulty: 'normal' });
    console.log(JSON.stringify({ report: bot.botRun(30, false), stops }));
  } else {
    // Keep the imported fixture from running its standalone main in this bundle.
    process.argv[1] = 'gpFeel';
    const { measureArmourAim } = await import('./g3armour.test');
    const original = g.damage;
    const point = g.player.setAimPoint, dir = g.player.setAimDir;
    for (let i = seed; i < seed + Number(process.env.GP_COUNT ?? 1); i++) {
      stops = 0;
      g.damage = original;
      g.player.setAimPoint = point;
      g.player.setAimDir = dir;
      const sample = await measureArmourAim(g, s => bot.skillRun(s), i, process.env.GP_AIM as 'average' | 'perfect');
      console.log(JSON.stringify({ ...sample, stops }));
    }
  }
  process.exit(0);
}

for (const w of Object.values(WEAPONS)) if (w.slot) {
  const f = w.feel!;
  assert(f.killStop > 0, w.id);
  if (w.slot === 'primary') assert(f.hitStop >= 0.008 && f.hitStop <= 0.012, w.id);
  assert(f.flash > 0 && f.kick > 0 && f.knock > 0 && f.critPitch > 0, w.id);
}

const chonk = new Enemy(ENEMIES.chonk);
assert.equal(killSeconds(new Enemy(ENEMIES.swarmer), 'buster'), 0);
assert.equal(killSeconds(chonk, 'buster'), 0.03);
chonk.elite = true;
assert.equal(killSeconds(chonk, 'buster'), 0.06);

const budget = new ImpactBudget();
const frames: number[] = [];
for (let i = 1; i <= 180; i++) {
  const light = budget.take(i, 0.008);
  const heavy = budget.take(i, 0.03);
  frames.push(Math.ceil(Math.max(light, heavy) * 60));
  assert(frames.slice(-60).reduce((a, b) => a + b, 0) <= 7);
}
assert.equal(frames[0], 2);
assert.equal(frames[60], 2);

let tracks = 0;
const loadout = [...Object.values(WEAPONS).filter(w => w.slot && !w.heroOnly), ...Object.values(SPECIALS)];
for (const item of loadout) {
  for (const [i, track] of item.tracks!.entries()) {
    tracks++;
    const label = item.id + '/' + track.id;
    assert(new Set(track.ranks.map(r => r.text)).size > 1, label);
    const build = newBuild(item);
    for (const [r, rank] of track.ranks.entries()) {
      assert.equal(!!rank.fx, r % 2 === 1, label);
      build.ranks[i]++;
      const params = buildParams(item.levels[0].p, item, build);
      if (rank.fx) assert.equal(params[rank.fx], 1, label);
      const copy = parseBuild(buildKey(build), item);
      assert.deepEqual(buildParams(item.levels[0].p, item, copy), params, label);
    }
  }
}

const input = new Input(document.querySelector('canvas')!);
const game = new Game(input, 16 / 9, document.querySelector('#hud')!, document.querySelector('#reticle')!);
game.startRun({ seed: 1, difficulty: 'normal' });
game.closeShop();
const hero = game.hero;
hero.stats.damageMul = 1;
const target = game.enemies.spawn(ENEMIES.chonk, 4, 4, { instant: true });
const reset = () => {
  target.def = ENEMIES.chonk;
  target.reset(4, 4, { instant: true });
  target.hp = target.maxHp = 500;
  target.facing = 0;
};
const front = { source: 'buster', dirX: 0, dirZ: -1, noStatus: true };
reset();
assert.equal(armourFactor(target, ['projectile'], { ...front, dirZ: 1 }), 1.5);
assert.equal(armourFactor(target, ['projectile'], { ...front, dirZ: 0, dirX: 1 }), 1);
game.vfx.recording = true;
game.role = 'client';
assert.equal(game.damage(target, 100, front, hero), 0);
game.role = 'host';
assert.equal(game.damage(target, 10, { ...front, fixed: true }, hero), 10);
assert.equal(plateLeft(target), 140);
assert.equal(game.damage(target, 100, front, hero), 60);
assert.equal(game.damage(target, 100, front, hero), 60);
assert.equal(game.damage(target, 100, front, hero), 60);
assert.equal(game.damage(target, 100, front, hero), 80);
assert.equal(plateLeft(target), 0);
assert.equal(game.damage(target, 100, front, hero), 100);
assert.equal(game.juice.hitStop, 0);
assert.equal(armourOf(target.def, target.elite), undefined);
assert.equal(armourOf(ENEMIES.chonk, false), 'plated');
assert.equal(armourFactor(target, [], { ...front, dirZ: 1 }), 1.5);
const sk = game.skillNet(hero);
assert.deepEqual(sk.broken, [target.uid]);
const peer = new Enemy(ENEMIES.chonk);
game.netEnemies.set(target.uid, peer);
game.role = 'client';
game.applySkillNet(sk);
assert.equal(armourOf(peer.def, false), undefined);
game.applySkillNet({ ...sk, broken: [] });
assert.equal(armourOf(peer.def, false), 'plated', 'rewinding a break repairs the same client mirror');
game.role = 'host';
const events = game.vfx.drain();
assert.equal(events.filter(e => e[0] === 'a' && e[3] === 'shieldBreak').length, 1);
assert(events.some(e => e[0] === 'b' && e[4].shape === 'chip'));
assert(events.some(e => e[0] === 'a' && e[3] === 'hit'));
assert(events.some(e => e[0] === 's'));
for (const tag of ['explosive', 'shock'] as const) {
  reset();
  assert.equal(game.damage(target, 100, { ...front, tags: [tag] }, hero), 60);
  assert.equal(plateLeft(target), 60);
  assert.equal(game.damage(target, 100, { ...front, tags: [tag] }, hero), 70);
  assert.equal(plateLeft(target), 0);
}
// Use the installed game timeline and the migration codec, including a bare
// neighbour, an untouched neighbour and a slot recycled between frames.
reset();
const timeline = timeState(game).tl;
const intact = timeline.record(game);
const uid = target.uid;
game.damage(target, 100.25, front, hero);
const left = plateLeft(target);
assert.equal(left, 140 - 100.25 * 0.4);
const partial = timeline.record(game);
const breakingHit = game.damage(target, 300, front, hero);
assert.equal(plateLeft(target), 0);
const broken = timeline.record(game);
timeline.restore(game, partial, 'visual');
assert.equal(armourOf(target.def, false), 'plated');
timeline.restore(game, intact, 'full');
assert.equal(plateLeft(target), 140);
timeline.restore(game, broken, 'full');
assert.equal(plateLeft(target), 0);
game.enemies.kill(target);
const bare = game.enemies.spawn(ENEMIES.chonk, 7, 4, { instant: true });
assert.equal(bare, target);
timeline.restore(game, partial, 'full');
const revived = game.enemies.list.find(e => e.active && e.uid === uid)!;
assert.equal(plateLeft(revived), left);
assert.equal(armourOf(revived.def, false), 'plated');
game.enemies.spawn({ ...ENEMIES.swarmer, hidden: true }, 6, 4, { instant: true });
const neighbour = game.enemies.spawn(ENEMIES.chonk, 7, 4, { instant: true });
neighbour.hp = neighbour.maxHp = 500;
neighbour.facing = 0;
game.damage(neighbour, 400, front, hero);
assert.equal(plateLeft(neighbour), 0);
game.stepN++;
assert.deepEqual(game.skillNet(hero).broken, [neighbour.uid], 'only the still-broken neighbour goes on the wire');
const fresh = game.enemies.spawn(ENEMIES.chonk, 9, 4, { instant: true });
const checkpoint = buildMig(game);
const { pack, unpack } = await import('peerjs-js-binarypack');
const packet = unpack(await pack(checkpoint as never)) as unknown as typeof checkpoint;
const next = new Game(new Input(document.querySelector('canvas')!), 16 / 9, document.querySelector('#hud')!, document.querySelector('#reticle')!);
next.role = 'client';
next.clientStart(game.seed, 0, [{ name: 'Guest', skin: 'blue' }] as Parameters<typeof next.clientStart>[2]);
restoreRun(next, packet);
next.role = 'host';
const rebuilt = (original: Enemy) => next.enemies.list.find(e => e.active && e.ordinal === original.ordinal)!;
const migrated = rebuilt(revived);
assert.notEqual(migrated.uid, uid);
assert.equal(plateLeft(migrated), left);
assert.equal(plateLeft(rebuilt(neighbour)), 0);
assert.equal(armourOf(rebuilt(neighbour).def, false), undefined);
assert.equal(plateLeft(rebuilt(fresh)), plateLeft(fresh));
migrated.facing = 0;
next.hero.stats.damageMul = 1;
assert.equal(next.damage(migrated, 300, front, next.hero), breakingHit);
assert.equal(plateLeft(migrated), 0);
assert.equal(game.damage(revived, 300, front, hero), breakingHit);
assert.equal(plateLeft(revived), 0);
const king = new Enemy(ENEMIES.king);
king.reset(0, 0, { instant: true });
king.facing = 0;
const core = { ...front, hx: king.radius * armourTuning.coreOffset, hz: 1 };
assert.equal(armourFactor(king, [], core), 1.5);
assert.equal(armourFactor(king, [], { ...core, hx: 0 }), 1);

game.role = 'solo';
game.vfx.recording = false;
assert.equal(playerTuning.dashCooldown * dashLevelMul(1), 1.1);
assert.equal(playerTuning.dashCooldown * dashLevelMul(20), 0.7);
const pl = hero.player;
pl.stats.dashCooldownMul = dashLevelMul(1);
assert(pl.spendDash());
assert.equal(pl.dashReady01, 1);
assert.equal(pl.dashRefill01, 0);
pl.tickTimers(0.55);
assert.equal(pl.dashRefill01, 0.5);
pl.tickTimers(0.55);
assert.equal(pl.dashStock, pl.dashMax);
assert.equal(pl.dashRefill01, 1);

const ctx = hero.ctx;
ctx.firing = true;
ctx.charging = true;
for (const item of Object.values(WEAPONS)) {
  if (!item.slot || item.heroOnly) continue;
  const w = createWeapon(item.id, ctx.scene);
  const mirror = createWeapon(item.id, ctx.scene);
  w.setBuildKey('-1:4,4,4:0');
  mirror.setBuildKey(w.buildKey);
  for (let i = 0; i < 64; i++) w.update(1 / 60, ctx);
  if (item.id === 'charge') {
    ctx.charging = false;
    w.update(1 / 60, ctx);
    ctx.charging = true;
  }
  assert.deepEqual(w.p, mirror.p);
  const packet = w.net();
  assert(packet.every(Number.isFinite), item.id);
  mirror.setNet(packet);
  assert.deepEqual(mirror.net(), packet, item.id);
  if (item.id === 'buster') {
    assert.equal(ctx.bullets.shape[15], BulletShape.Lance);
    assert(ctx.bullets.pierce[15] > ctx.bullets.pierce[12]);
  }
  w.dispose();
  mirror.dispose();
}
// Night Raid scans awareness after the enemy flash timer has already ticked.
game.enemies.clear();
ctx.firing = ctx.charging = false;
startWorldEvent(game, 'stealth');
const raid = worldEventOf(game)!.stealth!;
const scout = game.enemies.spawn(ENEMIES.swarmer, pl.x + 24, pl.z, { instant: true });
const patrol = game.enemies.spawn(ENEMIES.swarmer, pl.x + 24, pl.z + 3, { instant: true });
for (const e of [scout, patrol]) {
  e.state = 'move';
  game.hash.insert(e, e.x, e.z, e.radius);
}
const scan = () => updateStealth(game, raid, 0.1, 1 / 60);
scan();
assert(stealthHidden(scout) && stealthHidden(patrol));
game.juice.enemyStep = game.stepN;
game.damage(scout, 1, { source: 'charge' }, hero);
game.enemies.update(1 / 60, game.enemyCtx);
scan();
scan();
assert(!stealthHidden(scout) && !stealthHidden(patrol));
assert(raid.alerts >= 2);
console.log('Feedback, freeze budget, plate breaks, core aim and weapon snapshots passed.', loadout.length, 'items,', tracks, 'tracks.');
process.exit(0);

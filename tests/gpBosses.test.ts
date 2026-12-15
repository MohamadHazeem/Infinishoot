import assert from 'node:assert/strict';
import { dom, jsdomErrors, seedRandom, simTimers } from './jsdomEnv';

dom.reconfigure({ url: 'http://localhost/?season=off&ci2' });
seedRandom(7);
simTimers.install();
const { Game } = await import('../src/game/game');
const { Input } = await import('../src/core/input');
const { ENEMIES } = await import('../src/data/enemies');
const { settings } = await import('../src/game/settings');
const { installReplay } = await import('../src/game/systems/ci2');
settings.cinematics = 'off';
settings.hero = 'rookie';
settings.pet = 'none';
const input = new Input(document.querySelector('#game')!);
const g = new Game(input, 16 / 9, document.querySelector('#hud')!, document.querySelector('#reticle')!);
installReplay(g);
const start = () => {
  g.startRun({ seed: 7, difficulty: 'normal' });
  g.closeShop();
  g.director.hold = true;
  g.enemies.clear();
};

// Optional fixed-kit drill. Follow telegraphs through movement input only. Count
// actual HP lost so a big hit at a threshold can't inflate the window share.
if (process.env.GP_PROBE) {
  const { Autopilot } = await import('../src/game/autopilot');
  const { installBot } = await import('../src/dev/bot');
  const { HudDock } = await import('../src/ui/hudLayout');
  const { MoreCue } = await import('../src/ui/menuFit');
  HudDock.prototype.tick = () => {};
  MoreCue.prototype.watch = () => {};
  const decide = Autopilot.prototype.decide;
  Autopilot.prototype.decide = function (game) {
    const o = decide.call(this, game), b = game.boss, p = game.player;
    if (!b || b.state !== 'windup') return o;
    if (b.move === 'scan' && b.t < 1.2) { o.mx = o.mz = 0; o.dash = false; }
    if (b.move === 'crown' || b.move === 'brake' || b.move === 'brood') {
      const k = b.move === 'brake' ? 1.32 : b.move === 'brood' ? 0.55 : 1;
      o.mx = b.x + k * (b.targetX - b.x) - p.x;
      o.mz = b.z + k * (b.targetZ - b.z) - p.z;
      if (Math.hypot(o.mx, o.mz) < 0.5) o.mx = o.mz = 0;
      o.dash = false;
    }
    return o;
  };
  installBot(g, input);
  const update = g.update;
  g.update = function (dt) { simTimers.advance(dt * 1000); update.call(this, dt); };
  const damage = g.damage;
  let total = 0, open = 0, fixed = 0;
  g.damage = function (e, base, opts, by) {
    const hp = e.hp, window = e.move === 'open';
    const result = damage.call(this, e, base, opts, by);
    if (e.def.boss) {
      const lost = Math.max(0, hp - Math.max(0, e.hp));
      total += lost;
      if (window) open += lost;
      if (opts.fixed && opts.source === 'arena') fixed += lost;
    }
    return result;
  };
  for (const [i, id] of ['king', 'rex', 'queen', 'omega'].entries()) {
    start();
    if (i) g.loadStage(i + 1);
    g.director.hold = g.director.bossSpawned = true;
    g.enemies.clear();
    g.xpNext = 1e12;
    for (let n = 0; n < i + 3; n++) g.debugGiveWeapon('drones');
    for (const w of g.hero.weapons) if (w.build) {
      for (let r = 0; r < 3 + 2 * i; r++) w.addRank(r % w.build.ranks.length);
      if (i === 3) w.evolve(0);
    }
    g.spawnBoss(ENEMIES[id]);
    assert.equal(g.boss!.def.id, id);
    total = open = fixed = 0;
    const b = g.boss!;
    for (let s = 0; s < 85 && b.alive; s++) (window as any).botRun(1, true);
    console.log(id, { time: g.runTime.toFixed(2), hp: b.hp, total, open, fixed });
  }
}
assert.deepEqual(jsdomErrors, []);

if (!process.env.GP_PROBE) {
  const { counterOpen, actTuning } = await import('../src/game/bossesActs');
  const { bossTuning, pace, startPhase, updateBoss } = await import('../src/game/bosses');
  const { enrageTarget } = await import('../src/game/bossRules');
  const { skyDropStep, skyDropTuning } = await import('../src/game/bossSkyDrop');
  const { packEnemies, unpackEnemies } = await import('../src/net/codec');
  const { Enemy } = await import('../src/game/enemies');
  const { statusTuning } = await import('../src/game/game');
  start();
  const mate = g.makeHero(1, 'Test', [], 'test');
  g.setHeroes([g.hero, mate]);
  const ctx = g.enemyCtx, acts = g.bossApi.acts!;
  ctx.target = g.player;
  ctx.targetAlive = true;
  g.walls.segmentClear = g.bossApi.open = () => true;
  g.arena.hazards.length = 0;
  const setup = (id: string) => {
    g.enemies.clear();
    g.bossField.clear();
    g.player.teleport(7, 0);
    mate.player.teleport(-7, 0);
    const e = g.enemies.spawn(ENEMIES[id], 0, 0, { instant: true });
    e.state = 'move';
    e.timerA = 0;
    return e;
  };
  const tick = (e: InstanceType<typeof Enemy>) => {
    e.t -= 1 / 60;
    updateBoss(e, 1 / 60, ctx, 1, 0, 7, e.def.speed);
  };
  assert.deepEqual([1, 2, 3, 4, 5].map(s => enrageTarget(s, 'normal')), [60, 70, 65, 85, 60]);
  assert.equal(enrageTarget(2, 'assist'), 160);
  for (const id of ['king', 'rex', 'queen', 'omega']) {
    const e = setup(id);
    g.boss = e;
    g.startBossIntro(e);
    // v3r6-boss: every core boss drops from the sky (short shadow without the stage timer), then acts at once.
    assert.equal(e.roarT, skyDropTuning.shortLead + skyDropTuning.fall + skyDropTuning.landIdle);
    for (let frame = 0; frame < 200 && e.state !== 'windup'; frame++) { skyDropStep(g, 1 / 60); tick(e); }
    assert.equal(e.state, 'windup');
    const m = mate.player;
    if (id === 'king') m.teleport(e.targetX, e.targetZ);
    if (id === 'rex') {
      const d = Math.hypot(e.targetX, e.targetZ);
      e.t = 0;
      acts.step(e, ctx, e.targetX / d, e.targetZ / d);
      assert.equal(e.move, 'brakeRush');
      e.x = e.targetX; e.z = e.targetZ; e.t = 0;
    }
    if (id === 'queen') {
      g.enemies.spawn(ENEMIES.hive, e.targetX, e.targetZ, { instant: true });
      m.teleport(e.targetX * 0.5, e.targetZ * 0.5);
    }
    if (id === 'omega') { g.player.vel.x = 2; m.vel.x = m.vel.z = 0; e.t = 0; }
    g.vfx.recording = true;
    g.vfx.drain();
    tick(e);
    assert.equal(e.hp, e.maxHp, id);
    assert(counterOpen(e), id);
    assert.equal(e.exposeT, 2.4);
    assert.equal(e.t, 2.4);
    const fx = g.vfx.drain();
    assert(fx.some(f => f[0] === 'n' && f[4] === 'OPEN'));
    assert(fx.some(f => f[0] === 'a' && f[3] === 'shieldBreak'));
    const mirror = new Enemy(e.def);
    unpackEnemies(packEnemies([e]), r => { mirror.t = r.t; mirror.state = r.state; });
    g.bossField.unpack(g.bossField.pack([e], () => 0), () => mirror);
    assert(counterOpen(mirror));
    acts.render();
    const hint = document.querySelector<HTMLElement>('.boss-act-hint')!;
    assert.equal(hint.textContent, 'OPEN ×2');
    const hit = { source: 'buster', noStatus: true };
    for (const h of g.heroes) {
      const before = h.damageBy.buster ?? 0;
      const n = g.damage(e, 50, hit, h);
      assert.equal(n, Math.round(50 * h.stats.damageMul * 2 * (1 + statusTuning.exposeMult)));
      assert.equal(h.damageBy.buster - before, n);
      assert(!h.damageBy.arena);
    }
    assert.equal(g.damage(e, 20, { source: 'nuke', fixed: true }, g.hero), 20);
    // A gate interrupts the stagger. Only weapon damage can reach it.
    g.damage(e, e.maxHp, hit, g.hero);
    assert.equal(e.phase, 2);
    assert.equal(e.roarT, 1);
    assert(!counterOpen(e));
    acts.render();
    assert(hint.hidden);
    assert.equal(g.damage(e, 50, hit, g.hero), 0);
    const second = pace(e);
    startPhase(e, 3);
    assert.equal(e.roarT, 0.8);
    assert(pace(e) < second * 0.7);
    g.vfx.drain();
    for (let i = 0; i < 50 && e.roarT > 0; i++) tick(e);
    assert.equal(e.timerA, bossTuning.lastLead);
    assert.equal(g.vfx.drain().filter(f => f[0] === 'a' && f[3] === 'droneRevive').length, 3);
  }
  const king = setup('king');
  tick(king);
  mate.player.teleport(king.targetX, king.targetZ);
  king.exposeT = 4;
  tick(king);
  assert.equal(king.exposeT, 4);
  const facing = king.facing;
  for (let i = 0; i < actTuning.stagger * 60 - 1; i++) tick(king);
  assert(counterOpen(king) && king.facing === facing);
  tick(king); tick(king);
  assert(!counterOpen(king));
  assert.equal(g.damage(king, 100, { source: 'buster' }, g.hero), Math.round(100 * g.hero.stats.damageMul * (1 + statusTuning.exposeMult)));
  const miss = setup('king');
  tick(miss);
  miss.t = 0;
  tick(miss);
  assert(!counterOpen(miss) && miss.state === 'recover' && !miss.exposeT);
  settings.finishers = true;
  miss.phase = 3;
  g.boss = miss;
  g.vfx.drain();
  g.damage(miss, miss.maxHp * 10, { source: 'buster' }, mate);
  assert(g.vfx.drain().some(f => f[0] === 'F' && f[1] === 'king' && f[2] === mate.index));
  assert.deepEqual(jsdomErrors, []);
}

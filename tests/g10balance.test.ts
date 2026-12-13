import './jsdomEnv';
import assert from 'node:assert/strict';
import { Input } from '../src/core/input';
import { ENEMIES } from '../src/data/enemies';
import { addMarks, normalizeCabinet } from '../src/data/mastery';
import { LavaPuddles } from '../src/game/biomeFoes';
import { Game } from '../src/game/game';
import { keepCabinet, normalCabinet } from '../src/game/mastery';

// The calibration pilot has a fresh cabinet. A returning player wearing earned
// mastery rewards must enter the same seeded opening shop with the same power.
const game = new Game(new Input(document.querySelector('canvas')!), 16 / 9,
  document.getElementById('hud')!, document.getElementById('reticle')!);

function opening() {
  game.startRun({ seed: 7, difficulty: 'normal' });
  const hero = game.hero;
  return {
    stats: { ...hero.stats },
    life: hero.player.hp,
    stamina: hero.player.dashStock,
    gold: hero.gold,
    weapons: hero.weapons.map(w => [w.def.id, w.level]),
    capstones: hero.paths.active,
    rule: hero.play.ruleId,
  };
}

const fresh = opening();
const cabinet = normalizeCabinet(null);
for (const id of ['h.rookie', 'w.buster']) addMarks(cabinet.tracks, id, 500, 3, true, true);
cabinet.title = 'h.rookie';
cabinet.skin = 'w.buster';
keepCabinet(cabinet);
assert.deepEqual(normalCabinet(), cabinet);
assert.deepEqual(opening(), fresh);

game.closeShop();
const hero = game.hero;
hero.player.teleport(0, 0);
game.enemies.clear();
const shooter = game.enemies.spawn(ENEMIES.shooter, -8, 0, game.spawnOpts({ instant: true }));

// A single press can parry three rounds. Its heal pays once on an ordinary
// build and respects Tithe's seal on other healing.
for (const rule of ['', 'tithe'] as const) {
  hero.play.ruleId = rule;
  hero.player.hp = 50;
  hero.skill.parryCd = 0;
  game.bullets.clear();
  for (let i = 0; i < 3; i++) {
    game.enemyCtx.fireBullet(shooter, 1, 0, 10, 12);
    game.bullets.x[i] = -1;
    game.bullets.z[i] = 0;
  }
  game.tryParry(hero);
  assert.equal(hero.skill.parried, 3);
  assert.equal(hero.player.hp, rule === 'tithe' ? 50 : 51);
}

// Both ranks carry the calibrated DPS through the visible swell into a spill.
for (const [id, dps] of [['slug', 8], ['v_slug', 13]] as const) {
  const slug = game.enemies.spawn(ENEMIES[id], 5, 0, game.spawnOpts({ instant: true }));
  const puddles = new LavaPuddles();
  slug.state = 'windup';
  puddles.tick(1 / 60, [slug]);
  assert.equal(puddles.list.length, 0);
  slug.state = 'move';
  puddles.tick(1 / 60, [slug]);
  const spill = puddles.at(slug.x, slug.z, 0);
  assert.equal(spill?.dps, dps);
  assert.equal(spill?.mul, slug.dmgMul);
}

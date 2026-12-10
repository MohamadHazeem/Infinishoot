import { dom, seedRandom, simTimers } from './jsdomEnv';
import { ok } from './check';
import type { InstancedBufferAttribute, InstancedMesh, Object3D } from 'three';

seedRandom(25);
simTimers.install();
const THREE = await import('three');
const { Input } = await import('../src/core/input');
const { Game } = await import('../src/game/game');
const { createSkillRun } = await import('../src/dev/skillBot');
const { CineUi } = await import('../src/ui/cinematicsUi');
const { Drones } = await import('../src/game/weapons/drones');
const { createWeapon } = await import('../src/game/weapons');
const { WeaponBatch } = await import('../src/game/weapons/weapons3Shared');
const { WEAPONS } = await import('../src/data/weapons');
const { RELICS } = await import('../src/data/relics');
const { SetPieceView } = await import('../src/world/setPieces');
const { installClipsUi } = await import('../src/ui/clipsUi');
const { disposeObject } = await import('../src/render/dispose');
const { secretsLinks, secretsState, clearSecrets } = await import('../src/game/systems/secrets');
const { settings } = await import('../src/game/settings');

const input = new Input(document.getElementById('game') as HTMLCanvasElement);
const game = new Game(input, 16 / 9, document.getElementById('hud')!, document.getElementById('reticle')!);
settings.cinematics = 'off';
game.startRun({ seed: 25, difficulty: 'normal' });
ok(!!document.querySelector('#scr-shop [data-act=buy]'), 'starting merchant populates its live controls');
const viewBeforePurchase = game.hero.shopView(1, true);
const offer = document.querySelector('#scr-shop [data-act=buy]');
game.screens.openWorkbench();
ok(game.screens.current === 'workbench' && !!offer?.isConnected, 'workbench keeps the live shop offer mounted');
document.querySelector<HTMLButtonElement>('#scr-workbench [data-craft-back]')!.click();
ok(game.screens.current === 'shop' && document.querySelector('#scr-shop [data-act=buy]') === offer, 'workbench back returns to the same offer');

game.screens.showShop({ ...viewBeforePurchase, gold: viewBeforePurchase.gold - 1 });
ok(document.querySelectorAll('.px-float').length === 1, 'a shop price change shows one gold popup');
simTimers.advance(750); // jsdom deliberately never dispatches animationend
ok(!!document.querySelector('.px-float'), 'gold popup stays mounted through 750 ms');
simTimers.advance(250);
ok(!document.querySelector('.px-float'), 'gold popup expires even when CSS animation is disabled');
game.screens.shopFx('open');
ok(!!document.querySelector('.px-bit'), 'shop opening emits coin particles');
simTimers.advance(1500);
ok(!document.querySelector('.px-bit'), 'all delayed shop particles expire without animationend');

for (const exit of ['shop', 'none'] as const) {
  game.screens.showShop({ ...viewBeforePurchase, relicOffers: [RELICS[0]], relics: [RELICS[1].id] });
  const relic = document.querySelector('#scr-relic')!;
  ok(game.screens.current === 'relic' && !!relic.querySelector('.relic-offers > *') && !!relic.querySelector('.relic-owned > *'), 'relic pick populates offers and owned relics');
  if (exit === 'shop') game.screens.showShop(viewBeforePurchase);
  else game.screens.show('none');
  ok(!relic.querySelector('.relic-offers > *, .relic-owned > *'), `leaving relic pick for ${exit} releases both lists`);
}
game.screens.showShop(viewBeforePurchase);
game.closeShop();
ok(!document.querySelector('#scr-shop [data-act=buy]'), 'fight releases the previous shop cards');

// Install the actual seed-25 field machinery. A full-stick pilot crosses the narrow
// arch before its delayed command turns it toward the portal, then oscillates.
game.update(1 / 60);
game.player.teleport(-2.75, -25.725);
game.player.vel.x = 6;
game.portal.open(-3.824, -19.494);
game.mode = 'portal';
game.modeT = 0;
const result = createSkillRun(game, input)(15);
ok(result.stage > 1, 'Normal pilot walks through the seed-25 ruin doorway into stage two');

function roomAtSeed42(cosmeticSeed: number) {
  seedRandom(cosmeticSeed);
  game.startRun({ seed: 42, difficulty: 'normal' });
  game.closeShop();
  game.update(1 / 60);
  clearSecrets(game);
  secretsLinks(game, new URLSearchParams('secret=plates'));
  const room = secretsState(game).room;
  return room && [room.x, room.z].join(',');
}
const footprint = roomAtSeed42(10);
ok(!!footprint && roomAtSeed42(234) === footprint, 'secret footprint follows the arena seed across independent runs');
installClipsUi(game);
const resultPanels = ['#scr-mvp .mvp-shell', '#scr-gameover .summary .grid', '#scr-gameover .death-panel', '#scr-gameover .death-toggle', '[data-clips-panel]'];
function finishWithDeath() {
  game.player.hp = 1;
  game.player.invuln = game.hero.revivesLeft = 0;
  game.hurtHero(game.hero, 10, 0, 1, null, 'Lava');
  game.endRun();
  ok(resultPanels.every(s => document.querySelector(s)), 'endRun populates both reports, the death recap, its toggle and clips');
}
function reportsCleared() {
  return !document.querySelector(resultPanels.join(', ')) && !document.querySelector('#scr-gameover[data-death-view]');
}
finishWithDeath();
game.screens.show('gameover');
ok(!!document.querySelector('#scr-gameover [data-clips-panel]'), 'game-over screen mounts its clips panel');
game.startRun({ seed: 42, difficulty: 'normal' });
ok(reportsCleared(), 'solo retry releases the reports, death recap and game-over clips');
game.closeShop();
finishWithDeath();

const party = [{ name: 'Host' }, { name: 'Guest' }];
game.role = 'client';
game.clientStart(43, 1, party);
ok(reportsCleared(), 'clientStart clears the second set of reports');
// A guest receives the host's game-over packet before the host starts the next run.
const guestSummary = { ...game.summary(game.hero), downed: true, mvp: game.mvpFinish() };
game.onClientMessage({ t: 'over', sum: guestSummary, personal: {
  seat: 1, frames: [], hits: [{ source: 'lava', attack: 'hazard', at: 1, amount: 1, before: 1, after: 0, warned: false, dash: false }],
} });
ok(game.screens.current === 'mvp' && resultPanels.every(s => document.querySelector(s)) && !!document.querySelector('#scr-mvp [data-clips-panel]'), 'guest receives both reports and is viewing MVP clips');
game.clientStart(44, 1, party);
ok(game.mode === 'fight' && game.screens.current === 'none' && reportsCleared(), 'guest restart from MVP enters combat and releases its results');
game.showMvp(guestSummary.mvp);
game.clientStart(45, 1, party);
ok(reportsCleared(), 'MVP teardown also works with an empty game-over summary');

const view = new CineUi(document.createElement('div'));
const symbol = { icon: 'clover', color: '#38b764', glyph: '♣' };
for (let i = 0; i < 2; i++) {
  view.jackpotStart({ land: [symbol, symbol, symbol], title: '', lines: [], gold: 3 }, null);
  ok(view.root.querySelectorAll('.cn-reels .cell').length === 102, 'all three reels rebuild on entry');
  view.jackpotStop();
  ok(!view.root.querySelector('.cn-reels .cell, .cn-coins i'), 'stopped jackpot releases all reel and coin nodes');
}

const scene = new THREE.Scene();
const drones = new Drones(WEAPONS.drones, scene);
const meshes = scene.children as InstancedMesh[];
const geometries = new Set(meshes.map(m => m.geometry));
drones.level = WEAPONS.drones.levels.length;
drones.evolve();
drones.draw(1, game.hero.ctx);
geometries.add(meshes[0].geometry);
let freedGeometry = 0, freedMeshes = 0;
for (const g of geometries) g.addEventListener('dispose', () => freedGeometry++);
for (const m of meshes) m.addEventListener('dispose', () => freedMeshes++);
drones.dispose();
ok(geometries.size === 3 && freedGeometry === 3 && freedMeshes === 2 && !scene.children.length, 'evolved drones release both body geometries, ring and instance buffers');

// Three's renderer frees instanceMatrix on the mesh dispose event. Count per
// buffer so a duplicate disposal cannot hide another mesh that leaked.
function watchInstanceBuffers(root: Object3D) {
  const disposals = new Map<InstancedBufferAttribute, number>();
  root.traverse(mesh => {
    if (!(mesh instanceof THREE.InstancedMesh)) return;
    const buffer = mesh.instanceMatrix;
    disposals.set(buffer, 0);
    mesh.addEventListener('dispose', () => disposals.set(buffer, disposals.get(buffer)! + 1));
  });
  return disposals;
}
// The workshop chassis is a non-enumerable entry in the weapon factory's catalog.
for (const id of Object.getOwnPropertyNames(WEAPONS)) {
  const weapon = createWeapon(id, scene);
  const buffers = watchInstanceBuffers(scene);
  weapon.dispose();
  ok([...buffers.values()].every(n => n === 1) && !scene.children.length, `${id} releases all ${buffers.size} instance buffers and detaches its meshes`);
}
const batch = new WeaponBatch(scene, new THREE.BoxGeometry(), 1);
const batchBuffers = watchInstanceBuffers(scene);
batch.dispose();
ok(batchBuffers.get(batch.mesh.instanceMatrix) === 1 && !batch.mesh.parent, 'WeaponBatch releases its instance buffer and detaches its mesh');

const group = new THREE.Group();
new SetPieceView(group);
const machinery = watchInstanceBuffers(group);
const hedge = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
group.add(hedge);
const hedgeBuffers = watchInstanceBuffers(hedge);
disposeObject(group);
ok(hedgeBuffers.get(hedge.instanceMatrix) === 1, 'arena teardown disposes the hedge instance buffer once');
ok(machinery.size === 3 && [...machinery.values()].every(n => n === 1), 'arena teardown disposes each SetPieceView instance buffer once');

dom.window.close();
process.exit(process.exitCode ?? 0);

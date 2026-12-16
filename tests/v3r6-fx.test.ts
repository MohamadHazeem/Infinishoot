import './jsdomEnv';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SpatialHash } from '../src/core/spatialHash';
import { ENEMIES } from '../src/data/enemies';
import { Enemies, type Enemy } from '../src/game/enemies';
import { Fx } from '../src/game/fx';
import { settings } from '../src/game/settings';
import { FxEncoder, decodeFx } from '../src/net/fxCodec';
import { BlastVolume } from '../src/render/blastVolume';
import { CombatParticles, ringCue, chargeKillFrame } from '../src/render/combatParticles';
import { gfxPostUniforms } from '../src/render/graphicsPost';
import { noiseFor } from '../src/render/noiseGovernor';
import { setRenderQuality } from '../src/render/quality';
import { IonHistory } from '../src/render/vfxField';
import { DamageNumbers } from '../src/ui/damageNumbers';
import { Hud } from '../src/ui/hud';
import type { BurstOptions } from '../src/game/particles';
import { Screens, type ScreenActions } from '../src/ui/screens';
import { GroundAim } from '../src/render/groundAim';
import type { Game } from '../src/game/game';
import { biomeByKey } from '../src/data/biomes';
import { applyBiomeLook, applyTimeOfDay } from '../src/render/biomeLook';
import { retroGlobals } from '../src/render/retroMaterial';
import { frameTitle } from '../src/game/systems/attract';

setRenderQuality(4, false);
const scene = new THREE.Scene();
noiseFor(scene).begin(0, 0, 0, 1, 0, 0);
const enemies = new Enemies(scene);
const e = enemies.spawn(ENEMIES.swarmer, 0, 0, { instant: true });
e.state = 'windup';
e.flash = .1;
enemies.render(1, Math.PI / 80);
const batch = scene.children.find(o => o instanceof THREE.InstancedMesh && o.count === 1 &&
  o.geometry.attributes.instanceFlash) as THREE.InstancedMesh;
const flash = batch.geometry.attributes.instanceFlash;
assert.ok(flash.getY(0) < .25 && flash.getW(0) > .69, 'M1: damage cannot turn a live wind-up white');
enemies.familyReduceFlash = true;
enemies.render(1, Math.PI / 80);
assert.ok(flash.getY(0) < .25 && flash.getW(0) < .25);

const volume = new BlastVolume(scene);
for (let i = 0; i < 14; i++) assert.ok(volume.add(0, 1, 0, 2, .1, i));
assert.equal(volume.mesh.count, 98);
assert.ok(!volume.add(0, 1, 0, 2, .1, 0));
volume.mesh.count = 0;
volume.add(0, 1, 0, 2, .5, 0);
assert.equal(volume.mesh.count, 6, 'core cools before the smoke');
let freed = 0;
for (const item of [volume.mesh, volume.mesh.geometry, volume.mesh.material]) item.addEventListener('dispose', () => freed++);
volume.dispose();
assert.equal(freed, 3);
assert.equal(volume.mesh.parent, null);

const ions = new IonHistory();
assert.ok(ions.fresh([2, 4, 5.001], 0));
assert.ok(!ions.fresh([2, 4, 5], .1), 'snapshot replay must not draw duplicate ions');
assert.ok(ions.fresh([2, 4, 6], .11));
assert.ok(ions.fresh([2, 4, 5], .4));

const fx = new Fx(scene);
const particles = new CombatParticles(scene);
const extra: BurstOptions = { count: 5, color: '#ba96ef', speed: [2, 6], size: [.14, .26], life: [.4, .7],
  up: 7, gravity: 22, drag: 1 };
particles.burst(0, 0, 0, extra,
  () => assert.fail('redundant goo shower'));
const cue = ringCue(2, .7, '#ff3df0', .5, 'friendly');
const buf = new FxEncoder().encode([['b', 1, 0, 2, cue], ['b', 1, 0, 2, chargeKillFrame]]);
let rings = 0;
const ring = fx.ring.bind(fx);
fx.ring = (...args) => {
  assert.deepEqual(args, [1, 2, 2, .7, '#ff3df0', .5, 'friendly']);
  rings++;
  ring(...args);
};
decodeFx(buf, ev => {
  if (ev[0] === 'b') particles.burst(ev[1], ev[2], ev[3], ev[4]);
});
assert.equal(rings, 1, 'explicit cue survives the binary co-op bus');
fx.impact.presentComic(false);
const impact = gfxPostUniforms.uImpact.value;
assert.equal(impact.x, 0);
particles.burst(0, 0, 0, chargeKillFrame);
fx.impact.presentComic(true);
assert.ok(impact.x > 0 && impact.x <= noiseFor(scene).flashCap);
impact.x = 0;
particles.burst(0, 0, 0, chargeKillFrame);
fx.impact.presentComic(true);
assert.equal(impact.x, 0, 'back-to-back kills cannot strobe');
fx.clear();

// LOW never needs a cursor mesh or a volume buffer.
const aim = new GroundAim();
const view = new THREE.PerspectiveCamera(45, 16/9, .1, 100);
view.position.set(0, 8, 8);
view.lookAt(0, 0, 0);
view.updateMatrixWorld();
const testGame = {
  scene, isCombatMode: true, cam: { camera: view }, hero: { player: { floorY: 0, recoil: 0 } },
  input: { device: 'mouse', mouse: { x: window.innerWidth / 2, y: window.innerHeight / 2 } }, juice: {}, dmg: { confirm: 0 },
} as unknown as Game;
setRenderQuality(1, false);
assert.equal(aim.draw(testGame, true, 0), false);
assert.equal(scene.getObjectByName('ground-aim'), undefined);
setRenderQuality(4, false);
assert.ok(aim.draw(testGame, true, .6));
const aimPoint = scene.getObjectByName('ground-aim')!.position.clone().project(view);
assert.ok(Math.hypot(aimPoint.x, aimPoint.y) < 1e-5, 'cursor remains centred over the ground intersection');
aim.clear();
assert.equal(scene.getObjectByName('ground-aim'), undefined);

const root = document.getElementById('hud')!;
const hud = new Hud(root);
const screens = new Screens(root, new Proxy({} as ScreenActions, { get: () => () => {} }));
screens.show('title');
const coin = document.createElement('i');
coin.className = 'px-bit coin';
document.body.append(coin);
screens.show('none');
assert.equal(coin.isConnected, false, 'M2: shop particles leave before gameplay');
hud.setVisible(true);
hud.setCompact(true, false);
const ingame = root.querySelector('#ingame')!;
assert.ok(!ingame.classList.contains('foot-gauge'), 'retain dash panel without world effects');
hud.setCompact(true);
assert.ok(ingame.classList.contains('foot-gauge'));
const map = root.querySelector<HTMLCanvasElement>('#minimap')!;
const point = { x: 0, z: 0, color: '#fff' };
const boss = { half: 50, me: point, mates: [], boss: { x: 15, z: 4 }, elites: [], chests: [], portal: null };
hud.setMinimap(boss);
assert.ok(map.hidden);
hud.setMinimap({ ...boss, half: 55, chests: [{ x: 0, z: 8 }] });
assert.ok(map.hidden);
hud.setMinimap({ ...boss, chests: [{ x: 11, z: 0 }] });
assert.ok(!map.hidden);
hud.setCompact(false);
hud.setMinimap(boss);
assert.ok(!map.hidden);
const cash = document.createElement('div');
cash.id = 'gp-cash';
ingame.append(cash);
hud.toast('Held until collected');
assert.ok(!ingame.querySelector('#toast')!.classList.contains('show'));

settings.damageNumbers = 'auto';
const numbers = new DamageNumbers(root);
const hash = new SpatialHash<Enemy>();
numbers.bindArena(hash, hud.dock);
hash.insert(e, 0, 0, 1);
const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, .1, 100);
camera.position.z = 10;
camera.updateMatrixWorld();
const shown = () => Array.from(root.querySelectorAll<HTMLElement>('.dmg')).filter(n =>
  n.style.display !== 'none' && n.style.opacity !== '0');
numbers.spawn(0, 0, 0, 9, 'hit', 0);
numbers.render(.22, camera);
e.x = .8;
numbers.spawn(.8, 0, 0, 10, 'crit', 0);
numbers.render(.01, camera);
assert.equal(shown().length, 1);
assert.equal(shown()[0].textContent, '19!', 'merge moving target within a quarter second');
numbers.clear();
for (const x of [-7, -4, -1, 2, 5, 8]) numbers.spawn(x, 0, 0, 7);
numbers.render(.016, camera);
assert.equal(shown().length, 4);
numbers.clear();
numbers.spawn(0, 1.6, 0, 22);
numbers.render(.016, view);
const direct = shown()[0].style.transform;
numbers.render(0, view, { active: true, x: 0, z: 0, radius: 1, floorY: 0, hopY: 0 } as Enemy);
assert.notEqual(shown()[0].style.transform, direct, 'boss crown stays clear');
hud.dock.obscures = () => true;
numbers.render(.016, camera);
assert.equal(shown().length, 0, 'never paint numbers across a measured panel');

const rig = {
  root: new THREE.Group(), armL: new THREE.Group(), armR: new THREE.Group(),
  legL: new THREE.Group(), legR: new THREE.Group(), body: new THREE.Group(),
};
const title = { mode: 'title', cam: { camera: view }, playerPos: new THREE.Vector3(),
  hero: { player: { rig } } } as unknown as Game;
view.fov = 30;
view.updateProjectionMatrix();
rig.root.visible = false;
frameTitle(title);
assert.ok(rig.root.visible, 'showroom ignores spawn blink');
applyBiomeLook(biomeByKey('meadow'));
applyTimeOfDay(.38);
const face = rig.root.getWorldDirection(new THREE.Vector3());
assert.ok(face.dot(retroGlobals.uSunDir.value) > .55, 'opening key lights the face from the front quarter');
const topRay = new THREE.Vector3(0, 1, .5).unproject(view).sub(view.position).normalize();
assert.ok(topRay.y < -.1, 'top of the opening stays below the distant horizon');
for (const y of [0, 3]) {
  const p = new THREE.Vector3(0, y, 0).project(view);
  assert.ok(p.x > 0 && Math.abs(p.y) < .9, 'keep the helmet and boots clear of menu and credits');
}

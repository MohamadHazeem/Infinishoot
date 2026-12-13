import './jsdomEnv';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ENEMIES } from '../src/data/enemies';
import { WEAPONS } from '../src/data/weapons';
import { Enemies } from '../src/game/enemies';
import { Fx } from '../src/game/fx';
import type { Game } from '../src/game/game';
import { FxEncoder, decodeFx } from '../src/net/fxCodec';
import { Bullets, Team } from '../src/game/bullets';
import { streaks } from '../src/game/streaks';
import { presentCrowd } from '../src/render/lod';
import { showBlinkingHero } from '../src/render/rigOverlay';
import type { Player } from '../src/game/player';
import { noiseFor } from '../src/render/noiseGovernor';
import { setRenderQuality } from '../src/render/quality';
import { Hud } from '../src/ui/hud';
import { resolveDock, type DockBox } from '../src/ui/hudLayout';
import { gameplayHud, type GpHudState } from '../src/ui/gameplayHud';
import { Screens } from '../src/ui/screens';
import { V3_MENU_CSS } from '../src/ui/v3Theme';
import { LANGUAGES, setLanguage } from '../src/i18n';

THREE.ColorManagement.enabled = false;
setRenderQuality(4, false);
const scene = new THREE.Scene();
const noise = noiseFor(scene);
noise.begin(0, 0, 0, 1, 0, 0);
const shots = new Bullets(scene);
for (const team of [Team.Player, Team.Enemy]) {
  shots.spawn({ team, x: 2, z: 3, width: 0.2, length: 1, color: '#ff3df0', life: 2,
    dirX: 1, dirZ: 0, speed: 4, radius: 0.2, damage: 3, knockback: 0 });
}
shots.render(1);
const c = new THREE.Color();
shots.mesh.getColorAt(0, c);
assert.equal(c.getHex(), 0xff9129);
assert.equal(shots.colorHex(0), 0xff3df0, 'the packet stays canonical');
const danger = scene.children.find(m => m.renderOrder === 111) as THREE.InstancedMesh;
assert.equal((danger.material as THREE.ShaderMaterial).uniforms.uColor.value.getHex(), 0xff3df0);

streaks.attach(scene);
streaks.enabled = true;
streaks.add(0, 0, 12, 0, 1, 0.16, '#ffd23f', 0.22);
assert.equal(streaks.rocketFloats, 0, 'reused slots never draw a cross-map ribbon');
streaks.add(5, 0, 5, 1, 1, 0.16, '#ffd23f', 0.22);
assert.deepEqual([...streaks.rockets.slice(0, 4)], [5, 1, 0, 1]);
streaks.clear();
assert.equal(streaks.rocketFloats, 0);

const enemies = new Enemies(scene);
const hero = new THREE.Group();
const pulse = new THREE.Vector4(0, 0, 0, 0);
const player = { dead: true, invuln: 0.25, rig: { root: hero, materials: [
  { uniforms: { uFlash: { value: pulse } } },
] } } as unknown as Player;
hero.visible = false;
showBlinkingHero(player, false);
assert.equal(hero.visible, false, 'a hidden dead player stays hidden');
player.dead = false;
showBlinkingHero(player, true);
assert.ok(hero.visible && pulse.w === 0);
hero.visible = false;
showBlinkingHero(player, false);
assert.ok(hero.visible && pulse.w > 0 && pulse.w < 0.3);
assert.equal(player.invuln, 0.25);
hero.userData.crowdCentre = true;
scene.add(hero);
const ring = new THREE.Mesh(new THREE.RingGeometry(), new THREE.MeshBasicMaterial({ depthTest: false }));
const rim = ring.clone();
rim.material = rim.material.clone();
ring.renderOrder = 90;
rim.renderOrder = 89;
ring.add(rim);
scene.add(ring);
for (let i = 0; i < 150; i++) {
  const angle = i * 2.4, d = 0.7 + 0.025 * i;
  enemies.spawn(ENEMIES.swarmer, d * Math.cos(angle), d * Math.sin(angle), { instant: true });
}
for (let i = 0; i < 8; i++) enemies.zones.push({ x: 0, z: 0, r: 3, t: 0.5, life: 1 });
const state = enemies.list.map(e => [e.uid, e.x, e.z, e.radius, e.hp]);
enemies.render(1, 0.5);
const pool = (order: number, count: number) => scene.children.find(
  m => m.renderOrder === order && (m as THREE.InstancedMesh).count === count,
) as THREE.InstancedMesh;
const disc = pool(99, 8);
const edge = pool(100, 16);
assert.ok((disc.material as THREE.Material).opacity * disc.count <= 0.211);
assert.equal((edge.material as THREE.Material).depthTest, false);
assert.equal(edge.instanceMatrix.array[0], 3);
assert.equal(edge.instanceMatrix.array[16], 1.5, 'the countdown still tracks remaining time');
const body = pool(0, 150);
const original = body.instanceMatrix.array.slice(0, 150 * 16);
presentCrowd(scene, 4, 150);
const once = body.instanceMatrix.array.slice(0, 150 * 16);
assert.notDeepEqual(once, original);
assert.ok(ring.material.depthTest && rim.material.depthTest);
presentCrowd(scene, 4, 150);
assert.deepEqual(body.instanceMatrix.array.slice(0, 150 * 16), once);
assert.deepEqual(enemies.list.map(e => [e.uid, e.x, e.z, e.radius, e.hp]), state);
enemies.familyColorblind = enemies.familyReduceFlash = true;
enemies.render(1, 4);
const u = (edge.material as THREE.ShaderMaterial).uniforms;
assert.equal(u.uHighContrast.value, 1);
assert.equal(u.uTravel.value, 0);
setRenderQuality(1, false);
enemies.render(1, 4);
assert.ok(u.uTravel.value < 0);
assert.equal(edge.count, 16);

// Both peers use the same equipped loadout, including between salvos.
// The King's count-in and an ally's meteor both use the protected pool.
const camera = new THREE.PerspectiveCamera();
const packet = new FxEncoder().encode([
  ['r', 1, 2, 8, 0.7, '#ffcd75', 0.6],
  ['r', 1, 2, 8, 0.67, '#9fe8ff', 0.6],
]);
for (const mirror of [false, true]) {
  const world = new THREE.Scene(), fx = new Fx(world);
  const game = { isCombatMode: true, animTime: 1, heroes: [
    { weapons: [{ def: WEAPONS.missiles }], player: { rig: { root: hero } } },
  ] } as unknown as Game;
  if (mirror) decodeFx(packet, e => {
    if (e[0] === 'r') fx.ring(e[1], e[2], e[3], e[4], e[5], e[6]);
  });
  else {
    fx.ring(1, 2, 8, 0.7, '#ffcd75', 0.6);
    fx.ring(1, 2, 8, 0.67, '#9fe8ff', 0.6);
  }
  const ink = (world.getObjectByName('impact-ink') as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry;
  setRenderQuality(1, false);
  fx.render(camera, game);
  assert.equal(ink.instanceCount, 0);
  setRenderQuality(4, false);
  fx.render(camera, game);
  assert.equal(ink.instanceCount, 2);
  const protectedRings = world.children.find(m => m.renderOrder === 100) as THREE.InstancedMesh;
  protectedRings.getColorAt(0, c);
  assert.equal(c.getHex(), 0xff2d4a);
  protectedRings.getColorAt(1, c);
  assert.equal(c.getHex(), 0x9fe8ff);
  noiseFor(world).begin(0, 150, 0, 1, 0, 0);
  fx.render(camera, game);
  assert.equal(ink.instanceCount, 0, 'the pods yield to crowd pressure');
}

for (const h of [720, 1080]) for (const rtl of [false, true]) {
  const x = rtl ? h * 16 / 9 - 280 : 16;
  const crown: DockBox = { x, y: h * 0.19, w: 280, h: h * 0.4, dir: 0, off: 0 };
  const goals: DockBox = { x, y: 108, w: 248, h: 130, dir: 1, off: 0, avoid: crown };
  const hud: DockBox[] = [
    { x, y: 0, w: 280, h: 92, dir: 0, off: 0 },
    { x, y: h - 80, w: 280, h: 80, dir: 0, off: 0 }, goals,
  ];
  resolveDock(hud, hud.length, 6, h);
  assert.ok(goals.y + goals.off >= crown.y + crown.h && goals.y + goals.off + goals.h < h - 80);
  goals.avoid = undefined;
  resolveDock(hud, hud.length, 6, h);
  assert.equal(goals.off, 0);
}

const root = document.getElementById('hud')!;
// Arabic localization wraps inline numbers with Unicode bidi isolates.
const numberText = (el: Element | null) => el?.textContent?.replace(/[\u2066-\u2069]/g, '');
new Hud(root);
const menus = new Screens(root, new Proxy({}, { get: () => () => {} }) as any);
const cash: GpHudState = {
  show: true, mech: -1, mechT: 0, super: null, overload: -2, comeback: false, reduceFlash: true,
  combo: 42, minCost: 40, sel: 0, afford: [true, false],
  tiers: [{ name: 'HEAL', cost: 40, color: '#fff' }, { name: 'BOMB', cost: 80, color: '#fff' }],
};
for (const lang of Object.keys(LANGUAGES) as (keyof typeof LANGUAGES)[]) {
  await setLanguage(lang);
  for (cash.sel = 0; cash.sel < 2; cash.sel++) {
    gameplayHud.update(cash);
    const panel = root.querySelector('#gp-cash')!;
    assert.equal(panel.querySelectorAll('.t').length, 1);
    assert.equal(numberText(panel.querySelector('.cost')), String(cash.tiers[cash.sel].cost));
    assert.equal(panel.classList.contains('ready'), cash.afford[cash.sel]);
    if (lang === 'ar') assert.match(panel.textContent!, /[\u0600-\u06ff]/);
  }
  const w = WEAPONS.lightning;
  menus.showLevelUp([{ kind: 'weapon', id: w.id, name: w.name, icon: w.icon, color: w.color,
    tag: 'NEW!', text: w.levels[0].text, tags: w.tags, slot: 'auto',
    nums: [{ l: 'DMG', a: '100', b: '140', d: 1 }] }], 'LEVEL 2!', 0, []);
  const card = root.querySelector('#scr-levelup button.card')!;
  assert.equal(numberText(card.querySelector('.cnums .cn b.up')), '140');
  assert.ok(card.querySelector('.tag-chip'));
}
assert.match(V3_MENU_CSS, /\.card \.cnums \.cn i/);
assert.match(V3_MENU_CSS, /\.tag-chip, \.offer-context/);

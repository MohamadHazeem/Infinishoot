import './jsdomEnv';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WEAPONS } from '../src/data/weapons';
import { Lightning } from '../src/game/weapons/lightning';
import type { Game } from '../src/game/game';
import { Vfx, type VfxTargets } from '../src/game/vfx';
import { Particles, type BurstOptions } from '../src/game/particles';
import { FxEncoder, decodeFx } from '../src/net/fxCodec';
import { trails } from '../src/game/trails';
import { renderField } from '../src/render/vfxField';
import { CameraRig } from '../src/game/cameraRig';
import { Fx, SpritePool, spriteTextures } from '../src/game/fx';
import { applyQualityLevel, settings } from '../src/game/settings';
import {
  AUTO,
  AUTO_START,
  MANUAL_LEVELS,
  QUALITY_LEVELS,
  QualityGovernor,
  internalHeight,
  qualitySettingLevel,
} from '../src/render/quality';
import { RetroRenderer, targetType } from '../src/render/renderer';
import type { GPURenderer } from '../src/render/rendererGPU';
import { retroGlobals } from '../src/render/retroMaterial';
import { blastRadius, impactTuning } from '../src/render/vfxImpacts';

const [low, medium, high] = MANUAL_LEVELS;
assert.equal(QUALITY_LEVELS[AUTO_START].name, 'MEDIUM');
assert.equal(qualitySettingLevel(AUTO), medium);
assert.equal(new QualityGovernor().level, medium);
assert.equal(QUALITY_LEVELS[low].ambience, 0.05);
assert.equal(internalHeight(720, low, QUALITY_LEVELS[low].scale, 0), 288);
assert.equal(internalHeight(2160, low, QUALITY_LEVELS[low].scale, 0), 360);
assert.equal(targetType(high, false), THREE.UnsignedByteType);

// Exercise live transitions in both directions, including RETRO. Hold onto
// the actual composite uniforms to catch stale texture bindings on resize.
window.innerHeight = 1080;
window.innerWidth = 1920;
const canvas = document.createElement('canvas');
const scene = new THREE.Scene();
let composite: THREE.ShaderMaterial;
const gpu = {
  domElement: canvas,
  info: { reset() {} },
  setPixelRatio() {},
  setSize() {},
  setRenderTarget() {},
  setClearAlpha() {},
  renderSun() {},
  render(pass: THREE.Scene) {
    if (pass !== scene)
      composite = (pass.children[0] as THREE.Mesh).material as THREE.ShaderMaterial;
  },
};
const renderer = new RetroRenderer(canvas, gpu as unknown as GPURenderer);
const camera = new THREE.PerspectiveCamera();
const pool = new SpritePool(scene, {
  mode: 'flat',
  map: spriteTextures().marks,
  frames: 2,
  max: 1,
});
const map = (pool.mesh.material as THREE.ShaderMaterial).uniforms.uMap;
for (const level of [high, low, 0, 2, medium, high, low]) {
  settings.videoLook = 'MODERN';
  applyQualityLevel(level, false);
  renderer.render(scene, camera);
  const u = composite!.uniforms;
  for (const slot of [u.tScene, u.tBloom])
    assert.equal(slot.value.type, level >= medium ? THREE.HalfFloatType : THREE.UnsignedByteType);
  assert.equal(u.uAA.value, Number(level >= medium));
  if (level === low) assert.equal(renderer.height.value, 360);
  assert.equal(map.value.image.height, 64);
  assert.equal(map.value.magFilter, THREE.LinearFilter);
}
settings.videoLook = 'RETRO';
applyQualityLevel(high, false);
renderer.render(scene, camera);
assert.equal(composite!.uniforms.uAA.value, 0);
assert.equal(map.value.image.height, 16);
assert.equal(map.value.magFilter, THREE.NearestFilter);
retroGlobals.uRetro.value = false;

// Inspect the instance colours, including the original warning layer.
const fx = new Fx(scene);
fx.ring(0, 0, 1, 3, '#ff50dc');
fx.ring(0, 0, 1, 3, 0x73eff7);
fx.ring(0, 0, 1, 3, '#ff7eb6'); // Halo Beam
fx.ring(0, 0, 1, 0.25, '#ff3df0');
fx.render(camera);
const rings = scene.children.filter(
  (o) => (o as THREE.Mesh).geometry instanceof THREE.RingGeometry,
) as THREE.InstancedMesh[];
const friendly = rings.find((m) => m.count === 3)!;
const warning = rings.find((m) => m.count === 1)!;
const ink = new THREE.Color();
friendly.getColorAt(0, ink);
assert.equal(ink.getHex(THREE.LinearSRGBColorSpace), 0xff9129);
friendly.getColorAt(1, ink);
assert.equal(ink.getHex(THREE.LinearSRGBColorSpace), 0x73eff7);
friendly.getColorAt(2, ink);
assert.equal(ink.getHex(THREE.LinearSRGBColorSpace), 0xff9129);
warning.getColorAt(0, ink);
assert.equal(ink.getHex(THREE.LinearSRGBColorSpace), 0xff3df0);
const missile: BurstOptions = {
  color: '#ff7a2f',
  count: 8,
  smoke: 3,
  sparks: 5,
  speed: [3, 8],
  size: [0.15, 0.3],
  life: [0.2, 0.45],
};
const r = blastRadius(missile);
assert.ok(r >= impactTuning.salvoRadius && r < 3);

const rig = new CameraRig(16 / 9);
const origin = new THREE.Vector3();
rig.update(origin, origin, 1 / 60);
const projection = rig.camera.projectionMatrix.clone();
for (let i = 0; i < 150; i++) {
  rig.frameTeam(0, 0, 1);
  rig.frameBoss(-13, 1, 2, origin);
  rig.update(origin, origin, 1 / 60);
}
assert.ok(new THREE.Vector3(-15.5, 2, 1).project(rig.camera).x > -1);
assert.ok(Math.abs(origin.clone().project(rig.camera).x) < 0.5);
assert.deepEqual(rig.camera.projectionMatrix, projection);

rig.camera.position.set(0, 15, 15);
rig.camera.lookAt(origin);
rig.frameCloseCall(-11, 1, 2);
assert.ok(new THREE.Vector3(-13.5, 2, 1).project(rig.camera).x > -1);
assert.ok(Math.abs(origin.clone().project(rig.camera).x) < 0.5);

// Replay a synchronized bolt with no simulations or new target searches.
// The live trail must survive after the original 160 ms flicker expires.
const lightning = new Lightning(WEAPONS.lightning, scene);
lightning.level = 4;
lightning.setNet([1, 12, 0, 2.2, 0, 2, 1.5, -1, 2, 1.5, -1, 4, 0.9, 0]);
const game = {
  scene,
  fx,
  arenaStage: 1,
  animTime: 0,
  seed: 42,
  heroes: [{ weapons: [lightning], player: { x: 0, z: 0 } }],
  ambience: { density: 0 },
  bullets: { count: 0 },
} as unknown as Game;
trails.attach(scene);
trails.enabled = true;
const ribbon = scene.children.at(-1) as THREE.Mesh<THREE.InstancedBufferGeometry>;
const mirror = new Vfx({ fx, particles: new Particles(scene) } as VfxTargets);
const payload = new FxEncoder().encode([
  ['s', 4, 0.9, 0, 1.2, '#fff35c', 0.1],
  ['b', 3, 0.6, 0, missile],
]);
decodeFx(payload, (event) => mirror.apply(event));
fx.update(0.06);
fx.render(camera);
const instances = (name: string) =>
  (scene.getObjectByName(name) as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry.instanceCount;
assert.equal(instances('impact-ink'), 4, 'sprite fallback has a core and three lobes');
assert.ok(instances('impact-glow') >= 12);
assert.ok(!scene.getObjectByName('impact-pulse')?.visible);
// v3r6-fx draws the live blast in 3D and submits ion trails during the weapon render pass.
fx.render(camera, game);
const blast = scene.getObjectByName('blast-volume');
assert.ok(blast instanceof THREE.InstancedMesh);
assert.equal(blast.count, 7, 'one hot core and six lobes');
assert.equal(instances('impact-ink'), 0, 'no duplicate sprite blast');
assert.ok(instances('impact-glow') >= 12);
assert.ok(!scene.getObjectByName('impact-pulse')?.visible);
lightning.render();
renderField(game, 1, false);
trails.render(0.3);
assert.equal(ribbon.geometry.instanceCount, 4, 'two ion segments with a glow each outlast the bolt');
trails.render(0.5);
assert.equal(ribbon.geometry.instanceCount, 0);

import './jsdomEnv';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { biomeByKey } from '../src/data/biomes';
import { clearHorizonTrack } from '../src/game/systems/graphics';
import { CameraRig } from '../src/game/cameraRig';
import { applyBiomeLook, applyTimeOfDay, shadowPigment } from '../src/render/biomeLook';
import { gfxPostUniforms } from '../src/render/graphicsPost';
import { postfx } from '../src/render/postfx';
import { setRenderQuality } from '../src/render/quality';
import { createRetroMaterial, retroGlobals, syncV3Hints } from '../src/render/retroMaterial';
import { terrainMaterial } from '../src/render/terrainPaint';
import { Horizon, horizonTuning, sunVisibility } from '../src/render/v3Horizon';

THREE.ColorManagement.enabled = false;
const g = retroGlobals;
const mat = createRetroMaterial();
const role = () => {
  syncV3Hints.call(mat);
  return mat.uniforms.uV3Options.value.w;
};
for (const [name, pigment] of Object.entries(shadowPigment)) {
  applyBiomeLook(biomeByKey(name));
  assert.equal(mat.uniforms.uShadowTint, g.uShadowTint);
  assert.deepEqual(g.uShadowTint.value.toArray(), pigment);
  assert.ok(pigment[2] > Math.max(pigment[0], pigment[1]));
}
mat.userData.v3 = { outline: true };
assert.equal(role(), 1);
mat.userData.v3 = { ao: true };
assert.equal(role(), -1);
mat.userData.v3 = { ao: true, outline: false };
assert.equal(role(), 0);
mat.userData.v3 = { ao: true, wind: .1 };
assert.equal(role(), 0);
mat.userData.v3 = { ao: true };
mat.uniforms.uBodies = { value: [] };
assert.equal(role(), 0, 'grass remains unprinted even with contact shading');
const floor = terrainMaterial(biomeByKey('sky'), 42);
floor.userData.v3 = { ao: true };
syncV3Hints.call(floor);
assert.equal(floor.uniforms.uV3Options.value.w, 0, 'height-route AO must not print dots over the compass');

const scene = new THREE.Scene();
const rig = new CameraRig(16 / 9);
const origin = new THREE.Vector3();
rig.update(origin, origin, 1 / 60);
const camera = rig.camera;
const sky = new Horizon();
const beam = gfxPostUniforms.uSunbeam.value;
const disc = gfxPostUniforms.uDisc.value;
g.uCloudMap.value = new THREE.Texture();
sunVisibility.amount = 1;
postfx.night = 0;
applyBiomeLook(biomeByKey('meadow'));
for (const level of [4, 1, 0, 2, 3, 4]) {
  setRenderQuality(level, false);
  sky.update(scene, camera);
  assert.equal(mat.uniforms.uComic.value, Math.max(0, level - 2));
  assert.equal(beam.w > 0, level >= 3);
  if (beam.w) {
    assert.ok(beam.w <= .32 && beam.x > beam.z);
    assert.equal(disc.z > 0, level === 4, 'only HIGH gathers depth along the ray');
    assert.ok(disc.y > 1 - horizonTuning.deckFraction && disc.y < 1 && disc.x > .5);
  }
}
// At the top of the screen the far boundary must be upright. A prism
// or a tall wall a metre beyond the shore cannot reappear above it.
const shore = (scene.children[0] as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>).material.uniforms.uShore.value;
for (const y of [.92, 1]) {
  const ray = new THREE.Vector3(0, y, .5).unproject(camera).sub(camera.position);
  const depth = shore.x / (shore.y + y * shore.z);
  const forward = -ray.z / -ray.applyQuaternion(camera.quaternion.clone().invert()).z;
  assert.ok(Math.abs(depth * forward - shore.x) < .001 && shore.x > camera.position.z,
    'constant world Z above the shore without covering the hero');
}
const midday = disc.y;
applyTimeOfDay(1);
sky.update(scene, camera);
assert.ok(disc.y < midday, 'the meadow sun sets below its midday position');
postfx.night = 1;
applyBiomeLook(biomeByKey('neon'));
sky.update(scene, camera);
assert.equal(beam.w, 0);
applyBiomeLook(biomeByKey('peaks'));
sky.update(scene, camera);
assert.ok(beam.w > 0 && beam.z > beam.x && disc.x < .5);
sunVisibility.amount = 0;
sky.update(scene, camera);
assert.equal(beam.w, 0);
sunVisibility.amount = 1;
g.uRetro.value = true;
sky.update(scene, camera);
assert.equal(beam.w, 0);
assert.equal(mat.uniforms.uComic.value, 0);
g.uRetro.value = false;
sky.update(scene, camera);
assert.ok(beam.w > 0);
sky.update(scene, new THREE.PerspectiveCamera());
assert.equal(beam.w, 0, 'no orphan shafts after a camera cut');
mat.dispose();
floor.dispose();
g.uCloudMap.value.dispose();

// The solid bar in the captures was the empty XP rail plus two shadows.
// Its fill, spark, level plaque and positioning remain owned by the HUD.
clearHorizonTrack();
clearHorizonTrack();
assert.equal(document.querySelectorAll('#horizon-track').length, 1);
const hud = document.createElement('div');
hud.id = 'hud';
hud.innerHTML = '<div id="ingame"><div id="xpbar"><div class="fill" style="transform:scaleX(0.4)"></div></div></div>';
document.body.append(hud);
const track = hud.querySelector('#xpbar')!;
const paint = window.getComputedStyle(track);
assert.equal(paint.boxShadow, 'none');
assert.equal(paint.backgroundColor, 'rgba(0, 0, 0, 0)');
assert.equal(window.getComputedStyle(track.firstElementChild!).transform, 'scaleX(0.4)');
hud.remove();

// Stay aligned through a lens change. Compare the ray's floor predictor
// with actual camera projections at several distances down the playfield.
setRenderQuality(4, false);
g.uCloudMap.value = new THREE.Texture();
postfx.night = 0;
applyBiomeLook(biomeByKey('magma'));
for (const aspect of [4 / 3, 16 / 9, 21 / 9]) {
  const follow = new CameraRig(aspect);
  follow.update(origin, origin, 1 / 60);
  const cam = follow.camera;
  sky.update(scene, cam);
  assert.ok(Math.abs((disc.x - .5) * aspect - .454) < 1e-6);
  assert.ok(disc.y > .93 && disc.y < .98);
  assert.ok(beam.x > beam.y && beam.y > beam.z && beam.w > 0);
  for (const z of [-8, -4, 0, 4]) {
    const view = new THREE.Vector3(0, 0, z).applyMatrix4(cam.matrixWorldInverse);
    const ndc = view.clone().applyMatrix4(cam.projectionMatrix);
    const residual = (y: number) => disc.z / -new THREE.Vector3(0, y, z).applyMatrix4(cam.matrixWorldInverse).z;
    assert.ok(Math.abs(residual(0) - (1 - ndc.y * disc.w)) < 1e-5);
    const mast = new THREE.Vector3(0, 2, z).project(cam);
    assert.ok(residual(2) - (1 - mast.y * disc.w) > .029);
  }
}
g.uCloudMap.value.dispose();

import './jsdomEnv';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CameraRig, cameraTuning } from '../src/game/cameraRig';
import { DynamicShadows, shadowTuning } from '../src/render/shadows';
import { registerVideoRows } from '../src/render/v3Video';
import { Horizon, horizonTuning } from '../src/render/v3Horizon';
import { outlineInstanced } from '../src/render/outlines';
import {
  createRetroMaterial,
  filterPaint,
  plainRigMaterial,
  retroGlobals,
  syncV3Hints,
} from '../src/render/retroMaterial';
import { postSettings, RetroRenderer } from '../src/render/renderer';
import type { GPURenderer } from '../src/render/rendererGPU';
import { renderQuality } from '../src/render/quality';
import { applySettings, SETTINGS_DEFAULTS, settings } from '../src/game/settings';
import { commonSettings, resetSettingsTab, SETTINGS_ROWS } from '../src/ui/settingsScreen';
import { setLanguage, localize } from '../src/i18n';

// Measure the actual camera, including its non-16:9 FOV correction. The old
// numbers are a fixed reference and deliberately do not use cameraTuning.
function footprint(camera: THREE.PerspectiveCamera, cut = 0) {
  camera.updateMatrixWorld();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const caster = new THREE.Raycaster();
  const ground = (x: number, y: number) => {
    caster.setFromCamera(new THREE.Vector2(x, y), camera);
    return caster.ray.intersectPlane(plane, new THREE.Vector3())!;
  };
  const top = 1 - 2 * cut;
  const near = ground(-1, -1),
    far = ground(-1, top);
  const width = near.distanceTo(ground(1, -1));
  const widthFar = far.distanceTo(ground(1, top));
  return (width + widthFar) * 0.5 * (near.z - far.z);
}

const zero = new THREE.Vector3();
const old = new THREE.PerspectiveCamera(34, 16 / 9, 0.5, 120);
const pitch = THREE.MathUtils.degToRad(58);
old.position.set(0, 25 * Math.sin(pitch), 25 * Math.cos(pitch));
old.lookAt(zero);
const area = footprint(old);
assert.ok(Math.abs(area - 527.678) < 0.01);
const rig = new CameraRig(16 / 9);
rig.update(zero, zero, 1 / 60);
assert.ok(cameraTuning.pitchDeg >= 45 && cameraTuning.pitchDeg <= 55 && rig.camera.fov < old.fov);
for (const border of [0, horizonTuning.fraction]) {
  const actual = footprint(rig.camera, border);
  assert.ok(Math.abs(actual / area - 1) < 0.1, 'default footprint ' + actual + ' vs ' + area);
}
// The backdrop must not change aiming, write depth over warnings, or follow
// a free camera when the director temporarily takes over.
const vista = new Horizon();
const scene = new THREE.Scene();
const map = retroGlobals.uCloudMap.value;
retroGlobals.uCloudMap.value = new THREE.Texture();
const projection = rig.camera.projectionMatrix.clone();
vista.update(scene, rig.camera);
vista.update(scene, rig.camera);
assert.equal(scene.children.length, 1);
const backdrop = scene.children[0] as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
assert.ok(backdrop.visible && backdrop.material.transparent && !backdrop.material.depthWrite);
assert.deepEqual(rig.camera.projectionMatrix, projection);
vista.update(scene, old);
assert.equal(backdrop.visible, false);
retroGlobals.uCloudMap.value = map;

const forward = new THREE.Vector3(3, 0, 0);
rig.update(zero, forward, 1 / 60);
assert.ok(rig.camera.position.x > 0 && rig.camera.position.x < 0.25, 'smooth initial aim');
rig.wheel(100);
rig.frameTeam(1.5, 1, 1.5);
for (let i = 0; i < 180; i++) rig.update(zero, forward, 1 / 60);
assert.equal(rig.zoom, cameraTuning.zoomMax);
assert.ok(footprint(rig.camera) > area * 4 && rig.camera.position.x > 4.4);
assert.ok(retroGlobals.uFogNear.value > 50);
rig.setAspect(4 / 3);
rig.update(zero, zero, 1 / 60);
assert.ok(rig.camera.fov > cameraTuning.fov);
rig.wheel(-100);
assert.equal(rig.zoom, 1);
rig.killCam(4, 2);
rig.update(zero, zero, 0.1);
assert.ok(rig.killWeight > 0);
rig.resetDirector();
assert.equal(rig.killWeight, 0);

registerVideoRows();
registerVideoRows();
assert.equal(SETTINGS_DEFAULTS.videoLook, 'MODERN');
assert.ok(SETTINGS_DEFAULTS.dynamicShadows);
settings.graphics = 2;
applySettings();
assert.equal(postSettings.resolution, 0);
assert.equal(postSettings.scale, 1);
assert.equal(retroGlobals.uSnapPx.value, 0);
assert.equal(postSettings.dither, 0);
assert.equal(SETTINGS_ROWS.filter((r) => r.key === 'videoLook').length, 1);
assert.ok(commonSettings.VIDEO.includes('videoLook'));
settings.videoLook = 'RETRO';
applySettings();
assert.equal(postSettings.resolution, 360);
assert.equal(postSettings.colorBits, 5);
assert.equal(retroGlobals.uAffine.value, 0.5);
assert.equal(SETTINGS_ROWS.filter((r) => r.key === 'videoLook').length, 1);
resetSettingsTab('VIDEO');
settings.reduceScreenEffects = true;
settings.graphics = 0;
applySettings();
assert.equal(postSettings.tiltShift, false);
assert.equal(postSettings.retro, false);
assert.ok(postSettings.scale < 1 && !renderQuality.glow && !renderQuality.outlines);
await setLanguage('ar');
for (const row of SETTINGS_ROWS.filter((r) => r.key === 'videoLook' || r.key === 'tiltShift')) {
  for (const text of [row.label, row.desc, ...(row.options ?? [])])
    assert.match(localize(text), /[\u0600-\u06ff]/);
}
await setLanguage('en');

THREE.ColorManagement.enabled = false;
const tex = new THREE.CanvasTexture(document.createElement('canvas'));
tex.minFilter = tex.magFilter = THREE.NearestFilter;
tex.generateMipmaps = false;
filterPaint(tex, false);
const uploaded = tex.version;
filterPaint(tex, false);
assert.equal(tex.version, uploaded, 'no repeated texture uploads in steady state');
assert.equal(tex.minFilter, THREE.LinearMipmapLinearFilter);
filterPaint(tex, true);
assert.equal(tex.magFilter, THREE.NearestFilter);
assert.equal(tex.generateMipmaps, false);
const paint = createRetroMaterial();
assert.equal(plainRigMaterial(paint), true);
const u = paint.uniforms;
assert.equal(u.uSunDir, retroGlobals.uSunDir);
assert.equal(paint.onBeforeRender, syncV3Hints);
paint.userData.v3 = {
  roughness: 0.3,
  metal: 0.8,
  toon: 5,
  rim: 1.4,
  ao: true,
  wind: 0.7,
  emissive: '#ff8000',
  emissiveIntensity: 3,
  outline: true,
};
syncV3Hints.call(paint);
assert.equal(plainRigMaterial(paint), false);
assert.deepEqual(u.uV3Surface.value.toArray(), [0.3, 0.8, 1.4, 1]);
assert.deepEqual(u.uV3Options.value.toArray(), [0.7, 5, 1, 1]);
assert.ok(Math.abs(u.uV3Emission.value.g - 0.64758) < 0.0001);
assert.equal(u.uV3Emission.value.r, 3);
paint.userData.v3.emissiveIntensity = 0;
paint.userData.v3.metal = Infinity;
syncV3Hints.call(paint);
assert.equal(u.uV3Emission.value.r, 0);
assert.equal(u.uV3Surface.value.y, 0);
delete paint.userData.v3;
syncV3Hints.call(paint);
assert.equal(u.uV3Options.value.y, -1);
assert.equal(u.uV3Options.value.x, 0);

function enemy() {
  const geo = new THREE.BoxGeometry();
  geo.clearGroups();
  geo.setAttribute('instanceFlash', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
  return new THREE.InstancedMesh(geo, createRetroMaterial({ instanceFlash: true }), 1);
}
const noHull = enemy();
noHull.material.userData.v3 = { outline: false };
assert.equal(outlineInstanced(noHull), false);
assert.equal(noHull.castShadow, true);
const caster = enemy();
assert.ok(outlineInstanced(caster) && caster.castShadow);
const hull = caster.geometry.groups[1];
const args = [null, caster, null, null, caster.geometry, null, hull] as const;
Reflect.apply(caster.onBeforeShadow, caster, args);
assert.equal(hull.count, 0);
Reflect.apply(caster.onAfterShadow, caster, args);
assert.equal(hull.count, Infinity);

const shadows = new DynamicShadows(new THREE.Scene());
const sun = new THREE.Vector3(0.35, 0.86, -0.39).normalize();
shadows.update(true, 8.42, -13.93, sun);
const right = new THREE.Vector3(sun.z, 0, -sun.x).normalize();
for (const axis of [right, new THREE.Vector3().crossVectors(sun, right)]) {
  const pixels =
    (shadows.light.target.position.dot(axis) * shadowTuning.mapSize) / shadowTuning.span;
  assert.ok(Math.abs(Math.round(pixels) - pixels) < 1e-6, 'light-space texel grid is stationary');
}
shadows.dispose();

// Record pass submissions without requiring a GPU in jsdom. The WebGPU path
// should keep the full-resolution scene, depth AO and bloom in two passes.
const canvas = document.createElement('canvas');
const passes: THREE.Scene[] = [];
const gpu = {
  domElement: canvas,
  info: { reset() {} },
  setPixelRatio() {},
  setSize() {},
  setRenderTarget() {},
  setClearAlpha() {},
  renderSun() {},
  render(scene: THREE.Scene) {
    passes.push(scene);
  },
};
settings.graphics = 2;
settings.videoLook = 'MODERN';
settings.reduceScreenEffects = false;
settings.tiltShift = true;
settings.glow = 0.4;
applySettings();
const renderer = new RetroRenderer(canvas, gpu as unknown as GPURenderer);
renderer.render(scene, rig.camera);
assert.equal(passes.length, 2);
assert.equal(passes[0], scene);
const composite = (passes[1].children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>)
  .material;
assert.equal(composite.defines.V3_INLINE_LIGHT, 1);
assert.equal(composite.uniforms.tScene.value.image.height, window.innerHeight);
assert.equal(composite.uniforms.uAO.value, postSettings.ambientOcclusion);
assert.ok(composite.uniforms.uRadius.value > 0 && composite.uniforms.uGlow.value > 0);
assert.equal(composite.uniforms.uFocus.value, rig.camera.userData.followDistance);
settings.graphics = 0;
applySettings();
renderer.render(scene, rig.camera);
assert.equal(composite.uniforms.uAO.value, 0);
assert.equal(composite.uniforms.uFocus.value, 0);
assert.equal(composite.uniforms.uGlow.value, 0);
assert.equal(renderer.height.value, Math.round(window.innerHeight * renderQuality.scale));

import './jsdomEnv';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { biomeByKey } from '../src/data/biomes';
import type { Game } from '../src/game/game';
import { Interactives } from '../src/game/interactives';
import { disposeObject } from '../src/render/dispose';
import { createFieldArena } from '../src/world/fieldArena';
import { dressProps } from '../src/world/propsView';
import { SKIN_BY_ID } from '../src/data/skins';
import { CameraRig } from '../src/game/cameraRig';
import { applySkin, createHero, setExpression, setHeroDetail, setHeroModel } from '../src/game/heroModel';
import { MANUAL_LEVELS, setRenderQuality } from '../src/render/quality';
import { createRetroMaterial, plainRigMaterial, retroGlobals, syncV3Hints } from '../src/render/retroMaterial';
import { DynamicShadows, prepareShadows, shadowUniforms } from '../src/render/shadows';
import { KeyLight, StylisedLight } from '../src/render/stylisedLight';
import { horizonTuning } from '../src/render/v3Horizon';

THREE.ColorManagement.enabled = false;
const scene = new THREE.Scene();
const rig = new CameraRig(16 / 9);
const zero = new THREE.Vector3();
rig.update(zero, zero, 1 / 60);
const camera = rig.camera;
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0));
function ground(x: number, y: number) {
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(x, y), camera);
  return ray.ray.intersectPlane(plane, new THREE.Vector3())!;
}
assert.ok(ground(0, 0).length() < 1e-5);
const oldRadius = 27.5 * Math.tan(Math.PI / 12) * 16 / 9;
assert.ok(Math.abs(ground(1, 0).x / oldRadius - 1) < .025);
for (const cut of [0, horizonTuning.lowFraction, horizonTuning.fraction, horizonTuning.deckFraction]) {
  const back = ground(1, 1 - 2 * cut), front = ground(1, -1);
  const area = (back.x + front.x) * (front.z - back.z);
  assert.ok(Math.abs(area / 527.678 - 1) < .1);
}
const light = new KeyLight();
const near = retroGlobals.uFogNear.value;
retroGlobals.uFogFar.value = 33;
light.apply(camera.userData.fogOffset);
assert.ok(Math.abs(retroGlobals.uFogFar.value - camera.position.length() - 5.5) < 1e-5);
light.restore();
assert.equal(retroGlobals.uFogNear.value, near);
assert.equal(retroGlobals.uFogFar.value, 33);

// The letterboxed Close Call orbit can be tighter than the follow lens.
// Hold an elevated boss shoulder inside either edge without moving the
// hero out of the middle half. Normal follow must recover on the next tick.
const projection = camera.projectionMatrix.clone();
for (const side of [-1, 1]) {
  camera.position.set(0, 15, 15);
  camera.lookAt(zero);
  rig.frameCloseCall(side * 11, 1, 2);
  assert.ok(Math.abs(new THREE.Vector3(side * 13.5, 2, 1).project(camera).x) < 1);
  assert.ok(Math.abs(zero.clone().project(camera).x) < .5);
  assert.deepEqual(camera.projectionMatrix, projection);
  rig.update(zero, zero, 1 / 60);
  assert.ok(ground(0, 0).length() < 1e-5);
}

// The first WebGL render allocates the attachment between prepare and upload.
const sun = new DynamicShadows(scene);
const renderer = { shadowMap: {} } as THREE.WebGLRenderer;
sun.update(true, 0, 0, retroGlobals.uSunDir.value);
assert.ok(prepareShadows(renderer, scene));
const target = new THREE.WebGLRenderTarget(512, 512);
target.depthTexture = new THREE.DepthTexture(512, 512);
sun.light.shadow.map = target;
assert.equal(shadowUniforms.uGfxShadowMap.value, target.depthTexture);
assert.ok(shadowUniforms.uGfxShadow.value.x > 0);
sun.dispose();
assert.equal(shadowUniforms.uGfxShadowMap.value, null);
assert.equal(prepareShadows(renderer, scene), false);
assert.equal(shadowUniforms.uGfxShadow.value.x, 0);

const style = new StylisedLight(scene);
const hero = createHero();
const skin = hero.materials.find(m => m.userData.heroSurface === 'skin')!;
const { armor, face } = hero.mats;
assert.equal(armor.uniforms.uColor.value.getHexString(), 'ff712e');
assert.equal(face.userData.heroSurface, 'face');
delete skin.userData.v3;
delete face.userData.v3;
skin.uniforms.uMap.value = new THREE.Texture();
style.watchRig(hero);
setExpression(hero, 'happy');
for (const mat of [skin, face, armor]) syncV3Hints.call(mat);
assert.ok(plainRigMaterial(skin));
assert.equal(skin.uniforms.uSkinDay.value, .42);
assert.equal(skin.uniforms.uV3Options.value.y, 0);
assert.equal(face.uniforms.uV3Options.value.y, 0);
assert.ok(armor.uniforms.uV3Options.value.y > 0);

// The aerials are part of the shell even in the initial preview. Switching
// identities and detail must leave one pair under the original head pivot.
const head = hero.head;
applySkin(hero, '#22c76a', SKIN_BY_ID.classic);
for (const close of [false, true, false]) {
  setHeroDetail(hero, close);
  const before = head.children.length;
  setHeroModel(hero, 'twin');
  setHeroModel(hero, 'rookie');
  assert.equal(hero.head, head);
  assert.equal(head.children.length, before);
  assert.equal(armor.uniforms.uColor.value.getHexString(), '22c76a');
  const shell = head.children.find(m => m instanceof THREE.Mesh && m.material === armor) as THREE.Mesh;
  const pos = shell.geometry.getAttribute('position');
  const ears = new Set<number>();
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > .62) ears.add(Math.sign(pos.getX(i)));
  assert.deepEqual(ears, new Set([-1, 1]));
}

function cutout(size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return createRetroMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, unlit: 1, alphaTest: .05 });
}
const pool = cutout(32);
assert.equal(cutout(4).defines.RETRO_SOFT_DECAL, undefined);
const mat = createRetroMaterial({ instanceFlash: true });
const geo = new THREE.BoxGeometry();
geo.setAttribute('modelHealth', new THREE.InstancedBufferAttribute(new Float32Array(1), 1));
geo.setAttribute('instanceFlash', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
scene.add(new THREE.InstancedMesh(geo, mat, 1));
const [low, , high] = MANUAL_LEVELS;
for (const level of [high, low, high]) {
  setRenderQuality(level, false);
  Reflect.apply(scene.onBeforeRender, scene, [{}, scene, camera]);
  const rim = mat.uniforms.uActorRim.value;
  assert.equal(rim.w > armor.uniforms.uActorRim.value.w, level === high);
  assert.ok(rim.z > rim.x);
  assert.equal(pool.uniforms.uSoftDecal.value, level === high);
  retroGlobals.uRetro.value = true;
  assert.equal(pool.uniforms.uSoftDecal.value, false);
  retroGlobals.uRetro.value = false;
}

// A joining client may see an already-open vault. Match the host, preserve
// the live terrain instances across quality changes and retire the new kit.
function vault(late: boolean) {
  const arena = createFieldArena(42, biomeByKey('magma'));
  const room = { x: 9, z: -4, kind: 'vault', phase: 'open' };
  const field = { xy: [-10, -4, 30, 33, 44, 41, 9, -4] };
  let ready = !late;
  const game = {
    heroes: [], arena, toys: new Interactives(new THREE.Scene()),
    biomeRules: { snapshot: () => ready ? field : undefined, room },
  } as unknown as Game;
  if (late) dressProps(game);
  ready = true;
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 12);
  tiles.name = 'Island terrain and vault';
  tiles.setMatrixAt(4, new THREE.Matrix4().makeScale(4.7, .16, 3.5).setPosition(room.x, .08, room.z));
  arena.group.add(tiles);
  dressProps(game);
  const lid = arena.group.children.find(o => o.position.x === 9 && o.position.z === -4.47)!;
  assert.equal(lid.rotation.x, 0);
  const count = arena.group.children.length;
  room.phase = 'claimed';
  for (const level of [high, low, high]) {
    setRenderQuality(level, false);
    dressProps(game);
    assert.equal(tiles.count, level === high ? 4 : 12);
    assert.equal(lid.visible, level === high);
    assert.ok(lid.rotation.x < -1);
    assert.equal(arena.group.children.length, count);
  }
  let retired = false;
  (lid.children[0] as THREE.Mesh).geometry.addEventListener('dispose', () => { retired = true; });
  disposeObject(arena.group);
  assert.ok(retired);
  return count;
}
assert.equal(vault(false), vault(true));

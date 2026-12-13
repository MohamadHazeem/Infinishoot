import './jsdomEnv';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { biomeByKey } from '../src/data/biomes';
import { CameraRig } from '../src/game/cameraRig';
import { createHero, setExpression } from '../src/game/heroModel';
import { heroPaintMaps } from '../src/game/heroModelTextures';
import { applyBiomeLook } from '../src/render/biomeLook';
import { MANUAL_LEVELS, setRenderQuality } from '../src/render/quality';
import { plainRigMaterial, retroGlobals, syncV3Hints } from '../src/render/retroMaterial';
import { KeyLight, StylisedLight } from '../src/render/stylisedLight';
import { terrainMaterial } from '../src/render/terrainPaint';
import { waterMaterial } from '../src/render/terrainWater';
import { textures } from '../src/render/textures';
import { Horizon, horizonTuning } from '../src/render/v3Horizon';

THREE.ColorManagement.enabled = false;
const scene = new THREE.Scene();
const style = new StylisedLight(scene);
const hero = createHero();
const skin = hero.materials.find(m => m.uniforms.uMap.value === heroPaintMaps().skin)!;
const armor = hero.mats.armor;
const face = hero.mats.face;
style.watchRig(hero);
setExpression(hero, 'happy');
style.watchRig(hero);
for (const mat of [skin, face, armor]) syncV3Hints.call(mat);
assert.ok(plainRigMaterial(skin) && plainRigMaterial(armor));
assert.equal(face.uniforms.uV3Options.value.y, 0);
assert.equal(skin.uniforms.uV3Options.value.y, 0);
assert.ok(skin.uniforms.uUnlit.value >= .5);
assert.ok(armor.uniforms.uV3Options.value.y > 0);

const light = new KeyLight();
const camera = new CameraRig(16 / 9);
const origin = new THREE.Vector3();
camera.update(origin, origin, 1 / 60);
// Compare the trapezoid below the solid backdrop with the reference
// 527.678 m² at 16:9 in v3render. The cut moves only toward the sky.
function groundArea(fraction: number) {
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0));
  const ray = new THREE.Raycaster();
  const left = (y: number) => {
    ray.setFromCamera(new THREE.Vector2(-1, y), camera.camera);
    return ray.ray.intersectPlane(plane, new THREE.Vector3())!;
  };
  const front = left(-1), back = left(1 - 2 * fraction);
  return -(front.x + back.x) * (front.z - back.z);
}

const horizon = new Horizon();
retroGlobals.uCloudMap.value = new THREE.Texture();
const [low, medium, high] = MANUAL_LEVELS;
const snow = terrainMaterial(biomeByKey('peaks'), 42);
const ice = waterMaterial('ice');
const lava = waterMaterial('lava');
syncV3Hints.call(lava);
assert.ok(lava.uniforms.uV3Emission.value.r >= .8);
for (const level of [high, low, medium, high]) {
  setRenderQuality(level, false);
  for (const mat of [ice, snow]) {
    const cap = mat.uniforms.uLightMax.value;
    assert.ok(level === high ? cap >= .59 && cap <= .65 : cap >= .4 && cap < .5);
  }
  for (const id of ['neon', 'sky', 'meadow']) {
    applyBiomeLook(biomeByKey(id));
    horizon.update(scene, camera.camera);
    const mesh = scene.getObjectByName('Distant islands') as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
    const uniforms = mesh.material.uniforms;
    const extended = level !== low && id !== 'meadow';
    assert.equal(mesh.material.depthWrite, false);
    assert.equal(uniforms.uVista.value.y > horizonTuning.fraction, extended);
    assert.ok(Math.abs(groundArea(uniforms.uVista.value.y) / 527.678 - 1) < .1);
    const sun = retroGlobals.uSunColor.value, sky = retroGlobals.uSkyColor.value;
    const ratio = sun.r / sky.r;
    light.apply();
    assert.ok(sun.r / sky.r > 2.3 * ratio);
    light.restore();
    assert.equal(sun.r / sky.r, ratio);
  }
}

// Late joins and reparenting must never redraw or re-upload shared ink.
const blob = textures.blob();
const version = blob.version;
const paint = new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false });
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), paint);
shadow.renderOrder = 1;
scene.add(shadow);
scene.remove(shadow);
scene.add(shadow);
assert.equal(blob.version, version);

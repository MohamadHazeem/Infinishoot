import './jsdomEnv';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { allBiomeKeys, biomeByKey } from '../src/data/biomes';
import { Scars } from '../src/game/scars';
import { applyBiomeLook, applyTimeOfDay } from '../src/render/biomeLook';
import { gradeChannel, postfx } from '../src/render/postfx';
import { MANUAL_LEVELS, setRenderQuality } from '../src/render/quality';
import { createRetroMaterial, plainRigMaterial, retroGlobals } from '../src/render/retroMaterial';
import { shadowUniforms } from '../src/render/shadows';
import { KeyLight, StylisedLight } from '../src/render/stylisedLight';
import { terrainMaterial } from '../src/render/terrainPaint';
import { waterMaterial } from '../src/render/terrainWater';

THREE.ColorManagement.enabled = false;
const g = retroGlobals;
const light = new KeyLight();
const scene = new THREE.Scene();
const style = new StylisedLight(scene);
const plate = createRetroMaterial();
style.watchRig({ materials: [plate] });
assert.ok(plainRigMaterial(plate));
const camera = new THREE.PerspectiveCamera();
const actorRim = plate.uniforms.uActorRim.value as THREE.Vector4;
const [low, medium, high] = MANUAL_LEVELS;
const ground = terrainMaterial(biomeByKey('peaks'), 42);
const ice = waterMaterial('ice');
assert.ok(ice.uniforms.uLightMax.value <= ground.uniforms.uLightMax.value);
assert.ok(ground.uniforms.uLightMax.value < 0.5);
assert.equal(plate.uniforms.uLightMax, g.uLightMax);

// Change quality on a live scene. Verify the actual material uniforms, including
// an extra render between ticks and an event bank already at its closest reach.
for (const level of [high, low, medium, high]) {
  setRenderQuality(level, false);
  assert.equal(ground.uniforms.uDetail.value, Number(level >= medium));
  assert.equal(ice.uniforms.uDetail.value, ground.uniforms.uDetail.value);
  g.uNight.value = 1;
  Reflect.apply(scene.onBeforeRender, scene, [{}, scene, camera]);
  assert.equal(actorRim.w > 0, level >= medium);
  for (const far of [33, 70, 140]) {
    g.uFogFar.value = far;
    const sun = g.uSunColor.value.clone();
    const sky = g.uSkyColor.value.clone();
    const bounce = g.uGroundColor.value.clone();
    const shadow = level === high ? 0.91 : 0;
    shadowUniforms.uGfxShadow.value.x = shadow;
    light.apply();
    assert.ok(g.uSunColor.value.r > sun.r);
    assert.ok(g.uSkyColor.value.b < sky.b);
    assert.ok(far === 33 ? g.uFogFar.value === far : g.uFogFar.value > far);
    if (level !== high) assert.equal(shadowUniforms.uGfxShadow.value.x, 0);
    light.restore();
    assert.equal(shadowUniforms.uGfxShadow.value.x, shadow);
    assert.equal(g.uFogFar.value, far);
    assert.deepEqual([g.uSunColor.value, g.uSkyColor.value, g.uGroundColor.value], [sun, sky, bounce]);
  }
}

// A full night or sunset must not replace every biome with a common grade.
const keys = allBiomeKeys();
for (const night of [0, 1]) for (const phase of [0, 1]) {
  const grades = new Set<string>();
  postfx.night = night;
  for (const key of keys) {
    applyBiomeLook(biomeByKey(key));
    applyTimeOfDay(phase);
    const t = postfx.target;
    grades.add(JSON.stringify(t));
    for (let i = 0; i < 3; i++) {
      const channel = (v: number) => gradeChannel(v, t.lift[i], t.gamma[i], t.gain[i]);
      assert.ok(channel(0.5) > 0.43 && channel(0.5) < 0.59 && channel(1) > 0.9, key);
    }
  }
  assert.equal(grades.size, keys.length);
}

const marks = new THREE.Scene();
const scars = new Scars(marks);
const splats = marks.children.find(o => o instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
scars.add(0, 0, 0.612, '#7b5cff', 8);
scars.add(2, 1, 1.5, '#73eff7', 5);
scars.render(0.1);
const color = new THREE.Color();
splats.getColorAt(0, color);
assert.ok(color.b < 0.2 && color.b > color.r && color.r > color.g);
assert.equal(splats.count, 2);
scars.render(1.5);
assert.equal(splats.count, 1);
splats.getColorAt(0, color);
assert.ok(color.b > 0.6 && color.g > 0.6);
scars.clear();
scars.render(0);
assert.equal(splats.count, 0);

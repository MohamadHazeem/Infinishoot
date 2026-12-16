// v3r6-world: a world that reacts (blast-wave grass, combat light pools,
// smouldering craters, the grooving diorama). Presentation-only maths, checked
// without a GPU.
import './jsdomEnv';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ENEMIES } from '../src/data/enemies';
import { EnemyAnim, poseEnemy, type EnemyPose } from '../src/game/enemyAnim';
import type { Enemy } from '../src/game/enemies';
import { beatEnvelope, beatPulse, beatStrength, beatTuning, feedBeat, quietBeat, resetBeat } from '../src/render/beatPulse';
import { beatLeafCount, beatLightCount, followDressing, forgetBeatLights, pulseBeatLights, pulseDecoLights, restoreDecoLights, scanBeatLights } from '../src/render/beatScenery';
import { blastFromStamp, blastRings, blastTuning, blastWave } from '../src/render/blastRings';
import { combatLights, combatLightTuning, poolEnvelope } from '../src/render/combatLights';
import { ScarMap, scarTuning } from '../src/render/groundScars';
import { combatHeadroom } from '../src/render/lightCluster';
import type { LightPicker } from '../src/render/lights';
import { MANUAL_LEVELS, setRenderQuality } from '../src/render/quality';
import { createRetroMaterial, retroGlobals } from '../src/render/retroMaterial';
import { mergeStatic } from '../src/render/mergeStatic';
import { buildDressing } from '../src/world/bossDressing';
import { landmark } from '../src/world/propsLandmarks';
import { Palette } from '../src/world/propsModel';
import { rigMill } from '../src/world/propsView';

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);
const [LOW, , HIGH] = MANUAL_LEVELS;
setRenderQuality(HIGH, false);

// --- 1. Blast-wave grass -------------------------------------------------
{
  const iF = 1 / blastTuning.front;
  const iT = 1 / blastTuning.tail;
  near(blastWave(0, iF, iT), 1); // full lean at the front
  assert.equal(blastWave(blastTuning.front, iF, iT), 0); // nothing ahead of the rise
  assert.equal(blastWave(-blastTuning.tail, iF, iT), 0); // at rest after the tail
  // Weight, not jelly: one counter-lean, much smaller than the push, and no second swing.
  let minV = 0;
  let signChanges = 0;
  let prev = 1;
  for (let q = 0; q >= -blastTuning.tail; q -= 0.01) {
    const v = blastWave(q, iF, iT);
    minV = Math.min(minV, v);
    if (Math.abs(v) > 0.01 && Math.sign(v) !== Math.sign(prev)) signChanges++;
    if (Math.abs(v) > 0.01) prev = v;
  }
  assert.ok(minV < 0 && minV > -0.2, `counter-lean ${minV}`);
  assert.ok(signChanges <= 1, `wobbles ${signChanges}`);

  setRenderQuality(HIGH, false);
  blastRings.clear();
  blastRings.spawn(0, 0, 8, 1);
  blastRings.spawn(0.5, 0, 4, 0.5); // the same blast's second stamp joins it
  assert.equal(blastRings.live, 1);
  blastRings.advance(0.2);
  const r = blastRings.rings[0];
  assert.ok(r.z > 1 && r.z < 8, `radius ${r.z}`);
  // Plants at the front lean away from the centre.
  const out = { x: 0, z: 0 };
  const press = blastRings.pushAt(r.z, 0, out);
  assert.ok(press > 0.3 && out.x > 0 && Math.abs(out.z) < 1e-6);
  // The ring settles and frees its slot.
  for (let i = 0; i < 120; i++) blastRings.advance(1 / 60);
  assert.equal(blastRings.live, 0);
  assert.equal(blastRings.uniforms.uBlastCount.value, 0);
  // HIGH keeps several rings, LOW keeps two.
  for (let i = 0; i < 9; i++) blastRings.spawn(i * 10, 0, 6, 0.6);
  assert.equal(blastRings.live, Math.min(6, blastTuning.slots));
  blastRings.clear();
  setRenderQuality(LOW, false);
  for (let i = 0; i < 9; i++) blastRings.spawn(i * 10, 0, 6, 0.6);
  assert.equal(blastRings.live, blastTuning.lowSlots);
  // A weak blast never cuts a strong ring short.
  blastRings.clear();
  blastRings.spawn(0, 0, 6, 1);
  blastRings.spawn(20, 0, 6, 1);
  blastRings.spawn(40, 0, 6, 0.1);
  assert.equal(blastRings.rings[0].w, 1);
  assert.equal(blastRings.rings[1].w, 1);
  blastRings.clear();
  // Small marks and lava make no ring; frost a softer one.
  blastFromStamp('lava', 0, 0, 3);
  blastFromStamp('scorch', 0, 0, 0.4);
  assert.equal(blastRings.live, 0);
  setRenderQuality(HIGH, false);
  blastRings.advance(0);
  blastFromStamp('crater', 0, 0, 2);
  blastFromStamp('frost', 30, 0, 2);
  assert.equal(blastRings.live, 2);
  assert.ok(blastRings.rings[1].w < blastRings.rings[0].w);
  blastRings.clear();
}

// --- 2. Combat light pools -----------------------------------------------
{
  near(combatHeadroom(0, 1, 1.6, 0.35), 1);
  near(combatHeadroom(1, 1, 1.6, 0.35), 0.6);
  near(combatHeadroom(5, 1, 1.6, 0.35), 0.35);
  assert.equal(poolEnvelope(0, 0.1), 0);
  assert.equal(poolEnvelope(1, 0.1), 0);
  near(poolEnvelope(0.1, 0.1), 1);
  assert.ok(poolEnvelope(0.5, 0.1) < poolEnvelope(0.2, 0.1));

  let sum = 0;
  let n = 0;
  let maxR = 0;
  const pk = {
    add(_x: number, _y: number, _z: number, r: number, _cr: number, _cg: number, _cb: number, k: number) {
      sum += k;
      n++;
      maxR = Math.max(maxR, r);
    },
    addSmall(_x: number, _y: number, _z: number, r: number, _cr: number, _cg: number, _cb: number, k: number) {
      sum += k;
      n++;
      maxR = Math.max(maxR, r);
    },
  } as unknown as LightPicker;
  const offer = (night: number, reduce = false) => {
    sum = n = maxR = 0;
    combatLights.offer(pk, night, reduce);
    return sum;
  };
  setRenderQuality(HIGH, false);
  combatLights.clear();
  // A dense fight: every slot glowing, every kill sparking, lightning and missiles.
  for (let i = 0; i < 40; i++) combatLights.blast('crater', i * 3, 0, 3);
  combatLights.advance(0.2);
  combatLights.beginFrame();
  for (let i = 0; i < 10; i++) combatLights.spark(i, 1, 1);
  for (let i = 0; i < 20; i++) combatLights.bolt(i, 2, 1);
  for (let i = 0; i < 20; i++) combatLights.missile(i, 3);
  const day = offer(0);
  const night = offer(1);
  const T = combatLightTuning;
  assert.ok(day <= T.budgetDay + 1e-3, `day sum ${day}`);
  assert.ok(night <= T.budgetNight + 1e-3, `night sum ${night}`);
  assert.ok(night > day, 'combat lights are strongest at night');
  assert.ok(maxR <= 6 + 1e-6, `tight radii (${maxR} m)`);
  near(offer(0, true), day * T.reduce);
  near(offer(1, true), night * T.reduce);
  // REDUCE FLASHING dims short pools (checked below the budget, where it is not the cap that decides).
  combatLights.clear();
  combatLights.beginFrame();
  combatLights.spark(0, 0, 1);
  combatLights.bolt(5, 0, 1);
  combatLights.advance(0.05);
  assert.ok(offer(1, true) < offer(1), 'REDUCE FLASHING dims the pools');
  // LOW: explosion glows only.
  setRenderQuality(LOW, false);
  combatLights.missile(1, 0);
  assert.equal(offer(1), 0, 'LOW skips sparks, bolts and missiles');
  combatLights.blast('crater', 0, 0, 3);
  combatLights.advance(0.2);
  const lowGlow = offer(1);
  assert.ok(lowGlow > 0 && n === 1, 'LOW keeps the blast glow');
  near(offer(1, true), lowGlow * T.reduce);
  combatLights.clear();
  setRenderQuality(HIGH, false);
  combatLights.hit(0, 0, 8);
  combatLights.spark(0, 0, 8);
  combatLights.advance(0.05);
  assert.ok(offer(1) > 0 && maxR <= 6, 'boss pools stay local');
  combatLights.clear();
  // Small marks and lava do not glow; a blast glow fades out.
  combatLights.blast('lava', 0, 0, 3);
  combatLights.blast('scorch', 0, 0, 0.3);
  assert.equal(combatLights.live, 0);
  combatLights.blast('crater', 0, 0, 2);
  assert.equal(combatLights.live, 1);
  for (let i = 0; i < 600; i++) combatLights.advance(1 / 60);
  assert.equal(combatLights.live, 0);
}

// --- 3. Smouldering craters ------------------------------------------------
{
  const map = new ScarMap(128, 16);
  map.stamp('crater', 0, 0, 3, 1);
  const rimAt = 2.6; // q ~0.85 of the crater footprint
  let rim = 0;
  for (let x = 1.8; x <= 3.2; x += 0.1) rim = Math.max(rim, map.sample(x, 0, 1));
  assert.ok(rim > 0.6, `a fresh rim is hot (${rim})`);
  assert.ok(map.sample(rimAt, 0, 3) > 0, 'the rim lies on the crater');
  // It cools to char in about 8 s (heat fades at scarTuning.heatFade per second).
  for (let t = 0; t < 10; t += 1 / 30) map.fade(1 / 30);
  let cool = 0;
  for (let x = 1.8; x <= 3.2; x += 0.1) cool = Math.max(cool, map.sample(x, 0, 1));
  assert.ok(cool < 0.08, `cooled after 10 s (${cool})`);
  assert.ok(map.sample(0, 0, 3) > 0.5, 'the crater itself stays');
  assert.ok(1 / scarTuning.heatFade >= 6 && 1 / scarTuning.heatFade <= 11);
  // Check the shortest game stamps too, on both heat clocks.
  for (const magma of [true, false]) {
    map.clear();
    map.magma = magma;
    map.stamp('crater', 0, 0, 3, 0.68);
    const heat = () => {
      let peak = 0;
      for (let x = 2.1; x <= 2.8; x += 0.05) peak = Math.max(peak, map.sample(x, 0, 1));
      return peak;
    };
    for (let i = 0; i < 180; i++) map.fade(1 / 30);
    assert.ok(heat() > 0.06, 'rim still warm at six seconds');
    for (let i = 0; i < 120; i++) map.fade(1 / 30);
    assert.ok(heat() < 0.05, 'rim cool by ten seconds');
  }
}

// --- 4. The grooving diorama ----------------------------------------------
{
  // Strength: grows with the style rank, never past 6%, 70% weaker with reduced motion.
  assert.ok(beatStrength(0, false) < beatStrength(5, false));
  assert.ok(beatStrength(99, false) <= 0.06 + 1e-9);
  near(beatStrength(3, true), beatStrength(3, false) * 0.3);
  assert.equal(beatEnvelope(0, 120), 1); // a downbeat
  near(beatEnvelope(1, 120), beatTuning.offBeat);
  assert.ok(beatEnvelope(0.5, 120) < 0.2); // sharp attack, quick decay

  // Music silent: the steady clock keeps time (eight pulses in 4 s at 120 BPM).
  resetBeat();
  let peaks = 0;
  let last = 0;
  let rising = false;
  for (let i = 0; i < 240; i++) {
    feedBeat(1 / 60, 0, NaN, 120, 0, false);
    if (beatPulse.value > last + 0.05) rising = true;
    else if (rising && beatPulse.value < last) {
      peaks++;
      rising = false;
    }
    last = beatPulse.value;
    assert.ok(beatPulse.kick <= beatTuning.max + 1e-9);
  }
  assert.ok(peaks >= 7 && peaks <= 9, `fallback pulses ${peaks}`);
  // A live beat takes over at once and the pulse follows it.
  resetBeat();
  feedBeat(1 / 60, 0, NaN, 120, 2, false);
  feedBeat(1 / 60, 0.9, NaN, 120, 2, false);
  feedBeat(1 / 60, 0.9, NaN, 120, 2, false);
  assert.ok(beatPulse.value > 0.8, `live ${beatPulse.value}`);
  // Frozen worlds fall still.
  for (let i = 0; i < 60; i++) quietBeat(1 / 60);
  assert.equal(beatPulse.kick, 0);

  // Luminous props brighten on the beat; foliage flicks; stage change restores them.
  const root = new THREE.Group();
  const light = createRetroMaterial({ vertexColors: true, unlit: 0.96 });
  light.userData.v3 = { emissive: '#ffb94a', emissiveIntensity: 0.85 };
  light.userData.propKit = true;
  const leaf = createRetroMaterial({ vertexColors: true });
  leaf.userData.v3 = { wind: 0.11 };
  leaf.userData.propKit = true;
  const plain = createRetroMaterial({ color: '#888888' });
  plain.userData.v3 = { emissive: '#ffffff', emissiveIntensity: 1 }; // not a prop kit: left alone
  const geo = new THREE.BoxGeometry();
  root.add(new THREE.Mesh(geo, light), new THREE.Mesh(geo, leaf), new THREE.Mesh(geo, plain), new THREE.Mesh(geo, light));
  forgetBeatLights();
  scanBeatLights(root);
  assert.equal(beatLightCount(), 1);
  assert.equal(beatLeafCount(), 1);
  scanBeatLights(root); // no change: no rescan, no duplicates
  assert.equal(beatLightCount(), 1);
  resetBeat();
  pulseBeatLights(false);
  near(light.userData.v3.emissiveIntensity, 0.85);
  for (let i = 0; i < 3; i++) feedBeat(1 / 60, 1, NaN, 120, 5, false);
  pulseBeatLights(false);
  const lit = light.userData.v3.emissiveIntensity;
  assert.ok(lit > 0.9 && lit < 0.85 * 1.5, `beat glow ${lit}`);
  assert.ok(leaf.userData.v3.wind > 0.11);
  pulseBeatLights(true);
  assert.ok(light.userData.v3.emissiveIntensity < lit, 'REDUCE FLASHING softens the glow');
  near(plain.userData.v3.emissiveIntensity, 1);
  forgetBeatLights();
  near(light.userData.v3.emissiveIntensity, 0.85);
  near(leaf.userData.v3.wind, 0.11);
  assert.equal(light.userData.beatBase, undefined);
  // The uniform every grass blade reads lives in the shared globals.
  assert.ok(retroGlobals.uBeat.value instanceof THREE.Vector2);

  // Enemies march on the beat, but never while winding up or attacking.
  const def = Object.values(ENEMIES).find((d) => !d.boss && !d.miniboss && !d.hidden)!;
  const enemy = (state: string, uid: number) =>
    ({
      uid, def, scale: 1, facing: 0, speedMul: 1, flash: 0, state, frozen: 0, roarT: 0, hopY: 0, floorY: 0,
      action: '', phase: 1, radius: def.radius, x: 0, z: 0,
    }) as unknown as Enemy;
  const pose = (): EnemyPose => ({ y: 0, ox: 0, oz: 0, sx: 1, sy: 1, sz: 1, pitch: 0, roll: 0, yaw: 0 });
  const sy = (state: string, kick: boolean, uid: number) => {
    resetBeat();
    if (kick) for (let i = 0; i < 3; i++) feedBeat(1 / 60, 1, NaN, 120, 5, false);
    const a = new EnemyAnim();
    const o = pose();
    const e = enemy(state, uid);
    poseEnemy(e, a, 0, 0, 1 / 60, 1, o);
    // Pose a second time on the same frame clock so the gait phase matches.
    const b = new EnemyAnim();
    const o2 = pose();
    poseEnemy(e, b, 0, 0, 1 / 60, 1, o2);
    return o2.sy;
  };
  const still = sy('move', false, 7);
  const grooving = sy('move', true, 7);
  near(sy('recover', true, 12), sy('recover', false, 12));
  near(sy('spawning', true, 13), sy('spawning', false, 13));
  assert.ok(grooving > still * 1.02 && grooving <= still * (1 + beatTuning.max) + 1e-6, `march ${still} -> ${grooving}`);
  near(sy('windup', true, 9), sy('windup', false, 9));
  near(sy('attack', true, 11), sy('attack', false, 11));
  resetBeat();
}

// Hits pop a short light, a few per frame, and never cut a blast glow short.
{
  setRenderQuality(HIGH, false);
  combatLights.clear();
  combatLights.blast('crater', 0, 0, 2);
  combatLights.beginFrame();
  for (let i = 0; i < 40; i++) combatLights.hit(i, 0, 0.5);
  assert.equal(combatLights.live, 1 + combatLightTuning.hitsPerFrame);
  for (let i = 0; i < 20; i++) combatLights.advance(1 / 60);
  assert.equal(combatLights.live, 1, 'hits are gone in a blink, the glow stays');
  combatLights.clear();
  // Neon lamps throb with the beat and go back to their own level.
  const lamps = [{ k: 0.6 }, { k: 0.45 }];
  resetBeat();
  for (let i = 0; i < 3; i++) feedBeat(1 / 60, 1, NaN, 120, 5, false);
  pulseDecoLights(lamps, false);
  assert.ok(lamps[0].k > 0.6 && lamps[0].k <= 0.6 * 1.5 + 1e-6);
  restoreDecoLights();
  near(lamps[0].k, 0.6);
  near(lamps[1].k, 0.45);
  resetBeat();
}

// Exercise real merged materials, including the two groups outside arena.group.
{
  const scene = new THREE.Scene();
  const palette = new Palette();
  const mill = new THREE.Group();
  mill.add(landmark('meadow').group(palette, 0, 0, 1.1, -0.32));
  mergeStatic(mill);
  mill.position.set(9, 0, -4);
  const count = mill.children.length;
  assert.ok(rigMill([mill], palette.body) > 0, 'rotor found on merged mill');
  assert.equal(mill.children.length, count);
  assert.ok(palette.body.vertexShader.includes('cross(uMillAxis'));
  const king = buildDressing('king', 0, 0, () => false)!;
  scene.add(king.floor, king.props);
  followDressing(scene, undefined, true);
  assert.ok(beatLightCount() > 0, 'royal gems pulse');
  const colors: THREE.Color[] = [];
  king.floor.traverse(o => {
    if (o instanceof THREE.Mesh && o.material.uniforms?.uColor) colors.push(o.material.uniforms.uColor.value);
  });
  const before = colors.map(c => c.clone());
  for (let i = 0; i < 3; i++) feedBeat(1 / 60, 1, NaN, 120, 5, false);
  pulseBeatLights(false);
  assert.ok(colors.some((c, i) => c.r > before[i].r), 'boss inlays pulse');
  scene.remove(king.floor, king.props);
  followDressing(scene, king.props, false);
  assert.equal(beatLightCount(), 0);
  assert.ok(colors.every((c, i) => c.equals(before[i])));
  resetBeat();
}

console.log('v3r6-world ok');

import './jsdomEnv';
import * as THREE from 'three';
import { ok } from './check';
import { ACCESSORIES } from '../src/data/customise';
import { decodeFx, FxEncoder } from '../src/net/fxCodec';
import { MAX_ENEMY_HIT_CUES } from '../src/game/systems/netHost';
import { eightpSnapTick } from '../src/game/systems/eightp';
import { HEROES } from '../src/data/heroes';
import { ENEMIES } from '../src/data/enemies';
import { SKINS } from '../src/data/skins';
import { allBiomeKeys } from '../src/data/biomes';
import { biomeSkinKey } from '../src/render/biomeSkins';
import {
  EXPRESSIONS,
  FACE_SIZE,
  HERO_FACE_STYLES,
  animateHero,
  applySkin,
  createHero,
  faceTexture,
  heroFaceStyle,
  newPose,
  renderFaceSheetCanvas,
  setExpression,
  setHeroModel,
} from '../src/game/heroModel';
import { heroPaintMaps } from '../src/game/heroModelTextures';
import { attachHeroGear, detachHeroGear } from '../src/game/heroMechs';
import { dressHero } from '../src/game/heroLooks';
import { Enemy, enemyGeometry } from '../src/game/enemies';
import { REFRESHED_ENEMY_MODELS, enemyPaintTexture } from '../src/game/enemyModels';
import { EnemyAnim, poseEnemy, type EnemyPose } from '../src/game/enemyAnim';
import {
  enemySlopeTilt,
  enemyWeightOf,
  evalEnemyFlinch,
  heroHitStrength,
  heroWeightOf,
  newFootGroundSample,
  newHeroProcState,
  newLegIKOut,
  procAnimTuning,
  sampleFootHeights,
  smoothFootSample,
  solveLegIK,
  stepAccelLean,
  stepFlinchHead,
  stepRecoilKick,
  triggerHeroFlinch,
} from '../src/game/procAnim';
import { plainRigMaterial } from '../src/render/retroMaterial';
import { MAX_RIG_PARTS, RigOverlay } from '../src/render/rigOverlay';
import { HeightField } from '../src/world/height';
import { Input } from '../src/core/input';
import { Game, cheats } from '../src/game/game';
import { save } from '../src/game/save';
import { settings } from '../src/game/settings';

THREE.ColorManagement.enabled = false;

// ------------------------------------------------------------------ 0. Determinism: cold visual/model/face construction never touches global Math.random
{
  const descriptor = Object.getOwnPropertyDescriptor(Math, 'random')!;
  const origRandom = Math.random;
  let rngCalls = 0;
  Object.defineProperty(Math, 'random', {
    writable: false,
    value: () => {
      rngCalls++;
      return origRandom();
    },
  });
  try {
    heroPaintMaps();
    enemyPaintTexture();
    for (const style of HERO_FACE_STYLES) {
      for (const expr of EXPRESSIONS) faceTexture(expr, '#2a9d4b', style);
    }
    faceTexture('normal', '#13579b', 'sly');
    renderFaceSheetCanvas('#2468ac', 'sharp');
    for (const hero of HEROES) {
      const rig = createHero(SKINS[0].armor, SKINS[0]);
      setHeroModel(rig, hero.id);
      const gear = attachHeroGear(rig, hero.mech);
      for (const index of ACCESSORIES.keys()) dressHero(rig, `---${index}0`, true);
      detachHeroGear(rig, gear);
    }
    for (const def of Object.values(ENEMIES)) {
      enemyGeometry(def, 'meadow');
      enemyGeometry(def, 'neon');
    }
  } finally {
    Object.defineProperty(Math, 'random', descriptor);
  }
  ok(rngCalls === 0, `hero, gear, accessory, enemy and face texture construction leaves Math.random untouched (${rngCalls} calls)`);
}

function rigStats(root: THREE.Object3D): { tris: number; verts: number; meshes: number; minY: number } {
  root.updateMatrixWorld(true);
  let tris = 0;
  let verts = 0;
  let meshes = 0;
  let minY = Infinity;
  const v = new THREE.Vector3();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.rigOverlay) return;
    meshes++;
    const g = m.geometry;
    const p = g.attributes.position;
    verts += p.count;
    tris += (g.index ? g.index.count : p.count) / 3;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      if (v.y < minY) minY = v.y;
    }
  });
  return { tris: Math.round(tris), verts, meshes, minY };
}

// ------------------------------------------------------------------ 1. Hero triangle budget, sole grounding & articulated IK joints
const HERO_MIN_TRIS = 400;
const HERO_MAX_TRIS = 1000;

for (const hero of HEROES) {
  const rig = createHero(SKINS[0].armor, SKINS[0]);
  ok(rig.kneeL.parent === rig.legL && rig.kneeR.parent === rig.legR, `${hero.id}: articulated knee pivots wired`);
  setHeroModel(rig, hero.id);
  const base = rigStats(rig.root);
  ok(
    base.tris >= HERO_MIN_TRIS && base.tris <= HERO_MAX_TRIS,
    `${hero.id}: standalone triangle count ${base.tris} within ${HERO_MIN_TRIS}-${HERO_MAX_TRIS}`,
  );
  ok(Math.abs(base.minY) < 0.025, `${hero.id}: boot soles rest flush at y=0 (${base.minY.toFixed(3)})`);
  ok(rig.faceStyle === heroFaceStyle(hero.id), `${hero.id}: face personality style applied (${rig.faceStyle})`);

  const gear = attachHeroGear(rig, hero.mech);
  const full = rigStats(rig.root);
  ok(
    full.tris >= HERO_MIN_TRIS && full.tris <= HERO_MAX_TRIS,
    `${hero.id}: geared triangle count ${full.tris} within ${HERO_MIN_TRIS}-${HERO_MAX_TRIS}`,
  );

  dressHero(rig, '---30', true);
  const dressed = rigStats(rig.root);
  ok(dressed.meshes <= MAX_RIG_PARTS, `${hero.id}: ${dressed.meshes}/${MAX_RIG_PARTS} meshes with gear + wardrobe`);
  applySkin(rig, '#e8364f', SKINS[2]);
  ok(rig.mats.armor.uniforms.uColor.value.getHexString() === 'e8364f', `${hero.id}: skin recolour works with paint map`);
  detachHeroGear(rig, gear);
}

// ------------------------------------------------------------------ 2. Hand-painted textures & LOW plate batching compatibility
{
  const maps = heroPaintMaps();
  ok(maps === heroPaintMaps(), 'heroPaintMaps returns cached textures');
  for (const [name, tex] of Object.entries(maps)) {
    const img = tex.image as HTMLCanvasElement;
    ok(img.width === 32 && img.height === 32, `hero map ${name}: 32x32`);
    ok(tex.magFilter === THREE.NearestFilter && tex.minFilter === THREE.NearestFilter, `hero map ${name}: nearest filter`);
    ok(tex.generateMipmaps === false && tex.colorSpace === THREE.NoColorSpace, `hero map ${name}: no mipmaps, linear data`);
  }
  const rig = createHero();
  ok(plainRigMaterial(rig.mats.armor), 'painted opaque hero armour stays eligible for LOW batchPlates()');
  ok(!plainRigMaterial(rig.mats.face), 'alpha-tested face decal stays excluded from batchPlates()');
  const overlay = new RigOverlay(rig.root);
  overlay.batchPlates();
  const batches = rig.root.children.filter((c) => c.name === 'heroPlates') as THREE.Mesh[];
  ok(batches.length >= 3, `LOW batchPlates still collapses painted hero plates (${batches.length} batches)`);
  ok(batches.every((b) => !!b.geometry.getAttribute('uv')), 'batched painted hero plates preserve UV coordinates');
  overlay.restorePlates();
  overlay.dispose();

  const emap = enemyPaintTexture();
  ok(emap === enemyPaintTexture(), 'enemyPaintTexture returns cached texture');
  const eimg = emap.image as HTMLCanvasElement;
  ok(eimg.width === 32 && eimg.height === 32 && emap.magFilter === THREE.NearestFilter && !emap.generateMipmaps, 'enemy paint map is 32x32 nearest with no mipmaps');
}

// ------------------------------------------------------------------ 3. Expressive painted faces (64x64)
{
  for (const style of HERO_FACE_STYLES) {
    for (const expr of EXPRESSIONS) {
      const t1 = faceTexture(expr, '#2a9d4b', style);
      const t2 = faceTexture(expr, '#2a9d4b', style);
      const img = t1.image as HTMLCanvasElement;
      ok(t1 === t2 && img.width === FACE_SIZE && img.height === FACE_SIZE, `face ${style}/${expr}: cached ${FACE_SIZE}x${FACE_SIZE}`);
      ok(t1.magFilter === THREE.NearestFilter && t1.minFilter === THREE.NearestFilter && !t1.generateMipmaps, `face ${style}/${expr}: crisp nearest`);
    }
  }
  ok(faceTexture('normal', '#2a9d4b', 'bright') !== faceTexture('normal', '#2a9d4b', 'fierce'), 'distinct hero face styles cache separately');
  const sheet = renderFaceSheetCanvas('#2a9d4b', 'bright');
  ok(sheet.width === FACE_SIZE * EXPRESSIONS.length && sheet.height === FACE_SIZE, 'face sheet strip matches 6x64px');
  const rig = createHero();
  setExpression(rig, 'focus');
  ok(rig.expression === 'focus', 'setExpression updates hero rig');
}

// ------------------------------------------------------------------ 4. Refreshed 12 core common enemies + variants + bee
{
  ok(REFRESHED_ENEMY_MODELS.length >= 13, `12 core common models + bee refreshed (${REFRESHED_ENEMY_MODELS.length})`);
  const coreIds = ['swarmer', 'bopper', 'shooter', 'exploder', 'charger', 'splitter', 'leaper', 'shielder', 'burrower', 'mortar', 'medic', 'spawner', 'bee'];
  for (const id of coreIds) {
    const def = ENEMIES[id];
    const geo = enemyGeometry(def, 'meadow');
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color');
    const uv = geo.getAttribute('uv');
    const tris = geo.index ? geo.index.count / 3 : pos.count / 3;
    ok(geo.index !== null && geo.groups.length === 0, `${id}: single indexed instanced batch`);
    ok(pos.count < 800 && tris >= 150 && tris <= 650, `${id}: compact geometry (${tris} tris, ${pos.count} verts)`);
    ok(!!uv && uv.count === pos.count, `${id}: valid UVs for hand-painted enamel glaze`);
    let nightEyeVerts = 0;
    for (let i = 0; i < col.count; i++) {
      if (col.getX(i) + col.getY(i) + col.getZ(i) >= 2.9) nightEyeVerts++;
    }
    ok(nightEyeVerts > 0, `${id}: preserves pure-white night-glow eye mask (${nightEyeVerts} verts)`);
    ok(pos.array.every(Number.isFinite), `${id}: all vertices finite`);
  }
  // Sub-variants earn distinct silhouettes instead of sharing identical silhouettes.
  const sig = (id: string) => {
    const g = enemyGeometry(ENEMIES[id], 'meadow');
    return `${g.index!.count}:${g.getAttribute('position').count}`;
  };
  ok(sig('zippy') !== sig('bopper') && sig('chonk') !== sig('bopper'), 'zippy and chonk diverge structurally from bopper');
  ok(sig('sniper') !== sig('shooter') && sig('spinner') !== sig('shooter') && sig('burster') !== sig('shooter'), 'sniper, spinner and burster diverge structurally from shooter');
  ok(sig('bombcourier') !== sig('exploder'), 'bombcourier diverges structurally from exploder');
  ok(sig('bastion') !== sig('shielder'), 'bastion diverges structurally from shielder');

  // Verify vertex-count safety margin across every biome skin for bopper.
  for (const bk of allBiomeKeys()) {
    const g = enemyGeometry(ENEMIES.bopper, biomeSkinKey(bk));
    ok(g.getAttribute('position').count < 700, `bopper (${bk}): generous vertex margin (${g.getAttribute('position').count})`);
  }
}

// ------------------------------------------------------------------ 5. Procedural animation: IK feet, lean, recoil, directional weighted flinch
{
  const ikFlat = newLegIKOut();
  const ikStep = newLegIKOut();
  const ikClamp = newLegIKOut();
  const ikFar = newLegIKOut();
  solveLegIK(0, 0, procAnimTuning.hipY, procAnimTuning.thighLen, procAnimTuning.shinLen, ikFlat);
  solveLegIK(0.08, 0, procAnimTuning.hipY - 0.18, procAnimTuning.thighLen, procAnimTuning.shinLen, ikStep);
  solveLegIK(0, 0, 0.05, procAnimTuning.thighLen, procAnimTuning.shinLen, ikClamp);
  solveLegIK(2.5, 0, 2.5, procAnimTuning.thighLen, procAnimTuning.shinLen, ikFar);
  ok(ikStep.kneeX > ikFlat.kneeX && ikStep.kneeX > 0.4, `uphill step folds the knee anatomically (${ikStep.kneeX.toFixed(2)} > ${ikFlat.kneeX.toFixed(2)})`);
  ok(ikClamp.hipLift > 0, 'extreme compression gently tucks the hip pivot');
  ok(Number.isFinite(ikFar.hipX) && Number.isFinite(ikFar.kneeX), 'out-of-reach targets stay finite without NaN');

  // Real HeightField ramp climbing along +X (u in [-5, -1] rises from 0 to DECK = 2.4 m).
  const field = new HeightField([{ x: 0, z: 0, cross: false, bridge: true }], 40);
  const sample = newFootGroundSample();
  const rampX = -3;
  const rampY = field.floor(rampX, 0, false);
  // Facing +X (yaw = PI/2): right foot forward (+0.26), left foot back (-0.26).
  sampleFootHeights(field, rampX, 0, rampY, Math.PI / 2, 1, -0.26, 0.26, sample);
  ok(sample.rightDy > 0.05 && sample.leftDy < -0.05, `ramp separates uphill/downhill boot heights (R=${sample.rightDy.toFixed(2)}, L=${sample.leftDy.toFixed(2)})`);
  ok(sample.pelvisDrop < 0, `ramp drops pelvis to keep downhill boot planted (${sample.pelvisDrop.toFixed(2)})`);
  ok(sample.slopePitch > 0.3, `ramp pitch measures uphill incline (${sample.slopePitch.toFixed(2)} rad)`);

  // Sheer ledge off the far deck edge (u = 5 drops 2.4 m) must remain tightly clamped.
  const ledge = newFootGroundSample();
  sampleFootHeights(field, 4.9, 0, field.floor(4.9, 0, true), Math.PI / 2, 1, -0.2, 0.28, ledge);
  ok(Math.abs(ledge.rightDy) <= procAnimTuning.maxStepOffset, `bridge drop clamps hanging boot (${ledge.rightDy.toFixed(2)})`);

  // Inertial acceleration lean scales inversely with hero weight.
  const light = newHeroProcState();
  const heavy = newHeroProcState();
  for (let i = 0; i < 6; i++) {
    stepAccelLean(light, 0, 0.025 * (i + 1), 0, heroWeightOf('dash'), 1 / 60);
    stepAccelLean(heavy, 0, 0.025 * (i + 1), 0, heroWeightOf('furnace'), 1 / 60);
  }
  ok(light.accLeanF > heavy.accLeanF && heavy.accLeanF > 0, 'accelerating forward pitches forward; lighter hero leans sharper');

  // Weight-scaled recoil slide and directional flinch on full HeroRig.
  const rLight = createHero(); setHeroModel(rLight, 'dash');
  const rHeavy = createHero(); setHeroModel(rHeavy, 'furnace');
  const pL = newPose(); const pH = newPose();
  pL.dt = pH.dt = 1 / 60;
  pL.recoil = pH.recoil = 1;
  animateHero(rLight, pL); animateHero(rHeavy, pH);
  ok(rLight.armR.position.z < -0.02 && rLight.armR.position.z < rHeavy.armR.position.z, 'firing pulls buster back inversely with weight');

  const kState = newHeroProcState();
  const kPeak = stepRecoilKick(kState, 1, 1, 1 / 60);
  const kAfter = stepRecoilKick(kState, 0, 1, 0.2);
  ok(kPeak > kAfter && kAfter >= 0, 'recoil kick decays cleanly once firing stops');

  pL.recoil = pH.recoil = 0;
  pL.hurtFlash = pH.hurtFlash = 0.15;
  pL.hitX = pH.hitX = 1; pL.hitZ = pH.hitZ = 0; // pushed toward local +X
  animateHero(rLight, pL); animateHero(rHeavy, pH);
  ok(Math.abs(rLight.body.rotation.z) > Math.abs(rHeavy.body.rotation.z), 'light hero flinches harder than heavy hero');
  const fState = newHeroProcState();
  triggerHeroFlinch(fState, 1.2, 0.8);
  const h1 = stepFlinchHead(fState, 1, 1 / 60);
  const h2 = stepFlinchHead(fState, 1, 1 / 60);
  ok(h2 > h1, 'delayed head whip trails behind torso impact impulse');

  // Verify hero leg IK runs live inside animateHero on the ramp.
  const rRamp = createHero();
  const pR = newPose();
  pR.dt = 1 / 60; pR.x = rampX; pR.z = 0; pR.floorY = rampY; pR.facing = Math.PI / 2; pR.heights = field;
  pR.vx = 0.5;
  for (let i = 0; i < 20; i++) animateHero(rRamp, pR);
  ok(rRamp.kneeL.rotation.x > 0 || rRamp.kneeR.rotation.x > 0, 'animateHero bends knees via 2-bone IK on ramp');
  ok(rRamp.body.position.y < 0.1, 'animateHero shifts pelvis vertically for sloped grounding');

  // Enemy weight, ramp slope tilt and directional knockback flinch.
  const wSwarm = enemyWeightOf(ENEMIES.swarmer, 1);
  const wChonk = enemyWeightOf(ENEMIES.chonk, 1);
  const wBoss = enemyWeightOf(ENEMIES.king, 1);
  ok(wSwarm < wChonk && wChonk < wBoss, `enemy weights increase with mass (${wSwarm.toFixed(2)} < ${wChonk.toFixed(2)} < ${wBoss.toFixed(2)})`);

  const tiltGround = { pitch: 0, roll: 0 };
  const tiltFly = { pitch: 0, roll: 0 };
  enemySlopeTilt(field, rampX, 0, rampY, Math.PI / 2, 0.55, false, tiltGround);
  enemySlopeTilt(field, rampX, 0, rampY, Math.PI / 2, 0.36, true, tiltFly);
  ok(tiltGround.pitch < -0.3 && tiltFly.pitch === 0, 'grounded enemies tilt up ramps while flyers stay level');

  const fSwarm = { pitch: 0, roll: 0, squash: 0, ox: 0, oz: 0 };
  const fBoss = { pitch: 0, roll: 0, squash: 0, ox: 0, oz: 0 };
  evalEnemyFlinch(1, 0, 1, wSwarm, 1, 0, 0, fSwarm);
  evalEnemyFlinch(1, 0, 1, wBoss, 1, 0, 0, fBoss);
  ok(Math.abs(fSwarm.roll) > Math.abs(fBoss.roll), 'enemy flinch scales inversely with weight');

  const fPos = { pitch: 0, roll: 0, squash: 0, ox: 0, oz: 0 };
  const fNeg = { pitch: 0, roll: 0, squash: 0, ox: 0, oz: 0 };
  evalEnemyFlinch(1, 1, 0, 1, 1, 0, 0, fPos);
  evalEnemyFlinch(1, -1, 0, 1, 1, 0, 0, fNeg);
  ok(fPos.pitch > 0 && fNeg.pitch < 0, 'enemy flinch flips pitch according to hit direction');

  // Full poseEnemy integration with directional knockback and ramp heightfield.
  const e = new Enemy(ENEMIES.bopper);
  e.reset(rampX, 0, { instant: true });
  e.state = 'move';
  e.floorY = rampY;
  e.facing = Math.PI / 2;
  e.flash = 0.12;
  const ea = new EnemyAnim();
  ea.cueUid = e.uid;
  ea.cueAngle = 0; // world +Z
  const ep: EnemyPose = { y: 0, ox: 0, oz: 0, sx: 1, sy: 1, sz: 1, pitch: 0, roll: 0, yaw: 0 };
  poseEnemy(e, ea, rampX, 0, 1 / 60, 0.1, ep, field);
  ok(Number.isFinite(ep.pitch) && Number.isFinite(ep.roll) && Math.abs(ep.roll) > 0.05, 'poseEnemy writes finite directional flinch and ramp tilt');
}

// ------------------------------------------------------------------ 6. Face decal strictly outside skin dome & unoccluded (front + 3/4)
{
  const rc = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();
  // Map 64x64 face pixel coordinates (u = px/64, v = 1 - py/64) onto the assembled head rig.
  const features: readonly [string, number, number][] = [
    ['left-brow', 19, 13],
    ['right-brow', 44, 13],
    ['left-eye', 19, 29],
    ['right-eye', 44, 29],
    ['nose', 32, 39],
    ['mouth-left', 26, 45],
    ['mouth-center', 32, 46],
    ['mouth-right', 38, 45],
    ['happy-chin', 32, 50],
  ];
  const viewDirs = [
    new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(-0.38, -0.06, -0.92).normalize(),
    new THREE.Vector3(0.38, -0.06, -0.92).normalize(),
  ];
  for (const hero of HEROES) {
    const rig = createHero(SKINS[0].armor, SKINS[0]);
    setHeroModel(rig, hero.id);
    rig.root.updateMatrixWorld(true);
    const headMeshes: THREE.Mesh[] = [];
    let faceMesh: THREE.Mesh | null = null;
    rig.head.traverse((o) => {
      if (o instanceof THREE.Mesh && !o.userData.rigOverlay) {
        headMeshes.push(o);
        if (o.material === rig.mats.face) faceMesh = o;
      }
    });
    ok(faceMesh !== null, `${hero.id}: face decal mesh mounted`);
    const otherMeshes = headMeshes.filter((m) => m !== faceMesh);
    for (const [label, px, py] of features) {
      // Ace's deliberate side monocle covers the far viewer-left eye/brow edge on oblique views.
      if (hero.id === 'ace' && (label === 'left-eye' || label === 'left-brow')) continue;
      const u = px / FACE_SIZE;
      const v = 1 - py / FACE_SIZE;
      const phi = (u - 0.5) * (Math.PI / 2);
      const localY = -0.205 + v * (0.145 - -0.205);
      const target = new THREE.Vector3(Math.sin(phi) * 0.36, localY, Math.cos(phi) * 0.36).applyMatrix4(rig.head.matrixWorld);
      for (let vi = 0; vi < viewDirs.length; vi++) {
        dir.copy(viewDirs[vi]);
        origin.copy(target).addScaledVector(dir, -1.5);
        rc.set(origin, dir);
        const fHit = rc.intersectObject(faceMesh!, false)[0];
        const bHit = rc.intersectObjects(otherMeshes, false)[0];
        ok(!!fHit && !!bHit, `${hero.id} ${label} view ${vi}: ray hits face decal and head`);
        const clearance = bHit.distance - fHit.distance;
        ok(
          clearance >= 0.005 && clearance <= 0.03,
          `${hero.id} ${label} view ${vi}: face sits cleanly outside head (${(clearance * 100).toFixed(2)} cm)`,
        );
      }
    }
  }
}

// ------------------------------------------------------------------ 7. Foot IK world-space sole contact through a full sideways ramp stride
{
  function soleBottomCenter(knee: THREE.Group, out: THREE.Vector3): THREE.Vector3 {
    let minY = Infinity;
    const p = new THREE.Vector3();
    knee.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const pos = o.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(o.matrix);
        if (p.y < minY) minY = p.y;
      }
    });
    out.set(0, 0, 0);
    let n = 0;
    knee.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const pos = o.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(o.matrix);
        if (p.y <= minY + 1e-3) {
          out.add(p);
          n++;
        }
      }
    });
    return out.divideScalar(Math.max(1, n)).applyMatrix4(knee.matrixWorld);
  }

  for (const [label, heroId, bw, bh, facing] of [
    ['rookie-cardinal', 'rookie', 1, 1, 0],
    ['rookie-angled', 'rookie', 1, 1, Math.PI / 3],
    ['bulwark-wide', 'bulwark', 1.18, 1.02, -Math.PI / 4],
  ] as const) {
    const cs = Math.cos(facing);
    const sn = Math.sin(facing);
    // Pure sideways 0.6 rise/run ramp relative to the hero's facing direction.
    const ramp = { floor: (x: number, z: number) => 0.6 * (x * cs - z * sn) };
    const rig = createHero();
    setHeroModel(rig, heroId);
    const pose = newPose();
    pose.dt = 1 / 60;
    pose.facing = facing;
    pose.bw = bw;
    pose.bh = bh;
    // Strafe purely sideways along local +X = (cs, -sn).
    pose.vx = cs;
    pose.vz = -sn;
    pose.heights = ramp;
    const ankle = new THREE.Vector3();
    const sole = new THREE.Vector3();
    let maxAnkleErr = 0;
    let maxSoleErr = 0;
    for (let step = 0; step < 90; step++) {
      pose.x += pose.vx * 0.08;
      pose.z += pose.vz * 0.08;
      pose.floorY = ramp.floor(pose.x, pose.z);
      animateHero(rig, pose);
      if (step < 15) continue; // skip initial sprint ramp-up
      rig.root.position.set(pose.x, pose.floorY, pose.z);
      rig.root.rotation.y = facing;
      rig.root.updateMatrixWorld(true);
      const cosP = Math.cos(rig.anim.phase);
      const planted = cosP >= 0 ? rig.kneeL : rig.kneeR;
      ankle.set(0, -procAnimTuning.shinLen, 0).applyMatrix4(planted.matrixWorld);
      soleBottomCenter(planted, sole);
      maxAnkleErr = Math.max(maxAnkleErr, Math.abs(ankle.y - ramp.floor(ankle.x, ankle.z)));
      maxSoleErr = Math.max(maxSoleErr, Math.abs(sole.y - ramp.floor(sole.x, sole.z)));
    }
    ok(maxAnkleErr <= 0.03, `sideways ramp IK (${label}): ankle sole contact <= 3 cm (max ${(maxAnkleErr * 100).toFixed(2)} cm)`);
    ok(maxSoleErr <= 0.03, `sideways ramp IK (${label}): boot sole centroid contact <= 3 cm (max ${(maxSoleErr * 100).toFixed(2)} cm)`);
  }
}

// ------------------------------------------------------------------ 8. Enemy flinch displacement rotated back to world space across 4 headings
{
  const headings = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  for (const [dirLabel, kx, kz] of [
    ['+Z', 0, 10],
    ['+X', 10, 0],
  ] as const) {
    const offsets: [number, number][] = [];
    for (const h of headings) {
      const e = new Enemy(ENEMIES.bopper);
      e.reset(0, 0, { instant: true });
      e.state = 'move';
      e.facing = h;
      e.flash = 0.07;
      const ea = new EnemyAnim();
      ea.cueUid = e.uid;
      ea.cueAngle = Math.round(Math.atan2(kx, kz) * 1000);
      const ep: EnemyPose = { y: 0, ox: 0, oz: 0, sx: 1, sy: 1, sz: 1, pitch: 0, roll: 0, yaw: 0 };
      poseEnemy(e, ea, 0, 0, 1 / 60, 0.25, ep);
      offsets.push([ep.ox, ep.oz]);
      const dot = ep.ox * (kx / 10) + ep.oz * (kz / 10);
      const cross = Math.abs(ep.ox * (kz / 10) - ep.oz * (kx / 10));
      ok(dot > 0.02 && cross < 3e-5, `enemy flinch ${dirLabel} at heading ${h.toFixed(2)}: world offset (${ep.ox.toFixed(4)}, ${ep.oz.toFixed(4)})`);
    }
    for (let i = 1; i < offsets.length; i++) {
      ok(
        Math.abs(offsets[i][0] - offsets[0][0]) < 1e-6 && Math.abs(offsets[i][1] - offsets[0][1]) < 1e-6,
        `enemy flinch ${dirLabel}: world displacement invariant across heading index ${i}`,
      );
    }
  }
}

// ------------------------------------------------------------------ 9. dt === 0 holds procedural animation helpers, hero pose and enemy pose completely still
{
  const st = newHeroProcState();
  stepAccelLean(st, 1, 0, 0, 1, 1 / 60);
  const kMid = stepRecoilKick(st, 1, 1, 1 / 60);
  triggerHeroFlinch(st, 1.2, 1);
  const hMid = stepFlinchHead(st, 1, 1 / 60);
  const sRamp = newFootGroundSample();
  sRamp.leftDy = 0.2; sRamp.rightDy = -0.2; sRamp.pelvisDrop = -0.25; sRamp.slopePitch = 0.3;
  smoothFootSample(st, sRamp, true, 1 / 60);
  const snapSt = { ...st };
  stepAccelLean(st, -2, 3, 1, 1, 0);
  ok(stepRecoilKick(st, 0, 1, 0) === kMid, 'stepRecoilKick holds still at dt === 0');
  ok(stepFlinchHead(st, 0, 0) === hMid, 'stepFlinchHead holds still at dt === 0');
  smoothFootSample(st, newFootGroundSample(), false, 0);
  ok(JSON.stringify(st) === JSON.stringify(snapSt), 'HeroProcState holds bit-identical at dt === 0');

  const field = { floor: (x: number) => 0.4 * x };
  const rig = createHero();
  const pose = newPose();
  pose.dt = 1 / 60;
  pose.vx = 0.8;
  pose.recoil = 1;
  pose.hurtFlash = 0.15;
  pose.hitX = 1;
  pose.heights = field;
  for (let i = 0; i < 4; i++) animateHero(rig, pose);
  const readRig = () =>
    [rig.body, rig.legL, rig.legR, rig.kneeL, rig.kneeR, rig.armL, rig.armR, rig.head].flatMap((j) => [
      j.position.x, j.position.y, j.position.z, j.rotation.x, j.rotation.y, j.rotation.z,
    ]);
  const beforeHero = readRig();
  pose.dt = 0;
  pose.recoil = 0;
  pose.hurtFlash = 0;
  pose.dead = true;
  pose.x = 5;
  pose.vx = -1;
  animateHero(rig, pose);
  animateHero(rig, pose);
  const afterHero = readRig();
  ok(beforeHero.every((v, i) => v === afterHero[i]), 'animateHero holds every joint still when dt === 0');

  pose.dt = 1 / 60;
  animateHero(rig, pose);
  const falling = readRig();
  ok(rig.anim.deathT > 0 && falling.some((v, i) => v !== beforeHero[i]), 'death starts on the next advancing frame');
  pose.dt = 0;
  pose.dead = false;
  animateHero(rig, pose);
  ok(readRig().every((v, i) => v === falling[i]), 'leaving death also waits for an advancing frame');

  const e = new Enemy(ENEMIES.bopper);
  e.reset(2, 0, { instant: true });
  e.state = 'move';
  e.floorY = 0.8;
  e.facing = 0.7;
  e.flash = 0.07;
  e.kx = 0;
  e.kz = 8;
  const ea = new EnemyAnim();
  const ep: EnemyPose = { y: 0, ox: 0, oz: 0, sx: 1, sy: 1, sz: 1, pitch: 0, roll: 0, yaw: 0 };
  poseEnemy(e, ea, 2, 0, 1 / 60, 0.3, ep, field);
  const beforeEnemy = { ...ep };
  e.floorY = 2.0;
  e.flash = 0;
  poseEnemy(e, ea, 2, 0, 0, 0.9, ep, field);
  ok(JSON.stringify(ep) === JSON.stringify(beforeEnemy), 'poseEnemy holds completely still when dt === 0');

  const spawner = new Enemy(ENEMIES.spawner);
  spawner.reset(0, 0, { instant: true });
  for (const state of ['move', 'windup', 'recover'] as const) {
    spawner.state = state;
    poseEnemy(spawner, spawner.anim, 0, 0, 1 / 60, 0.3, ep);
    const before = { ...ep };
    poseEnemy(spawner, spawner.anim, 0, 0, 0, 0.9, ep);
    ok(JSON.stringify(ep) === JSON.stringify(before), `spawner ${state} holds yaw and motion at zero dt`);
    poseEnemy(spawner, spawner.anim, 0, 0, 1 / 60, 1, ep);
    ok(ep.yaw !== before.yaw, `spawner ${state} resumes yaw with positive dt`);
  }

}

// ------------------------------------------------------------------ 10. Co-op parity: sideways hero and enemy hit reactions match on host and guest
{
  save.training.offered = true;
  settings.autoFire = false;
  cheats.god = false;
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const host = new Game(new Input(canvas), 16 / 9, document.getElementById('hud')!, document.getElementById('reticle')!);
  const client = new Game(new Input(canvas), 16 / 9, document.createElement('div'), document.createElement('div'));
  const toClient: any[] = [];
  const toHost: any[] = [];
  (host as any).host = {
    code: 'G6TST',
    clientIds: ['peerB'],
    send: (_id: string, m: any) => toClient.push(m),
    broadcast: (m: any) => toClient.push(m),
    close() {},
    kick() {},
  };
  (host as any).role = 'host';
  (client as any).role = 'client';
  (client as any).client = { send: (m: any) => toHost.push(m), close() {} };
  host.lobbyKind = 'coop';
  host.setHeroes([host.hero, host.makeHero(1, 'Guest', [], 'peerB')]);
  const flush = () => {
    while (toClient.length) client.onClientMessage(structuredClone(toClient.shift()));
    while (toHost.length) host.onHostMessage('peerB', structuredClone(toHost.shift()));
  };
  flush();
  host.startRun({ seed: 7, difficulty: 'normal' });
  // Step enough frames for initial snapshot broadcast to enable host.vfx.recording.
  for (let i = 0; i < 6; i++) {
    host.update(1 / 60);
    flush();
    client.update(1 / 60);
  }
  const hostGuest = host.heroes[1].player;
  const clientSelf = client.heroes[1].player;
  hostGuest.invuln = clientSelf.invuln = 0;
  hostGuest.aim.x = 0;
  hostGuest.aim.z = 1;
  clientSelf.aim.x = 0;
  clientSelf.aim.z = 1;
  hostGuest.facing = clientSelf.facing = 0;
  // Sideways graze hit pushing guest toward +X (source sits to the guest's left at x - 2).
  host.hurtHero(host.heroes[1], 8, hostGuest.x - 2, hostGuest.z, null, 'test');
  flush();
  hostGuest.render(1, 1 / 60);
  clientSelf.render(1, 1 / 60);
  const expectedLight = heroHitStrength(8, hostGuest.maxHp);
  ok(
    Math.abs(hostGuest.rig.anim.proc.flinchStrength - clientSelf.rig.anim.proc.flinchStrength) < 1e-4 &&
      Math.abs(hostGuest.rig.anim.proc.flinchStrength - expectedLight) < 1e-4,
    `co-op guest sideways hit strength matches host (${hostGuest.rig.anim.proc.flinchStrength.toFixed(3)} vs ${clientSelf.rig.anim.proc.flinchStrength.toFixed(3)})`,
  );
  ok(
    Math.abs(hostGuest.rig.body.rotation.z - clientSelf.rig.body.rotation.z) < 0.02 && clientSelf.rig.body.rotation.z < -0.05,
    `co-op guest sideways flinch roll matches host (${hostGuest.rig.body.rotation.z.toFixed(3)} vs ${clientSelf.rig.body.rotation.z.toFixed(3)})`,
  );
  // Observing guest sees matching sideways flinch on the host hero via game.vfx without mutating client gameplay knockback.
  const hostSelf = host.heroes[0].player;
  const clientHost = client.heroes[0].player;
  hostSelf.invuln = 0;
  hostSelf.aim.x = 0;
  hostSelf.aim.z = 1;
  clientHost.aim.x = 0;
  clientHost.aim.z = 1;
  hostSelf.facing = clientHost.facing = 0;
  const pushSnap = () => {
    (host as any).stepN = 3;
    (host as any).hostTick(false);
    flush();
  };
  host.hurtHero(host.heroes[0], 28, hostSelf.x - 2, hostSelf.z, null, 'test');
  pushSnap();
  hostSelf.render(1, 1 / 60);
  clientHost.render(1, 1 / 60);
  ok(
    Math.abs(hostSelf.rig.anim.proc.flinchStrength - clientHost.rig.anim.proc.flinchStrength) < 0.02 &&
      hostSelf.rig.anim.proc.flinchStrength > hostGuest.rig.anim.proc.flinchStrength,
    `co-op observer hero hit strength matches host (${hostSelf.rig.anim.proc.flinchStrength.toFixed(3)} vs ${clientHost.rig.anim.proc.flinchStrength.toFixed(3)})`,
  );
  ok(clientHost.kx === 0 && clientHost.kz === 0, 'co-op observer hit cue leaves gameplay knockback untouched');
  ok(
    Math.sign(clientHost.rig.body.rotation.z) === Math.sign(hostSelf.rig.body.rotation.z) && clientHost.rig.body.rotation.z < -0.1,
    `co-op observer hero sideways roll matches host (${hostSelf.rig.body.rotation.z.toFixed(3)} vs ${clientHost.rig.body.rotation.z.toFixed(3)})`,
  );

  // Sideways enemy hit pushing an enemy facing +X toward world +Z.
  const he = host.enemies.spawn(ENEMIES.chonk, hostSelf.x + 3, hostSelf.z, { instant: true });
  he.state = 'move';
  he.facing = Math.PI / 2;
  pushSnap();
  const ce = (client as any).netEnemies.get(he.uid) as Enemy;
  ok(!!ce, 'co-op client mirrors spawned enemy');
  host.damage(he, 10, { source: 'buster', dirX: 0, dirZ: 1, knockback: 12 }, host.heroes[0]);
  pushSnap();
  ok(ce.kx === 0 && ce.kz === 0, 'co-op client enemy flinch cue leaves gameplay knockback untouched');
  const hp: EnemyPose = { y: 0, ox: 0, oz: 0, sx: 1, sy: 1, sz: 1, pitch: 0, roll: 0, yaw: 0 };
  const cp: EnemyPose = { y: 0, ox: 0, oz: 0, sx: 1, sy: 1, sz: 1, pitch: 0, roll: 0, yaw: 0 };
  poseEnemy(he, he.anim, he.x, he.z, 1 / 60, 0.2, hp);
  poseEnemy(ce, ce.anim, ce.x, ce.z, 1 / 60, 0.2, cp);
  ok(
    Math.abs(he.anim.hitS - ce.anim.hitS) < 0.03 && Math.abs(he.anim.hitF - ce.anim.hitF) < 0.03,
    `co-op enemy sideways hit local dir matches (host ${he.anim.hitF.toFixed(2)},${he.anim.hitS.toFixed(2)} vs client ${ce.anim.hitF.toFixed(2)},${ce.anim.hitS.toFixed(2)})`,
  );
  ok(
    cp.oz > 0.01 && Math.abs(hp.oz - cp.oz) < 0.005 && Math.abs(hp.ox - cp.ox) < 0.005,
    `co-op enemy sideways world flinch offset matches (host ${hp.ox.toFixed(4)},${hp.oz.toFixed(4)} vs client ${cp.ox.toFixed(4)},${cp.oz.toFixed(4)})`,
  );
  // Only the host sees the flash fall before a second hit. Change the host's
  // gameplay impulse again before rendering so parity requires the latched cue.
  he.flash = 0;
  poseEnemy(he, he.anim, he.x, he.z, 1 / 60, 0.28, hp);
  he.kx = he.kz = 0;
  host.damage(he, 1, { source: 'buster', dirX: 1, dirZ: 0, knockback: 12 }, host.hero);
  he.kx = 0;
  he.kz = -15;
  pushSnap();
  poseEnemy(he, he.anim, he.x, he.z, 1 / 60, 0.3, hp);
  poseEnemy(ce, ce.anim, ce.x, ce.z, 1 / 60, 0.3, cp);
  ok(hp.ox > 0.02 && Math.abs(cp.ox - hp.ox) < 1e-6 && Math.abs(cp.oz - hp.oz) < 1e-6,
    'second hit turns both flinches to +X when the guest missed the flash gap');

  const heroCue = ['H', 1.25, -2, 7, -0.6, 0.8, 1.27] as const;
  const packet = new FxEncoder().encode([[...heroCue]]);
  let compactRoundTrip = false;
  decodeFx(packet, e => { compactRoundTrip = JSON.stringify(e) === JSON.stringify(heroCue); });
  ok(compactRoundTrip && packet.byteLength <= 12, 'hero hit cue round-trips in a compact packet');

  // Two of four receivers are due on the third tick. Each sees a different
  // end of the same horde after three independent effects-bus drains.
  const remotes = Array.from({ length: 4 }, (_, i) => host.makeHero(i + 1, `Guest ${i + 1}`, [], `p${i + 1}`));
  host.setHeroes([host.hero, ...remotes]);
  remotes[0].player.teleport(-20, 0);
  remotes[3].player.teleport(20, 0);
  const horde = Array.from({ length: 150 }, (_, i) =>
    host.enemies.spawn(ENEMIES.chonk, (i - 75) / 5, 0, { instant: true }));
  const received = new Map<string, number[]>();
  host.host!.send = (id, msg) => {
    const ids: number[] = [];
    decodeFx(msg.fx as ArrayBuffer, e => { if (e[0] === 'e') ids.push(e[3]); });
    received.set(id, ids);
  };
  host.vfx.drain();
  for (let tick = 0; tick < 3; tick++) {
    host.stepN = tick;
    for (const e of horde) {
      e.flash = Math.max(0, e.flash - 1 / 60);
      host.damage(e, 1, { source: 'buster', fixed: true, noStatus: true, dirX: 1, knockback: 10 }, host.hero);
    }
    const count = host.vfx.events.filter(e => e[0] === 'e').length;
    ok(count === (tick === 0 ? 150 : 0), `flinch window records ${count} cues on tick ${tick + 1}`);
    ok(eightpSnapTick(host, false, () => false), 'staggered snapshot path active');
  }
  for (const h of remotes) {
    const expected = [...horde].sort((a, b) => Math.abs(a.x - h.player.x) - Math.abs(b.x - h.player.x))
      .slice(0, MAX_ENEMY_HIT_CUES).map(e => e.uid);
    ok(JSON.stringify(received.get(h.peerId!)) === JSON.stringify(expected),
      `150 enemies hit over three ticks send only the nearest ${MAX_ENEMY_HIT_CUES} to ${h.peerId}`);
  }
  host.leaveToTitle();
  client.goTitle();
}

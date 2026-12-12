import './jsdomEnv';
import * as THREE from 'three';
import { ok } from './check';
import { HEROES } from '../src/data/heroes';
import { ENEMIES, patrolDefs } from '../src/data/enemies';
import { SKINS } from '../src/data/skins';
import {
  animateHero,
  applySkin,
  createHero,
  newPose,
  setExpression,
  setHeroDetail,
  setHeroModel,
} from '../src/game/heroModel';
import { attachHeroGear } from '../src/game/heroMechs';
import { dressHero } from '../src/game/heroLooks';
import { Enemies, Enemy, enemyGeometry } from '../src/game/enemies';
import { Corpses, EnemyAnim, poseEnemy, type EnemyPose } from '../src/game/enemyAnim';
import { TitanView } from '../src/game/titan';
import { RaidView } from '../src/game/raid/arena';
import { ArchitectView } from '../src/game/architect/view';
import { RigOverlay, MAX_RIG_PARTS } from '../src/render/rigOverlay';
import { characterTuning, closeHero, presentCrowd } from '../src/render/lod';
import { outlineInstanced } from '../src/render/outlines';
import { hasBossDamage } from '../src/render/biomeSkins';

THREE.ColorManagement.enabled = false;
const tris = (g: THREE.BufferGeometry) => (g.index?.count ?? g.attributes.position.count) / 3;

function stats(root: THREE.Object3D) {
  let n = 0,
    parts = 0;
  root.traverse((m) => {
    if (!(m instanceof THREE.Mesh) || m.userData.rigOverlay) return;
    parts++;
    if (m.visible) n += tris(m.geometry);
  });
  return { n, parts };
}

ok(
  !closeHero(1, 1, true) &&
    closeHero(4, 8, true) &&
    !closeHero(4, 8, false) &&
    closeHero(3, 4, false),
  'local hero keeps close plates in a large party, LOW uses the compact shell',
);

for (const h of HEROES) {
  const rig = createHero();
  setHeroModel(rig, h.id);
  const gear = attachHeroGear(rig, h.mech);
  dressHero(rig, '---30', true);
  const compact = stats(rig.root);
  const overlay = new RigOverlay(rig.root);
  const knee = rig.kneeL;
  setExpression(rig, 'happy');
  applySkin(rig, '#22aaef', SKINS[2]);
  const map = rig.mats.face.uniforms.uMap.value;
  setHeroDetail(rig, true);
  const rev = rig.root.userData.modelRevision;
  overlay.update('#73eff7', true);
  const close = stats(rig.root);
  ok(
    close.n > 2000 && close.n <= 3000 && close.parts <= MAX_RIG_PARTS,
    h.id + ' detailed, geared & dressed: ' + close.n + ' triangles, ' + close.parts + ' parts',
  );
  ok(
    rig.mats.red.userData.v3.emissive === SKINS[2].gem &&
      rig.mats.armor.userData.v3.rim > 0 &&
      overlay.batchShadow(),
    h.id + ' coloured emission and shared posed shadow',
  );
  overlay.restoreShadow();
  setHeroDetail(rig, true);
  ok(rig.root.userData.modelRevision === rev, h.id + ' no refit during steady play');
  const p = newPose();
  p.dt = 1 / 60;
  p.vz = 1;
  for (let i = 0; i < 40; i++) animateHero(rig, p);
  const scale = rig.body.scale.y;
  p.recoil = 1;
  animateHero(rig, p);
  ok(
    scale > 1.1 && rig.armR.position.z < 0 && rig.body.scale.y < scale,
    h.id + ' running pose recoils under fire',
  );
  setHeroDetail(rig, false);
  overlay.update('#73eff7', true);
  const roundTrip = stats(rig.root);
  ok(
    compact.n === roundTrip.n &&
      compact.parts === roundTrip.parts &&
      rig.kneeL === knee &&
      gear.every((g) => !!g.parent) &&
      rig.mats.face.uniforms.uMap.value === map &&
      rig.expression === 'happy',
    h.id + ' tier change keeps joints, gear, expression, and wardrobe',
  );
  overlay.dispose();
}

for (const d of [...Object.values(ENEMIES), patrolDefs.commander]) {
  if (d.hidden || d.titanPart) continue;
  const g = enemyGeometry(d);
  const boss = d.boss || d.miniboss;
  const n = tris(g);
  const cutoff = g.userData.characterIndices;
  ok(
    n > 0 &&
      n <= (boss ? 15000 : 1200) &&
      g.index !== null &&
      !g.groups.length &&
      g.attributes.position.array.every(Number.isFinite),
    d.id + ' one indexed body, ' + n + ' triangles',
  );
  ok(cutoff >= 0 && cutoff % 3 === 0 && cutoff < 3 * n, d.id + ' complete LOD triangles');
  if (hasBossDamage(d))
    ok(
      g.attributes.modelDetail && cutoff === 0 && g.userData.modelOutlineCount < 3 * n,
      d.id + ' damage mask and hull range preserved',
    );
}

for (const [name, root] of [
  ['titan', new TitanView(new THREE.Scene()).group],
  ['hydra', new RaidView(new THREE.Scene()).root],
  ['architect', new ArchitectView(new THREE.Scene()).root],
] as const) {
  let n = 0;
  root.traverse((m) => {
    if (!(m instanceof THREE.Mesh) || !m.castShadow || !m.material.userData.v3?.outline) return;
    // The Architect projects a separately budgeted cameo of one campaign boss.
    if (m.geometry.attributes.modelDetail || m.geometry.userData.characterIndices !== undefined)
      return;
    n += tris(m.geometry) * (m instanceof THREE.InstancedMesh ? m.count : 1);
  });
  ok(n > 1000 && n <= 15000, name + ' marked shadow casters: ' + n + ' triangles');
}

{
  const scene = new THREE.Scene();
  const enemies = new Enemies(scene);
  for (let i = 0; i < 150; i++)
    enemies.spawn(ENEMIES.swarmer, (i % 15) - 7, Math.floor(i / 15) - 5, { instant: true });
  enemies.spawn(ENEMIES.king, 0, 0, { instant: true });
  enemies.render(1, 0.05);
  const mesh = scene.children.find(
    (o) =>
      o instanceof THREE.InstancedMesh && o.count === 150 && o.geometry.attributes.instanceFlash,
  ) as THREE.InstancedMesh;
  const boss = scene.children.find(
    (o) => o instanceof THREE.InstancedMesh && o.geometry.attributes.modelHealth,
  ) as THREE.InstancedMesh;
  const g = mesh.geometry;
  const flash = g.attributes.instanceFlash;
  outlineInstanced(mesh);
  presentCrowd(scene, 4);
  const base = g.userData.characterIndices;
  ok(
    base > 0 &&
      g.drawRange.count === base &&
      g.groups[1].count === base &&
      mesh.castShadow &&
      Array.isArray(mesh.material) &&
      mesh.material[0].userData.v3.rim,
    '150 in one instanced body pass with a shared reduced outline',
  );
  // WebGLShadowMap dispatches once per material, passing the geometry group.
  function shadowInstances(group: unknown): number {
    const args = [null, scene, null, null, mesh.geometry, null, group] as unknown as
      Parameters<typeof mesh.onBeforeShadow>;
    mesh.onBeforeShadow(...args);
    const count = mesh.count;
    mesh.onAfterShadow(...args);
    return count;
  }
  ok(
    shadowInstances(g.groups[0]) === 150 && shadowInstances(g.groups[1]) === 0 &&
      mesh.count === 150 && shadowInstances(null) === 150,
    'only the body casts and the ink returns for the main pass',
  );
  mesh.count = characterTuning.trimAbove - 1;
  presentCrowd(scene, 4);
  ok(g.drawRange.count === base, 'crowd detail hysteresis');
  mesh.count = 1;
  presentCrowd(scene, 4);
  ok(
    g.drawRange.count === Infinity && mesh.geometry === g,
    'small group restores trim without a rebuild',
  );
  presentCrowd(scene, 4, 150);
  ok(g.drawRange.count === base, 'a mixed crowd also trims small batches');
  presentCrowd(scene, 1);
  ok(
    !mesh.castShadow &&
      boss.castShadow &&
      boss.geometry.drawRange.count === Infinity &&
      g.drawRange.count === base &&
      g.attributes.instanceFlash === flash &&
      enemyGeometry(ENEMIES.swarmer).drawRange.count === Infinity,
    'LOW preserves the boss, flash stream and cached source',
  );
  enemies.setBiome('factory');
  presentCrowd(scene, 4);
  const next = mesh.geometry;
  ok(
    next !== g && next.attributes.instanceFlash === flash &&
      next.userData.characterIndices !== base && next.groups[1].count === next.userData.characterIndices &&
      shadowInstances(next.groups[1]) === 0 && mesh.count === 1,
    'swapping biomes refits the existing outline range to the new silhouette',
  );
}

{
  const e = new Enemy(ENEMIES.king);
  e.uid = 11;
  e.phase = 2;
  e.state = 'recover';
  const a = new EnemyAnim(),
    b = new EnemyAnim();
  const host = {} as EnemyPose,
    guest = {} as EnemyPose;
  let peak = 0,
    low = 1;
  for (let i = 0; i < 60; i++) {
    e.roarT = 1.4 - i / 60;
    poseEnemy(e, a, 0, 0, 1 / 60, i / 60, host);
    e.roarT = 1;
    poseEnemy(e, b, 0, 0, 1 / 60, i / 60, guest);
    if (JSON.stringify(host) !== JSON.stringify(guest))
      throw Error('roar animation diverged on tick ' + i);
    peak = Math.max(peak, host.y);
    low = Math.min(low, host.sy);
  }
  ok(
    peak > 0.3 && low < 0.89 && host.y < 0.01,
    'roar gathers, springs and lands identically with a guest flag',
  );
  e.roarT = 0;
  e.state = 'windup';
  for (let i = 0; i < 15; i++) poseEnemy(e, a, 0, 0, 1 / 60, 1 + i / 60, host);
  e.state = 'attack';
  poseEnemy(e, a, 0, 0, 1 / 60, 1.25, host);
  const held = JSON.stringify(host);
  poseEnemy(e, a, 0, 0, 0, 6, host);
  ok(
    a.release > 0.9 && held === JSON.stringify(host),
    'attack releases stored windup and holds on pause',
  );
  e.uid++;
  poseEnemy(e, a, 0, 0, 1 / 60, 7, host);
  ok(a.release === 0 && a.roarAge === 0, 'pool reuse clears queued motion');

  const corpses = new Corpses();
  const matrix = new THREE.Matrix4();
  corpses.add(ENEMIES.bopper, 0, 0, 0, 1, 0, 1, 0);
  const render = () =>
    corpses.render(
      1 / 60,
      0,
      matrix,
      () => {},
      () => {},
    );
  render();
  const scale = new THREE.Vector3().setFromMatrixScale(matrix);
  ok(scale.y > scale.x && matrix.elements[12] > 0, 'defeat stretches in the launch frame');
  for (let i = 0; i < 60; i++) render();
  ok(!corpses.list.length, 'cosmetic defeat returns to pool');
}

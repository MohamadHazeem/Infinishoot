import * as THREE from 'three';
import type { Game } from '../game/game';
import { noiseFor } from './noiseGovernor';
import { alignSafetyRing } from './rigOverlay';

/**
 * Presentation LOD for big co-op teams (eightp lane). Nothing here touches
 * gameplay or the effects wire: it only decides how much of an effect this
 * machine draws.
 *
 *  - Particle bursts away from the local hero thin out with distance and with
 *    the number of heroes (8 heroes' weapons would otherwise fill the
 *    particle pool with effects you can barely see), never below `minMul`.
 *    Bursts near you keep full detail; solo and 2-player games are untouched.
 *  - Hero overlays (merged outline hull and x-ray, src/render/rigOverlay.ts)
 *    are drawn with frustum culling off; teammates off screen skip them, which
 *    saves 3 draw calls per hidden teammate.
 */
export const lodTuning = {
  /** Full particle detail within this distance of the local hero (m). */
  near: 14,
  /** Detail falls to farMul at this distance (m). */
  far: 42,
  farMul: 0.45,
  /** Away from you, each hero past two thins effects by this much more. */
  perHero: 0.07,
  /** Never thinner than this. */
  minMul: 0.25,
  /** Teams this size and up use the distance falloff (2-player games keep every particle). */
  fromHeroes: 3,
  /** NDC margin for "on screen" (overlays of heroes just past the edge stay on). */
  screenMargin: 1.25,
};

/** Updated every rendered frame by src/game/systems/eightp.ts. */
export const lodState = { x: 0, z: 0, heroes: 1 };

/** Particle count multiplier for a burst at (x, z). */
export function particleLod(x: number, z: number): number {
  const T = lodTuning;
  const s = lodState;
  if (s.heroes < T.fromHeroes) return 1;
  const d = Math.hypot(x - s.x, z - s.z);
  if (d <= T.near) return 1;
  const k = Math.min(1, (d - T.near) / (T.far - T.near));
  const byDist = 1 - k * (1 - T.farMul);
  const byTeam = 1 / (1 + T.perHero * Math.max(0, s.heroes - 2));
  return Math.max(T.minMul, byDist * byTeam);
}

const v = new THREE.Vector3();

/** Is a point (a hero's chest height) inside the camera view, with a margin? */
export function onScreen(camera: THREE.Camera, x: number, y: number, z: number, margin = lodTuning.screenMargin): boolean {
  v.set(x, y, z).project(camera);
  return v.z < 1 && Math.abs(v.x) < margin && Math.abs(v.y) < margin;
}

/** Model detail is per batch. Never split a horde into near and far draws. */
export const characterTuning = {
  closeLevel: 3,
  shadowLevel: 4,
  fullTeam: 4,
  crowd: 120,
  restoreCrowd: 96,
  trimAbove: 72,
  restoreBelow: 55,
  contactReach: 2.4,
  contactPush: 0.28, // fraction of authored radius
  smallRadius: 0.55,
};

export function closeHero(level: number, team: number, local: boolean): boolean {
  return level >= characterTuning.closeLevel && (local || team <= characterTuning.fullTeam);
}

// Three sends each visible material group to the shadow pass. The outline
// reuses the body indices with reversed winding, so it would cast a second
// copy of the same mesh. Suppress only its instances during that group.
const skipInkShadow: THREE.InstancedMesh['onBeforeShadow'] = function (
  this: THREE.InstancedMesh, _renderer, _scene, _camera, _sun, geometry, _depth, group: unknown,
) {
  const ink = geometry.groups[1];
  if (ink?.materialIndex === 1 && group === ink) {
    this.userData.inkInstances = this.count;
    this.count = 0;
  }
};

function restoreInk(this: THREE.InstancedMesh): void {
  if (this.userData.inkInstances === undefined) return;
  this.count = this.userData.inkInstances;
  this.userData.inkInstances = undefined;
}

const centres: THREE.Object3D[] = [];

/** Reuse RigOverlay's animated hull and player colour, including at night.
 * Only rebind uniforms on the hero's own material. The shared ink uniform
 * still belongs to the enemy batches. No references to replaceable meshes. */
function playerRim(root: THREE.Object3D): void {
  if (root.userData.playerRim) return;
  type Pass = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  const hull = root.children.find(m => m.name === 'heroOutline') as Pass | undefined;
  const ring = root.children.find(m => m.name === 'heroRing') as Pass | undefined;
  if (!hull || !ring) return;
  const u = hull.material.uniforms;
  u.uOutlineColor = u.uNightColor = ring.material.uniforms.uColor;
  root.userData.playerRim = true;
}

/** Spread only the live draw matrices. Enemies.render has already marked
 * this range for upload. Held frames reuse the version, so never push twice.
 * Pick the nearest living hero, including remote heroes on a client. */
function separateContacts(mesh: THREE.InstancedMesh): void {
  const attr = mesh.instanceMatrix;
  if (mesh.userData.contactVersion === attr.version) return;
  mesh.userData.contactVersion = attr.version;
  const a = attr.array;
  const { contactReach, contactPush } = characterTuning;
  const push = contactPush * mesh.geometry.userData.drawRadius;
  for (let i = 12; i < mesh.count * 16; i += 16) {
    let best = contactReach * contactReach, dx = 0, dz = 0;
    for (let j = 0; j < centres.length; j++) {
      const p = centres[j].position;
      const x = a[i] - p.x, z = a[i + 2] - p.z;
      const d2 = x * x + z * z;
      if (d2 >= best || Math.abs(a[i + 1] - p.y) > 1.5) continue;
      best = d2;
      dx = x;
      dz = z;
    }
    if (!dx && !dz) continue;
    const d = Math.sqrt(best);
    // Radial only. At full contact a swarmer moves at most 10 cm.
    // Never distort pose, scale, hit extent or outline classification.
    const k = push * Math.min(1, contactReach - d) / Math.max(0.25, d);
    a[i] += dx * k;
    a[i + 2] += dz * k;
  }
}

/**
 * Enemy batches are created lazily and can replace their geometry on biome changes.
 * The builder marks only character geometry, so scenery with instanceFlash (barrels)
 * does not inherit character shadows, outlines or LOD. The same range covers body,
 * inverted hull and depth. The shared flash/health buffers stay in place.
 */
export function presentCrowd(scene: THREE.Scene, level: number, active = 0): void {
  const t = characterTuning;
  centres.length = 0;
  for (const root of scene.children) {
    if (root.visible && root.userData.crowdCentre) {
      playerRim(root);
      centres.push(root);
    }
  }
  for (let i = 0; i < scene.children.length; i++) {
    const mesh = scene.children[i] as THREE.InstancedMesh;
    if (!mesh.isInstancedMesh) {
      if (centres.length && mesh.children.length === 1) alignSafetyRing(mesh, centres);
      continue;
    }
    if (!mesh.count) continue;
    const g = mesh.geometry;
    const base = g.userData.characterIndices as number | undefined;
    if (base === undefined || !g.attributes.instanceFlash) continue;
    const small = g.userData.drawRadius <= t.smallRadius;
    if (centres.length && (small || level >= t.closeLevel && mesh.userData.bopper))
      separateContacts(mesh);
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (mesh.userData.major === undefined) {
      // outlineInstanced can run first and sets castShadow even on swarmers.
      // Never promote a small crowd shell to permanent boss shadows and paint.
      mesh.userData.major = mesh.castShadow && !small;
      mesh.onBeforeShadow = skipInkShadow;
      mesh.onAfterShadow = restoreInk;
      mat.userData.v3 ??= mesh.userData.major
        ? { rim: 0.76, roughness: 0.32, metal: 0.29, outline: true, toon: 4, emissive: '#ffac64', emissiveIntensity: 0.045 }
        : { rim: 0.48, roughness: 0.43, metal: 0.12, outline: true, toon: 4, emissive: '#bfceff', emissiveIntensity: 0.034 };
    }
    mesh.castShadow = mesh.userData.major || level >= t.shadowLevel;
    // setBiome copies the old groups to a mesh with a different number of
    // cap triangles. Refresh its hull limit without touching boss damage masks.
    if (base && g.groups[1]?.materialIndex === 1) g.groups[1].count = base;
    const full = g.drawRange.count === Infinity;
    const trim = level < t.closeLevel || active >= (full ? t.crowd : t.restoreCrowd)
      || mesh.count > (full ? t.trimAbove : t.restoreBelow);
    g.drawRange.count = trim && base > 0 ? base : Infinity;
  }
  centres.length = 0;
}

/** Layout for the world-space Night Raid alerts, owned by each WorldEventHud. */
export class AlertMarkers {
  private markers?: THREE.InstancedMesh[];
  private point = new THREE.Vector3();
  private heroPoints: THREE.Vector3[] = [];
  private points = new Float32Array(96 * 16);
  private cells = new Int32Array(4);

  /** WorldEventView submits the three camera-facing, depth-disabled marker
   * pools immediately before the HUD. Keep the chest/head area clear and
   * draw one alert per cell, hunting first. The HUD still counts all hunters. */
  clearSightline(g: Game): void {
    if (!this.markers) {
      this.markers = [];
      for (const group of g.scene.children) {
        if (group.type !== 'Group') continue;
        const marks = group.children.filter((m): m is THREE.InstancedMesh =>
          m instanceof THREE.InstancedMesh && m.geometry instanceof THREE.PlaneGeometry &&
          m.renderOrder === 6 && m.material.depthTest === false && m.instanceMatrix.count === 96);
        if (marks.length === 3) {
          this.markers = marks.reverse();
          break;
        }
      }
    }
    const cam = g.cam.camera;
    const point = this.point;
    let heroes = 0;
    for (const h of g.heroes) {
      if (h.left || h.player.dead) continue;
      const hero = this.heroPoints[heroes++] ??= new THREE.Vector3();
      hero.copy(h.player.rig.root.position);
      hero.y += 1;
      hero.applyMatrix4(cam.matrixWorldInverse);
    }
    const noise = noiseFor(g.scene);
    noise.raid = true;
    let used = 0;
    for (const mesh of this.markers) {
      const a = mesh.instanceMatrix.array;
      let count = 0;
      this.points.set(a);
      while (used < this.cells.length) {
        let best = -1, dist = used ? 49 : 196, key = 0;
        for (let i = 0; i < mesh.count; i++) {
          const offset = i * 16;
          point.fromArray(this.points, offset + 12);
          const d = (point.x-noise.x)**2 + (point.z-noise.z)**2;
          if (d >= dist) continue;
          point.applyMatrix4(cam.matrixWorldInverse);
          const cell = Math.round(point.x / 1.4) + 1024 * Math.round(point.y / 1.4);
          let hidden = false;
          for (let j = 0; j < used; j++) if (this.cells[j] === cell) hidden = true;
          for (let j = 0; j < heroes; j++) {
            const hero = this.heroPoints[j];
            const k = point.z / hero.z;
            if (Math.abs(point.x - hero.x*k) < 1.35 && Math.abs(point.y - hero.y*k) < 1.8) hidden = true;
          }
          if (hidden) continue;
          best = offset; dist = d; key = cell;
        }
        if (best < 0) break;
        this.cells[used++] = key;
        for (let j = 0; j < 16; j++) a[count*16+j] = this.points[best+j] * (j < 12 ? .65 : 1);
        a[count*16+13] -= .25;
        count++;
      }
      // The marker pool has already queued the live range for upload.
      mesh.count = count;
    }
  }
}

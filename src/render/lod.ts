import * as THREE from 'three';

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

/**
 * Enemy batches are created lazily and can replace their geometry on biome changes.
 * The builder marks only character geometry, so scenery with instanceFlash (barrels)
 * does not inherit character shadows, outlines or LOD. The same range covers body,
 * inverted hull and depth. The shared flash/health buffers stay in place.
 */
export function presentCrowd(scene: THREE.Scene, level: number, active = 0): void {
  const t = characterTuning;
  for (let i = 0; i < scene.children.length; i++) {
    const mesh = scene.children[i] as THREE.InstancedMesh;
    if (!mesh.isInstancedMesh || !mesh.count) continue;
    const g = mesh.geometry;
    const base = g.userData.characterIndices as number | undefined;
    if (base === undefined || !g.attributes.instanceFlash) continue;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (mesh.userData.major === undefined) {
      mesh.userData.major = mesh.castShadow;
      mesh.onBeforeShadow = skipInkShadow;
      mesh.onAfterShadow = restoreInk;
      mat.userData.v3 ??= mesh.castShadow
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
}

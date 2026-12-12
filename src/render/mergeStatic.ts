import * as THREE from 'three';
import { bakeContact } from './geometry';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Where one tagged prop's triangles ended up in the merged meshes. */
export type MergedRange = { mesh: THREE.Mesh; start: number; count: number };

/**
 * Bake every plain (non-instanced) mesh under `root` into one mesh per
 * material (per spatial cell for detailed field kits), with world transforms applied. Turns hundreds of static props
 * into a handful of draw calls. Only for scenery that never moves.
 * Meshes under an object with `userData.cover` (any key object) are recorded
 * in `root.userData.coverRanges` (Map<key, MergedRange[]>) so that prop can be
 * hidden later (`hideMergedRanges`).
 */
export function mergeStatic(root: THREE.Group): void {
  root.updateMatrixWorld(true);
  type Batch = { mat: THREE.Material; items: { geo: THREE.BufferGeometry; tag: unknown }[] };
  const batches = new Map<string, Batch>();
  const casters = new Set<THREE.Material>();
  const remove: THREE.Object3D[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (
      !m.isMesh ||
      (m as unknown as THREE.InstancedMesh).isInstancedMesh ||
      Array.isArray(m.material)
    )
      return;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(
      m.matrixWorld,
    );
    let tag: unknown = undefined;
    for (let a: THREE.Object3D | null = m; a && a !== root && tag === undefined; a = a.parent)
      tag = a.userData.cover;
    if (m.castShadow || (tag !== undefined && !m.material.transparent)) casters.add(m.material);
    if (tag !== undefined && !g.getAttribute('ao') && !m.material.transparent) {
      bakeContact(g);
      m.material.userData.v3 ??= { ao: true };
    }
    // A single world-wide mesh would submit every off-screen tree twice on HIGH.
    const p = m.matrixWorld.elements;
    const cell =
      root.userData.propBiome && m.material.userData.propKit
        ? Math.round(p[12] / 34) + 16 * Math.round(p[14] / 34)
        : 0;
    const key = m.material.uuid + '/' + cell;
    const batch = batches.get(key) ?? { mat: m.material, items: [] };
    batch.items.push({ geo: g, tag });
    batches.set(key, batch);
    remove.push(m);
  });
  for (const o of remove) o.removeFromParent();
  const ranges = new Map<unknown, MergedRange[]>();
  for (const { mat, items } of batches.values()) {
    const geos = items.map((i) => i.geo);
    // A shared fixture material can also occur on an untagged bridge or sign.
    if (mat.userData.v3?.ao) for (const g of geos) if (!g.getAttribute('ao')) bakeContact(g);
    // Attributes must match to merge: keep only those every geometry has.
    const names = Object.keys(geos[0].attributes).filter((n) =>
      geos.every((g) => g.getAttribute(n)),
    );
    for (const g of geos)
      for (const n of Object.keys(g.attributes)) if (!names.includes(n)) g.deleteAttribute(n);
    const counts = geos.map((g) => g.getAttribute('position').count);
    const merged = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = casters.has(mat);
    mesh.receiveShadow = true;
    root.add(mesh);
    let start = 0;
    items.forEach((it, k) => {
      if (it.tag !== undefined) {
        const r = ranges.get(it.tag) ?? [];
        r.push({ mesh, start, count: counts[k] });
        ranges.set(it.tag, r);
      }
      start += counts[k];
    });
  }
  if (ranges.size) root.userData.coverRanges = ranges;
}

/** Collapse a merged prop's triangles to a point under the ground so it disappears. */
export function hideMergedRanges(list: MergedRange[]): void {
  for (const r of list) {
    const pos = r.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const a = pos.array as Float32Array;
    for (let i = r.start * 3, end = (r.start + r.count) * 3; i < end; i += 3) {
      a[i] = 0;
      a[i + 1] = -50;
      a[i + 2] = 0;
    }
    pos.addUpdateRange(r.start * 3, r.count * 3);
    pos.needsUpdate = true;
  }
}

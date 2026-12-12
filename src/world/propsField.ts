import * as THREE from 'three';
import { Rng } from '../core/rng';
import { bakeContact } from '../render/geometry';
import type { AABB } from './collision';
import { Model, Palette, PI } from './propsModel';
import { bush, flame, rock, sides, themes, tree, wall } from './propsKits';
import { landmark } from './propsLandmarks';

function pillar(id: string) {
  const m = new Model(),
    [base, mid, trim, accent] = themes[id];
  m.shade(2.8, 2.64);
  m.part('box', base, 0, 0.23, 0, 1.26, 0.46, 1.26);
  m.part('taper', mid, 0, 1.63, 0, 0.59, 2.48, 0.59);
  m.part('drum', accent, 0, 0.55, 0, 0.62, 0.13, 0.62, 0, 0, 0, 'light');
  m.part('box', trim, 0, 3.01, 0, 1.38, 0.39, 1.38);
  if (id === 'magma') flame(m, 0, 3.21, 0, 1);
  else if (id === 'meadow') bush(m, 0.05, 0.39, 0.85);
  else if (id !== 'sky') m.part('gem', accent, 0, 3.43, 0, 0.38, 0.53, 0.38, 0, 0, 0, 'light');
  return m;
}

/** Called after field layout, before mergeStatic. Use only the existing cover keys.
 * Keep the generator's RNG-consuming construction intact, even for replaced art. */
export function dressField(id: string, seed: number, group: THREE.Group) {
  if (!themes[id]) return;
  const rng = new Rng(seed ^ 0x623b920);
  const mats = new Palette(themes[id][3]);
  group.userData.propBiome = id;
  const original = group.children.slice();
  const hedge = original.find((o) => o instanceof THREE.InstancedMesh) as
    THREE.InstancedMesh | undefined;
  const edge = new THREE.Color();
  if (hedge) {
    if (hedge.instanceColor) hedge.getColorAt(0, edge);
    const sway = id === 'meadow' || id === 'ruins';
    bakeContact(hedge.geometry, sway ? 1 : 0);
    hedge.castShadow = hedge.receiveShadow = true;
    (hedge.material as THREE.Material).userData.v3 = { ao: true, wind: sway ? 0.1 : 0 };
  }
  const autumn = id === 'meadow' && edge.r > edge.g;
  group.userData.autumn = autumn;
  for (const o of original.filter((piece) => piece.userData.cover)) {
    const box = o.userData.cover as AABB;
    const { x, z } = o.position,
      variant = rng.int(0, 8);
    const w = box.maxX - box.minX,
      d = box.maxZ - box.minZ;
    let model: Model,
      scale = 1,
      yaw = 0;
    if (o.userData.sapling) {
      if (
        (id === 'factory' && variant % 2) ||
        (id === 'meadow' && autumn && o.children.length === 4)
      )
        continue;
      model = tree(id, variant, autumn);
      scale = 0.84 * o.userData.sapling;
      if (id !== 'neon') yaw = rng.range(-0.34, 0.34);
    } else if (o instanceof THREE.Mesh && o.geometry.type === 'CylinderGeometry') {
      model = pillar(id);
    } else if (Math.max(w, d) > 2) {
      if (id === 'factory') continue; // The factory already lays actual studded bricks in running bond.
      model = wall(id, Math.max(w, d), o.position.y * 2, variant);
      if (d > w) yaw = PI / 2;
    } else {
      if (autumn || (id === 'dunes' && o instanceof THREE.Group)) continue; // pumpkins / night prisms
      model = rock(id, variant);
      scale = id === 'neon' ? Math.min(w / 1.2, d / 0.97) : w / 1.5;
      if (id !== 'neon') yaw = rng.range(-0.52, 0.52);
    }
    // Sky crenellations and neon fixtures were siblings of their supporting wall.
    // Include them in its break ranges so no trim is left suspended after a smash.
    if (id === 'sky' || id === 'neon')
      for (const extra of original) {
        if (extra.userData.cover || !(extra instanceof THREE.Mesh) || extra.position.y <= 0)
          continue;
        const p = extra.position;
        if (
          p.x >= box.minX - 0.2 &&
          p.x <= box.maxX + 0.2 &&
          p.z >= box.minZ - 0.2 &&
          p.z <= box.maxZ + 0.2
        )
          extra.userData.cover = box;
      }
    const replacement = model.group(mats, x, z, scale, yaw);
    replacement.userData.cover = box;
    group.remove(o);
    group.add(replacement);
  }

  // The north silhouette and its shoulders sit beyond the invisible boundary.
  if (id === 'dunes')
    for (const side of sides) {
      const camp = new Model();
      for (const s of sides) {
        camp.part('box', '#c04736', s * 0.75, 1.23, 0, 2.98, 0.17, 3.82, -s * 0.98);
        for (const j of sides)
          camp.part('bar', '#ffe0a0', s * 0.76, 1.36, j * 1.42, 2.99, 0.1, 0.24, -s * 0.98);
      }
      camp.part('drum', '#844839', 0, 1.41, 1.62, 0.095, 2.82, 0.095);
      group.add(camp.group(mats, side * 23, -59, 2.2, -side * 0.24));
    }
  // The top of a tall model projects far north of its footprint at gameplay pitch.
  // Keep the crown within the edge view and ground each group on a separate islet.
  const [cliff, soil, cap] = themes[id];
  const islet = (x: number, z: number, r: number) => {
    const m = new Model();
    m.part('taper', cliff, 0, -1.98, 0, r, 3.6, r * 0.83, PI);
    m.part('drum', id === 'peaks' ? cap : soil, 0, -0.16, 0, r * 1.03, 0.32, r * 0.85);
    for (const side of sides)
      m.part('stone', cliff, side * r * 0.72, -0.42, r * 0.42, r * 0.31, 0.69, r * 0.32);
    group.add(m.group(mats, x, z));
  };
  if (id !== 'sky') islet(-3.4, -59.2, 4.34);
  group.add(landmark(id).group(mats, -3.4, -59.2, 2.1, 0.09));
  for (const side of sides) {
    // Alternate dense headlands with short solitary outcrops, breaking up the
    // regular cadence of the field's solid boundary row.
    for (const [n, offset] of [10.6, 22, 30, 41.2, 51].entries()) {
      const x = side * (offset + rng.range(-0.55, 0.55));
      const camp = id === 'dunes' && n === 1;
      const pair = n % 2 === (side > 0 ? 0 : 1);
      const z = camp ? -59 : -59 - rng.range(0, pair ? 1.5 : 4.4);
      islet(x, z, camp ? 5.1 : pair ? 4.02 : 2.4);
      if (camp) continue;
      const tall = pair || n === 3;
      const model = tall ? tree(id, n, autumn) : rock(id, n);
      group.add(model.group(mats, x + (pair ? side : 0), z, rng.range(1.25, 1.78), side * 0.25));
      if (pair)
        group.add(tree(id, n + 1, autumn).group(mats, x - side * 1.52, z + 0.92, 0.85, -0.25));
    }
  }
}

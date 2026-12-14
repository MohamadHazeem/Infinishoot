import * as THREE from 'three';
import type { AABB } from './collision';
import type { Arena } from './fieldArena';
import { Rng } from '../core/rng';
import { mergeStatic } from '../render/mergeStatic';
import { Model, Palette, PI } from './propsModel';
import { tree, bush, rock, wall, crystal, flame, themes, sides } from './propsKits';
import { landmark } from './propsLandmarks';

const organicBed = (id: string) => id === 'meadow' || id === 'peaks' || id === 'ruins';
function bed(id: string, autumn: boolean, rng: Rng) {
  const m = new Model();
  const [base, mid, trim, accent] = themes[id];
  m.shade(4.85, 2.85);
  if (id === 'meadow') {
    bush(m, 0, 0, 1.21, autumn);
    bush(m, 0.72, 0.38, 0.68, autumn);
    for (const i of sides) {
      m.part('taper', '#ffe7ae', i * 0.79, 0.21, -0.35, 0.106, 0.49, 0.116);
      m.part('stone', i === 1 ? '#ff7e48' : '#fc4f39', i * 0.79, 0.44, -0.35, 0.27, 0.18, 0.27);
    }
  } else if (id === 'peaks') {
    m.part('stone', trim, 0, 0.13, 0, 1.12, 0.39, 0.71);
    for (let i = 0; i < 3; i++) crystal(m, (i - 1) * 0.33, 0, i === 1 ? 1.31 : 0.77, (1 - i) * 0.4);
  } else if (id === 'magma') {
    flame(m, 0, 0.36, 0, 0.91);
    for (const i of sides) m.part('stone', base, i * 0.63, 0.21, 0, 0.52, 0.53, 0.42, 0.52);
  } else if (id === 'sky') {
    // Brass mooring rings and bundled hawser.
    m.part('box', base, 0, 0.12, 0, 1.62, 0.26, 0.75);
    for (const i of sides) {
      m.part('drum', mid, i * 0.53, 0.41, 0, 0.19, 0.65, 0.19);
      for (let j = 0; j < 3; j++)
        m.part('hoop', trim, i * 0.53, 0.36 + j * 0.084, 0, 0.22, 0.25, 0.31, 0, PI / 2);
      m.part('drum', trim, i * 0.53, 0.72, 0, 0.25, 0.11, 0.25);
    }
    m.part('bar', '#e8a965', 0, 0.53, 0, 1.12, 0.095, 0.086, 0.09);
  } else if (id === 'neon' || id === 'factory') {
    for (const i of sides) {
      m.part('box', base, i * 0.81, 0.24, 0, 0.57, 0.54, 0.65);
      m.part('box', trim, i * 0.81, 0.52, 0, 0.41, 0.09, 0.51);
    }
    for (let i = 0; i < 3; i++)
      m.part('bar', accent, 0, 0.14 + 0.13 * i, 0, 1.33, 0.071, 0.18, 0, 0, 0, 'light');
  } else {
    for (let i = 0; i < 4; i++)
      m.part(
        'stone',
        i % 2 ? mid : accent,
        (i - 1.5) * 0.47,
        0.17,
        rng.range(-0.23, 0.23),
        0.39,
        0.41,
        0.43,
        i,
      );
  }
  // A tapering scatter at the foot of each clump, never tall enough to hide a shot.
  for (let i = 0; i < 13; i++) {
    const a = rng.range(-PI, PI),
      r = rng.range(0.8, 1.76),
      s = rng.range(0.068, 0.21);
    const c =
      id === 'meadow'
        ? ['#ffd35e', '#fff8d4', '#86b935', '#3d9449'][i % 4]
        : [mid, trim, base][i % 3];
    m.part('leaf', c, r * Math.cos(a), s * 0.48, r * 0.72 * Math.sin(a), s * 1.35, s * 0.84, s, a);
  }
  return m;
}

function inlay(id: string, rng: Rng) {
  const m = new Model(),
    [base, mid, trim, accent] = themes[id];
  const organic = id === 'meadow' || id === 'peaks' || id === 'dunes' || id === 'ruins';
  const count = organic ? 46 : 32;
  // Broken perimeter, with four clear exits. The centre remains unmarked for telegraphs.
  for (let i = 0; i < count; i++) {
    const a = (i * PI * 2) / count;
    if (Math.abs(Math.sin(2 * a)) < 0.31) continue;
    const r = (id === 'neon' ? 4.49 : 5.3) + (organic ? rng.range(-0.31, 0.31) : 0);
    const x = Math.sin(a),
      z = Math.cos(a);
    if (organic) {
      const c = id === 'meadow' ? ['#a3c453', '#dedd8b', '#80ab47'][i % 3] : i % 3 ? trim : mid;
      m.part('leaf', c, x * r, 0.045, z * r, 0.43, 0.082, 0.29, 0, 0, a);
      for (let j = 0; j < 3; j++) {
        const d = r + rng.range(0.42, 1.38);
        m.part('leaf', j ? c : trim, x * d, 0.064, z * d, 0.11, 0.12, 0.09, a, 0.28, a);
      }
    } else if (id === 'sky') {
      m.part('bar', '#996046', x * r, 0.039, z * r, 0.93, 0.048, 0.19, 0, 0, a);
      m.part('bar', '#ffdb8c', x * r, 0.071, z * r, 0.94, 0.021, 0.082, 0, 0, a);
      if (i % 4 === 0)
        m.part('gem', trim, x * (r - 0.24), 0.059, z * (r - 0.24), 0.26, 0.06, 0.72, 0, 0, a);
    } else if (id === 'magma') {
      const rr = r + rng.range(-0.4, 0.4);
      m.part('stone', base, x * rr, 0.012, z * rr, 0.59, 0.145, 0.29, 0.06, 0.09, a);
      m.part(
        'bar',
        i % 2 ? '#fc7234' : '#f93313',
        x * (rr + 0.19),
        0.117,
        z * (rr + 0.19),
        0.66,
        0.036,
        0.062,
        0,
        0,
        a + 0.24,
        'light',
      );
    } else {
      m.part('box', base, x * r, 0.04, z * r, 0.82, 0.08, 0.43, 0, 0, a);
      m.part(
        'bar',
        i % 4 ? mid : accent,
        x * r,
        0.088,
        z * r,
        0.64,
        0.034,
        0.14,
        0,
        0,
        a,
        i % 4 ? 'body' : 'light',
      );
    }
  }
  return m;
}

/** Non-solid planting around the first plaza. Group each shoulder separately
 * so it can part for heroes without rebuilding world buffers. */
export function plaza(a: Arena, id: string, mats: Palette, sites: readonly number[]) {
  const rng = new Rng(a.seed ^ 0x7251af);
  const autumn = !!a.group.userData.autumn;
  const narrow = id === 'candy' || id === 'ruins';
  const out: THREE.Group[] = [];
  // Use the original identities even if a drop-in already saw broken walls.
  const occupied: AABB[] = [
    ...(a.group.userData.coverRanges?.keys() ?? []),
    ...a.barrels.map((p) => p.box),
    ...a.props.map((p) => p.box),
    ...(a.deco?.gaps ?? []),
  ];
  const free = (x: number, z: number, r: number) => {
    for (let i = 0; i < sites.length; i += 2)
      if (Math.hypot(x - sites[i], z - sites[i + 1]) < r + 2.32) return false;
    return (
      !occupied.some((b) => x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) &&
      !a.hazards.some((p) => Math.hypot(p.x - x, p.z - z) < r + p.r) &&
      !a.conveyors.some(
        (p) => Math.abs(p.x - x) < r + p.w / 2 && Math.abs(p.z - z) < r + p.d / 2,
      ) &&
      !a.heights?.site(x, z)
    );
  };
  const inlays = inlay(id, rng).group(mats);
  inlays.name = 'Plaza inlays';
  a.group.add(inlays);
  const ground = new THREE.Group();
  for (const side of sides) {
    // Two opposing skyline accents, with lower planting along the near edge.
    for (const sign of [-1, 1]) {
      const back = sign < 0,
        main = side === 1 && back;
      const cluster = new THREE.Group();
      // Leave chocolate streams and currents unbroken along the two sides.
      const x = side * (narrow ? 7.51 : back ? 9.87 : 10.71),
        z = back ? -3.87 : 5.89;

      for (const t of [0, -1.7, 1.8, -3.2, 3.45]) {
        if (
          !free(x, z + t, 1.53) ||
          out.some((o) => Math.hypot(x - o.position.x, z + t - o.position.z) < 4)
        )
          continue;

        const centre = main
          ? landmark(id)
          : back || id === 'meadow'
            ? tree(id, 3, autumn)
            : rock(id, 2);
        cluster.add(centre.group(mats, 0, 0, back ? 1.1 : 0.97, -side * 0.32));
        if (back)
          cluster.add(tree(id, 1, autumn).group(mats, side * 1.74, 0.97, 0.71, -side * 0.2));
        cluster.add(bed(id, autumn, rng).group(mats, -side * 1.24, 0.56, 0.98, side * 0.43));
        if (back && id === 'meadow')
          cluster.add(wall(id, 2.28, 1, 1).group(mats, -side * 1.94, -0.52, 0.82, side * 0.32));
        mergeStatic(cluster);
        cluster.position.set(x, 0, z + t);
        a.group.add(cluster);
        out.push(cluster);
        break;
      }
    }
    for (const [x, z, s] of [
      [4.42, -7.3, 0.94],
      [6.36, 6.51, 0.85],
      [11.84, 0.59, 0.93],
      [7.49, -5.68, 0.67],
    ]) {
      if (!organicBed(id) && x > 7) continue;
      if (narrow && out.some((o) => Math.hypot(side * x - o.position.x, z - o.position.z) < 2.2))
        continue;
      if (!free(side * x, z, 0.94)) continue;
      const accent =
        !organicBed(id) && id !== 'neon' && side === -1 ? rock(id, 2) : bed(id, autumn, rng);
      ground.add(accent.group(mats, side * x, z, s * (side === 1 ? 0.94 : 0.78), side * 0.28));
    }
  }
  mergeStatic(ground);
  a.group.add(ground);
  // The HIGH shadow traversal takes the first eligible prop batches.
  // Prioritise the silhouettes around spawn over the off-island scenery.
  // Object references, cover ranges and the fixed caster budget stay intact.
  const ranks = new Map<THREE.Object3D, number>();
  for (const cluster of out) ranks.set(cluster, 0);
  for (const child of a.group.children) {
    if (!(child instanceof THREE.Mesh) || !child.material.userData?.propKit || child.material.transparent) continue;
    const geo = child.geometry as THREE.BufferGeometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const box = geo.boundingBox!;
    ranks.set(child, Math.hypot(box.max.x + box.min.x, box.max.z + box.min.z) + 1);
  }
  a.group.children.sort((a, b) => (ranks.get(a) ?? 64) - (ranks.get(b) ?? 64));
  return { plants: out, inlays, ground };
}

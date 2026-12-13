import * as THREE from 'three';

/**
 * Box with UVs scaled to world size so textures tile at a constant density
 * instead of stretching across long walls.
 */
export function tiledBox(w: number, h: number, d: number, unitsPerTile = 1): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 verts each)
  const faceSize: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = faceSize[f];
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * su) / unitsPerTile, (uv.getY(i) * sv) / unitsPerTile);
    }
  }
  return g;
}

/** Bake a constant vertex colour into a geometry (for merged/instanced meshes). */
export function paint(
  g: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/** Flat, clipped corners and a single light-catching chamfer. Unit extents. */
export function bevelBox(cut = 0.12): THREE.BufferGeometry {
  const pts: number[] = [];
  const idx: number[] = [];
  for (const [y, r] of [
    [-0.5, 0.5],
    [0.38, 0.5],
    [0.5, 0.43],
  ]) {
    const q = r - cut;
    for (const [x, z] of [
      [-q, r],
      [q, r],
      [r, q],
      [r, -q],
      [q, -r],
      [-q, -r],
      [-r, -q],
      [-r, q],
    ])
      pts.push(x, y, z);
  }
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    for (const n of [0, 8]) idx.push(n + i, n + j, n + j + 8, n + i, n + j + 8, n + i + 8);
    if (i > 0 && i < 7) idx.push(0, j, i, 16, 16 + i, 16 + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Local contact / underside occlusion for single-part instance templates. */
export function bakeContact(g: THREE.BufferGeometry, sway = 0): THREE.BufferGeometry {
  g.computeBoundingBox();
  const pos = g.getAttribute('position'),
    n = g.getAttribute('normal'),
    bounds = g.boundingBox!;
  const span = Math.max(0.001, bounds.max.y - bounds.min.y);
  const ao = new Float32Array(pos.count),
    wind = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - bounds.min.y) / span;
    ao[i] = 0.74 + 0.26 * t + 0.1 * Math.min(0, n?.getY(i) ?? 0);
    wind[i] = sway * t * t;
  }
  g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  g.setAttribute('wind', new THREE.BufferAttribute(wind, 1));
  return g;
}

import * as THREE from 'three';
import { bevelPlate as plate } from './heroModelParts';
import { buildRoyalBoss } from './bosses3Models';
import type { EnemyDef, Model } from '../data/enemies';

/**
 * Painted enemy shells, silhouette variants and shared enamel finish.
 *
 * Conventions:
 * - Authored facing +Z, resting with feet planted on y = 0 (hoverers float).
 * - Uses exact `def.bodyColor` and `def.accentColor` on primary/trim surfaces so
 *   `biomePaint()` (src/render/biomeSkins.ts) remaps cleanly per biome.
 * - Reserves pure `#ffffff` strictly for eyes/visors that glow at night via
 *   `step(2.9, vColor.r + vColor.g + vColor.b)` in `retroMaterial.ts`.
 *   Non-glowing bright ivory/glint specs use `#eef3f8` (sum ~2.85 < 2.9).
 * - Merged into one indexed `InstancedMesh` per enemy type (zero extra draw calls).
 */
export type EnemyPartAdder = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => void;

export const REFRESHED_ENEMY_MODELS: readonly Model[] = [
  'swarmer',
  'bopper',
  'shooter',
  'exploder',
  'charger',
  'splitter',
  'leaper',
  'shielder',
  'burrower',
  'mortar',
  'medic',
  'spawner',
  'bee', 'king', 'rex', 'queen', 'omega', 'cake', 'kraken', 'dj', 'jack', 'airship',
  'pumpking', 'mirror', 'swarmqueen', 'egg', 'gummy', 'jellyfish', 'soldier', 'shark',
  'snowball', 'slug', 'kite', 'golden', 'hive', 'reaper', 'bat', 'witch', 'ghost', 'pumpkin',
];

function bevelPlate(w: number, d: number, topW: number, topD: number, h: number, z = 0): THREE.BufferGeometry {
  return plate(w, d, topW, topD, h, z, 0, true);
}

const DARK = '#2b2f4a';
const STEEL = '#7387a8';
const IVORY = '#eef3f8'; // bright non-glowing highlight/tooth tone (RGB sum < 2.9)
const SPARK = '#fff05a';
const EMBER = '#ff7a2f';
const CYAN = '#73eff7';
const BLUSH = '#ff8ea3';
const CORE_GLOW = '#73eff7';

/** Pin UVs onto the pure spotless highlight strip (v in 0.78..0.95) for eyes, glass and sparks. */
function cleanUv(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = g.getAttribute('uv');
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, 0.2 + uv.getX(i) * 0.6, 0.8 + uv.getY(i) * 0.16);
    }
  }
  return g;
}

/**
 * The top-left enamel texel is reserved for secondary hardware and glints.
 * Keep that swatch separate from eyes and structural surfaces. At merge time
 * its triangles can move to the end of the draw without a second material.
 */
const TRIM_U = 0.5 / 32, TRIM_V = 1 - TRIM_U;
function trim(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, TRIM_U, TRIM_V);
  return g;
}

function orderTrim(geo: THREE.BufferGeometry): void {
  const uv = geo.getAttribute('uv');
  geo.userData.characterIndices = 0;
  // Damage masks already have their own sorted hull range. The builder
  // supplies a triangle soup before welding, so order it via the index.
  if (geo.index || !uv || geo.attributes.modelDetail) return;
  let first = 0;
  while (first < uv.count && (uv.getX(first) !== TRIM_U || uv.getY(first) !== TRIM_V)) first += 3;
  if (first === uv.count) return;
  let end = uv.count;
  const index = end > 65535 ? new Uint32Array(end) : new Uint16Array(end);
  let n = 0;
  for (let i = 0; i < uv.count; i += 3) {
    const accent = uv.getX(i) === TRIM_U && uv.getY(i) === TRIM_V;
    const offset = accent ? (end -= 3) : n;
    index[offset] = i;
    index[offset + 1] = i + 1;
    index[offset + 2] = i + 2;
    if (!accent) n += 3;
  }
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.userData.characterIndices = n;
  // Small isolated hulls make black speckle when the outline is wider
  // than a rivet. The silhouette excludes these in both tiers.
  geo.userData.modelOutlineCount = n;
}

/** Folded bat wing. A ridged leading edge dips into two scallops and a swept tip. */
function sail(side: number, r: number): THREE.BufferGeometry {
  const plan = [[0.56, 0.28, 0.28], [1.22, 0.62, 0.54], [1.87, 0.67, 0.38],
    [2.42, 0.68, -0.48], [1.91, 0.39, -0.37], [1.75, 0.18, -0.91],
    [1.34, 0.25, -0.66], [0.99, 0.02, -1.05], [0.54, -0.03, -0.33]];
  const v = [1.33 * side, 0.45, -0.04, 1.33 * side, 0.17, -0.04];
  const idx: number[] = [];
  for (let i = 0; i < plan.length; i++) {
    const [x, y, z] = plan[i];
    v.push(x * side, y, z);
    const a = i + 2, b = 2 + (i + 1) % plan.length;
    if (side > 0) idx.push(0, a, b, 1, b, a);
    else idx.push(0, b, a, 1, a, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 0.5, 0.5, 0.5, ...plan.flatMap(([x,,z]) => [x * 0.4, 0.55 + z * 0.41])], 2));
  g.setIndex(idx);
  const flat = g.toNonIndexed().scale(r, r, r);
  flat.computeVertexNormals();
  g.dispose();
  return flat;
}

/** Smooth tapered trapezoidal prism (12 tris) with outward face normals and clean box UVs. */
function taperBox(
  wb: number,
  db: number,
  wt: number,
  dt: number,
  h: number,
  shearZ = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, h, 1);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const top = pos.getY(i) > 0;
    const w = top ? wt : wb;
    const d = top ? dt : db;
    pos.setX(i, pos.getX(i) * w);
    pos.setZ(i, pos.getZ(i) * d + (top ? shearZ : 0));
  }
  g.computeVertexNormals();
  return g;
}

/** Open or pole-capped curved profile revolved around +Y (`pairs` are [radius, y] bottom to top), stripping zero-area pole tris. */
function lathe(pairs: readonly [number, number][], segs: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(pairs.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), segs);
  const idx = g.getIndex();
  const pos = g.getAttribute('position');
  if (idx && pos) {
    const kept: number[] = [];
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
      const abx = pos.getX(b) - pos.getX(a), aby = pos.getY(b) - pos.getY(a), abz = pos.getZ(b) - pos.getZ(a);
      const acx = pos.getX(c) - pos.getX(a), acy = pos.getY(c) - pos.getY(a), acz = pos.getZ(c) - pos.getZ(a);
      const cx = aby * acz - abz * acy, cy = abz * acx - abx * acz, cz = abx * acy - aby * acx;
      if (cx * cx + cy * cy + cz * cz > 1e-10) kept.push(a, b, c);
    }
    g.setIndex(kept);
  }
  return g;
}

/** Sculpted expressive cyclops eye with slim socket rim, large glowing night sclera and tidy brow accent. */
function cyclopsEye(
  add: EnemyPartAdder,
  r: number,
  y: number,
  z: number,
  scale = 1,
  brow = 0,
): void {
  const er = r * 0.5 * scale;
  // Subtle front socket rim gives close-up craft without crowding the overhead crown silhouette.
  add(
    cleanUv(new THREE.CylinderGeometry(er * 1.09, er * 1.18, er * 0.29, 10, 1, true).rotateX(1.24)),
    DARK,
    0,
    y,
    z + er * 0.29,
  );
  // Generous pure white sclera triggers the shader's night-eye glow clearly at gameplay zoom.
  add(cleanUv(new THREE.SphereGeometry(er, 9, 4, 0, 2 * Math.PI, 0, 1.87).rotateX(Math.PI / 2).scale(1.06, 1, 0.76).rotateX(-0.34)), '#ffffff', 0, y + er * 0.12, z + er * 0.36);
  // Oversized dark pupil kept crisp so plenty of luminous white surrounds it.
  add(cleanUv(new THREE.SphereGeometry(er * 0.53, 8, 3, 0, 2 * Math.PI, 0, 1.92).rotateX(Math.PI / 2).scale(0.93, 1, 0.49).rotateX(-0.36)), '#1c1a40', 0, y + er * 0.42, z + er * 0.96);
  add(trim(new THREE.CircleGeometry(er * 0.19, 6).rotateX(-0.4)), IVORY, -er * 0.16, y + er * 0.71, z + er * 1.19);
  if (brow !== 0) {
    for (const s of [-1, 1]) {
      const b = taperBox(er * 0.96, er * 0.24, er * 1.0, er * 0.18, er * 0.16)
        .rotateZ(-s * brow)
        .rotateY(s * -0.18);
      add(b, DARK, s * er * 0.42, y + er * 1.06, z + er * 0.71);
    }
  }
}

/** Shared expressive paired eyes for frog, toad, jelly and bee silhouettes. */
function pairEyes(
  add: EnemyPartAdder,
  sepX: number,
  y: number,
  z: number,
  er: number,
  browTilt = 0,
): void {
  for (const s of [-1, 1]) {
    add(cleanUv(new THREE.SphereGeometry(er, 6, 4)), '#ffffff', s * sepX, y, z);
    add(cleanUv(new THREE.SphereGeometry(er * 0.53, 5, 3).scale(0.92, 1.08, 0.65)), DARK, s * sepX, y + er * 0.24, z + er * 0.82);
    add(trim(new THREE.OctahedronGeometry(er * 0.19)), IVORY, s * sepX - er * 0.16, y + er * 0.48, z + er * 1.04);
    if (browTilt !== 0) {
      add(
        taperBox(er * 1.48, er * 0.36, er * 1.54, er * 0.3, er * 0.22).rotateZ(-s * browTilt),
        DARK,
        s * sepX,
        y + er * 0.82,
        z + er * 0.42,
      );
    }
  }
}

/**
 * Returning false after adding a biome ornament deliberately keeps the
 * native body underneath it. All pieces use the same instanced draw.
 */
export function buildRefreshedEnemyModel(def: EnemyDef, emit: EnemyPartAdder): boolean {
  const r = def.radius;
  // Keep the eye, wing tips and tail inside the contact footprint. Leave
  // the vertical profile intact so each biome's headgear still fits.
  const swarm = def.model === 'swarmer' || def.armour === 'swarm';
  const add: EnemyPartAdder = swarm ? (g, color, x, y, z) => {
    const pos = g.getAttribute('position');
    let extent = 0;
    for (let i = 0; i < pos.count; i++) {
      extent = Math.max(extent, Math.hypot(x + pos.getX(i), z + pos.getZ(i)));
    }
    const k = Math.min(0.8, 1.1 * r / extent);
    emit(g.scale(k, 1, k), color, x * k, y, z * k);
  } : emit;
  const B = def.bodyColor;
  const A = def.accentColor;

  // A field patrol uses the King material and damage shader but has the
  // footprint, clothing and geometric cost of a regular field officer.
  if (def.patrolRole === 'commander') {
    add(new THREE.SphereGeometry(r, 10, 7).scale(1, 0.91, 1), B, 0, r * 1.067, 0);
    add(new THREE.CylinderGeometry(r * 0.76, r * 0.706, 0.39 * r, 10), DARK, 0, 1.926 * r, 0);
    add(new THREE.CylinderGeometry(r * 0.814, r * 0.826, 0.118 * r, 10), A, 0, 1.789 * r, 0);
    add(new THREE.OctahedronGeometry(r * 0.24), A, 0, 2.021 * r, 0.729 * r);
    cyclopsEye(add, r, 1.295 * r, 0.938 * r, 0.793, -0.35);
    for (const side of [-1, 1])
      add(bevelPlate(0.631*r, 0.863*r, 0.551*r, 0.698*r, 0.31*r), DARK, side * 0.44*r, 0.155*r, 0.141*r);
    return true;
  }
  if (buildRoyalBoss(def, add)) return true;

  switch (def.model) {
    // 1. SWARMER — bright round flyer with broad uninterrupted light wing panels (reads individually in 150-enemy flocks).
    case 'swarmer': {
      const y = 0.9;
      add(new THREE.SphereGeometry(r, 9, 6).scale(1.05, 0.99, 0.96), B, 0, y, 0);
      add(trim(lathe([[r * 0.38, -r * 0.91], [r * 0.92, -r * 0.48], [r * 0.97, -r * 0.31]], 8)), '#f898bf', 0, y, 0);
      for (const side of [-1, 1]) {
        add(sail(side, r).scale(0.53, 1.32, 0.86), A, 0, y, 0);
        // Top-edge stripe and a little trailing vane. Keep the wing web
        // uninterrupted in the compact tier.
        add(trim(taperBox(r * 0.42, r * 0.16, r * 0.38, r * 0.13, r * 0.105)
          .rotateY(side * 0.15).rotateZ(side * 0.1)), '#ffdfb5', side * r * 0.83, y + r * 0.82, r * 0.39);
        add(new THREE.ConeGeometry(r * 0.32, r * 0.92, 5).rotateX(-0.37).rotateZ(-side * 0.41), B, side * r * 0.615, y + r * 0.797, -r * 0.08);
        add(trim(new THREE.OctahedronGeometry(r * 0.187).scale(0.9, 1.86, 0.61).rotateZ(-side * 0.4)), '#ffc051', side * r * 0.65, y + r * 0.84, r * 0.062);
        add(new THREE.ConeGeometry(r * 0.107, r * 0.252, 4).rotateX(Math.PI * 0.87), IVORY, r * side * 0.305, y - r * 0.449, r * 0.916);
      }
      add(new THREE.ConeGeometry(r * 0.28, r * 0.74, 5).rotateX(-Math.PI / 2), A, 0, y, -r * 1.025);
      cyclopsEye(add, r, y + r * 0.16, r * 0.70, 1.09, -0.27);
      return true;
    }

    // 2. BOPPER (plus distinct silhouettes for `zippy` speedster and `chonk` juggernaut).
    case 'bopper': {
      const isZippy = def.id === 'zippy';
      const isChonk = def.id === 'chonk';
      const segs = 10;
      // Sculpted rounded toy-dome carapace with one clean uninterrupted crown reading from overhead.
      const bodyProfile: [number, number][] = isChonk
        ? [[r * 0.56, 0.16], [r * 1.04, r * 0.48], [r * 1.08, r * 1.08], [r * 0.92, r * 1.62], [r * 0.54, r * 1.92], [0, r * 2.0]]
        : isZippy
          ? [[r * 0.42, 0.16], [r * 0.94, r * 0.58], [r * 0.98, r * 1.14], [r * 0.8, r * 1.64], [r * 0.42, r * 1.92], [0, r * 2.0]]
          : [[r * 0.48, 0.16], [r * 0.98, r * 0.54], [r * 1.02, r * 1.12], [r * 0.86, r * 1.66], [r * 0.48, r * 1.94], [0, r * 2.02]];
      add(lathe(bodyProfile, segs).scale(1, 1, isZippy ? 1.12 : 1), B, 0, 0, 0);
      // Iconic Servbot-meets-Met riveted waist bumper belt.
      add(
        lathe([[r * 1.0, r * 0.68], [r * 1.09, r * 0.78], [r * 1.09, r * 0.94], [r * 0.99, r * 1.02]], segs),
        A,
        0,
        0,
        0,
      );
      // Expressive face plate: oversized bright cyclops eye + tidy brow + cheerful front smile seam.
      cyclopsEye(add, r, r * 1.38, r * 0.82, isChonk ? 0.9 : 1.02, isZippy ? -0.32 : isChonk ? -0.38 : -0.18);
      add(taperBox(r * 0.44, r * 0.1, r * 0.38, r * 0.12, r * 0.09), DARK, 0, r * 0.79, r * 1.094);
      add(cleanUv(new THREE.BoxGeometry(r * 0.28, r * 0.04, r * 0.13)), IVORY, 0, r * 0.8, r * 1.116);

      if (isZippy) {
        // Swept twin bright rabbit jet-ears + steel exhaust fins keep Zippy unmistakable overhead.
        for (const s of [-1, 1]) {
          add(
            taperBox(r * 0.18, r * 0.36, r * 0.1, r * 0.2, r * 0.92, -r * 0.5).rotateZ(s * -0.36),
            A,
            s * r * 0.46,
            r * 2.16,
            -r * 0.18,
          );
          add(new THREE.BoxGeometry(r * 0.14, r * 0.24, r * 0.56).rotateY(s * 0.28), STEEL, s * r * 0.86, r * 1.06, -r * 0.42);
        }
      } else if (isChonk) {
        // Wide bright gold sumo pauldrons + clean gold stud cap preserve the bright lavender dome crown.
        for (const s of [-1, 1]) {
          add(taperBox(r * 0.52, r * 0.82, r * 0.4, r * 0.7, r * 0.62), A, s * r * 1.12, r * 1.02, r * 0.04);
          add(taperBox(r * 0.55, r * 0.85, r * 0.55, r * 0.85, r * 0.14), STEEL, s * r * 1.12, r * 0.74, r * 0.04);
        }
        add(new THREE.CylinderGeometry(r * 0.34, r * 0.42, r * 0.18, 7), A, 0, r * 2.04, 0);
      } else {
        // Classic chunky radio-bobble antenna + soft steel side ear bolts over the uninterrupted pink dome.
        add(new THREE.CylinderGeometry(0.035, 0.055, r * 0.52, 5, 1, true), STEEL, 0, r * 2.24, -r * 0.04);
        add(cleanUv(new THREE.OctahedronGeometry(r * 0.24, 0)), A, 0, r * 2.58, -r * 0.04);
        for (const s of [-1, 1]) {
          add(new THREE.CylinderGeometry(r * 0.17, r * 0.17, r * 0.14, 6).rotateZ(Math.PI / 2), STEEL, s * r * 1.0, r * 1.22, 0);
        }
      }
      for (const side of [-1, 1]) {
        add(trim(new THREE.CircleGeometry(r * 0.12, 6).rotateY(side * Math.PI / 2)), CYAN, side * r * (isChonk ? 1.385 : 1.08), r * 1.18, 0);
        add(trim(new THREE.CircleGeometry(r * 0.17, 5).scale(0.84, 1.5, 1).rotateX(-1.12).rotateZ(-side * 0.48)), IVORY, side * r * 0.48, r * 1.891, -r * 0.17);
      }
      // Flared rounded bumper boots anchored flat on y = 0.
      const fw = isChonk ? r * 0.58 : r * 0.44;
      const fl = isZippy ? r * 0.84 : r * 0.68;
      for (const s of [-1, 1]) {
        add(taperBox(fw, fl, fw * 0.76, fl * 0.72, 0.22, -0.04), DARK, s * r * 0.52, 0.11, r * 0.1);
        add(new THREE.BoxGeometry(fw * 0.84, 0.08, fl * 0.42), A, s * r * 0.52, 0.08, r * 0.1 + fl * 0.3);
      }
      return true;
    }

    // 3. SHOOTER (Blaster, plus distinct silhouettes for `sniper`/`blinksniper`, `spinner`, `burster`).
    case 'shooter': {
      const isSniper = def.shoot?.pattern === 'sniper';
      const isSpinner = def.shoot?.pattern === 'spiral';
      const isBurster = def.shoot?.pattern === 'burst';
      // Wide bevelled hover-tread base ring + bright flared turret drum.
      add(
        lathe(
          [[r * 1.06, 0.0], [r * 1.08, 0.12], [r * 0.94, 0.2], [r * 0.96, r * 0.36], [r * 0.84, r * 1.32], [r * 0.7, r * 1.38]],
          8,
        ),
        B,
        0,
        0,
        0,
      );
      add(lathe([[r * 1.1, 0.0], [r * 1.1, 0.14], [r * 0.98, 0.21]], 8), DARK, 0, 0, 0);
      // Contrast turret collar & clean uninterrupted luminous crowned dome head.
      add(new THREE.CylinderGeometry(r * 0.9, r * 0.94, r * 0.16, 8), A, 0, r * 1.34, 0);
      add(
        cleanUv(lathe([[r * 0.78, r * 1.4], [r * 0.76, r * 1.72], [r * 0.52, r * 1.98], [0, r * 2.08]], 8)),
        A,
        0,
        0,
        0,
      );
      // Tidy recessed front cyclops visor strip (no overhanging dark brim breaking up the light crown dome).
      add(bevelPlate(r * 1.24, r * 0.31, r * 1.09, r * 0.28, r * 0.406), DARK, 0, r * 1.67, r * 0.641);
      add(cleanUv(new THREE.BoxGeometry(isSniper ? r * 0.44 : r * 0.904, r * 0.152, r * 0.19)), '#ffffff', 0, r * 1.68, r * 0.72);
      for (const side of [-1, 1]) {
        add(trim(bevelPlate(r * 0.368, r * 0.77, r * 0.29, r * 0.61, r * 0.567)), B, side * r * 0.894, r * 1.154, -r * 0.08);
        add(trim(new THREE.BoxGeometry(r * 0.291, r * 0.089, r * 0.542)), IVORY, side * r * 0.894, r * 1.459, -r * 0.08);
      }

      if (isSniper) {
        // Extended rail shroud, top rangefinder scope & swept rear stabilizer fins.
        add(new THREE.CylinderGeometry(r * 0.16, r * 0.24, r * 1.95, 6).rotateX(Math.PI / 2), DARK, 0, r * 0.84, r * 1.35);
        add(taperBox(r * 0.34, r * 0.92, r * 0.22, r * 0.76, r * 0.22), A, 0, r * 1.0, r * 1.12);
        add(cleanUv(new THREE.CylinderGeometry(r * 0.2, r * 0.2, r * 0.18, 6).rotateX(Math.PI / 2)), '#ff3d5a', 0, r * 0.84, r * 2.3);
        add(new THREE.CylinderGeometry(r * 0.16, r * 0.16, r * 0.55, 6).rotateX(Math.PI / 2), STEEL, r * 0.34, r * 2.08, r * 0.24);
        add(cleanUv(new THREE.OctahedronGeometry(r * 0.14)), '#ff3d5a', r * 0.34, r * 2.08, r * 0.56);
        for (const s of [-1, 1]) {
          add(taperBox(r * 0.16, r * 0.6, r * 0.1, r * 0.4, r * 0.68).rotateZ(s * 0.3), STEEL, s * r * 0.94, r * 0.84, -r * 0.42);
        }
      } else if (isSpinner) {
        // Four-way gyro rotary ring + four bright collared side emitter barrels + spinning crown vane.
        add(new THREE.CylinderGeometry(r * 1.16, r * 1.16, r * 0.22, 8), STEEL, 0, r * 0.86, 0);
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          const bx = Math.sin(a) * r * 1.18, bz = Math.cos(a) * r * 1.18;
          add(new THREE.CylinderGeometry(r * 0.2, r * 0.22, r * 0.58, 6).rotateX(Math.PI / 2).rotateY(a), DARK, bx, r * 0.86, bz);
          add(new THREE.CylinderGeometry(r * 0.24, r * 0.24, r * 0.12, 6).rotateX(Math.PI / 2).rotateY(a), A, Math.sin(a) * r * 1.46, r * 0.86, Math.cos(a) * r * 1.46);
        }
        add(new THREE.BoxGeometry(r * 1.45, r * 0.12, r * 0.24), A, 0, r * 2.24, 0);
        add(new THREE.CylinderGeometry(r * 0.1, r * 0.14, r * 0.3, 5), STEEL, 0, r * 2.12, 0);
      } else if (isBurster) {
        // Twin broad side-by-side collared cannons + crest drum magazine.
        for (const s of [-1, 1]) {
          add(new THREE.CylinderGeometry(r * 0.19, r * 0.22, r * 1.18, 6).rotateX(Math.PI / 2), DARK, s * r * 0.34, r * 0.84, r * 0.96);
          add(new THREE.CylinderGeometry(r * 0.25, r * 0.25, r * 0.16, 6).rotateX(Math.PI / 2), A, s * r * 0.34, r * 0.84, r * 1.5);
        }
        add(new THREE.CylinderGeometry(r * 0.34, r * 0.34, r * 0.42, 7).rotateZ(Math.PI / 2), STEEL, 0, r * 2.18, -r * 0.08);
      } else {
        // Chunky single plasma buster cannon with jacket ring, flared muzzle lip & rear ammo box + antenna.
        add(new THREE.CylinderGeometry(r * 0.28, r * 0.34, r * 1.12, 7).rotateX(Math.PI / 2), DARK, 0, r * 0.82, r * 0.94);
        add(new THREE.CylinderGeometry(r * 0.36, r * 0.34, r * 0.18, 7).rotateX(Math.PI / 2), A, 0, r * 0.82, r * 1.48);
        add(cleanUv(new THREE.CircleGeometry(r * 0.22, 6)), '#1a1c2c', 0, r * 0.82, r * 1.575);
        add(cleanUv(new THREE.CircleGeometry(r * 0.11, 6)), '#ff3df0', 0, r * 0.82, r * 1.582);
        add(taperBox(r * 0.82, r * 0.48, r * 0.68, r * 0.4, r * 0.64), STEEL, 0, r * 0.84, -r * 0.86);
        add(new THREE.CylinderGeometry(0.03, 0.045, r * 0.54, 4), STEEL, r * 0.36, r * 2.18, -r * 0.12);
        add(cleanUv(new THREE.OctahedronGeometry(r * 0.21, 0)), '#ff3d5a', r * 0.36, r * 2.52, -r * 0.12);
      }
      return true;
    }

    // 4. EXPLODER (Ka-Boomer / Bomb Courier) — unmistakable broad gold-capped bomb + crooked fuse + starburst spark!
    case 'exploder': {
      const isCourier = def.id === 'bombcourier';
      // Rounded glossy cast-iron sphere sitting playfully high on sprinter legs.
      add(new THREE.SphereGeometry(r, 8, 6).scale(1.04, 0.96, 1.04), B, 0, r + 0.18, 0);
      // High-visibility hazard belt wrapping the shoulder.
      add(
        lathe([[r * 1.0, r * 1.1], [r * 1.1, r * 1.2], [r * 1.1, r * 1.38], [r * 0.98, r * 1.48]], 8),
        A,
        0,
        0,
        0,
      );
      // Bold uninterrupted golden brass crown cap lifts the dark navy bomb unmistakably under the overhead camera and at night.
      add(cleanUv(new THREE.CylinderGeometry(r * 0.62, r * 0.74, r * 0.24, 8)), '#ffd23f', 0, r * 2.0 + 0.08, 0);
      add(new THREE.CylinderGeometry(r * 0.3, r * 0.36, r * 0.28, 7), '#8c9fc2', 0, r * 2.22 + 0.08, 0);
      // Bent comic rope fuse angled dramatically backward/upward so silhouette diverges sharply from Bopper.
      add(new THREE.CylinderGeometry(r * 0.09, r * 0.11, r * 0.54, 5).rotateX(-0.36), '#f5d284', 0, r * 2.52 + 0.08, -r * 0.1);
      add(new THREE.CylinderGeometry(r * 0.08, r * 0.1, r * 0.46, 5).rotateX(-0.98), '#f5d284', 0, r * 2.8 + 0.08, -r * 0.34);
      // Big crossed diamond starburst spark flame right at the tip.
      const sy = r * 2.94 + 0.08, sz = -r * 0.56;
      add(cleanUv(new THREE.OctahedronGeometry(r * 0.4, 0).scale(1.25, 0.85, 1.25)), EMBER, 0, sy, sz);
      add(cleanUv(new THREE.OctahedronGeometry(r * 0.3, 0).rotateY(Math.PI / 4).scale(0.85, 1.35, 0.85)), SPARK, 0, sy + r * 0.06, sz);
      // Wide frantic cyclops eye + tidy fierce angled brows.
      cyclopsEye(add, r, r * 1.39 + 0.08, r * 0.887, 1.035, -0.4);
      // Side danger studs (or backpack courier satchel + pennant tag).
      if (isCourier) {
        add(taperBox(r * 1.16, r * 0.56, r * 1.26, r * 0.62, r * 0.76), '#ffd23f', 0, r * 1.28, -r * 0.96);
        add(taperBox(r * 0.12, r * 0.68, r * 0.08, r * 0.4, r * 0.55).rotateX(-0.2), A, 0, r * 2.1, -r * 1.22);
      } else {
        for (const s of [-1, 1]) {
          add(trim(new THREE.OctahedronGeometry(r * 0.24, 0).scale(0.6, 1.1, 1.1)), A, s * r * 1.04, r * 1.24, 0);
        }
      }
      // Splayed nimble comic wind-up runner boots.
      for (const s of [-1, 1]) {
        add(new THREE.CylinderGeometry(r * 0.11, r * 0.11, 0.24, 4, 1, true), DARK, s * r * 0.46, 0.24, 0);
        add(bevelPlate(r * 0.38, r * 0.68, r * 0.28, r * 0.46, 0.18).rotateY(s * 0.24), '#ffd23f', s * r * 0.5, 0.09, r * 0.14);
      }
      return true;
    }

    // 5. CHARGER (Rhino) — aggressive sloped ramming bull-tank with twin swept horns & broad gold crown spine.
    case 'charger': {
      // Wedge-tapered armoured hull wider across front shoulders than haunches.
      add(bevelPlate(r * 1.56, r * 1.88, r * 1.42, r * 1.68, r * 0.96, r * 0.14), B, 0, r * 0.86, -r * 0.06);
      // Broad bright uninterrupted accent spine roof plate (strong arrow read from above).
      add(taperBox(r * 0.96, r * 1.82, r * 0.78, r * 1.58, r * 0.2), A, 0, r * 1.42, -r * 0.02);
      // Lowered blocky battering-ram snout head.
      add(bevelPlate(r * 1.32, r * 0.88, r * 1.1, r * 0.74, r * 0.86, r * 0.12), B, 0, r * 0.86, r * 1.16);
      add(taperBox(r * 1.42, r * 0.28, r * 1.44, r * 0.22, r * 0.22), DARK, 0, r * 0.54, r * 1.56);
      // Massive curved two-tier ivory/gold front lance horn + stub upper crest horn.
      add(cleanUv(new THREE.ConeGeometry(r * 0.38, r * 1.26, 5).rotateX(Math.PI / 2.25)), A, 0, r * 1.14, r * 2.12);
      add(cleanUv(new THREE.ConeGeometry(r * 0.2, r * 0.56, 4).rotateX(Math.PI / 3.2)), IVORY, 0, r * 1.44, r * 1.38);
      // Flared armoured shoulder plates, glowing eyes with tidy slant brows & twin rear exhaust pipes.
      for (const s of [-1, 1]) {
        add(bevelPlate(r * 0.44, r * 1.02, r * 0.34, r * 0.86, r * 0.68).rotateZ(s * -0.18), A, s * r * 0.96, r * 0.92, r * 0.34);
        add(cleanUv(new THREE.SphereGeometry(r * 0.22, 6, 4)), '#ffffff', s * r * 0.48, r * 1.06, r * 1.56);
        add(new THREE.BoxGeometry(r * 0.38, r * 0.09, r * 0.18).rotateZ(s * 0.32), DARK, s * r * 0.48, r * 1.24, r * 1.58);
        add(new THREE.CylinderGeometry(r * 0.16, r * 0.2, r * 0.58, 5).rotateX(-0.38), STEEL, s * r * 0.54, r * 1.52, -r * 0.78);
        add(cleanUv(new THREE.CylinderGeometry(r * 0.12, r * 0.12, r * 0.1, 5).rotateX(-0.38)), EMBER, s * r * 0.54, r * 1.82, -r * 0.9);
        add(trim(new THREE.CylinderGeometry(r * 0.242, r * 0.222, r * 0.187, 8).rotateZ(Math.PI / 2)), STEEL, s * r * 1.143, r * 0.93, r * 0.42);
        add(trim(new THREE.CircleGeometry(r * 0.145, 8).rotateY(s * Math.PI / 2)), EMBER, s * r * 1.24, r * 0.93, r * 0.42);
        // Chunky splayed piston stomp-hooves.
        for (const fz of [0.64, -0.64]) {
          add(taperBox(r * 0.48, r * 0.52, r * 0.36, r * 0.4, r * 0.46), DARK, s * r * 0.64, r * 0.23, r * fz);
        }
      }
      return true;
    }

    // 6. SPLITTER (Jelly / Jellet) — glossy beveled pudding-slime cushion with one bold uninterrupted ivory crown cap.
    case 'splitter': {
      // Wide squished bottom skirt puddle anchored snugly on y = 0.
      add(bevelPlate(r * 2.0, r * 2.0, r * 1.78, r * 1.78, r * 0.34), B, 0, r * 0.17, 0);
      // Tapered plump gelatin main dome-cube (generous upright sides stay vivid candy lime).
      add(bevelPlate(r * 1.8, r * 1.8, r * 1.54, r * 1.54, r * 1.2), B, 0, r * 0.94, 0);
      // Single broad uninterrupted luminous ivory frosting crown cap (pops cleanly from 58-degree overhead).
      add(cleanUv(bevelPlate(r * 1.48, r * 1.48, r * 1.24, r * 1.24, r * 0.28)), IVORY, 0, r * 1.68, 0);
      // Floating decorative corner gelatin bubbles soften the silhouette in crowds.
      for (const [bx, by, bz, bs] of [[-0.86, 0.34, 0.72, 0.26], [0.88, 0.28, -0.62, 0.24], [0.82, 0.44, 0.68, 0.18]]) {
        add(trim(new THREE.SphereGeometry(r * bs, 6, 4)), A === '#ffffff' ? IVORY : A, r * bx, r * by, r * bz);
      }
      // Expressive wide-set round glossy anime eyes + rosy cheek pips + tiny cute smile mouth.
      pairEyes(add, r * 0.42, r * 1.0, r * 0.84, r * 0.28, 0);
      for (const s of [-1, 1]) {
        add(new THREE.BoxGeometry(r * 0.24, r * 0.11, r * 0.1), BLUSH, s * r * 0.64, r * 0.74, r * 0.88);
      }
      add(new THREE.BoxGeometry(r * 0.3, r * 0.1, r * 0.1), DARK, 0, r * 0.72, r * 0.9);
      return true;
    }

    // 7. LEAPER (Hop Frog) — springy tapered amphibian with uninterrupted bright back patch, paddles & raised crown eyes.
    case 'leaper': {
      // Sloped crouching frog torso angled eagerly upward toward +Z.
      add(new THREE.SphereGeometry(r, 8, 6).scale(1.16, 0.74, 1.18).rotateX(-0.18), B, 0, r * 0.82, 0);
      // Puffed saturated accent vocal throat sac tucked proudly forward.
      add(new THREE.SphereGeometry(r * 0.74, 7, 5).scale(1.18, 0.56, 0.94), A, 0, r * 0.58, r * 0.56);
      // Broad single uninterrupted light accent saddle patch makes Hop Frogs pop vividly against green grass.
      add(cleanUv(new THREE.SphereGeometry(r * 0.72, 7, 4).scale(1.06, 0.34, 1.12).rotateX(-0.18)), A, 0, r * 1.38, -r * 0.22);
      add(new THREE.BoxGeometry(r * 0.78, r * 0.08, r * 0.12), DARK, 0, r * 0.82, r * 1.12);
      for (const s of [-1, 1]) {
        // Oversized raised white periscope eye turrets (read immediately from top-down and glow at night).
        add(new THREE.SphereGeometry(r * 0.36, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.42), B, s * r * 0.5, r * 1.4, r * 0.46);
        add(cleanUv(new THREE.SphereGeometry(r * 0.34, 6, 5)), '#ffffff', s * r * 0.5, r * 1.36, r * 0.54);
        add(cleanUv(new THREE.SphereGeometry(r * 0.16, 5, 4)), DARK, s * r * 0.5, r * 1.39, r * 0.84);
        add(trim(new THREE.OctahedronGeometry(r * 0.079)), IVORY, s * r * 0.5 - 0.06 * r, r * 1.495, r * 0.964);
        add(trim(new THREE.SphereGeometry(r * 0.19, 5, 3).scale(1.24, 0.64, 1)), A, s * r * 0.775, r * 1.296, -r * 0.393);
        // Clean coiled spring thighs & splayed orange webbed flipper paddles (bold X stance).
        add(taperBox(r * 0.44, r * 1.06, r * 0.34, r * 0.84, r * 0.54).rotateX(0.32).rotateY(s * -0.34), B, s * r * 0.96, r * 0.52, -r * 0.42);
        add(taperBox(r * 0.66, r * 0.72, r * 0.38, r * 0.46, r * 0.16).rotateY(s * 0.42), A, s * r * 1.08, r * 0.08, -r * 0.02);
        // Sturdy front brace arms & stub paddles.
        add(taperBox(r * 0.26, r * 0.28, r * 0.3, r * 0.32, r * 0.52).rotateZ(s * 0.2), B, s * r * 0.64, r * 0.3, r * 0.72);
        add(taperBox(r * 0.44, r * 0.42, r * 0.28, r * 0.28, r * 0.12), A, s * r * 0.68, r * 0.06, r * 0.86);
      }
      return true;
    }

    // 8. SHIELDER (Shield Bot / Bastion Porter) — beveled kite scutum wall, shoulder pauldrons & glowing rear battery.
    case 'shielder': {
      const isBastion = def.id === 'bastion';
      // Compact bevelled body shell behind the shield.
      add(bevelPlate(r * 1.24, r * 1.04, r * 1.42, r * 1.14, r * 1.18), B, 0, r * 0.78, -r * 0.14);
      // Exposed glowing golden-amber rear core backpack cues players to flank around!
      add(taperBox(r * 0.86, r * 0.42, r * 0.72, r * 0.34, r * 0.74), STEEL, 0, r * 0.9, -r * 0.84);
      add(cleanUv(new THREE.OctahedronGeometry(r * 0.28, 0)), EMBER, 0, r * 0.94, -r * 1.04);
      // Clean uninterrupted domed trooper helmet + glowing eye slit peeking over the shield rim.
      add(bevelPlate(r * 1.1, r * 0.94, r * 0.9, r * 0.78, r * 0.64), B, 0, r * 1.66, -r * 0.1);
      add(cleanUv(new THREE.BoxGeometry(r * 0.88, r * 0.19, r * 0.2)), '#ffffff', 0, r * 1.7, r * 0.34);
      add(new THREE.BoxGeometry(r * 0.44, r * 0.06, r * 0.22), DARK, 0, r * 1.7, r * 0.38);
      // Massive beveled tower-kite riot shield with bold top battlement lip & embossed diamond boss.
      add(bevelPlate(r * 1.88, r * 0.22, r * 2.28, r * 0.24, r * 1.94), A, 0, r * 1.04, r * 0.86);
      add(cleanUv(bevelPlate(r * 1.58, r * 0.24, r * 1.94, r * 0.26, r * 1.58)), CYAN, 0, r * 1.04, r * 0.9);
      add(cleanUv(bevelPlate(r * 2.38, r * 0.38, r * 2.28, r * 0.34, r * 0.24)), A, 0, r * 2.0, r * 0.88);
      add(cleanUv(new THREE.OctahedronGeometry(r * 0.38, 0).scale(1, 1.25, 0.55)), A, 0, r * 1.06, r * 1.08);
      if (isBastion) {
        for (const s of [-1, 1]) {
          add(new THREE.ConeGeometry(r * 0.24, r * 0.62, 4).rotateZ(s * -0.25), A, s * r * 1.02, r * 2.32, r * 0.88);
        }
      }
      // Flared pauldrons + grounded twin tread shoes.
      for (const s of [-1, 1]) {
        add(trim(bevelPlate(r * 0.16, r * 0.107, r * 0.157, r * 0.09, r * 1.21).rotateZ(-s * 0.159)), IVORY, s * r * 0.722, r * 1.052, r * 1.045);
        add(bevelPlate(r * 0.46, r * 0.78, r * 0.36, r * 0.66, r * 0.52), A, s * r * 0.88, r * 1.24, -r * 0.06);
        add(taperBox(r * 0.52, r * 0.96, r * 0.44, r * 0.84, r * 0.28), DARK, s * r * 0.52, r * 0.14, -r * 0.04);
      }
      return true;
    }

    // 9. BURROWER (Dirt Digger / Tunnel Bruiser) — ribbed Met-inspired hard-hat drill mole with headlamp & twin claws.
    case 'burrower': {
      const isBig = def.id === 'burrower_big';
      add(new THREE.SphereGeometry(r, 8, 6).scale(1.06, 0.78, 1.14), B, 0, r * 0.82, -r * 0.04);
      // Iconic flared dome safety hard-hat with wide front brim & glowing headlamp crest.
      add(cleanUv(lathe([[r * 1.26, r * 1.38], [r * 1.26, r * 1.5], [r * 1.02, r * 1.56], [r * 0.82, r * 1.92], [r * 0.38, r * 2.1], [0, r * 2.14]], 8)), A, 0, 0, 0);
      add(new THREE.CylinderGeometry(r * 0.23, r * 0.26, r * 0.2, 6).rotateX(Math.PI / 2), STEEL, 0, r * 1.8, r * 0.84);
      add(cleanUv(new THREE.SphereGeometry(r * 0.2, 6, 4).scale(1, 1, 0.5)), SPARK, 0, r * 1.8, r * 0.95);
      // Stepped multi-ring metallic mining drill snout.
      add(new THREE.CylinderGeometry(r * 0.48, r * 0.52, r * 0.2, 7).rotateX(Math.PI / 2), DARK, 0, r * 0.76, r * 0.96);
      add(cleanUv(new THREE.ConeGeometry(r * 0.46, r * 1.12, 6).rotateX(Math.PI / 2)), IVORY, 0, r * 0.76, r * 1.56);
      add(trim(new THREE.CylinderGeometry(r * 0.36, r * 0.42, r * 0.14, 6).rotateX(Math.PI / 2)), STEEL, 0, r * 0.76, r * 1.34);
      add(new THREE.CylinderGeometry(r * 0.22, r * 0.28, r * 0.12, 6).rotateX(Math.PI / 2), STEEL, 0, r * 0.76, r * 1.66);
      // Aviator goggles with cyan lens rim, glowing pure-white emissive centre (passes night-eye threshold) & spade claws.
      for (const s of [-1, 1]) {
        add(new THREE.CylinderGeometry(r * 0.27, r * 0.27, r * 0.22, 6).rotateX(Math.PI / 2), DARK, s * r * 0.46, r * 1.16, r * 0.86);
        add(cleanUv(new THREE.CylinderGeometry(r * 0.19, r * 0.19, r * 0.24, 6).rotateX(Math.PI / 2)), isBig ? '#ffffff' : CYAN, s * r * 0.46, r * 1.16, r * 0.88);
        add(cleanUv(new THREE.CircleGeometry(r * 0.115, 6)), '#ffffff', s * r * 0.46, r * 1.16, r * 1.006);
        add(bevelPlate(r * 0.72, r * 0.86, r * 0.58, r * 0.68, r * 0.34).rotateY(s * -0.26), A, s * r * 1.08, r * 0.24, r * 0.32);
        for (const p of [-0.18, 0.18]) {
          add(new THREE.ConeGeometry(r * 0.16, r * 0.52, 4).rotateX(Math.PI / 2).rotateY(s * -0.26), IVORY, s * r * (1.1 + p), r * 0.18, r * 0.92);
        }
      }
      // Compact rear dirt-exhaust pack.
      add(taperBox(r * 0.92, r * 0.44, r * 0.76, r * 0.36, r * 0.62), STEEL, 0, r * 0.86, -r * 1.06);
      return true;
    }

    // 10. MORTAR (Mortar Toad) — low-slung artillery toad with collared brass siege barrel & stabilizer spades.
    case 'mortar': {
      add(new THREE.SphereGeometry(r, 8, 6).scale(1.16, 0.76, 1.14), B, 0, r * 0.78, r * 0.04);
      add(new THREE.SphereGeometry(r * 0.74, 7, 5).scale(1.14, 0.52, 0.88), '#ffcd75', 0, r * 0.54, r * 0.5);
      // Riveted saddle cradle + angled tapered siege mortar tube with glowing top muzzle cavity (instant top-down cue!).
      add(new THREE.CylinderGeometry(r * 0.68, r * 0.78, r * 0.28, 7).rotateX(-0.34), STEEL, 0, r * 1.32, -r * 0.18);
      add(
        lathe(
          [[r * 0.52, 0], [r * 0.44, r * 0.42], [r * 0.46, r * 0.88], [r * 0.6, r * 0.98], [r * 0.6, r * 1.16], [r * 0.42, r * 1.16]],
          8,
        )
          .rotateX(-0.34)
          .translate(0, r * 1.24, -r * 0.18),
        A,
        0,
        0,
        0,
      );
      add(
        cleanUv(new THREE.CylinderGeometry(r * 0.38, r * 0.38, r * 0.1, 7).rotateX(-0.34)),
        EMBER,
        0,
        r * 2.24,
        -r * 0.54,
      );
      add(
        new THREE.CylinderGeometry(r * 0.62, r * 0.62, r * 0.12, 8).rotateX(-0.34),
        '#ffcd75',
        0,
        r * 2.18,
        -r * 0.52,
      );
      // Heavy squinting gunner eyes & broad 4-corner brass stabilizer anchor legs.
      pairEyes(add, r * 0.46, r * 1.28, r * 0.64, r * 0.28, -0.34);
      add(new THREE.BoxGeometry(r * 0.78, r * 0.12, r * 0.16), DARK, 0, r * 0.84, r * 1.06);
      for (const s of [-1, 1]) {
        add(trim(new THREE.CylinderGeometry(r * 0.22, r * 0.22, r * 0.24, 6).rotateZ(Math.PI / 2)), '#ffcd75', s * r * 0.7, r * 1.5, -r * 0.26);
        add(taperBox(r * 0.56, r * 0.58, r * 0.38, r * 0.42, r * 0.36).rotateY(s * -0.45), DARK, s * r * 0.96, r * 0.18, r * 0.48);
        add(taperBox(r * 0.62, r * 0.66, r * 0.42, r * 0.46, r * 0.38).rotateY(s * 0.45), STEEL, s * r * 0.98, r * 0.19, -r * 0.54);
      }
      return true;
    }

    // 11. MEDIC (Medi Bot) — gleaming floating nurse drone with crown cross, chest bezel & twin wing-thrusters.
    case 'medic': {
      // Gently tapered retro medical capsule hull hovering well clear of the ground.
      add(
        lathe(
          [[0, r * 0.56], [r * 0.46, r * 0.64], [r * 0.68, r * 0.96], [r * 0.82, r * 1.62], [r * 0.78, r * 2.02], [r * 0.54, r * 2.34], [0, r * 2.42]],
          8,
        ),
        B,
        0,
        0,
        0,
      );
      // Waist teal/accent stripe band.
      add(new THREE.CylinderGeometry(r * 0.79, r * 0.74, r * 0.16, 8, 1, true), A, 0, r * 1.18, 0);
      // Bold raised green cross on the FRONT torso AND flat nurse-cap crest cross on the TOP crown (58-degree read!).
      add(new THREE.BoxGeometry(r * 0.8, r * 0.26, r * 0.16), A, 0, r * 1.44, r * 0.74);
      add(new THREE.BoxGeometry(r * 0.26, r * 0.8, r * 0.16), A, 0, r * 1.44, r * 0.74);
      add(new THREE.CylinderGeometry(r * 0.62, r * 0.68, r * 0.18, 8), IVORY, 0, r * 2.44, 0);
      add(new THREE.BoxGeometry(r * 0.78, r * 0.14, r * 0.24), A, 0, r * 2.54, 0);
      add(new THREE.BoxGeometry(r * 0.24, r * 0.14, r * 0.78), A, 0, r * 2.54, 0);
      // Sleek rounded dark visor band with two cheerful glowing eyes.
      add(taperBox(r * 0.9, r * 0.24, r * 0.84, r * 0.2, r * 0.25), DARK, 0, r * 2.0, r * 0.63);
      for (const s of [-1, 1]) {
        add(cleanUv(new THREE.BoxGeometry(r * 0.22, r * 0.18, r * 0.12)), '#ffffff', s * r * 0.24, r * 2.0, r * 0.74);
        // Sculpted swept twin stabilizer thruster pods break the cylinder silhouette cleanly.
        add(bevelPlate(r * 0.26, r * 0.44, r * 0.4, r * 0.6, r * 0.64).rotateZ(s * -0.28), A, s * r * 1.08, r * 1.56, -r * 0.06);
        add(taperBox(r * 0.2, r * 0.34, r * 0.28, r * 0.44, r * 0.38).rotateZ(s * -0.28), DARK, s * r * 1.02, r * 1.24, -r * 0.06);
      }
      // Crisp octagonal hover-emitter ring beneath the capsule.
      add(trim(new THREE.TorusGeometry(r * 0.88, r * 0.09, 4, 8).rotateX(Math.PI / 2)), A, 0, r * 0.46, 0);
      return true;
    }

    // 12. SPAWNER (Hive Pylon) — Legends refractor-crystal obelisk with 4 anchor claws & hovering prism vanes.
    case 'spawner': {
      add(new THREE.CylinderGeometry(r * 0.94, r * 1.26, r * 0.48, 6), DARK, 0, r * 0.24, 0);
      add(new THREE.CylinderGeometry(r * 1.08, r * 1.14, r * 0.16, 6), A, 0, r * 0.48, 0);
      // Fluted tapered refractor spire with dual containment rings.
      add(
        lathe([[r * 0.84, r * 0.52], [r * 0.56, r * 1.48], [r * 0.68, r * 1.66], [r * 0.36, r * 2.66]], 6),
        B,
        0,
        0,
        0,
      );
      add(new THREE.TorusGeometry(r * 0.72, r * 0.09, 4, 6).rotateX(Math.PI / 2), A, 0, r * 1.58, 0);
      add(trim(new THREE.TorusGeometry(r * 0.54, r * 0.08, 4, 6).rotateX(Math.PI / 2)), A, 0, r * 2.38, 0);
      // Four grounded corner claw buttresses + four floating crystal crown vanes around the apex emitter.
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const ca = Math.cos(a), sa = Math.sin(a);
        add(
          bevelPlate(r * 0.34, r * 0.62, r * 0.16, r * 0.26, r * 1.08, -r * 0.24).rotateY(-a + Math.PI / 2),
          STEEL,
          ca * r * 1.02,
          r * 0.54,
          sa * r * 1.02,
        );
        add(
          new THREE.ConeGeometry(r * 0.2, r * 0.92, 4).rotateZ(0.32).rotateY(-a),
          A,
          ca * r * 0.78,
          r * 2.94,
          sa * r * 0.78,
        );
      }
      // Tall luminous diamond refractor core + crisp white inner glint.
      add(cleanUv(new THREE.OctahedronGeometry(r * 0.58, 0).scale(0.86, 1.38, 0.86)), CORE_GLOW, 0, r * 3.38, 0);
      add(cleanUv(new THREE.OctahedronGeometry(r * 0.24, 0)), '#ffffff', 0, r * 3.38, r * 0.32);
      return true;
    }

    // Bonus meadow native (Stage-1 signature, weight 3.2): sleeker, lower-tri, much bolder silhouette!
    case 'bee': {
      const y = 1.02;
      add(
        lathe(
          [[0, -r * 1.22], [r * 0.54, -r * 0.92], [r * 0.96, -r * 0.34], [r * 1.02, r * 0.28], [r * 0.86, r * 0.86], [r * 0.44, r * 1.16], [0, r * 1.22]],
          8,
        ).rotateX(Math.PI / 2),
        B,
        0,
        y,
        0,
      );
      for (const [zr, rad] of [[-0.58, 0.88], [0.02, 1.04]] as const) {
        add(new THREE.CylinderGeometry(r * rad, r * rad, r * 0.28, 8, 1, true).rotateX(Math.PI / 2), A, 0, y, r * zr);
      }
      // Fluffy golden neck ruff + fierce pointed stinger.
      add(new THREE.CylinderGeometry(r * 0.98, r * 0.92, r * 0.22, 7).rotateX(Math.PI / 2), '#fff0a8', 0, y, r * 0.52);
      add(new THREE.ConeGeometry(r * 0.24, r * 0.72, 5).rotateX(-Math.PI / 2), DARK, 0, y - r * 0.06, -r * 1.48);
      for (const s of [-1, 1]) {
        // Broad swept glossy twin oval wings (strong bright silhouette contrast against green grass).
        add(
          cleanUv(bevelPlate(r * 1.28, r * 0.76, r * 0.96, r * 0.54, r * 0.1).rotateZ(s * -0.44).rotateY(s * -0.26)),
          '#dff8ff',
          s * r * 1.06,
          y + r * 0.74,
          -r * 0.08,
        );
        add(
          trim(bevelPlate(r * 0.88, r * 0.5, r * 0.64, r * 0.36, r * 0.09).rotateZ(s * -0.26).rotateY(s * -0.44)),
          IVORY,
          s * r * 0.86,
          y + r * 0.52,
          -r * 0.58,
        );
        add(new THREE.CylinderGeometry(0.028, 0.036, r * 0.64, 4, 1, true).rotateZ(s * -0.42).rotateX(0.35), DARK, s * r * 0.34, y + r * 1.04, r * 0.78);
        add(new THREE.OctahedronGeometry(r * 0.14, 0), A, s * r * 0.48, y + r * 1.32, r * 0.92);
      }
      pairEyes(add, r * 0.36, y + r * 0.16, r * 0.96, r * 0.27, -0.34);
      return true;
    }

    case 'mirror': {
      // Convex glass and offset rabbit-ear prisms give the mimic a face
      // even between copies. The cyan/pink halo is supplied by armour.
      add(bevelPlate(1.88*r,1.19*r,1.78*r,1.15*r,1.67*r), B, 0, 1.361*r, 0);
      add(bevelPlate(1.64*r,0.42*r,1.52*r,0.37*r,1.369*r).rotateX(-0.11), DARK, 0, 1.486*r, 0.556*r);
      add(new THREE.SphereGeometry(r, 10, 7).scale(0.705,0.592,0.346).rotateX(-0.11), A, 0, 1.491*r,0.655*r);
      for (const s of [-1,1]) {
        add(new THREE.OctahedronGeometry(0.261*r).scale(0.62,1.78,0.77).rotateZ(-s*0.557), A, s*0.414*r, 2.383*r, 0);
        add(new THREE.CylinderGeometry(0.342*r,0.334*r,0.392*r,8).rotateZ(Math.PI/2), DARK, s*0.936*r, 1.292*r, 0);
        add(trim(new THREE.OctahedronGeometry(0.242*r)), A, s*1.14*r, 1.296*r, 0);
        add(bevelPlate(0.155*r,0.151*r,0.157*r,0.154*r,0.317*r).rotateZ(-s*0.155), '#ffffff', s*0.258*r, 1.576*r,0.955*r);
        add(new THREE.ConeGeometry(0.257*r,0.548*r,6).rotateZ(Math.PI), A, s*0.52*r, 0.338*r, 0);
      }
      return true;
    }
    case 'shark': {
      // Swept crest, fins and racing gills. Retain the submerged fin's palette.
      add(taperBox(0.236*r,1.092*r,0.05*r,0.179*r,1.104*r,-0.596*r), B, 0, 1.721*r,-0.139*r);
      for (const s of [-1,1]) {
        add(new THREE.ConeGeometry(0.414*r,1.08*r,5).scale(1,1,0.26).rotateX(-Math.PI/2).rotateY(-s*0.943),
          B, s*0.915*r,0.551*r,0.021*r);
        for (let j = 0; j < 3; j++)
          add(trim(taperBox(0.081*r,0.097*r,0.114*r,0.088*r,0.409*r,-0.19*r)),
            A, s*0.785*r,0.711*r,(0.327-j*0.173)*r);
        add(taperBox(0.398*r,0.119*r,0.401*r,0.123*r,0.11*r).rotateZ(s*0.371),
          DARK, s*0.413*r,1.087*r,1.165*r);
      }
      return false;
    }
    case 'snowball': {
      // A knitted cap interrupted by a clutch of ice crystals. Built
      // around the rolling centre, shared by every size of snowball.
      add(new THREE.CylinderGeometry(0.631*r,0.858*r,0.258*r,10), '#375cb8',0,0.662*r,0);
      add(new THREE.TorusGeometry(0.799*r,0.094*r,5,12).rotateX(Math.PI/2), A,0,0.611*r,0);
      for (let i = -1; i <= 1; i++)
        add(trim(new THREE.OctahedronGeometry(0.218*r).scale(1,1.708,1).rotateZ(-i*0.372)), CYAN, i*0.335*r, 0.892*r,0);
      for (const s of [-1,1]) add(new THREE.SphereGeometry(r*0.124,6,4).scale(1,0.81,0.66), BLUSH,s*0.434*r,-0.095*r,0.843*r);
      return false;
    }
    case 'slug': {
      // Glazed basalt shell with a jagged lava seam and paired embers.
      add(new THREE.IcosahedronGeometry(0.853*r,1).scale(0.876,0.867,1.088), '#572750',0,0.712*r,-0.471*r);
      add(new THREE.TorusGeometry(0.753*r,0.113*r,5,9).rotateX(-0.53).scale(1,1,1.09), A,0,0.687*r,-0.501*r);
      for (const s of [-1,1]) {
        add(new THREE.OctahedronGeometry(0.411*r).scale(0.68,1.346,0.866).rotateZ(-s*0.178),
          EMBER, s*0.314*r,1.289*r,-0.348*r);
        add(trim(new THREE.OctahedronGeometry(0.147*r)), SPARK, s*0.346*r,1.606*r,-0.258*r);
      }
      return false;
    }
    case 'soldier': {
      const brass = '#ffbe44';
      add(new THREE.CylinderGeometry(0.467*r,0.463*r,0.095*r,10),brass,0,2.544*r,0);
      add(new THREE.OctahedronGeometry(0.148*r),brass,0,2.834*r,0.387*r);
      add(new THREE.CylinderGeometry(0.604*r,0.609*r,0.127*r,10),DARK,0,0.954*r,0);
      for (const s of [-1,1]) {
        add(bevelPlate(0.491*r,0.468*r,0.368*r,0.41*r,0.214*r),brass,s*0.657*r,1.737*r,0);
        add(new THREE.SphereGeometry(0.178*r,6,4),IVORY,s*0.678*r,0.864*r,0);
        add(trim(new THREE.OctahedronGeometry(0.097*r)),brass,s*0.163*r,1.476*r,0.567*r);
        add(taperBox(0.453*r,0.642*r,0.417*r,0.578*r,0.236*r),DARK,s*0.251*r,0.118*r,0.095*r);
      }
      return false;
    }
    case 'kite':
      for (const s of [-1,1]) {
        add(taperBox(0.25*r,0.33*r,0.071*r,0.09*r,0.813*r).rotateX(-1.071).rotateZ(-s*0.226),
          A,s*0.546*r,1.3+0.165*r,-0.239*r);
        add(trim(new THREE.OctahedronGeometry(0.104*r)),IVORY,s*0.574*r,1.3+0.303*r,-0.466*r);
        add(new THREE.OctahedronGeometry(0.176*r).scale(1.36,0.366,0.846),A,s*0.882*r,1.3,0);
      }
      return false;
    default:
      return false;
  }
}

/**
 * Bake subtle warm-top / cool-indigo-bottom vertical shading into merged enemy
 * vertex colours so low-poly forms feel hand-painted without extra shader cost.
 * Strictly skips pure-white night-eye vertices (`r, g, b > 0.985`).
 */
export function shadeEnemyGeometry(geo: THREE.BufferGeometry): void {
  const pos = geo.getAttribute('position');
  const col = geo.getAttribute('color');
  const nrm = geo.getAttribute('normal');
  if (!pos || !col) return;
  orderTrim(geo);
  let minY = Infinity;
  let maxY = -Infinity;
  let radiusSq = 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    radiusSq = Math.max(radiusSq, pos.getX(i) ** 2 + pos.getZ(i) ** 2);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  let radius = Math.sqrt(radiusSq);
  // Seasonal models (Candy Bat) bypass buildRefreshedEnemyModel. The merged
  // mesh has no def, but unskinned swarms end in the three brood cubes added
  // by enemyGeometry. Match all three centres and both edges of each cube
  // before using their spacing as a ruler. Leave the vertical pose intact.
  const cube = 36; // unindexed box
  const start = pos.count - 3 * cube;
  if (start >= 0) {
    const r = Math.abs(pos.getZ(start)) / 0.13;
    let brood = r > 0 && radius > 1.1 * r;
    for (let i = start; brood && i < pos.count; i++) {
      const x = (Math.floor((i - start) / cube) - 1) * 0.34 * r;
      brood = Math.abs(Math.abs(pos.getX(i) - x) - 0.105 * r) < 1e-5 &&
        Math.abs(Math.abs(pos.getZ(i)) - 0.13 * r) < 1e-5;
    }
    if (brood) {
      const k = 1.1 * r / radius;
      geo.scale(k, 1, k);
      radius *= k;
    }
  }
  geo.userData.drawRadius = radius;
  const span = Math.max(0.25, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const r = col.getX(i);
    const g = col.getY(i);
    const b = col.getZ(i);
    // Preserve the exact `#ffffff` night-glow eye mask (`r + g + b >= 2.9`).
    if (r > 0.985 && g > 0.985 && b > 0.985) continue;
    const h = (pos.getY(i) - minY) / span; // 0 = base, 1 = crown
    const up = nrm ? nrm.getY(i) * 0.5 + 0.5 : h;
    const t = h * 0.65 + up * 0.35;
    // Soft grounded base -> full authored candy mid -> sunlit upper crown lift without dulling saturation.
    const m = 0.819 + t * 0.323;
    let nr = Math.min(1, r * m + t * t * 0.037);
    let ng = Math.min(1, g * m);
    let nb = Math.min(1, b * m + (1 - t) * 0.086);
    const sum = nr + ng + nb;
    if (sum > 2.84) {
      const s = 2.84 / sum;
      nr *= s;
      ng *= s;
      nb *= s;
    }
    col.setXYZ(i, nr, ng, nb);
  }
}

let cachedEnemyTex: THREE.CanvasTexture | null = null;

/**
 * Shared 32x32 nearest-neighbour hand-painted enamel brushstroke glaze texture
 * multiplied over enemy vertex colours in `EnemyBatch`. Top rows stay spotless
 * white so `cleanUv()` parts (eyes, glass lenses, sparks) render unblemished.
 */
export function enemyPaintTexture(): THREE.CanvasTexture {
  if (cachedEnemyTex) return cachedEnemyTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const px = (_g: CanvasRenderingContext2D, x: number, y: number, c: string, w = 1, h = 1) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  // Note: Canvas y=0 maps to WebGL UV v=1 (flipY = true default).
  // Keep values ultra-luminous and clean so candy albedos stay at least as bright as untextured models in crowds.
  px(g, 0, 0, '#ffffff', 32, 14); // spotless crown strip & cleanUv() targets
  px(g, 0, 14, '#fcfdff', 32, 7);
  px(g, 0, 21, '#f7f9fd', 32, 6);
  px(g, 0, 27, '#eff3fa', 32, 5);
  let seed = 409;
  const tones = ['#ffffff', '#fafbfe', '#f4f6fc'];
  for (let i = 0; i < 18; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const x = seed % 26;
    const y = 12 + (seed % 16);
    px(g, x, y, tones[seed % tones.length], 3 + (seed % 4), 1);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  cachedEnemyTex = tex;
  return tex;
}

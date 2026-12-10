import * as THREE from 'three';
import type { EnemyDef, Model } from '../data/enemies';

/**
 * Hand-crafted low-poly Mega Man Legends enemy mesh builders for the 12 core
 * common enemy models (plus silhouette sub-variants and the Stage-1 meadow bee).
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
  'bee',
];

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
  const er = r * 0.42 * scale;
  // Subtle front socket rim gives close-up craft without crowding the overhead crown silhouette.
  add(
    cleanUv(new THREE.CylinderGeometry(er * 1.07, er * 1.1, r * 0.09 * scale, 6, 1, true).rotateX(Math.PI / 2)),
    DARK,
    0,
    y,
    z + er * 0.06,
  );
  // Generous pure white sclera triggers the shader's night-eye glow clearly at gameplay zoom.
  add(cleanUv(new THREE.SphereGeometry(er, 6, 4).scale(1.06, 0.98, 0.78)), '#ffffff', 0, y, z + er * 0.2);
  // Oversized dark pupil kept crisp so plenty of luminous white surrounds it.
  add(cleanUv(new THREE.SphereGeometry(er * 0.44, 5, 3).scale(0.95, 1.05, 0.65)), DARK, 0, y + er * 0.03, z + er * 0.8);
  if (brow !== 0) {
    for (const s of [-1, 1]) {
      const b = taperBox(er * 0.96, er * 0.24, er * 1.0, er * 0.18, er * 0.16)
        .rotateZ(-s * brow)
        .rotateY(s * -0.18);
      add(b, DARK, s * er * 0.42, y + er * 0.82, z + er * 0.68);
    }
  }
}

/** Shared expressive paired eyes for frog, toad, jelly and bee silhouettes. */
function pairEyes(
  add: EnemyPartAdder,
  r: number,
  sepX: number,
  y: number,
  z: number,
  er: number,
  browTilt = 0,
): void {
  for (const s of [-1, 1]) {
    add(cleanUv(new THREE.SphereGeometry(er, 6, 4)), '#ffffff', s * sepX, y, z);
    add(cleanUv(new THREE.SphereGeometry(er * 0.48, 5, 3).scale(0.92, 1.08, 0.65)), DARK, s * sepX, y + r * 0.02, z + er * 0.74);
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
 * Build refreshed vertex-coloured low-poly geometry for the 12 core common enemy
 * models (plus `bee`). Returns `true` when handled so `enemies.ts` falls back
 * untouched for bosses, seasonal enemies and rare specialty shapes.
 */
export function buildRefreshedEnemyModel(def: EnemyDef, add: EnemyPartAdder): boolean {
  const r = def.radius;
  const B = def.bodyColor;
  const A = def.accentColor;

  switch (def.model) {
    // 1. SWARMER — bright round flyer with broad uninterrupted light wing panels (reads individually in 150-enemy flocks).
    case 'swarmer': {
      const y = 0.92;
      add(new THREE.SphereGeometry(r, 8, 6).scale(1.06, 0.92, 1.0), B, 0, y, 0);
      // Lower accent belly rim preserves one uninterrupted candy-coloured round crown overhead.
      add(lathe([[r * 0.66, -r * 0.56], [r * 0.98, -r * 0.24], [r * 0.96, -r * 0.04]], 7), A, 0, y, 0);
      for (const s of [-1, 1]) {
        // Broad luminous accent wing panel + continuous swept wingtip with zero dark spar clutter.
        const inner = cleanUv(taperBox(r * 1.58, r * 1.06, r * 1.52, r * 0.98, r * 0.1))
          .rotateZ(s * -0.26)
          .rotateY(s * 0.14);
        add(inner, A, s * r * 1.24, y + r * 0.18, -r * 0.04);
        const tip = cleanUv(taperBox(r * 0.78, r * 0.88, r * 0.22, r * 0.38, r * 0.095))
          .rotateZ(s * -0.44)
          .rotateY(s * 0.2);
        add(tip, A, s * r * 1.98, y + r * 0.36, -r * 0.14);
        // Cute body-matched ear nubs keep the playful bat-imp silhouette without adding dark overhead spikes.
        add(
          new THREE.ConeGeometry(r * 0.22, r * 0.44, 4).rotateZ(s * -0.42).rotateX(0.14),
          B,
          s * r * 0.52,
          y + r * 0.78,
          r * 0.06,
        );
      }
      // Small bright accent tail dart clarifies heading without dark visual noise.
      add(new THREE.ConeGeometry(r * 0.18, r * 0.5, 4).rotateX(-Math.PI / 2), A, 0, y - r * 0.04, -r * 1.12);
      cyclopsEye(add, r, y + r * 0.08, r * 0.72, 0.94, -0.22);
      return true;
    }

    // 2. BOPPER (plus distinct silhouettes for `zippy` speedster and `chonk` juggernaut).
    case 'bopper': {
      const isZippy = def.id === 'zippy';
      const isChonk = def.id === 'chonk';
      const segs = 8;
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
      cyclopsEye(add, r, r * 1.32, r * 0.74, isChonk ? 0.9 : 1.02, isZippy ? -0.32 : isChonk ? -0.38 : -0.18);
      add(taperBox(r * 0.44, r * 0.1, r * 0.38, r * 0.12, r * 0.09), DARK, 0, r * 0.84, r * 0.98);
      add(cleanUv(new THREE.BoxGeometry(r * 0.28, r * 0.04, r * 0.13)), IVORY, 0, r * 0.85, r * 0.99);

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
      add(taperBox(r * 1.0, r * 0.24, r * 0.92, r * 0.2, r * 0.26), DARK, 0, r * 1.57, r * 0.6);
      add(cleanUv(new THREE.BoxGeometry(isSniper ? r * 0.44 : r * 0.84, r * 0.15, r * 0.18)), '#ffffff', 0, r * 1.57, r * 0.67);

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
      cyclopsEye(add, r, r * 1.34 + 0.08, r * 0.78, 0.94, -0.4);
      // Side danger studs (or backpack courier satchel + pennant tag).
      if (isCourier) {
        add(taperBox(r * 1.16, r * 0.56, r * 1.26, r * 0.62, r * 0.76), '#ffd23f', 0, r * 1.28, -r * 0.96);
        add(taperBox(r * 0.12, r * 0.68, r * 0.08, r * 0.4, r * 0.55).rotateX(-0.2), A, 0, r * 2.1, -r * 1.22);
      } else {
        for (const s of [-1, 1]) {
          add(new THREE.OctahedronGeometry(r * 0.24, 0).scale(0.6, 1.1, 1.1), A, s * r * 1.04, r * 1.24, 0);
        }
      }
      // Splayed nimble comic wind-up runner boots.
      for (const s of [-1, 1]) {
        add(new THREE.CylinderGeometry(r * 0.11, r * 0.11, 0.24, 4, 1, true), DARK, s * r * 0.46, 0.24, 0);
        add(taperBox(r * 0.38, r * 0.68, r * 0.28, r * 0.46, 0.18).rotateY(s * 0.24), '#ffd23f', s * r * 0.5, 0.09, r * 0.14);
      }
      return true;
    }

    // 5. CHARGER (Rhino) — aggressive sloped ramming bull-tank with twin swept horns & broad gold crown spine.
    case 'charger': {
      // Wedge-tapered armoured hull wider across front shoulders than haunches.
      add(taperBox(r * 1.56, r * 1.88, r * 1.42, r * 1.68, r * 0.96, r * 0.14), B, 0, r * 0.86, -r * 0.06);
      // Broad bright uninterrupted accent spine roof plate (strong arrow read from above).
      add(taperBox(r * 0.96, r * 1.82, r * 0.78, r * 1.58, r * 0.2), A, 0, r * 1.42, -r * 0.02);
      // Lowered blocky battering-ram snout head.
      add(taperBox(r * 1.32, r * 0.88, r * 1.1, r * 0.74, r * 0.86, r * 0.12), B, 0, r * 0.86, r * 1.16);
      add(taperBox(r * 1.42, r * 0.28, r * 1.44, r * 0.22, r * 0.22), DARK, 0, r * 0.54, r * 1.56);
      // Massive curved two-tier ivory/gold front lance horn + stub upper crest horn.
      add(cleanUv(new THREE.ConeGeometry(r * 0.38, r * 1.26, 5).rotateX(Math.PI / 2.25)), A, 0, r * 1.14, r * 2.12);
      add(cleanUv(new THREE.ConeGeometry(r * 0.2, r * 0.56, 4).rotateX(Math.PI / 3.2)), IVORY, 0, r * 1.44, r * 1.38);
      // Flared armoured shoulder plates, glowing eyes with tidy slant brows & twin rear exhaust pipes.
      for (const s of [-1, 1]) {
        add(taperBox(r * 0.44, r * 1.02, r * 0.34, r * 0.86, r * 0.68).rotateZ(s * -0.18), A, s * r * 0.96, r * 0.92, r * 0.34);
        add(cleanUv(new THREE.SphereGeometry(r * 0.22, 6, 4)), '#ffffff', s * r * 0.48, r * 1.06, r * 1.56);
        add(new THREE.BoxGeometry(r * 0.38, r * 0.09, r * 0.18).rotateZ(s * 0.32), DARK, s * r * 0.48, r * 1.24, r * 1.58);
        add(new THREE.CylinderGeometry(r * 0.16, r * 0.2, r * 0.58, 5).rotateX(-0.38), STEEL, s * r * 0.54, r * 1.52, -r * 0.78);
        add(cleanUv(new THREE.CylinderGeometry(r * 0.12, r * 0.12, r * 0.1, 5).rotateX(-0.38)), EMBER, s * r * 0.54, r * 1.82, -r * 0.9);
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
      add(taperBox(r * 2.0, r * 2.0, r * 1.78, r * 1.78, r * 0.34), B, 0, r * 0.17, 0);
      // Tapered plump gelatin main dome-cube (generous upright sides stay vivid candy lime).
      add(taperBox(r * 1.8, r * 1.8, r * 1.54, r * 1.54, r * 1.2), B, 0, r * 0.94, 0);
      // Single broad uninterrupted luminous ivory frosting crown cap (pops cleanly from 58-degree overhead).
      add(cleanUv(taperBox(r * 1.48, r * 1.48, r * 1.24, r * 1.24, r * 0.28)), IVORY, 0, r * 1.68, 0);
      // Floating decorative corner gelatin bubbles soften the silhouette in crowds.
      for (const [bx, by, bz, bs] of [[-0.86, 0.34, 0.72, 0.26], [0.88, 0.28, -0.62, 0.24], [0.82, 0.44, 0.68, 0.18]]) {
        add(new THREE.OctahedronGeometry(r * bs, 0), A === '#ffffff' ? IVORY : A, r * bx, r * by, r * bz);
      }
      // Expressive wide-set round glossy anime eyes + rosy cheek pips + tiny cute smile mouth.
      pairEyes(add, r, r * 0.42, r * 1.0, r * 0.84, r * 0.28, 0);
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
      add(taperBox(r * 1.24, r * 1.04, r * 1.42, r * 1.14, r * 1.18), B, 0, r * 0.78, -r * 0.14);
      // Exposed glowing golden-amber rear core backpack cues players to flank around!
      add(taperBox(r * 0.86, r * 0.42, r * 0.72, r * 0.34, r * 0.74), STEEL, 0, r * 0.9, -r * 0.84);
      add(cleanUv(new THREE.OctahedronGeometry(r * 0.28, 0)), EMBER, 0, r * 0.94, -r * 1.04);
      // Clean uninterrupted domed trooper helmet + glowing eye slit peeking over the shield rim.
      add(taperBox(r * 1.1, r * 0.94, r * 0.9, r * 0.78, r * 0.64), B, 0, r * 1.66, -r * 0.1);
      add(cleanUv(new THREE.BoxGeometry(r * 0.88, r * 0.19, r * 0.2)), '#ffffff', 0, r * 1.7, r * 0.34);
      add(new THREE.BoxGeometry(r * 0.44, r * 0.06, r * 0.22), DARK, 0, r * 1.7, r * 0.38);
      // Massive beveled tower-kite riot shield with bold top battlement lip & embossed diamond boss.
      add(taperBox(r * 1.88, r * 0.22, r * 2.28, r * 0.24, r * 1.94), A, 0, r * 1.04, r * 0.86);
      add(cleanUv(taperBox(r * 1.58, r * 0.24, r * 1.94, r * 0.26, r * 1.58)), CYAN, 0, r * 1.04, r * 0.9);
      add(cleanUv(taperBox(r * 2.38, r * 0.38, r * 2.28, r * 0.34, r * 0.24)), A, 0, r * 2.0, r * 0.88);
      add(cleanUv(new THREE.OctahedronGeometry(r * 0.38, 0).scale(1, 1.25, 0.55)), A, 0, r * 1.06, r * 1.08);
      if (isBastion) {
        for (const s of [-1, 1]) {
          add(new THREE.ConeGeometry(r * 0.24, r * 0.62, 4).rotateZ(s * -0.25), A, s * r * 1.02, r * 2.32, r * 0.88);
        }
      }
      // Flared pauldrons + grounded twin tread shoes.
      for (const s of [-1, 1]) {
        add(taperBox(r * 0.46, r * 0.78, r * 0.36, r * 0.66, r * 0.52), A, s * r * 0.88, r * 1.24, -r * 0.06);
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
      add(new THREE.CylinderGeometry(r * 0.36, r * 0.42, r * 0.14, 6).rotateX(Math.PI / 2), STEEL, 0, r * 0.76, r * 1.34);
      add(new THREE.CylinderGeometry(r * 0.22, r * 0.28, r * 0.12, 6).rotateX(Math.PI / 2), STEEL, 0, r * 0.76, r * 1.66);
      // Aviator goggles with cyan lens rim, glowing pure-white emissive centre (passes night-eye threshold) & spade claws.
      for (const s of [-1, 1]) {
        add(new THREE.CylinderGeometry(r * 0.27, r * 0.27, r * 0.22, 6).rotateX(Math.PI / 2), DARK, s * r * 0.46, r * 1.16, r * 0.86);
        add(cleanUv(new THREE.CylinderGeometry(r * 0.19, r * 0.19, r * 0.24, 6).rotateX(Math.PI / 2)), isBig ? '#ffffff' : CYAN, s * r * 0.46, r * 1.16, r * 0.88);
        add(cleanUv(new THREE.CircleGeometry(r * 0.115, 6)), '#ffffff', s * r * 0.46, r * 1.16, r * 1.006);
        add(taperBox(r * 0.72, r * 0.86, r * 0.58, r * 0.68, r * 0.34).rotateY(s * -0.26), A, s * r * 1.08, r * 0.24, r * 0.32);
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
      pairEyes(add, r, r * 0.46, r * 1.28, r * 0.64, r * 0.28, -0.34);
      add(new THREE.BoxGeometry(r * 0.78, r * 0.12, r * 0.16), DARK, 0, r * 0.84, r * 1.06);
      for (const s of [-1, 1]) {
        add(new THREE.CylinderGeometry(r * 0.22, r * 0.22, r * 0.24, 6).rotateZ(Math.PI / 2), '#ffcd75', s * r * 0.7, r * 1.5, -r * 0.26);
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
        add(taperBox(r * 0.26, r * 0.44, r * 0.4, r * 0.6, r * 0.64).rotateZ(s * -0.28), A, s * r * 1.08, r * 1.56, -r * 0.06);
        add(taperBox(r * 0.2, r * 0.34, r * 0.28, r * 0.44, r * 0.38).rotateZ(s * -0.28), DARK, s * r * 1.02, r * 1.24, -r * 0.06);
      }
      // Crisp octagonal hover-emitter ring beneath the capsule.
      add(new THREE.TorusGeometry(r * 0.88, r * 0.09, 4, 8).rotateX(Math.PI / 2), A, 0, r * 0.46, 0);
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
      add(new THREE.TorusGeometry(r * 0.54, r * 0.08, 4, 6).rotateX(Math.PI / 2), A, 0, r * 2.38, 0);
      // Four grounded corner claw buttresses + four floating crystal crown vanes around the apex emitter.
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const ca = Math.cos(a), sa = Math.sin(a);
        add(
          taperBox(r * 0.34, r * 0.62, r * 0.16, r * 0.26, r * 1.08, -r * 0.24).rotateY(-a + Math.PI / 2),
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
          cleanUv(taperBox(r * 1.28, r * 0.76, r * 0.96, r * 0.54, r * 0.1).rotateZ(s * -0.44).rotateY(s * -0.26)),
          '#dff8ff',
          s * r * 1.06,
          y + r * 0.74,
          -r * 0.08,
        );
        add(
          cleanUv(taperBox(r * 0.88, r * 0.5, r * 0.64, r * 0.36, r * 0.09).rotateZ(s * -0.26).rotateY(s * -0.44)),
          IVORY,
          s * r * 0.86,
          y + r * 0.52,
          -r * 0.58,
        );
        add(new THREE.CylinderGeometry(0.028, 0.036, r * 0.64, 4, 1, true).rotateZ(s * -0.42).rotateX(0.35), DARK, s * r * 0.34, y + r * 1.04, r * 0.78);
        add(new THREE.OctahedronGeometry(r * 0.14, 0), A, s * r * 0.48, y + r * 1.32, r * 0.92);
      }
      pairEyes(add, r, r * 0.36, y + r * 0.16, r * 0.96, r * 0.27, -0.34);
      return true;
    }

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
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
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
    const m = 0.94 + t * 0.14;
    let nr = Math.min(1, r * m);
    let ng = Math.min(1, g * m);
    let nb = Math.min(1, b * m);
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

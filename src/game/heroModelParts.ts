import * as THREE from 'three';
import type { RetroMaterial } from '../render/retroMaterial';

/** Canonical hero face-dome lathe profile (`[radius, y]`, bottom to top) shared with the decal builder. */
export const FACE_DOME_PROFILE: readonly [number, number][] = [
  [0, -0.35],
  [0.24, -0.3],
  [0.356, -0.1],
  [0.365, 0.11],
  [0.29, 0.26],
];
export const FACE_DOME_SEGS = 8;
export const FACE_PATCH_Y_MIN = -0.205;
export const FACE_PATCH_Y_MAX = 0.145;
export const FACE_PATCH_OFFSET = 0.013;

/**
 * Shared construction tools for the articulated adventurers.
 *
 * The compact shell stays below 1,000 triangles geared. The close shell spends
 * up to 3,000 on shoulder, helmet, cuff and boot profiles.
 * Hidden cylinder caps are omitted so silhouette curves (helm dome, bulbous arm
 * buster, bell-bottom Volnutt boots) spend the budget where the camera sees it.
 */
export interface HeroMatSet {
  armor: RetroMaterial;
  armorDark: RetroMaterial;
  accent: RetroMaterial;
  skin: RetroMaterial;
  suit: RetroMaterial;
  red: RetroMaterial;
  hair: RetroMaterial;
  face: RetroMaterial;
}

/** Smooth tapered trapezoidal prism (12 tris) with flat face normals and box UVs. */
export function heroTaperBox(
  wb: number,
  db: number,
  wt: number,
  dt: number,
  h: number,
  shearZ = 0,
  shearX = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, h, 1);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const top = pos.getY(i) > 0;
    pos.setX(i, pos.getX(i) * (top ? wt : wb) + (top ? shearX : 0));
    pos.setZ(i, pos.getZ(i) * (top ? dt : db) + (top ? shearZ : 0));
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Cut corners taper along each side and a second, inset rim catches the key light.
 * Each facet has its own normal. Ring order is counterclockwise from above.
 */
export function bevelPlate(
  wb: number, db: number, wt: number, dt: number, height: number, shearZ = 0, shearX = 0, smooth = false,
): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const chamfer = Math.min(wb, db, wt, dt, height) * 0.16;
  for (let ring = 0; ring < 3; ring++) {
    const t = ring === 2 ? 1 : ring === 1 ? 1 - chamfer / height : 0;
    const inset = ring === 2 ? chamfer : 0;
    const w = (wb + (wt - wb) * t) * 0.5 - inset;
    const d = (db + (dt - db) * t) * 0.5 - inset;
    const cut = Math.min(w, d) * 0.38;
    for (const [x, z] of [[-w + cut, d], [w - cut, d], [w, d - cut], [w, -d + cut],
      [w - cut, -d], [-w + cut, -d], [-w, -d + cut], [-w, d - cut]]) {
      pos.push(x + shearX * t, (t - 0.5) * height, z + shearZ * t);
      uv.push(0.5 + x / (2.02 * w), 0.04 + t * 0.92);
    }
  }
  for (let i = 0; i < 16; i++) {
    const j = (i & 7) === 7 ? i - 7 : i + 1;
    idx.push(i, j, i + 8, i + 8, j, j + 8);
  }
  // Crowd models share side normals, with split cap normals to keep the rims sharp.
  if (smooth) {
    pos.push(...pos.slice(0, 24), ...pos.slice(48, 72));
    uv.push(...uv.slice(0, 16), ...uv.slice(32, 48));
  }
  const lo = smooth ? 24 : 0, hi = smooth ? 32 : 16;
  for (let i = 1; i < 7; i++) idx.push(lo, lo + i + 1, lo + i, hi, hi + i, hi + i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (smooth) {
    g.computeVertexNormals();
    return g;
  }
  const flat = g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Remove zero-area pole triangles emitted when a LatheGeometry starts or ends at r = 0. */
function stripDegenerate(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const idx = g.getIndex();
  const pos = g.getAttribute('position');
  if (!idx || !pos) return g;
  const kept: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    const abx = pos.getX(b) - pos.getX(a), aby = pos.getY(b) - pos.getY(a), abz = pos.getZ(b) - pos.getZ(a);
    const acx = pos.getX(c) - pos.getX(a), acy = pos.getY(c) - pos.getY(a), acz = pos.getZ(c) - pos.getZ(a);
    const cx = aby * acz - abz * acy, cy = abz * acx - abx * acz, cz = abx * acy - aby * acx;
    if (cx * cx + cy * cy + cz * cz > 1e-10) kept.push(a, b, c);
  }
  g.setIndex(kept);
  return g;
}

/** Open or pole-capped revolved silhouette profile (`pairs` = [radius, y] bottom to top). */
export function heroLathe(pairs: readonly [number, number][], segs: number): THREE.BufferGeometry {
  return stripDegenerate(new THREE.LatheGeometry(pairs.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)), segs));
}

function sampleProfileRadius(profile: readonly [number, number][], y: number): number {
  if (y <= profile[0][1]) return profile[0][0];
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1];
    const [r1, y1] = profile[i];
    if (y <= y1) {
      const t = (y - y0) / Math.max(1e-6, y1 - y0);
      return r0 + (r1 - r0) * t;
    }
  }
  return profile[profile.length - 1][0];
}

/**
 * Face decal built directly from the front quarter of the head's
 * `LatheGeometry` (`phi` in `[-PI/4, +PI/4]`), preserving every interior
 * profile hinge ring (`y = -0.10, +0.11`) and shifted strictly outward by `offset`
 * so brows, eyes, nose and mouth sit cleanly outside the skin at every angle.
 */
export function curvedFacePatch(offset: number = FACE_PATCH_OFFSET, segments = FACE_DOME_SEGS): THREE.BufferGeometry {
  const dPhi = (Math.PI * 2) / segments;
  const phiStops = [];
  for (let i = -segments / 8; i <= segments / 8; i++) phiStops.push(i * dPhi);
  const yStops = [FACE_PATCH_Y_MIN];
  for (const [, py] of FACE_DOME_PROFILE) {
    if (py > FACE_PATCH_Y_MIN + 1e-4 && py < FACE_PATCH_Y_MAX - 1e-4) yStops.push(py);
  }
  yStops.push(FACE_PATCH_Y_MAX);
  const cols = phiStops.length;
  const rows = yStops.length;
  const ySpan = FACE_PATCH_Y_MAX - FACE_PATCH_Y_MIN;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  let pi = 0;
  let ui = 0;
  for (let ri = 0; ri < rows; ri++) {
    const y = yStops[ri];
    const r = sampleProfileRadius(FACE_DOME_PROFILE, y) + offset;
    const v = (y - FACE_PATCH_Y_MIN) / ySpan;
    for (let ci = 0; ci < cols; ci++) {
      const phi = phiStops[ci];
      positions[pi++] = Math.sin(phi) * r;
      positions[pi++] = y;
      positions[pi++] = Math.cos(phi) * r;
      uvs[ui++] = ci / (cols - 1);
      uvs[ui++] = v;
    }
  }
  const indices: number[] = [];
  for (let ri = 0; ri < rows - 1; ri++) {
    for (let ci = 0; ci < cols - 1; ci++) {
      const v00 = ri * cols + ci;
      const v10 = v00 + 1;
      const v01 = v00 + cols;
      const v11 = v01 + 1;
      indices.push(v00, v10, v11, v00, v11, v01);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function put(
  parent: THREE.Group,
  g: THREE.BufferGeometry,
  m: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

export interface BuiltHeroJoints {
  body: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
}

/**
 * Construct the articulated chunky 3-head adventurer rig (compact or close shell):
 * - Two-segment legs (`leg` hip pivot -> `knee` boot pivot) for 2-bone slope/step IK.
 *   Planted sole rests cleanly at world y = 0 (0.62 - 0.27 - 0.35 = 0).
 * - Sculpted bell-bottom greaves, V-tapered vest, bulbous Mega Buster arm cannon,
 *   single-shell Legends cowl helmet with spiky swept hair bangs and curved face patch.
 */
export function buildBaseHeroJoints(m: HeroMatSet, close = false): BuiltHeroJoints {
  const plate = close ? bevelPlate : heroTaperBox;
  const dome = close ? 16 : FACE_DOME_SEGS;
  const body = new THREE.Group();

  // --- Articulated legs: hip at y = 0.62, knee at local y = -0.27, sole at local y = -0.35 ---
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.rotation.order = 'ZXY';
    leg.position.set(0.2 * side, 0.62, 0);
    // Chunky tapered undersuit thigh matching the three-head toy proportion.
    put(leg, new THREE.CylinderGeometry(0.122, 0.112, 0.3, close ? 8 : 4, 1, true).rotateY(Math.PI / 4), m.suit, 0, -0.15, 0);

    const knee = new THREE.Group();
    knee.position.set(0, -0.27, 0);
    leg.add(knee);
    // Iconic flared Mega Man Legends bell-bottom boot cuff and greave.
    put(knee, new THREE.CylinderGeometry(0.165, 0.135, 0.085, close ? 10 : 5, 1, true), m.accent, 0, -0.02, 0.03);
    put(
      knee,
      heroLathe(close
        ? [[0.195, -0.286], [0.221, -0.246], [0.216, -0.19], [0.158, -0.115], [0.124, 0.01]]
        : [[0.225, -0.28], [0.155, -0.14], [0.105, 0.01]], close ? 10 : 6).scale(0.92, 1, 1.24),
      m.armor,
      0,
      0,
      0.04,
    );
    // Grounded bevelled accent boot sole & heel bumper spur (bottom flush with y = -0.35).
    put(knee, plate(0.38, 0.56, 0.31, 0.45, 0.08), m.accent, 0, -0.31, 0.03);
    put(knee, new THREE.CylinderGeometry(0.11, 0.145, 0.12, 4, 1, true), m.armorDark, 0, -0.21, -0.19);
    if (close) {
      put(knee, plate(0.16, 0.1, 0.21, 0.105, 0.135, -0.04), m.armorDark, 0, -0.075, 0.194);
      put(knee, new THREE.OctahedronGeometry(0.062).scale(1, 0.75, 0.46), m.accent, 0, -0.076, 0.229);
      put(knee, new THREE.CylinderGeometry(0.075, 0.075, 0.04, 8).rotateZ(Math.PI / 2), m.accent, side * 0.166, -0.165, 0.03);
    }
    return { leg, knee };
  };
  const left = makeLeg(-1);
  const right = makeLeg(1);
  body.add(left.leg, right.leg);

  // --- Sculpted V-tapered torso (4 materials keep merged mesh count lean for RigOverlay) ---
  put(body, new THREE.CylinderGeometry(0.26, 0.22, 0.18, 4, 1, true).rotateY(Math.PI / 4).scale(1.18, 1, 0.88), m.suit, 0, 0.77, 0); // agile undersuit waist
  put(body, new THREE.CylinderGeometry(0.22, 0.28, 0.1, 5, 1, true), m.suit, 0, 1.22, 0); // snug neck collar
  put(body, plate(0.45, 0.32, 0.68, 0.48, 0.43), m.armor, 0, 1.0, 0); // heroic breastplate carapace
  put(body, plate(0.34, 0.26, 0.48, 0.36, 0.16), m.armor, 0, 0.69, 0); // armoured hip brief
  put(body, plate(0.19, 0.095, 0.48, 0.13, 0.26), m.accent, 0, 1.01, 0.21); // angled chest bib plate
  put(body, plate(0.15, 0.08, 0.18, 0.08, 0.1), m.accent, 0, 0.72, 0.19); // belt buckle clasp
  put(body, new THREE.OctahedronGeometry(0.085, 0).scale(1.05, 1.0, 0.55), m.red, 0, 1.02, 0.288); // faceted core gem
  // Twin rear thruster vents for crisp back-angle readability at gameplay zoom.
  for (const s of [-1, 1]) {
    put(body, new THREE.CylinderGeometry(0.085, 0.06, 0.24, 4, 1, true).rotateX(0.12), m.suit, s * 0.15, 1.02, -0.24);
  }

  if (close) {
    // Layered gorget, socket for the jacket jewel and split hip plates.
    put(body, new THREE.CylinderGeometry(0.32, 0.26, 0.108, 10), m.armorDark, 0, 1.2, 0);
    put(body, new THREE.CylinderGeometry(0.11, 0.11, 0.055, 4).rotateX(Math.PI / 2), m.suit, 0, 1.02, 0.264);
    for (const s of [-1, 1]) {
      put(body, plate(0.18, 0.31, 0.12, 0.22, 0.19, -0.022, -s * 0.04), m.armorDark, s * 0.25, 0.72, 0);
      put(body, new THREE.CylinderGeometry(0.06, 0.065, 0.055, 6), m.red, s * 0.15, 0.91, -0.26);
    }
  }

  // --- Arms: rounded dome pauldrons, slender tech sleeves, gauntlet + bulbous Mega Buster ---
  const makeArm = (side: -1 | 1, cannon: boolean) => {
    const arm = new THREE.Group();
    arm.position.set(0.39 * side, 1.12, 0);
    // Rounded flared shoulder pauldron + dark inner cuff lip.
    put(arm, heroLathe(close
      ? [[0.206, -0.09], [0.23, -0.055], [0.215, 0.056], [0.162, 0.128], [0.086, 0.171], [0, 0.175]]
      : [[0.215, -0.09], [0.19, 0.055], [0, 0.165]], close ? 10 : 6), m.armor, 0.02 * side, 0.01, 0);
    put(arm, new THREE.CylinderGeometry(0.19, 0.18, 0.064, close ? 10 : 5, 1, true), m.armorDark, 0.02 * side, -0.1, 0);
    put(arm, new THREE.CylinderGeometry(0.072, 0.068, 0.24, 4, 1, true), m.suit, 0.03 * side, -0.21, 0);
    if (close) {
      put(arm, new THREE.CylinderGeometry(0.106, 0.118, 0.055, 8).rotateZ(Math.PI / 2), m.armorDark, 0.218 * side, 0, 0);
      put(arm, new THREE.CircleGeometry(0.071, 8).rotateY(side * Math.PI / 2), m.accent, 0.247 * side, 0, 0);
    }
    if (cannon) {
      // Swelling tear-drop Mega Buster silhouette along -Y.
      put(
        arm,
        heroLathe(close
          ? [[0.154, -0.63], [0.196, -0.58], [0.224, -0.47], [0.224, -0.36], [0.19, -0.265], [0.119, -0.21]]
          : [[0.14, -0.63], [0.205, -0.5], [0.21, -0.35], [0.105, -0.21]], close ? 12 : 6),
        m.armor,
        0.04 * side,
        0,
        0,
      );
      put(arm, new THREE.CylinderGeometry(0.16, 0.164, 0.085, close ? 12 : 6, 1, true), m.accent, 0.04 * side, -0.66, 0);
      put(arm, new THREE.CircleGeometry(0.164, close ? 12 : 6).rotateX(Math.PI / 2), m.suit, 0.04 * side, -0.702, 0);
      if (close) {
        put(arm, new THREE.CircleGeometry(0.105, 12).rotateX(Math.PI / 2), m.red, 0.04, -0.706, 0);
        put(arm, new THREE.CylinderGeometry(0.232, 0.228, 0.075, 12, 1, true), m.armorDark, 0.04, -0.4, 0);
        for (const s of [-1, 1]) put(arm, new THREE.OctahedronGeometry(0.075).scale(0.46, 1.62, 0.66), m.red, 0.04 + s * 0.221, -0.415, 0);
      }
      put(arm, new THREE.CylinderGeometry(0.032, 0.042, 0.24, 4, 1, true), m.accent, 0.04 * side, -0.42, 0.2);
    } else {
      put(arm, new THREE.CylinderGeometry(0.11, 0.145, 0.085, 4, 1, true).rotateY(Math.PI / 4), m.accent, 0.03 * side, -0.3, 0.01);
      put(arm, plate(0.245, 0.275, 0.28, 0.26, 0.26), m.armor, 0.03 * side, -0.44, 0.02);
      put(arm, new THREE.ConeGeometry(0.085, 0.18, 4, 1, true).rotateX(0.45).rotateZ(side * 0.35), m.armor, -0.09 * side, -0.44, 0.12);
    }
    return arm;
  };
  const armL = makeArm(-1, false);
  const armR = makeArm(1, true);
  body.add(armL, armR);

  // --- Oversized anime head (~3 heads tall canon, HUD-matched dome + vertical crest + hair spikes) ---
  const head = new THREE.Group();
  head.position.set(0, 1.49, 0);
  body.add(head);
  // Open-crowned face dome (upper cap is concealed inside the helmet cowl).
  put(head, heroLathe(FACE_DOME_PROFILE, dome), m.skin);
  // Sculpted single-shell helmet cowl sweeping low over the rear nape (zero double-sphere overlap).
  const cowl = put(
    head,
    heroLathe(close
      ? [[0.415, -0.04], [0.449, -0.015], [0.452, 0.108], [0.415, 0.215], [0.34, 0.32], [0.2, 0.392], [0, 0.424]]
      : [[0.426, -0.04], [0.443, 0.14], [0.344, 0.31], [0, 0.42]], dome),
    m.armor,
    0,
    0.04,
    -0.025,
  );
  cowl.rotation.x = -0.34;
  put(head, plate(0.58, 0.22, 0.72, 0.24, 0.32, -0.03), m.armorDark, 0, -0.11, -0.22);
  // Classic centre ridge stripe echoing the pixel-art HUD portrait + subtle brow bevel.
  put(head, plate(0.20, 0.68, 0.127, 0.47, 0.115, -0.045), m.accent, 0, 0.42, -0.02);
  put(head, plate(0.145, 0.121, 0.19, 0.175, 0.186, -0.066), m.accent, 0, 0.28, 0.32);
  put(head, heroTaperBox(0.56, 0.12, 0.62, 0.1, 0.055), m.armorDark, 0, 0.195, 0.325);
  // Chunky swept anime hair fringe + seamless hairline band framing the forehead above the brows.
  put(head, heroTaperBox(0.5, 0.075, 0.54, 0.07, 0.06), m.hair, 0, 0.175, 0.31);
  put(head, new THREE.ConeGeometry(0.11, 0.14, 4, 1, true).rotateX(Math.PI + 0.18).rotateY(Math.PI / 4), m.hair, 0, 0.155, 0.35);
  for (const s of [-1, 1]) {
    put(
      head,
      new THREE.ConeGeometry(0.09, 0.13, 4, 1, true).rotateX(Math.PI + 0.16).rotateZ(s * -0.44).rotateY(Math.PI / 4),
      m.hair,
      s * 0.17,
      0.168,
      0.305,
    );
    // Angled chin-hugging cheek guard plates framing the smile cleanly.
    put(head, new THREE.ConeGeometry(0.11, 0.26, 4, 1, true).scale(0.62, 1, 1.15).rotateX(Math.PI).rotateZ(s * -0.24), m.armor, s * 0.3, -0.14, 0.21);
    // Iconic Legends headphone ear-pods + swept crimson wing fins.
    put(
      head,
      heroLathe([[0.138, -0.045], [0.132, 0.045], [0, 0.062]], 5).rotateZ(s * -Math.PI / 2),
      m.accent,
      s * 0.365,
      0.0,
      -0.01,
    );
    put(head, new THREE.ConeGeometry(0.085, 0.28, 4, 1, true).scale(0.42, 1, 1.15).rotateX(-0.24).rotateZ(s * -0.16), m.red, s * 0.435, 0.13, -0.04);
  }
  if (close) {
    // Swept cheek rails, stepped ear cups, jewel and enamel ridge running down the nape.
    for (const s of [-1, 1]) {
      put(head, plate(0.082, 0.156, 0.145, 0.26, 0.32, -0.096, s * 0.071).rotateX(-0.19), m.armor, s * 0.29, -0.089, 0.178);
      put(head, new THREE.CylinderGeometry(0.151, 0.16, 0.105, 10).rotateZ(-s * Math.PI / 2), m.armorDark, s * 0.405, 0.01, 0);
      put(head, new THREE.CylinderGeometry(0.106, 0.127, 0.034, 10).rotateZ(-s * Math.PI / 2), m.accent, s * 0.47, 0.01, 0);
      put(head, new THREE.CircleGeometry(0.073, 8).rotateY(s * Math.PI / 2), m.red, s * 0.489, 0.01, 0);
    }
    put(head, new THREE.OctahedronGeometry(0.076).scale(0.84, 1.22, 0.52), m.red, 0, 0.296, 0.365);
    put(head, plate(0.094, 0.094, 0.16, 0.122, 0.38, 0.131), m.accent, 0, 0.178, -0.467);
  }
  // Conformal painted face decal lifted slightly off the head's exact front facets.
  put(head, curvedFacePatch(FACE_PATCH_OFFSET, dome), m.face, 0, 0, 0);

  return { body, legL: left.leg, legR: right.leg, kneeL: left.knee, kneeR: right.knee, armL, armR, head };
}

/**
 * Keep the big crown shapes even on LOW. Mount extra bevels and enamel inlays
 * on the same pivots and paints so close-ups stay within the overlay budget.
 */
export function addHeroIdentityParts(id: string, body: THREE.Group, head: THREE.Group, m: HeroMatSet, close = false): void {
  const plate = close ? bevelPlate : heroTaperBox;
  // Deliberately different negative space above and behind each helmet.
  for (const side of [-1, 1]) {
    const fin = (x: number, y: number, z: number, h: number, w: number, sweep: number, flare: number, mat: RetroMaterial) =>
      put(head, plate(w, w * 1.52, w * 0.3, w * 0.58, h, -sweep, side * flare), mat, side * x, y, z);
    switch (id) {
      case 'rookie': // swept-back scarlet rudders
        fin(0.423, 0.148, 0.009, 0.325, 0.104, 0.257, 0.077, m.red);
        if (close) fin(0.417, 0.115, -0.072, 0.214, 0.076, 0.292, 0.055, m.accent);
        break;
      case 'bulwark':
        put(body, plate(0.25, 0.58, 0.172, 0.474, 0.29), m.armorDark, side * 0.559, 1.236, -0.066);
        fin(0.284, 0.322, -0.078, 0.303, 0.181, 0.037, 0.108, m.accent);
        break;
      case 'dash':
        fin(0.39, 0.18, -0.052, 0.386, 0.154, 0.55, 0.16, m.red);
        fin(0.394, 0.074, -0.095, 0.21, 0.112, 0.41, 0.156, m.accent);
        break;
      case 'ace':
        fin(0.128, 0.414, 0.266, 0.306, 0.115, 0.152, 0.42, m.accent);
        break;
      case 'duelist':
        if (side < 0) {
          put(head, plate(0.188, 0.135, 0.25, 0.17, 0.446, -0.174, -0.08).rotateZ(0.35), m.red, -0.26, 0.405, -0.091);
          put(head, new THREE.ConeGeometry(0.165, 0.34, 5).rotateX(-0.66).rotateZ(0.45), m.accent, -0.436, 0.748, -0.34);
        }
        break;
      case 'furnace':
        put(body, new THREE.CylinderGeometry(0.134, 0.108, 0.686, 6, 1, true).rotateZ(-side * 0.15), m.armorDark, side * 0.39, 1.505, -0.359);
        put(body, new THREE.CylinderGeometry(0.136, 0.145, 0.11, 6), m.red, side * 0.443, 1.809, -0.359);
        break;
      case 'twin':
        fin(0.327, 0.372, -0.032, 0.52, 0.202, 0.208, 0.045, side < 0 ? m.accent : m.armorDark);
        break;
      case 'ronin':
        put(body, plate(0.34, 0.49, 0.25, 0.38, 0.114).rotateZ(-side * 0.5), m.accent, side * 0.478, 1.22, -0.026);
        break;
      case 'tinker':
        fin(0.35, 0.18, -0.11, 0.24, 0.222, 0.065, 0.12, m.armorDark);
        break;
      case 'medic':
        fin(0.415, 0.156, -0.081, 0.218, 0.14, 0.182, 0.146, m.accent);
        break;
      case 'brawler':
        fin(0.196, 0.365, -0.034, 0.349, 0.157, 0.126, 0.14, m.armorDark);
        break;
    }
  }
  switch (id) {
    case 'rookie':
      // Sleek scout thruster wing-pack fin & bright chest collar chevron so Rookie looks crisp too.
      put(body, heroTaperBox(0.36, 0.18, 0.28, 0.14, 0.26), m.armorDark, 0, 1.0, -0.28);
      put(body, heroTaperBox(0.18, 0.08, 0.3, 0.06, 0.1), m.accent, 0, 1.18, -0.28);
      break;
    case 'bulwark':
      // Oversized sloped fortress pauldrons, heavy front tower chest slab, jaw guards & crown bar.
      for (const s of [-1, 1]) {
        put(body, heroTaperBox(0.38, 0.54, 0.28, 0.44, 0.28).rotateZ(s * -0.12), m.armor, s * 0.44, 1.2, 0);
        put(body, heroTaperBox(0.32, 0.48, 0.3, 0.46, 0.065).rotateZ(s * -0.12), m.accent, s * 0.45, 1.35, 0);
        put(head, heroTaperBox(0.14, 0.28, 0.12, 0.22, 0.28), m.armorDark, s * 0.34, -0.13, 0.12);
      }
      put(body, heroTaperBox(0.48, 0.12, 0.58, 0.14, 0.32), m.armorDark, 0, 0.99, 0.27);
      put(body, heroTaperBox(0.34, 0.14, 0.42, 0.14, 0.085), m.accent, 0, 1.11, 0.28);
      put(head, heroTaperBox(0.56, 0.16, 0.46, 0.12, 0.1), m.accent, 0, 0.28, 0.3);
      break;
    case 'dash':
      // High racing cowl scarf, twin swept wind-ribbon tails & forward-swept aero ear winglets.
      put(body, heroTaperBox(0.54, 0.44, 0.6, 0.46, 0.13), m.red, 0, 1.24, -0.01);
      put(body, heroTaperBox(0.22, 0.88, 0.12, 0.88, 0.065).rotateX(-0.28).rotateY(-0.26), m.red, -0.13, 1.1, -0.6);
      put(body, heroTaperBox(0.17, 0.68, 0.09, 0.68, 0.06).rotateX(-0.46).rotateY(0.24), m.accent, 0.12, 1.12, -0.52);
      for (const s of [-1, 1]) {
        put(head, new THREE.ConeGeometry(0.1, 0.46, 4).rotateX(-0.72).rotateZ(s * -0.24), m.armor, s * 0.38, 0.24, -0.18);
      }
      break;
    case 'ace':
      // Iconic commander V-fin spire antenna, sleek side targeting monocle & winged flight booster.
      put(head, new THREE.CylinderGeometry(0.022, 0.04, 0.48, 4, 1, true).rotateZ(-0.24), m.accent, 0.25, 0.56, -0.05);
      put(head, new THREE.OctahedronGeometry(0.09, 0), m.red, 0.31, 0.81, -0.05);
      put(head, new THREE.ConeGeometry(0.055, 0.34, 4).rotateZ(0.68).rotateX(0.2), m.accent, -0.18, 0.48, 0.14);
      put(head, heroTaperBox(0.22, 0.11, 0.24, 0.12, 0.14), m.armorDark, -0.25, 0.01, 0.33);
      put(head, new THREE.BoxGeometry(0.14, 0.075, 0.12), m.accent, -0.25, 0.01, 0.35);
      put(body, heroTaperBox(0.38, 0.22, 0.46, 0.18, 0.34), m.armorDark, 0, 1.0, -0.28);
      for (const s of [-1, 1]) {
        put(body, heroTaperBox(0.32, 0.07, 0.18, 0.05, 0.16).rotateZ(s * 0.42).rotateY(s * -0.28), m.accent, s * 0.34, 1.12, -0.34);
      }
      break;
    case 'duelist':
      // Aristocratic split swallowtail mantle with crisp gold hem (complements mech scarf & feather plume).
      for (const s of [-1, 1]) {
        put(body, heroTaperBox(0.22, 0.065, 0.34, 0.065, 0.82).rotateX(0.34).rotateZ(s * 0.12), m.red, s * 0.17, 0.84, -0.39);
        put(body, heroTaperBox(0.33, 0.072, 0.31, 0.072, 0.08).rotateX(0.34).rotateZ(s * 0.12), m.accent, s * 0.21, 0.47, -0.51);
      }
      break;
    case 'furnace':
      // Riveted iron firebox boiler pack with ember hearth lattice (complements mech chimney & grate).
      put(body, heroTaperBox(0.66, 0.4, 0.56, 0.36, 0.56), m.armorDark, 0, 0.98, -0.36);
      put(body, new THREE.BoxGeometry(0.4, 0.28, 0.05), m.red, 0, 0.98, -0.57);
      put(body, heroTaperBox(0.68, 0.42, 0.66, 0.4, 0.075), m.accent, 0, 0.72, -0.36);
      put(body, new THREE.BoxGeometry(0.06, 0.32, 0.07), m.accent, 0, 0.98, -0.58);
      break;
    case 'twin':
      // Crisp harlequin split chest carapace, offset mirror forehead crest & rear balance fins.
      put(body, heroTaperBox(0.21, 0.07, 0.28, 0.08, 0.33), m.accent, -0.14, 1.0, 0.24);
      put(body, heroTaperBox(0.21, 0.07, 0.28, 0.08, 0.33), m.armorDark, 0.14, 1.0, 0.24);
      put(head, heroTaperBox(0.1, 0.09, 0.07, 0.07, 0.22).rotateZ(0.18), m.accent, -0.13, 0.34, 0.25);
      put(body, heroTaperBox(0.28, 0.14, 0.18, 0.12, 0.24), m.accent, -0.14, 1.02, -0.28);
      break;
    case 'ronin':
      // Layered flared sode shoulder armour skirts echoing the straw kasa hat & katana silhouette.
      for (const s of [-1, 1]) {
        put(body, heroTaperBox(0.28, 0.36, 0.2, 0.28, 0.22).rotateZ(s * -0.48), m.armorDark, s * 0.42, 1.2, 0);
      }
      put(body, heroTaperBox(0.2, 0.28, 0.14, 0.22, 0.18).rotateZ(0.28), m.accent, -0.31, 0.7, 0.02);
      break;
    case 'tinker':
      // Angled utility belt satchel packs flanking the waist (complements goggles, cog backpack & wrench).
      for (const s of [-1, 1]) {
        put(body, heroTaperBox(0.16, 0.24, 0.14, 0.22, 0.19), m.armorDark, s * 0.31, 0.72, 0.03);
      }
      put(body, new THREE.BoxGeometry(0.18, 0.12, 0.09), m.accent, 0.24, 0.73, 0.18);
      break;
    case 'medic':
      // Clean sloped triage shoulder capelet pads framing the white field cap & green med beam.
      for (const s of [-1, 1]) {
        put(body, heroTaperBox(0.26, 0.36, 0.18, 0.28, 0.14).rotateZ(s * -0.36), m.accent, s * 0.41, 1.23, 0);
      }
      put(body, heroTaperBox(0.18, 0.22, 0.16, 0.2, 0.16), m.red, -0.29, 0.72, 0.04);
      break;
    case 'brawler':
      // Compact raised fighter collar guard & flared shoulder caps (leaves generous headroom under 1000 tris with gloves).
      put(body, heroTaperBox(0.56, 0.42, 0.64, 0.46, 0.12), m.armorDark, 0, 1.24, -0.02);
      put(body, heroTaperBox(0.42, 0.16, 0.32, 0.14, 0.22), m.accent, 0, 1.04, -0.28);
      break;
  }
}

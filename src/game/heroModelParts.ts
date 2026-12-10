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
 * Low-poly Mega Man Legends hero geometry primitives and per-hero silhouette kits.
 *
 * Every solid hero stays well inside the 400-1000 triangle budget both standalone
 * (base + identity kit) and after `attachHeroGear()` adds mechanic pieces.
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
 * Face decal built directly from the two front coplanar facet columns of the head's
 * 8-segment `LatheGeometry` (`phi` in `[-PI/4, +PI/4]`), preserving every interior
 * profile hinge ring (`y = -0.10, +0.11`) and shifted strictly outward by `offset`
 * so brows, eyes, nose and mouth sit cleanly outside the skin at every angle.
 */
export function curvedFacePatch(offset: number = FACE_PATCH_OFFSET): THREE.BufferGeometry {
  const dPhi = (Math.PI * 2) / FACE_DOME_SEGS;
  const phiStops = [-dPhi, 0, dPhi];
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
 * Construct the articulated chunky 3-head adventurer rig (~600 tris before merging):
 * - Two-segment legs (`leg` hip pivot -> `knee` boot pivot) for 2-bone slope/step IK.
 *   Planted sole rests cleanly at world y = 0 (0.62 - 0.27 - 0.35 = 0).
 * - Sculpted bell-bottom greaves, V-tapered vest, bulbous Mega Buster arm cannon,
 *   single-shell Legends cowl helmet with spiky swept hair bangs and curved face patch.
 */
export function buildBaseHeroJoints(m: HeroMatSet): BuiltHeroJoints {
  const body = new THREE.Group();

  // --- Articulated legs: hip at y = 0.62, knee at local y = -0.27, sole at local y = -0.35 ---
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.rotation.order = 'ZXY';
    leg.position.set(0.2 * side, 0.62, 0);
    // Chunky tapered undersuit thigh matching the three-head toy proportion.
    put(leg, new THREE.CylinderGeometry(0.122, 0.112, 0.3, 4, 1, true).rotateY(Math.PI / 4), m.suit, 0, -0.15, 0);

    const knee = new THREE.Group();
    knee.position.set(0, -0.27, 0);
    leg.add(knee);
    // Iconic flared Mega Man Legends bell-bottom boot cuff and greave.
    put(knee, new THREE.CylinderGeometry(0.145, 0.125, 0.085, 5, 1, true), m.accent, 0, -0.02, 0.03);
    put(
      knee,
      heroLathe([[0.225, -0.28], [0.155, -0.14], [0.105, 0.01]], 6).scale(0.92, 1, 1.24),
      m.armor,
      0,
      0,
      0.04,
    );
    // Grounded bevelled accent boot sole & heel bumper spur (bottom flush with y = -0.35).
    put(knee, heroTaperBox(0.38, 0.56, 0.31, 0.45, 0.08), m.accent, 0, -0.31, 0.03);
    put(knee, new THREE.CylinderGeometry(0.11, 0.145, 0.12, 4, 1, true), m.armorDark, 0, -0.21, -0.19);
    return { leg, knee };
  };
  const left = makeLeg(-1);
  const right = makeLeg(1);
  body.add(left.leg, right.leg);

  // --- Sculpted V-tapered torso (4 materials keep merged mesh count lean for RigOverlay) ---
  put(body, new THREE.CylinderGeometry(0.26, 0.22, 0.18, 4, 1, true).rotateY(Math.PI / 4).scale(1.18, 1, 0.88), m.suit, 0, 0.77, 0); // agile undersuit waist
  put(body, new THREE.CylinderGeometry(0.22, 0.28, 0.1, 5, 1, true), m.suit, 0, 1.22, 0); // snug neck collar
  put(body, heroTaperBox(0.42, 0.29, 0.63, 0.43, 0.43), m.armor, 0, 1.0, 0); // heroic breastplate carapace
  put(body, heroTaperBox(0.34, 0.26, 0.48, 0.36, 0.16), m.armor, 0, 0.69, 0); // armoured hip brief
  put(body, heroTaperBox(0.22, 0.08, 0.38, 0.09, 0.23), m.accent, 0, 1.01, 0.21); // angled chest bib plate
  put(body, heroTaperBox(0.15, 0.08, 0.18, 0.08, 0.1), m.accent, 0, 0.72, 0.19); // belt buckle clasp
  put(body, new THREE.OctahedronGeometry(0.085, 0).scale(1.05, 1.0, 0.55), m.red, 0, 1.02, 0.26); // faceted core gem
  // Twin rear thruster vents for crisp back-angle readability at gameplay zoom.
  for (const s of [-1, 1]) {
    put(body, new THREE.CylinderGeometry(0.085, 0.06, 0.24, 4, 1, true).rotateX(0.12), m.suit, s * 0.15, 1.02, -0.24);
  }

  // --- Arms: rounded dome pauldrons, slender tech sleeves, gauntlet + bulbous Mega Buster ---
  const makeArm = (side: -1 | 1, cannon: boolean) => {
    const arm = new THREE.Group();
    arm.position.set(0.39 * side, 1.12, 0);
    // Rounded flared shoulder pauldron + dark inner cuff lip.
    put(arm, heroLathe([[0.195, -0.09], [0.175, 0.055], [0, 0.165]], 6), m.armor, 0.02 * side, 0.01, 0);
    put(arm, new THREE.CylinderGeometry(0.15, 0.165, 0.055, 5, 1, true), m.armorDark, 0.02 * side, -0.1, 0);
    put(arm, new THREE.CylinderGeometry(0.072, 0.068, 0.24, 4, 1, true), m.suit, 0.03 * side, -0.21, 0);
    if (cannon) {
      // Swelling tear-drop Mega Buster silhouette along -Y.
      put(
        arm,
        heroLathe([[0.13, -0.63], [0.205, -0.5], [0.21, -0.35], [0.105, -0.21]], 6),
        m.armor,
        0.04 * side,
        0,
        0,
      );
      put(arm, new THREE.CylinderGeometry(0.145, 0.155, 0.085, 6, 1, true), m.accent, 0.04 * side, -0.66, 0);
      put(arm, new THREE.CircleGeometry(0.135, 6).rotateX(Math.PI / 2), m.suit, 0.04 * side, -0.702, 0);
      put(arm, new THREE.CylinderGeometry(0.032, 0.042, 0.24, 4, 1, true), m.accent, 0.04 * side, -0.42, 0.2);
    } else {
      put(arm, new THREE.CylinderGeometry(0.11, 0.145, 0.085, 4, 1, true).rotateY(Math.PI / 4), m.accent, 0.03 * side, -0.3, 0.01);
      put(arm, heroTaperBox(0.2, 0.25, 0.24, 0.24, 0.24), m.armor, 0.03 * side, -0.44, 0.02);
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
  put(head, heroLathe(FACE_DOME_PROFILE, FACE_DOME_SEGS), m.skin);
  // Sculpted single-shell helmet cowl sweeping low over the rear nape (zero double-sphere overlap).
  const cowl = put(
    head,
    heroLathe([[0.415, -0.04], [0.424, 0.14], [0.335, 0.31], [0, 0.42]], 8),
    m.armor,
    0,
    0.04,
    -0.025,
  );
  cowl.rotation.x = -0.34;
  put(head, heroTaperBox(0.58, 0.22, 0.72, 0.24, 0.32, -0.03), m.armorDark, 0, -0.11, -0.22);
  // Classic centre ridge stripe echoing the pixel-art HUD portrait + subtle brow bevel.
  put(head, heroTaperBox(0.16, 0.66, 0.11, 0.5, 0.12, -0.04), m.accent, 0, 0.42, -0.02);
  put(head, heroTaperBox(0.15, 0.08, 0.12, 0.06, 0.16), m.accent, 0, 0.28, 0.32);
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
  // Conformal painted face decal lifted slightly off the head's exact front facets.
  put(head, curvedFacePatch(FACE_PATCH_OFFSET), m.face, 0, 0, 0);

  return { body, legL: left.leg, legR: right.leg, kneeL: left.knee, kneeR: right.knee, armL, armR, head };
}

/**
 * Populate per-hero sculpted silhouette add-ons (kept compact so every hero fits
 * cleanly inside the 400-1000 triangle budget even when paired with `attachHeroGear`).
 * All 11 heroes receive unmistakable front, side and 58-degree top-down identity cues.
 */
export function addHeroIdentityParts(id: string, body: THREE.Group, head: THREE.Group, m: HeroMatSet): void {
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

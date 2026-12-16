import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRetroMaterial, type RetroMaterial } from '../render/retroMaterial';
import { SKIN_BY_ID, type SkinDef } from '../data/skins';
import { renderQuality } from '../render/quality';
import { deathFall, toLocal, wrapAngle } from './animMath';
import {
  EXPRESSIONS,
  FACE_SIZE,
  HERO_FACE_STYLES,
  faceTexture,
  heroFaceStyle,
  renderFaceSheetCanvas,
  type Expression,
  type HeroFaceStyle,
} from './heroModelFaces';
import { heroPaintMaps } from './heroModelTextures';
import { addHeroIdentityParts, bevelPlate, buildBaseHeroJoints, heroTaperBox, type HeroMatSet } from './heroModelParts';
import {
  heroWeightOf,
  newFootGroundSample,
  newHeroProcState,
  newLegIKOut,
  procAnimTuning,
  sampleFootHeights,
  smoothFootSample,
  solveLegIK,
  stepAccelLean,
  stepFlinchHead,
  stepRecoilKick,
  triggerHeroFlinch,
  type FloorSampler,
  type HeroProcState,
} from './procAnim';

export { EXPRESSIONS, FACE_SIZE, HERO_FACE_STYLES, faceTexture, heroFaceStyle, renderFaceSheetCanvas };
export type { Expression, HeroFaceStyle };

/**
 * Chunky armoured adventurer (two geometry tiers, shared three-head proportions):
 * sculpted bevel plates with 32x32 hand-painted nearest-neighbour textures,
 * curved 64x64 painted anime face decal, two-segment legs for slope/step IK and
 * per-hero silhouette kits. Faces +Z; soles rest on y = 0.
 */
const PALETTE = { ...SKIN_BY_ID.classic, skin: '#ffd7b0' };

export interface HeroRig {
  /** Named materials so a skin can recolour the rig in place. */
  mats: { armor: RetroMaterial; armorDark: RetroMaterial; accent: RetroMaterial; suit: RetroMaterial; red: RetroMaterial; hair: RetroMaterial; face: RetroMaterial };
  /** Current face expression (swap with setExpression) and hero personality preset. */
  expression: Expression;
  faceStyle: HeroFaceStyle;
  heroId: string;
  close: boolean;
  /** First draw of a run chooses the shell. AUTO and drop-ins keep it. */
  detailSeed?: number;
  iris: string;
  root: THREE.Group;
  body: THREE.Group; // bobs / leans / pelvis IK drop
  legL: THREE.Group;
  legR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
  materials: RetroMaterial[];
  /** Animation state (presentation only, see animateHero). */
  anim: HeroAnimState;
}

const fullMats = new WeakMap<HeroRig, HeroMatSet>();

// Replace just the centre ornaments on the unmerged cap. Side ear cups
// and nape plates stay on the common joints, including in compact mode.
function buildShell(m: HeroMatSet, close: boolean, id: string) {
  const shell = buildBaseHeroJoints(m, close);
  if (id !== 'rookie') return shell;
  const head = shell.head;
  for (const part of [...head.children]) {
    if (!(part instanceof THREE.Mesh) || part.position.x !== 0 || part.position.z < -.1) continue;
    if (part.material !== m.accent && part.material !== m.red) continue;
    head.remove(part);
    part.geometry.dispose();
  }
  // A curved flight-cap bill, pitched up to keep the eyebrows clear.
  const plate = close ? bevelPlate : heroTaperBox;
  const brim = new THREE.Mesh(plate(.76, .22, .59, .15, .088, -.033), m.accent);
  brim.position.set(0, .237, .345);
  brim.rotation.x = -.18;
  head.add(brim);
  scoutKit(shell.body, head, m, close);
  return shell;
}

// A pair of swept receiver ears with cream insets. Assemble into the
// existing materials so a changed player colour still paints the helmet.
function scoutKit(body: THREE.Group, head: THREE.Group, m: HeroMatSet, close: boolean) {
  const plate = close ? bevelPlate : heroTaperBox;
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(plate(.35, .29, .093, .125, .44, -.19, .125 * s), m.armor);
    ear.position.set(s * .289, .462, -.045);
    head.add(ear);
    const tip = new THREE.Mesh(heroTaperBox(.21, .07, .052, .058, .265, -.143, s * .075), m.accent);
    tip.position.set(s * .302, .469, .066);
    head.add(tip);
    if (close) {
      const socket = new THREE.Mesh(plate(.29, .25, .32, .25, .09, -.035), m.armorDark);
      socket.position.set(s * .301, .334, -.086);
      head.add(socket);
    }
  }
  const pack = new THREE.Mesh(heroTaperBox(.4, .18, .28, .14, .26), m.armorDark);
  pack.position.set(0, 1, -.28);
  body.add(pack);
}

/** `armorColor` tints the suit so co-op players are easy to tell apart; `skin` paints the rest. */
export function createHero(armorColor: string = PALETTE.armor, skin?: SkinDef): HeroRig {
  const materials: RetroMaterial[] = [];
  const maps = heroPaintMaps();
  const mat = (color: string, extra: Parameters<typeof createRetroMaterial>[0] = {}) => {
    const m = createRetroMaterial({ color, ...extra });
    materials.push(m);
    return m;
  };

  const armor = mat(armorColor, { map: maps.armor });
  const armorDark = mat(darker(armorColor), { map: maps.armorDark });
  const accent = mat(skin?.accent ?? PALETTE.accent, { map: maps.accent });
  const skinMat = mat(PALETTE.skin, { map: maps.skin, unlit: 0.5 });
  const suit = mat(skin?.suit ?? PALETTE.suit, { map: maps.suit });
  const red = mat(skin?.gem ?? PALETTE.gem, { map: maps.gem, unlit: 0.67 });
  const hair = mat(skin?.hair ?? PALETTE.hair, { map: maps.hair });
  const iris = skin?.iris ?? PALETTE.iris;
  const faceStyle: HeroFaceStyle = 'bright';
  const face = mat('#ffffff', { map: faceTexture('normal', iris, faceStyle), alphaTest: 0.5, unlit: 0.62 });

  armor.userData.v3 = { roughness: 0.34, metal: 0.22, rim: 0.78, outline: true, toon: 4 };
  armorDark.userData.v3 = { roughness: 0.41, metal: 0.34, rim: 0.52, outline: true };
  accent.userData.v3 = { roughness: 0.26, metal: 0.55, rim: 0.61, outline: true };
  red.userData.v3 = { roughness: 0.18, rim: 0.5, emissive: skin?.gem ?? PALETTE.gem, emissiveIntensity: 1.25 };
  // Material roles survive wardrobe paint swaps and expression changes.
  skinMat.userData.heroSurface = 'skin';
  face.userData.heroSurface = 'face';
  skinMat.userData.v3 = { roughness: 0.75, rim: 0.28, outline: false, toon: 0 };
  face.userData.v3 = { roughness: 1, rim: 0, outline: false, toon: 0 };
  hair.userData.v3 = { roughness: 0.61, rim: 0.38, outline: true };
  suit.userData.v3 = { roughness: 0.84, rim: 0.44, outline: true };
  const matSet: HeroMatSet = { armor, armorDark, accent, skin: skinMat, suit, red, hair, face };
  const root = new THREE.Group();
  const joints = buildShell(matSet, false, 'rookie');
  root.add(joints.body);

  for (const joint of [joints.body, joints.head, joints.armL, joints.armR, joints.legL, joints.legR, joints.kneeL, joints.kneeR]) {
    mergeJoint(joint);
  }
  root.traverse(o => {
    if (o instanceof THREE.Mesh) o.userData.shell = true;
  });

  const rig: HeroRig = {
    mats: { armor, armorDark, accent, suit, red, hair, face },
    expression: 'normal',
    faceStyle,
    heroId: 'rookie',
    close: false,
    iris,
    root,
    ...joints,
    materials,
    anim: newAnimState(),
  };
  fullMats.set(rig, matSet);
  return rig;
}

/** Merge only direct mesh children: animation pivots and skin material identities stay intact. */
function mergeJoint(joint: THREE.Group): void {
  const buckets = new Map<THREE.Material, THREE.Mesh[]>();
  for (const child of joint.children) {
    if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) continue;
    child.castShadow = !child.material.uniforms?.uAlphaTest?.value;
    const list = buckets.get(child.material) ?? [];
    list.push(child);
    buckets.set(child.material, list);
  }
  for (const [material, parts] of buckets) {
    if (parts.length < 2) continue;
    const geometries = parts.map((p) => {
      p.updateMatrix();
      const g = (p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone()).applyMatrix4(p.matrix);
      joint.remove(p);
      p.geometry.dispose();
      return g;
    });
    const merged = mergeGeometries(geometries)!;
    const geometry = mergeVertices(merged);
    merged.dispose();
    for (const g of geometries) g.dispose();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    joint.add(mesh);
  }
}

const silhouettes = new WeakMap<HeroRig, { id: string; parts: THREE.Mesh[] }>();

const joints = ['body', 'head', 'armL', 'armR', 'legL', 'legR', 'kneeL', 'kneeR'] as const;

/**
 * Refit the shell at run setup. Preserve animation pivots,
 * expression, recolours, mechanic gear and wardrobe (including hidden parts).
 * Retiring geometry here also releases its GPU storage on a downgrade.
 */
export function setHeroDetail(rig: HeroRig, close: boolean): void {
  if (rig.close === close) return;
  rig.close = close;
  refitShell(rig, rig.heroId);
  fitIdentity(rig, rig.heroId);
}

function refitShell(rig: HeroRig, id: string) {
  const next = buildShell(fullMats.get(rig)!, rig.close, id);
  for (const key of joints) {
    const target = rig[key];
    for (let i = target.children.length - 1; i >= 0; i--) {
      const old = target.children[i];
      if (!(old instanceof THREE.Mesh) || !old.userData.shell) continue;
      target.remove(old);
      old.geometry.dispose();
    }
    mergeJoint(next[key]);
    for (const part of [...next[key].children]) {
      if (!(part instanceof THREE.Mesh)) continue;
      part.userData.shell = true;
      target.add(part);
    }
  }
}

/** Hero identity is independent of the wardrobe. Called on every machine when the hero changes. */
export function setHeroModel(rig: HeroRig, id: string): void {
  if (silhouettes.get(rig)?.id === id) return;
  if ((id === 'rookie') !== (rig.heroId === 'rookie')) refitShell(rig, id);
  fitIdentity(rig, id);
}

function fitIdentity(rig: HeroRig, id: string): void {
  const old = silhouettes.get(rig);
  for (const m of old?.parts ?? []) {
    m.removeFromParent();
    m.geometry.dispose();
  }
  // Restore the base palette after switching away from Twin.
  for (const joint of [rig.legL, rig.legR, rig.armL]) {
    joint.traverse((o) => {
      if (o instanceof THREE.Mesh && o.userData.baseMaterial) o.material = o.userData.baseMaterial;
    });
  }
  const body = new THREE.Group();
  const head = new THREE.Group();
  const m = fullMats.get(rig) ?? { ...rig.mats, skin: rig.mats.accent };
  if (id === 'twin') {
    for (const joint of [rig.legL, rig.armL]) {
      joint.traverse((o) => {
        if (o instanceof THREE.Mesh && o.material === m.armor) {
          o.userData.baseMaterial = o.material;
          o.material = m.accent;
        }
      });
    }
  }
  if (id !== 'rookie') addHeroIdentityParts(id, body, head, m, rig.close);
  mergeJoint(body);
  mergeJoint(head);
  const parts = [...body.children, ...head.children] as THREE.Mesh[];
  for (const child of [...body.children]) rig.body.add(child);
  for (const child of [...head.children]) rig.head.add(child);
  silhouettes.set(rig, { id, parts });
  rig.heroId = id;
  const style = heroFaceStyle(id);
  if (rig.faceStyle !== style) {
    rig.faceStyle = style;
    setExpression(rig, rig.expression, true);
  }
  rig.root.userData.modelRevision = (rig.root.userData.modelRevision ?? 0) + 1;
}

function darker(c: string): string {
  return '#' + new THREE.Color(c).multiplyScalar(0.68).getHexString();
}

/** Recolour a rig in place (wardrobe preview, joining players). */
export function applySkin(rig: HeroRig, armorColor: string, skin: SkinDef): void {
  rig.mats.armor.uniforms.uColor.value.set(armorColor);
  rig.mats.armorDark.uniforms.uColor.value.set(darker(armorColor));
  rig.mats.accent.uniforms.uColor.value.set(skin.accent);
  rig.mats.suit.uniforms.uColor.value.set(skin.suit);
  rig.mats.red.uniforms.uColor.value.set(skin.gem);
  rig.mats.red.userData.v3.emissive = skin.gem;
  rig.mats.hair.uniforms.uColor.value.set(skin.hair);
  rig.iris = skin.iris;
  setExpression(rig, rig.expression, true);
}

export function setExpression(rig: HeroRig, e: Expression, force = false): void {
  if (rig.expression === e && !force) return;
  rig.expression = e;
  rig.mats.face.uniforms.uMap.value = faceTexture(e, rig.iris, rig.faceStyle);
}

// ------------------------------------------------------------------ animation

/** What the hero is doing this frame. Owned and mutated in place by Player (no per-frame allocation). */
export interface HeroPose {
  dt: number;
  /** World velocity divided by the run speed. */
  vx: number;
  vz: number;
  /** Root yaw (the hero faces its aim). */
  facing: number;
  /** 1 right after a shot, decaying to 0. */
  recoil: number;
  dashing: boolean;
  /** > 0 right after a hit (rising edge starts a flinch). */
  hurtFlash: number;
  /** World direction the last hit pushed the hero (unit, or 0 when unknown). */
  hitX: number;
  hitZ: number;
  /** Relative hit heaviness (1 = standard hit, 0.35 = graze, 1.5 = chunk). */
  hitStrength: number;
  /** Interpolated world ground coordinates and optional heightfield for 2-bone foot IK. */
  x: number;
  z: number;
  floorY: number;
  grounded: boolean;
  heights?: FloorSampler;
  /** Optional mass override (0 = derive from rig hero id and build width). */
  weight: number;
  dead: boolean;
  cheer: boolean;
  /** Squash spring (positive = stretch up) and build proportions. */
  sq: number;
  bw: number;
  bh: number;
}

export function newPose(): HeroPose {
  return {
    dt: 0,
    vx: 0,
    vz: 0,
    facing: 0,
    recoil: 0,
    dashing: false,
    hurtFlash: 0,
    hitX: 0,
    hitZ: 0,
    hitStrength: 1,
    x: 0,
    z: 0,
    floorY: 0,
    grounded: true,
    weight: 0,
    dead: false,
    cheer: false,
    sq: 0,
    bw: 1,
    bh: 1,
  };
}

/** Smoothed animation state per rig. */
export interface HeroAnimState {
  time: number;
  /** Walk cycle phase (radians) and smoothed speed 0..1. */
  phase: number;
  speed: number;
  /** Smoothed move direction in the rig's local frame (forward, side). */
  mf: number;
  ms: number;
  /** Lean into movement (radians). */
  leanF: number;
  leanS: number;
  /** Two-handed aim stance while firing, 0..1. */
  fire: number;
  /** Dash pose, 0..1. */
  dash: number;
  /** Hurt flinch amount and its local push direction. */
  flinch: number;
  flF: number;
  flS: number;
  prevFlash: number;
  /** Seconds since death (0 while alive) and since the victory pose started. */
  deathT: number;
  cheerT: number;
  cheerK: number;
  /** Persistent slope-IK, inertial acceleration lean, recoil slide and head-whip state. */
  proc: HeroProcState;
}

function newAnimState(): HeroAnimState {
  return {
    time: 0,
    phase: 0,
    speed: 0,
    mf: 1,
    ms: 0,
    leanF: 0,
    leanS: 0,
    fire: 0,
    dash: 0,
    flinch: 0,
    flF: -1,
    flS: 0,
    prevFlash: 0,
    deathT: 0,
    cheerT: 0,
    cheerK: 0,
    proc: newHeroProcState(),
  };
}

/** Animation knobs. */
export const heroAnimTuning = {
  scale: 1.29, // visual only, include in IK sampling and sole targets
  gazeLift: 0.39,
  stepHz: 1.45, // walk cycles per second when barely moving
  runHz: 1.0, // extra cycles per second at full run speed
  legSwing: 0.95, // leg swing scale at full speed
  armSwing: 0.85,
  bob: 0.1,
  leanFwd: 0.22,
  leanSide: 0.16,
  dashLean: 0.52,
  dashStretch: 0.35,
  flinch: 0.5,
};

const loc = { f: 0, s: 0 };
const fall = { y: 0, back: 0, tilt: 0 };
const footSample = newFootGroundSample();
const ikL = newLegIKOut();
const ikR = newLegIKOut();
const bodyQuat = new THREE.Quaternion();
const bodyMat = new THREE.Matrix4();
const invBodyMat = new THREE.Matrix4();
const hipVec = new THREE.Vector3();
const footVec = new THREE.Vector3();
const ease = (rate: number, dt: number) => (dt <= 0 ? 0 : 1 - Math.exp(-rate * dt));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Minimum downward shift of `body` along root Y (metres >= 0) so `hipX` can reach root-space `(fx, fy, fz)`. */
function requiredPelvisDrop(
  hipX: number,
  hipY: number,
  fx: number,
  fy: number,
  fz: number,
  rMax: number,
): number {
  hipVec.set(hipX, hipY, 0).applyMatrix4(bodyMat);
  const e = invBodyMat.elements;
  const dx = fx - hipVec.x;
  const dy = fy - hipVec.y;
  const dz = fz - hipVec.z;
  const rx = e[0] * dx + e[4] * dy + e[8] * dz;
  const ry = e[1] * dx + e[5] * dy + e[9] * dz;
  const rz = e[2] * dx + e[6] * dy + e[10] * dz;
  const c = rx * rx + ry * ry + rz * rz - rMax * rMax;
  if (c <= 0) return 0;
  // Moving body down by h >= 0 moves target-minus-hip by (0, +h, 0) in root space.
  const ux = e[4];
  const uy = e[5];
  const uz = e[6];
  const a = ux * ux + uy * uy + uz * uz;
  if (a <= 1e-8) return 0;
  const b = -(rx * ux + ry * uy + rz * uz);
  const disc = b * b - a * c;
  return disc >= 0 ? Math.max(0, (b - Math.sqrt(disc)) / a) : Math.max(0, b / a);
}

/**
 * Procedural hero animation: 2-bone analytical leg IK over slopes and steps,
 * walk/run stride, inertial weight-scaled lean into movement and braking,
 * idle breathing, sliding arm-buster recoil, directional weight-scaled hurt
 * flinch with delayed head whip, dash lunge, victory spin-jump and death fall.
 */
export function animateHero(rig: HeroRig, p: HeroPose): void {
  rig.root.userData.crowdCentre = !p.dead;
  const t = heroAnimTuning;
  const pt = procAnimTuning;
  const a = rig.anim;
  const pr = a.proc;
  const dt = Math.max(0, Math.min(p.dt, 0.05));
  if (dt === 0) return;
  a.time += dt;
  const bw = p.bw * t.scale;
  const weight = p.weight > 0 ? p.weight : heroWeightOf(rig.heroId, p.bw);
  const invLeanW = 1 / Math.pow(weight, 0.35);

  // --- Inputs, smoothed ---
  toLocal(p.vx, p.vz, p.facing, loc);
  const spd = Math.hypot(p.vx, p.vz);
  a.speed += ((p.dashing ? a.speed : Math.min(1, spd)) - a.speed) * ease(12, dt);
  const s = a.speed;
  if (spd > 0.05) {
    const l = Math.hypot(loc.f, loc.s);
    a.mf += (loc.f / l - a.mf) * ease(10, dt);
    a.ms += (loc.s / l - a.ms) * ease(10, dt);
  }
  const ml = Math.hypot(a.mf, a.ms) || 1;
  const mf = a.mf / ml;
  const ms = a.ms / ml;
  const fwd = Math.max(-1, Math.min(1, loc.f));
  const side = Math.max(-1, Math.min(1, loc.s));
  const leanRate = 8 / Math.pow(weight, 0.25);
  a.leanF += (fwd * t.leanFwd * invLeanW * (fwd < 0 ? 0.6 : 1) - a.leanF) * ease(leanRate, dt);
  a.leanS += (side * t.leanSide * invLeanW - a.leanS) * ease(leanRate, dt);
  stepAccelLean(pr, p.vx, p.vz, p.facing, weight, dt);

  a.dash += ((p.dashing ? 1 : 0) - a.dash) * ease(p.dashing ? 30 : 9, dt);
  a.fire += ((p.recoil > 0.12 ? 1 : 0) - a.fire) * ease(p.recoil > 0.12 ? 14 : 2.5, dt);
  if (p.hurtFlash > 0 && a.prevFlash <= 0) {
    a.flinch = 1;
    triggerHeroFlinch(pr, p.hitStrength || 1, weight);
    if (p.hitX !== 0 || p.hitZ !== 0) {
      toLocal(p.hitX, p.hitZ, p.facing, loc);
      a.flF = loc.f;
      a.flS = loc.s;
    } else {
      a.flF = -1;
      a.flS = 0;
    }
  }
  a.prevFlash = p.hurtFlash;
  a.deathT = p.dead ? a.deathT + dt : 0;
  a.cheerT = p.cheer ? a.cheerT + dt : 0;
  a.flinch *= Math.exp(-(5.5 + weight * 1.4) * dt);
  const headWhip = stepFlinchHead(pr, a.flinch, dt);
  const kick = stepRecoilKick(pr, p.recoil, weight, dt);
  a.cheerK += ((p.cheer ? 1 : 0) - a.cheerK) * ease(6, dt);

  // --- Walk / run cycle with 2-bone analytical foot IK on slopes and steps ---
  a.phase += dt * Math.PI * 2 * (t.stepHz + t.runHz * s) * Math.min(1, s * 4);
  const sinP = Math.sin(a.phase);
  const cosP = Math.cos(a.phase);
  const stride = pt.strideReach * (t.legSwing / 0.95) * s * (0.58 + 0.42 * s);
  const leftFwd = -sinP * stride * mf;
  const rightFwd = sinP * stride * mf;
  const leftSide = -sinP * stride * ms * 0.78;
  const rightSide = sinP * stride * ms * 0.78;
  const liftL = Math.max(0, -cosP) * 0.14 * s;
  const liftR = Math.max(0, cosP) * 0.14 * s;

  const grounded = p.grounded && !p.dashing && !p.dead && !p.cheer;
  sampleFootHeights(p.heights, p.x, p.z, p.floorY, p.facing, bw, leftFwd, rightFwd, footSample, leftSide, rightSide);
  smoothFootSample(pr, footSample, grounded, dt);

  const bh = Math.max(0.5, p.bh * t.scale);
  const bobY = Math.abs(cosP) * t.bob * s;
  const hipBase = pt.hipY + pr.pelvisDrop / bh;
  const downL = hipBase + bobY * 0.35 - pr.leftDy / bh - liftL;
  const downR = hipBase + bobY * 0.35 - pr.rightDy / bh - liftR;
  solveLegIK(leftFwd, leftSide, downL, pt.thighLen, pt.shinLen, ikL);
  solveLegIK(rightFwd, rightSide, downR, pt.thighLen, pt.shinLen, ikR);

  rig.legL.position.y = pt.hipY + ikL.hipLift;
  rig.legR.position.y = pt.hipY + ikR.hipLift;
  rig.legL.rotation.set(ikL.hipX, 0, ikL.hipZ);
  rig.legR.rotation.set(ikR.hipX, 0, ikR.hipZ);
  rig.kneeL.rotation.set(ikL.kneeX, 0, 0);
  rig.kneeR.rotation.set(ikR.kneeX, 0, 0);

  const idle = 1 - Math.min(1, s * 2);
  const breath = Math.sin(a.time * 2.55 * invLeanW);
  const strideBeat = (cosP * cosP - 0.56) * s * invLeanW;
  const body = rig.body;
  const totalLeanF = a.leanF + pr.accLeanF - pr.slopePitch * 0.2;
  const totalLeanS = a.leanS + pr.accLeanS + pr.slopeRoll * 0.14;
  body.position.set(0, bobY + pr.pelvisDrop, 0);
  body.rotation.set(totalLeanF, sinP * 0.11 * s, -totalLeanS + Math.sin(a.time * 0.8) * 0.025 * idle);

  // Left arm swings opposite the left leg; the buster arm tracks forward.
  rig.armL.position.set(-0.39, 1.12 + breath * 0.012 * idle, 0);
  rig.armR.position.set(0.39, 1.12 + breath * 0.012 * idle, 0);
  // Oppose the leading boot, reverse for backpedalling and carry the
  // forward arm a beat longer than the rear arm. Keep the aim arm steady.
  const pump = (sinP - 0.19 * cosP) * s * (mf + 0.38 * Math.abs(ms));
  rig.armL.rotation.set(-pump * t.armSwing - s * 0.22, 0, -(0.1 + 0.14 * s) - (breath * 0.04 + 0.03) * idle);
  rig.armR.rotation.set(-Math.PI / 2 + 0.08 + Math.sin(a.phase * 2) * 0.05 * s + 0.18 * pump * (1 - a.fire), 0, 0);
  rig.head.position.y = 1.49 + breath * 0.018 * idle;
  rig.head.rotation.set(
    -t.gazeLift - totalLeanF * 0.58 + breath * 0.025 * idle,
    -sinP * 0.11 * s + Math.sin(a.time * 0.53) * 0.12 * idle,
    Math.sin(a.phase * 0.5) * 0.05 * s + totalLeanS * 0.2,
  );

  // --- Firing: weight-scaled barrel slide-back, muzzle rise and two-handed brace ---
  const f = a.fire * (1 - 0.58 * s);
  const snap = renderQuality.worldEffects && !rig.root.userData.calmPose ? kick * kick : 0;
  rig.armR.position.z -= kick * pt.recoilSlide + .13 * snap;
  rig.armR.rotation.z += .14 * snap;
  body.rotation.y += .07 * snap;
  rig.armR.rotation.x -= kick * 0.48;
  body.rotation.y += kick * 0.13 - f * 0.1;
  body.rotation.x -= kick * 0.095;
  rig.head.rotation.x -= kick * 0.055;
  rig.armL.rotation.x = lerp(rig.armL.rotation.x, -1.2, f);
  rig.armL.rotation.z = lerp(rig.armL.rotation.z, 0.55, f);
  rig.armL.position.z -= kick * pt.recoilSlide * 0.35 * f;

  // --- Dash: aerodynamic lunge with tucked lead knee and trailing leg swept back ---
  const d = a.dash;
  const stretch = p.dead ? 0 : (0.072 * strideBeat + 0.017 * idle * breath - 0.064 * kick - 0.095 * a.flinch);
  let sx = 1 - stretch * 0.45;
  let sy = 1 + stretch;
  let sz = sx;
  if (d > 0.01) {
    body.rotation.x += mf * t.dashLean * d;
    body.rotation.z -= ms * t.dashLean * 0.8 * d;
    rig.legL.rotation.x = lerp(rig.legL.rotation.x, -0.95 * mf, d);
    rig.legR.rotation.x = lerp(rig.legR.rotation.x, 0.88 * mf, d);
    rig.legL.rotation.z = lerp(rig.legL.rotation.z, 0.48 * ms, d);
    rig.legR.rotation.z = lerp(rig.legR.rotation.z, -0.56 * ms, d);
    rig.kneeL.rotation.x = lerp(rig.kneeL.rotation.x, 0.72, d);
    rig.kneeR.rotation.x = lerp(rig.kneeR.rotation.x, 0.38, d);
    rig.armL.rotation.x = lerp(rig.armL.rotation.x, 1.12, d);
    rig.armL.rotation.z = lerp(rig.armL.rotation.z, -0.5, d);
    rig.head.rotation.x -= mf * 0.35 * d;
    sx += t.dashStretch * d * Math.abs(ms);
    sz += t.dashStretch * d * Math.abs(mf);
    sy -= 0.14 * d;
  }

  // --- Hurt flinch: directional impulse scaled by weight + hit strength with delayed head whip ---
  const fl = a.flinch * pr.flinchStrength;
  if (fl > 0.01 || headWhip > 0.01) {
    const shudder = Math.sin(a.time * (34 + weight * 8)) * (0.09 / Math.sqrt(weight)) * fl;
    body.rotation.x += a.flF * pt.heroFlinch * (t.flinch / 0.5) * fl;
    body.rotation.z -= a.flS * pt.heroFlinch * 0.82 * fl + shudder;
    body.position.x += a.flS * 0.06 * fl;
    body.position.z += a.flF * 0.06 * fl;
    rig.head.rotation.x -= a.flF * 0.42 * headWhip;
    rig.head.rotation.z += a.flS * 0.28 * headWhip;
    rig.armL.rotation.x -= 0.58 * fl;
    rig.armL.rotation.z -= 0.86 * fl;
    rig.armR.rotation.x -= 0.38 * fl;
    rig.kneeL.rotation.x += 0.22 * fl;
    rig.kneeR.rotation.x += 0.22 * fl;
  }

  // --- Victory: spin-jump toward the camera, then hop and wave ---
  const k = a.cheerK;
  if (k > 0.01) {
    const ct = a.cheerT;
    const hopLen = 0.5;
    const hop = Math.abs(Math.sin((ct * Math.PI) / hopLen));
    const first = ct < hopLen;
    const spin = first ? (ct / hopLen) * (ct / hopLen) * Math.PI * 2 : 0;
    body.rotation.y = lerp(body.rotation.y, wrapAngle(-p.facing) + spin, k);
    body.rotation.x = lerp(body.rotation.x, 0, k);
    body.rotation.z = lerp(body.rotation.z, Math.sin(ct * 6) * 0.08, k);
    body.position.y += hop * (first ? 0.6 : 0.32) * k;
    rig.armR.position.z = lerp(rig.armR.position.z, 0, k);
    rig.armR.rotation.x = lerp(rig.armR.rotation.x, -Math.PI + 0.25 + Math.sin(ct * 10) * 0.18, k);
    rig.armR.rotation.z = lerp(rig.armR.rotation.z, 0.3, k);
    rig.armL.rotation.x = lerp(rig.armL.rotation.x, -Math.PI + 0.45, k);
    rig.armL.rotation.z = lerp(rig.armL.rotation.z, -0.35 + Math.sin(ct * 12) * 0.35, k);
    rig.legL.rotation.x = lerp(rig.legL.rotation.x, (hop - 0.5) * 0.6, k);
    rig.legR.rotation.x = lerp(rig.legR.rotation.x, (0.5 - hop) * 0.6, k);
    rig.kneeL.rotation.x = lerp(rig.kneeL.rotation.x, hop * 0.55, k);
    rig.kneeR.rotation.x = lerp(rig.kneeR.rotation.x, hop * 0.55, k);
    rig.head.rotation.z = lerp(rig.head.rotation.z, Math.sin(ct * 6) * 0.14, k);
    rig.head.rotation.x = lerp(rig.head.rotation.x, -0.15, k);
  }

  // --- Death: blown off the feet the way the last hit pushed, flat on the back, one bounce ---
  if (p.dead) {
    deathFall(a.deathT, fall);
    const tl = fall.tilt;
    const ang = tl * Math.PI * 0.5;
    body.position.set(a.flS * fall.back, fall.y + 0.38 * tl, a.flF * fall.back);
    body.rotation.set(a.flF * ang, 0, -a.flS * ang);
    const air = a.deathT < 0.5 ? 1 : 0;
    const flail = Math.sin(a.deathT * 28) * 0.5 * air;
    rig.armL.position.z = rig.armR.position.z = 0;
    rig.armL.rotation.set(-0.3 + flail, 0, -1.3 * tl);
    rig.armR.rotation.set(-0.3 - flail, 0, 1.2 * tl);
    rig.legL.rotation.set(flail * 0.6, 0, -0.25 * tl);
    rig.legR.rotation.set(-flail * 0.6, 0, 0.25 * tl);
    rig.kneeL.rotation.set(0.25 * air, 0, 0);
    rig.kneeR.rotation.set(0.25 * air, 0, 0);
    rig.legL.position.y = rig.legR.position.y = pt.hipY;
    rig.head.rotation.set(0, 0, 0.4 * tl);
  }

  // Squash spring and build proportions on top of the pose stretch.
  body.scale.set((1 - p.sq * 0.5) * bw * sx, (1 + p.sq) * bh * sy, (1 - p.sq * 0.5) * bw * sz);

  // Final-pelvis 2-bone foot IK against sampled terrain (includes lateral stride, lean, yaw twist and scale).
  if (p.heights && grounded && d <= 0.01 && k <= 0.01) {
    const fxL = (-pt.hipX + leftSide) * bw;
    const fzL = leftFwd * bw;
    const fyL = pr.leftDy + liftL * bh;
    const fxR = (pt.hipX + rightSide) * bw;
    const fzR = rightFwd * bw;
    const fyR = pr.rightDy + liftR * bh;
    bodyQuat.setFromEuler(body.rotation);
    body.position.y -= pr.pelvisDrop;
    bodyMat.compose(body.position, bodyQuat, body.scale);
    invBodyMat.copy(bodyMat).invert();
    const rMax = (pt.thighLen + pt.shinLen) * 0.992;
    const dropL = requiredPelvisDrop(-pt.hipX, pt.hipY, fxL, fyL, fzL, rMax);
    const dropR = requiredPelvisDrop(pt.hipX, pt.hipY, fxR, fyR, fzR, rMax);
    const needDrop = -Math.min(pt.maxPelvisDrop * t.scale, Math.max(dropL, dropR));
    if (needDrop < pr.pelvisDrop) pr.pelvisDrop = needDrop;
    body.position.y += pr.pelvisDrop;
    bodyMat.compose(body.position, bodyQuat, body.scale);
    invBodyMat.copy(bodyMat).invert();

    footVec.set(fxL, fyL, fzL).applyMatrix4(invBodyMat);
    solveLegIK(footVec.z, footVec.x + pt.hipX, pt.hipY - footVec.y, pt.thighLen, pt.shinLen, ikL);
    footVec.set(fxR, fyR, fzR).applyMatrix4(invBodyMat);
    solveLegIK(footVec.z, footVec.x - pt.hipX, pt.hipY - footVec.y, pt.thighLen, pt.shinLen, ikR);

    const flKnee = fl > 0.01 ? 0.22 * fl : 0;
    rig.legL.position.y = pt.hipY + ikL.hipLift;
    rig.legR.position.y = pt.hipY + ikR.hipLift;
    rig.legL.rotation.set(ikL.hipX, 0, ikL.hipZ);
    rig.legR.rotation.set(ikR.hipX, 0, ikR.hipZ);
    rig.kneeL.rotation.set(ikL.kneeX + flKnee, 0, 0);
    rig.kneeR.rotation.set(ikR.kneeX + flKnee, 0, 0);
  }
}

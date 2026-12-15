import { DECK, heightTuning, rampWaypoint, siteX, siteZ, type HeightField, type HeightSite } from '../world/height';
import { armourOf, armourTuning } from '../data/armour';
import { BULLET_Y } from './bullets';
import { biome3Model } from './biome3Models';
import { jellyfishBrain } from './biome3Brain';
import { addBiomeParts, biomePaint, biomeSkinKey, bossDamageMaterial, hasBiomeSkin, hasBossDamage, modelDetail, type BiomeSkinKey } from '../render/biomeSkins';
import { renderQuality } from '../render/quality';
import { dangerLayer, noiseFor, readableMaterial } from '../render/noiseGovernor';
import { halloweenModel, pumpkinBrain, ghostMaterial, halloweenMotion } from './systems/halloween';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ENEMIES, familyTuning, type EnemyDef } from '../data/enemies';
import { createRetroMaterial, type RetroMaterial } from '../render/retroMaterial';
import { paint } from '../render/geometry';
import { textures } from '../render/textures';
import type { SpatialBucket, SpatialHash, StaticBoxGrid } from '../core/spatialHash';
import type { AABB } from '../world/collision';
import { commit, instanceMatrix } from '../render/instancing';
import { viewCull } from '../render/viewCull';
import { ELITE_MODS, elites2Tuning, type EliteModDef, type EliteModId } from '../data/eliteMods';
import { Corpses, EnemyAnim, poseEnemy, type EnemyPose } from './enemyAnim';
import { buildRefreshedEnemyModel, enemyPaintTexture, REFRESHED_ENEMY_MODELS, shadeEnemyGeometry } from './enemyModels';
import { updateFamily, copyFan, beamReach, type FamilyApi } from './systems/enemyFamilies';
import { bossTuning, updateBoss, type BossApi } from './bosses';
import { crowdTuning, keepOffHeroes } from './crowd';
import { behaveBiome, buildBiomeModel, ignoresWalls, type BiomeFoeApi, type BiomeOut } from './biomeFoes';
import { BiomeFoeView } from './biomeFoeView';
import { buildBosses3Model } from './bosses3Models';
import { isFlyer3 } from './bosses3';

export type EnemyState = 'spawning' | 'move' | 'windup' | 'attack' | 'recover';
export type BossAction = 'ring' | 'summon' | 'slam' | 'charge' | 'spiral' | 'waves' | 'volley' | 'rain';
export const BOSS_ACTIONS: BossAction[] = ['ring', 'summon', 'slam', 'charge', 'spiral', 'waves', 'volley', 'rain'];

// Boss tuning and brains live in src/game/bosses.ts.
export { bossTuning, omegaTuning } from './bosses';

/** Elites (not bosses) hunt harder than their normal kin. */
export const eliteTuning = {
  speed: 1.2, // move speed multiplier
  pace: 0.65, // multiplier on wind-ups, recoveries and attack cooldowns
  minWindup: 0.3, // telegraphs never get shorter than this (seconds)
  track: 0.2, // lungers and chargers keep aiming until this fraction of the wind-up is left
  extraBullets: 2, // extra bullets per shooter volley (the fan widens to keep its gaps)
  bulletSpeed: 1.25, // shooter bullet speed multiplier
};

/** Crowd AI: flanking chasers, shooters using cover, chargers that don't charge walls. */
export const aiTuning = {
  flankMax: 0.7, // radians a chaser bends its approach at long range, so the crowd closes in from all sides
  wideShare: 0.25, // share of chasers that circle wide before closing in
  wideMin: 1.0, // their bend (radians at long range)
  wideMax: 1.35,
  flankNear: 3, // the bend fades out inside this distance...
  flankFar: 14, // ...and is full beyond this one
  coverSearch: 1.0, // seconds between a shooter's cover searches (jittered so they stagger)
  coverRange: 9, // cover boxes this close to the shooter count
  coverPeek: 0.8, // shooters leave cover this long before their next shot
  rerouteTime: 0.45, // chargers sidestep this long when a wall blocks the charge line
  losPad: 0.3, // shooters only fire when a bullet this fat would reach the target past the walls
  losRetry: 0.25, // seconds before a blocked shooter checks its line again (it strafes meanwhile)
};

/** Elite squads: the escort that follows an elite in formation (src/game/systems/enemyAi.ts spawns it). */
export const squadTuning = {
  spacing: 1.7, // metres between formation rows
  engage: 7, // members break formation and attack inside this distance of a hero
  catchUp: 1.35, // speed multiplier while catching up to their slot
  rallyEvery: 6, // seconds between the elite's rallies
  rallyTime: 3, // rallied members move faster for this long
  rallySpeed: 1.25,
  rallyHeal: 0.15, // fraction of max life a rally heals
  rallyRange: 10,
  scatter: 2.5, // seconds the squad runs for it once its elite dies
};

/** Goldbug (treasure enemy). */
export const goldenTuning = {
  panic: 4.5, // runs faster when a hero gets this close...
  panicSpeed: 1.15, // ...by this much
  edge: 8, // turns back toward the middle this close to the arena edge
};

/**
 * Shield Bot damage factor for a hit coming from direction (fromX, fromZ)
 * (enemy -> attacker, any length): its own front arc, or the arc of the
 * Shield Bot an ally is hiding behind. 1 = no protection.
 */
export function guardFactor(e: Enemy, fromX: number, fromZ: number): number {
  const G = e.def.guard ?? (e.guardT > 0 ? GUARD_DEF : undefined);
  if (!G) return 1;
  const d = Math.hypot(fromX, fromZ);
  if (d < 1e-6) return 1;
  const ang = e.def.guard ? e.facing : e.guardAng;
  const c = (Math.sin(ang) * fromX + Math.cos(ang) * fromZ) / d;
  if (c < Math.cos((G.arcDeg * Math.PI) / 180)) return 1;
  return e.def.guard ? G.frontMul : G.behindMul;
}
const GUARD_DEF = ENEMIES.shielder.guard!;

/** Does the segment from (x, z) along unit (dx, dz) for `len` hit box `b` grown by `pad`? (slab test) */
export function segmentHitsBox(x: number, z: number, dx: number, dz: number, len: number, pad: number, b: AABB): boolean {
  let t0 = 0;
  let t1 = len;
  for (let axis = 0; axis < 2; axis++) {
    const o = axis ? z : x;
    const d = axis ? dz : dx;
    const lo = (axis ? b.minZ : b.minX) - pad;
    const hi = (axis ? b.maxZ : b.maxX) + pad;
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return false;
      continue;
    }
    let ta = (lo - o) / d;
    let tb = (hi - o) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}

/** A chaser's approach bend (radians) at distance `dist`: full at long range, none up close. */
export function flankBend(flank: number, dist: number): number {
  const t = aiTuning;
  return flank * Math.max(0, Math.min(1, (dist - t.flankNear) / (t.flankFar - t.flankNear)));
}

/** Elite timing: pauses shrink by eliteTuning.pace; telegraphs too, but never below minWindup. */
export function aggro(e: Enemy, t: number, telegraph = false): number {
  if (!e.elite) return t;
  const k = t * eliteTuning.pace;
  return telegraph ? Math.max(Math.min(t, eliteTuning.minWindup), k) : k;
}

const SPAWN_TIME = 0.45;
const BATCH_CAP = 700; // max simultaneous enemies of one type
const DARK = '#2b2f4a';

// ------------------------------------------------------------------ models

type Part = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => void;
/** Optional lane hooks keep enemy math importable without browser/audio systems. */
export const director2Hooks: {
  model?: (def: EnemyDef, add: Part) => void;
  lure?: (e: Enemy) => { x: number; z: number; radius: number; speed: number } | null;
} = {};

/**
 * Builds a vertex-coloured, merged geometry for an enemy model. Each model is
 * authored around its def's radius so variants (e.g. Zippy vs Bopper) scale.
 */
function buildModel(def: EnemyDef, add: Part): void {
  if (biome3Model(def, add)) return;
  if (halloweenModel(def, add)) return;
  director2Hooks.model?.(def, add);
  if (buildRefreshedEnemyModel(def, add)) return;
  const r = def.radius;
  const B = def.bodyColor;
  const A = def.accentColor;
  const eye = (y: number, z: number, s = 1) => {
    add(new THREE.SphereGeometry(r * 0.42 * s, 8, 6), '#ffffff', 0, y, z);
    add(new THREE.SphereGeometry(r * 0.2 * s, 6, 5), DARK, 0, y + r * 0.02, z + r * 0.34 * s);
  };
  switch (def.model) {
    case 'burrower':
      // Squat drill mole: hard hat, goggles and two oversized spade claws.
      add(new THREE.SphereGeometry(r, 8, 6).scale(1, 0.8, 1.1), B, 0, r * 0.85, 0);
      add(new THREE.CylinderGeometry(r * 0.9, r * 1.05, r * 0.35, 8), A, 0, r * 1.6, 0);
      add(new THREE.ConeGeometry(r * 0.38, r * 0.8, 6).rotateX(Math.PI / 2), '#f4f4f4', 0, r * 0.85, r * 1.2);
      for (const side of [-1, 1]) {
        add(new THREE.BoxGeometry(r * 0.65, r * 0.25, r * 0.9), A, side * r, r * 0.25, r * 0.4);
        add(new THREE.BoxGeometry(r * 0.44, r * 0.3, r * 0.18), DARK, side * r * 0.4, r * 1.15, r * 0.85);
        add(new THREE.BoxGeometry(r * 0.27, r * 0.15, r * 0.2), '#73eff7', side * r * 0.4, r * 1.16, r * 0.88);
      }
      break;
    case 'mirror':
      // Floating CRT robot with a lilac glass face and a chunky chrome rim.
      add(new THREE.BoxGeometry(r * 1.8, r * 1.7, r), B, 0, r * 1.4, 0);
      add(new THREE.BoxGeometry(r * 1.45, r * 1.3, r * 0.16), DARK, 0, r * 1.4, r * 0.55);
      add(new THREE.BoxGeometry(r * 1.18, r * 1.03, r * 0.18), A, 0, r * 1.4, r * 0.58);
      add(new THREE.BoxGeometry(r * 0.7, r * 0.12, r * 0.2), '#ffffff', -r * 0.15, r * 1.68, r * 0.6);
      for (const side of [-1, 1]) {
        add(new THREE.BoxGeometry(r * 0.3, r * 0.75, r * 0.4), B, side * r * 1.1, r * 1.1, 0);
        add(new THREE.ConeGeometry(r * 0.25, r * 0.45, 4), A, side * r * 0.55, r * 0.3, 0);
      }
      add(new THREE.OctahedronGeometry(r * 0.3), A, 0, r * 2.5, 0);
      break;
    case 'egg':
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI * 2 / 3;
        const x = Math.cos(a) * r * 0.5, z = Math.sin(a) * r * 0.5;
        add(new THREE.SphereGeometry(r * 0.5, 7, 5).scale(1, 1.4, 1), B, x, r * 0.6, z);
        add(new THREE.BoxGeometry(r * 0.25, r * 0.18, r * 0.25), A, x, r * 1.2, z);
      }
      break;
    case 'bopper':
      add(new THREE.SphereGeometry(r, 10, 8), B, 0, r + 0.08, 0);
      add(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.14, 12), A, 0, r * 0.85, 0);
      eye(r * 1.25, r * 0.72);
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 4), DARK, 0, r * 2 + 0.25, 0);
      add(new THREE.SphereGeometry(0.11, 6, 4), A, 0, r * 2 + 0.47, 0);
      add(new THREE.BoxGeometry(r * 0.4, 0.14, r * 0.55), DARK, -r * 0.5, 0.07, 0.05);
      add(new THREE.BoxGeometry(r * 0.4, 0.14, r * 0.55), DARK, r * 0.5, 0.07, 0.05);
      break;
    case 'swarmer': {
      // Flying bat-ball: round body, two flat wings, one eye. Hovers above ground.
      const y = 0.9;
      add(new THREE.SphereGeometry(r, 8, 6), B, 0, y, 0);
      const wl = new THREE.BoxGeometry(r * 1.5, 0.05, r * 0.9).rotateZ(0.5);
      add(wl, A, -r * 1.1, y + 0.15, -0.05);
      const wr = new THREE.BoxGeometry(r * 1.5, 0.05, r * 0.9).rotateZ(-0.5);
      add(wr, A, r * 1.1, y + 0.15, -0.05);
      eye(y + 0.05, r * 0.7, 0.9);
      break;
    }
    case 'shooter':
      // Turret bot: drum body, dome head, cannon barrel, antenna.
      add(new THREE.CylinderGeometry(r * 0.8, r * 0.95, r * 1.2, 10), B, 0, r * 0.6 + 0.05, 0);
      add(new THREE.SphereGeometry(r * 0.7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), A, 0, r * 1.25, 0);
      add(new THREE.CylinderGeometry(r * 0.22, r * 0.26, r * 1.1, 8).rotateX(Math.PI / 2), DARK, 0, r * 0.75, r * 0.9);
      add(new THREE.BoxGeometry(r * 0.9, 0.12, r * 0.2), '#ffffff', 0, r * 1.45, r * 0.45);
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 4), DARK, r * 0.3, r * 1.9 + 0.1, 0);
      add(new THREE.SphereGeometry(0.09, 6, 4), '#ff3d5a', r * 0.3, r * 1.9 + 0.32, 0);
      break;
    case 'charger':
      // Rhino: boxy body, big horn pointing forward, stubby legs.
      add(new THREE.BoxGeometry(r * 1.6, r * 1.1, r * 2.0), B, 0, r * 0.85, 0);
      add(new THREE.BoxGeometry(r * 1.3, r * 0.9, r * 0.8), B, 0, r * 0.95, r * 1.2);
      add(new THREE.ConeGeometry(r * 0.28, r * 1.0, 6).rotateX(Math.PI / 2), A, 0, r * 1.05, r * 2.0);
      add(new THREE.BoxGeometry(r * 1.62, r * 0.2, r * 2.02), A, 0, r * 1.3, 0);
      for (const sx of [-1, 1]) {
        add(new THREE.BoxGeometry(r * 0.4, r * 0.4, r * 0.4), DARK, sx * r * 0.5, r * 0.2, r * 0.6);
        add(new THREE.BoxGeometry(r * 0.4, r * 0.4, r * 0.4), DARK, sx * r * 0.5, r * 0.2, -r * 0.6);
        add(new THREE.SphereGeometry(r * 0.16, 6, 4), '#ffffff', sx * r * 0.45, r * 1.15, r * 1.55);
      }
      break;
    case 'exploder':
      // Cartoon bomb with legs and a sparking fuse.
      add(new THREE.SphereGeometry(r, 10, 8), B, 0, r + 0.12, 0);
      add(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.12, 12), A, 0, r + 0.12, 0);
      add(new THREE.CylinderGeometry(r * 0.25, r * 0.3, r * 0.3, 8), '#8a90c8', 0, r * 2 + 0.1, 0);
      add(new THREE.CylinderGeometry(0.04, 0.04, r * 0.5, 4), '#e8c27a', 0, r * 2.4 + 0.1, 0);
      add(new THREE.SphereGeometry(0.12, 6, 4), '#fff35c', 0, r * 2.7 + 0.1, 0);
      eye(r * 1.2, r * 0.75, 0.8);
      add(new THREE.BoxGeometry(0.12, 0.25, 0.12), DARK, -r * 0.45, 0.1, 0);
      add(new THREE.BoxGeometry(0.12, 0.25, 0.12), DARK, r * 0.45, 0.1, 0);
      break;
    case 'splitter':
      // Wobbly jelly cube with two eyes.
      add(new THREE.BoxGeometry(r * 1.7, r * 1.5, r * 1.7), B, 0, r * 0.75, 0);
      add(new THREE.BoxGeometry(r * 1.2, r * 0.25, r * 1.2), '#ffffff', 0, r * 1.55, 0);
      for (const sx of [-1, 1]) {
        add(new THREE.SphereGeometry(r * 0.24, 6, 5), '#ffffff', sx * r * 0.4, r * 0.95, r * 0.85);
        add(new THREE.SphereGeometry(r * 0.12, 6, 4), DARK, sx * r * 0.4, r * 0.95, r * 1.05);
      }
      break;
    case 'spawner':
      // Crystal pylon: wide base, tall spire, glowing orb.
      add(new THREE.CylinderGeometry(r * 1.0, r * 1.2, r * 0.5, 8), DARK, 0, r * 0.25, 0);
      add(new THREE.CylinderGeometry(r * 0.35, r * 0.8, r * 2.2, 6), B, 0, r * 1.6, 0);
      add(new THREE.OctahedronGeometry(r * 0.55, 0), A, 0, r * 3.2, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        add(new THREE.ConeGeometry(r * 0.2, r * 0.9, 4), A, Math.cos(a) * r * 0.9, r * 0.7, Math.sin(a) * r * 0.9);
      }
      break;
    case 'shielder': {
      // Squat tank bot holding a big riot shield out front.
      add(new THREE.BoxGeometry(r * 1.3, r * 1.2, r * 1.1), B, 0, r * 0.75, -r * 0.1);
      add(new THREE.SphereGeometry(r * 0.55, 8, 6), B, 0, r * 1.55, -r * 0.1);
      add(new THREE.BoxGeometry(r * 0.9, r * 0.18, r * 0.2), '#ffffff', 0, r * 1.6, r * 0.38);
      add(new THREE.BoxGeometry(r * 0.5, r * 0.08, r * 0.22), DARK, 0, r * 1.6, r * 0.42);
      // The shield: wide slab with a gold rim and an emblem.
      add(new THREE.BoxGeometry(r * 2.1, r * 1.9, r * 0.18), A, 0, r * 1.0, r * 0.85);
      add(new THREE.BoxGeometry(r * 1.8, r * 1.6, r * 0.2), '#73eff7', 0, r * 1.0, r * 0.87);
      add(new THREE.OctahedronGeometry(r * 0.32, 0), A, 0, r * 1.05, r * 1.0);
      for (const sx of [-1, 1]) add(new THREE.BoxGeometry(r * 0.45, r * 0.3, r * 0.7), DARK, sx * r * 0.45, r * 0.15, 0);
      break;
    }
    case 'leaper': {
      // Springy frog: wide squat body, bulging eyes on top, big back legs.
      add(new THREE.SphereGeometry(r, 10, 8).scale(1.15, 0.75, 1.1), B, 0, r * 0.8, 0);
      add(new THREE.SphereGeometry(r * 0.75, 10, 6).scale(1.2, 0.5, 1), A, 0, r * 0.62, r * 0.35);
      for (const sx of [-1, 1]) {
        add(new THREE.SphereGeometry(r * 0.32, 8, 6), '#ffffff', sx * r * 0.45, r * 1.35, r * 0.45);
        add(new THREE.SphereGeometry(r * 0.16, 6, 4), DARK, sx * r * 0.45, r * 1.38, r * 0.72);
        add(new THREE.BoxGeometry(r * 0.45, r * 0.45, r * 1.0), B, sx * r * 0.85, r * 0.35, -r * 0.45);
        add(new THREE.BoxGeometry(r * 0.5, r * 0.12, r * 0.6), A, sx * r * 0.85, r * 0.06, -r * 0.1);
        add(new THREE.BoxGeometry(r * 0.25, r * 0.4, r * 0.25), B, sx * r * 0.5, r * 0.2, r * 0.7);
      }
      break;
    }
    case 'medic': {
      // Hovering medic drone: white capsule with a green cross, halo ring and an antenna light.
      add(new THREE.CylinderGeometry(r * 0.75, r * 0.6, r * 1.4, 10), B, 0, r * 1.2, 0);
      add(new THREE.SphereGeometry(r * 0.75, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), B, 0, r * 1.9, 0);
      add(new THREE.BoxGeometry(r * 0.75, r * 0.25, r * 0.12), A, 0, r * 1.3, r * 0.72);
      add(new THREE.BoxGeometry(r * 0.25, r * 0.75, r * 0.12), A, 0, r * 1.3, r * 0.72);
      add(new THREE.BoxGeometry(r * 0.8, r * 0.16, r * 0.14), DARK, 0, r * 1.95, r * 0.6);
      add(new THREE.TorusGeometry(r * 0.9, r * 0.08, 4, 16).rotateX(Math.PI / 2), A, 0, r * 0.45, 0);
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 4), DARK, 0, r * 2.65 + 0.1, 0);
      add(new THREE.SphereGeometry(0.1, 6, 4), A, 0, r * 2.65 + 0.3, 0);
      break;
    }
    case 'mortar': {
      // Fat toad with a stubby mortar tube on its back pointing up.
      add(new THREE.SphereGeometry(r, 10, 8).scale(1.1, 0.8, 1.1), B, 0, r * 0.8, 0);
      add(new THREE.SphereGeometry(r * 0.7, 8, 6).scale(1.1, 0.5, 0.9), '#ffcd75', 0, r * 0.55, r * 0.45);
      add(new THREE.CylinderGeometry(r * 0.38, r * 0.45, r * 1.0, 10).rotateX(-0.35), A, 0, r * 1.7, -r * 0.3);
      add(new THREE.CylinderGeometry(r * 0.48, r * 0.48, r * 0.16, 10).rotateX(-0.35), '#f4f4f4', 0, r * 2.15, -r * 0.45);
      for (const sx of [-1, 1]) {
        add(new THREE.SphereGeometry(r * 0.26, 8, 6), '#ffffff', sx * r * 0.42, r * 1.3, r * 0.6);
        add(new THREE.SphereGeometry(r * 0.13, 6, 4), DARK, sx * r * 0.42, r * 1.32, r * 0.82);
        add(new THREE.BoxGeometry(r * 0.4, r * 0.3, r * 0.6), B, sx * r * 0.8, r * 0.15, 0);
      }
      break;
    }
    case 'golden': {
      // Goldbug: shiny gold beetle carrying a bulging loot sack.
      add(new THREE.SphereGeometry(r, 12, 8).scale(1, 0.85, 1.2), B, 0, r * 0.9, 0);
      add(new THREE.BoxGeometry(r * 0.08, r * 0.5, r * 2.2), '#ffb627', 0, r * 1.55, -r * 0.1);
      add(new THREE.SphereGeometry(r * 0.3, 6, 4), A, -r * 0.35, r * 1.5, r * 0.3);
      add(new THREE.SphereGeometry(r * 0.15, 5, 4), '#ffffff', -r * 0.3, r * 1.62, r * 0.35);
      add(new THREE.SphereGeometry(r * 0.5, 10, 6), B, 0, r * 0.95, r * 1.05);
      for (const sx of [-1, 1]) {
        add(new THREE.SphereGeometry(r * 0.2, 6, 5), '#ffffff', sx * r * 0.22, r * 1.15, r * 1.4);
        add(new THREE.SphereGeometry(r * 0.1, 5, 4), DARK, sx * r * 0.22, r * 1.17, r * 1.55);
        add(new THREE.CylinderGeometry(0.03, 0.03, r * 0.7, 4).rotateZ(sx * 0.5), DARK, sx * r * 0.25, r * 1.55, r * 1.2);
        for (let k = -1; k <= 1; k++) add(new THREE.BoxGeometry(r * 0.5, 0.08, 0.1), DARK, sx * r * 0.9, r * 0.25, k * r * 0.6);
      }
      // Loot sack with a coin on top.
      add(new THREE.SphereGeometry(r * 0.6, 8, 6), '#b86f50', 0, r * 1.75, -r * 0.65);
      add(new THREE.CylinderGeometry(r * 0.15, r * 0.25, r * 0.25, 6), '#b86f50', 0, r * 2.35, -r * 0.65);
      add(new THREE.CylinderGeometry(r * 0.28, r * 0.28, 0.06, 10).rotateX(Math.PI / 2), '#fff35c', 0, r * 2.65, -r * 0.65);
      break;
    }
    case 'hive': {
      // Royal hive: stacked honeycomb rings with a dark entrance and a pointed cap.
      add(new THREE.CylinderGeometry(r * 0.8, r * 1.0, r * 0.5, 6), B, 0, r * 0.25, 0);
      add(new THREE.CylinderGeometry(r * 0.95, r * 0.8, r * 0.5, 6), A, 0, r * 0.75, 0);
      add(new THREE.CylinderGeometry(r * 0.75, r * 0.95, r * 0.5, 6), B, 0, r * 1.25, 0);
      add(new THREE.ConeGeometry(r * 0.75, r * 0.7, 6), A, 0, r * 1.85, 0);
      add(new THREE.CylinderGeometry(r * 0.28, r * 0.28, 0.1, 8).rotateX(Math.PI / 2), DARK, 0, r * 0.8, r * 0.86);
      add(new THREE.SphereGeometry(r * 0.16, 6, 4), '#ffffff', 0, r * 2.25, 0);
      break;
    }
    case 'king': {
      add(new THREE.SphereGeometry(r, 14, 10), B, 0, r + 0.1, 0);
      add(new THREE.CylinderGeometry(r * 1.02, r * 1.02, r * 0.22, 16), A, 0, r * 0.85, 0);
      eye(r * 1.25, r * 0.72);
      // Crown
      add(new THREE.CylinderGeometry(r * 0.55, r * 0.6, r * 0.35, 10), '#ffd23f', 0, r * 2.0, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        add(new THREE.ConeGeometry(r * 0.12, r * 0.45, 4), '#ffd23f', Math.cos(a) * r * 0.5, r * 2.35, Math.sin(a) * r * 0.5);
        add(new THREE.SphereGeometry(r * 0.08, 5, 4), '#ff3df0', Math.cos(a) * r * 0.58, r * 2.0, Math.sin(a) * r * 0.58);
      }
      add(new THREE.BoxGeometry(r * 0.5, r * 0.25, r * 0.7), DARK, -r * 0.5, r * 0.12, 0.1);
      add(new THREE.BoxGeometry(r * 0.5, r * 0.25, r * 0.7), DARK, r * 0.5, r * 0.12, 0.1);
      break;
    }
    case 'rex': {
      // Armoured dino-rhino: chunky body, horned head, back spikes, tail, stomping legs.
      add(new THREE.BoxGeometry(r * 1.5, r * 1.0, r * 1.9), B, 0, r * 0.95, -r * 0.1);
      add(new THREE.BoxGeometry(r * 1.2, r * 0.85, r * 0.9), B, 0, r * 1.15, r * 1.15);
      add(new THREE.BoxGeometry(r * 1.0, r * 0.3, r * 0.6), '#ffffff', 0, r * 0.8, r * 1.5);
      add(new THREE.ConeGeometry(r * 0.22, r * 0.9, 6).rotateX(Math.PI / 2.6), A, 0, r * 1.55, r * 1.65);
      add(new THREE.ConeGeometry(r * 0.12, r * 0.45, 5).rotateX(Math.PI / 2.6), A, 0, r * 1.15, r * 1.75);
      for (let k = 0; k < 4; k++) add(new THREE.ConeGeometry(r * 0.2, r * 0.55, 4), A, 0, r * 1.6, r * (0.6 - k * 0.45));
      add(new THREE.ConeGeometry(r * 0.35, r * 1.3, 6).rotateX(-Math.PI / 2), B, 0, r * 0.9, -r * 1.6);
      for (const sx of [-1, 1]) {
        add(new THREE.BoxGeometry(r * 0.45, r * 0.6, r * 0.5), DARK, sx * r * 0.55, r * 0.3, r * 0.55);
        add(new THREE.BoxGeometry(r * 0.45, r * 0.6, r * 0.5), DARK, sx * r * 0.55, r * 0.3, -r * 0.65);
        add(new THREE.SphereGeometry(r * 0.17, 6, 4), '#ffffff', sx * r * 0.45, r * 1.35, r * 1.55);
        add(new THREE.SphereGeometry(r * 0.08, 5, 4), DARK, sx * r * 0.45, r * 1.37, r * 1.7);
      }
      break;
    }
    case 'swarmqueen':
    case 'queen': {
      // Flying hive queen: striped body, crown, big wings, stinger.
      add(new THREE.SphereGeometry(r * 0.75, 12, 8), B, 0, r * 1.3, r * 0.35);
      add(new THREE.SphereGeometry(r * 0.9, 12, 8).scale(1, 0.9, 1.25), B, 0, r * 1.1, -r * 0.9);
      for (let k = 0; k < 3; k++) add(new THREE.CylinderGeometry(r * 0.88 - k * 0.12 * r, r * 0.88 - k * 0.12 * r, r * 0.16, 12).rotateX(Math.PI / 2), DARK, 0, r * 1.1, -r * (0.5 + k * 0.42));
      add(new THREE.ConeGeometry(r * 0.25, r * 0.8, 6).rotateX(-Math.PI / 2), DARK, 0, r * 1.05, -r * 2.25);
      eye(r * 1.45, r * 0.9, 0.9);
      add(new THREE.CylinderGeometry(r * 0.38, r * 0.42, r * 0.28, 8), A, 0, r * 2.05, r * 0.35);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        add(new THREE.ConeGeometry(r * 0.09, r * 0.35, 4), A, Math.cos(a) * r * 0.32, r * 2.32, r * 0.35 + Math.sin(a) * r * 0.32);
      }
      for (const sx of [-1, 1]) {
        add(new THREE.BoxGeometry(r * 1.7, 0.06, r * 1.0).rotateZ(sx * -0.35), '#c8f4ff', sx * r * 1.3, r * 1.9, -r * 0.3);
        add(new THREE.BoxGeometry(r * 1.2, 0.06, r * 0.7).rotateZ(sx * -0.2), '#e8fbff', sx * r * 1.1, r * 1.6, -r * 0.9);
      }
      break;
    }
    case 'omega': {
      // Floating robot emperor: hover skirt, armoured chest with a glowing core,
      // gold pauldrons, detached fists, red visor and a fan of crown spikes.
      const GLOW = '#73eff7';
      add(new THREE.CylinderGeometry(r * 0.7, r * 0.3, r * 0.7, 8), B, 0, r * 0.55, 0);
      add(new THREE.CylinderGeometry(r * 0.28, r * 0.28, r * 0.08, 8), GLOW, 0, r * 0.18, 0);
      add(new THREE.BoxGeometry(r * 1.6, r * 0.95, r * 1.0), B, 0, r * 1.3, 0);
      add(new THREE.BoxGeometry(r * 1.64, r * 0.14, r * 1.04), A, 0, r * 0.88, 0);
      add(new THREE.OctahedronGeometry(r * 0.28, 0), GLOW, 0, r * 1.35, r * 0.52);
      add(new THREE.BoxGeometry(r * 0.7, r * 0.55, r * 0.65), B, 0, r * 2.05, 0);
      add(new THREE.BoxGeometry(r * 0.74, r * 0.16, r * 0.2), '#ff3d5a', 0, r * 2.1, r * 0.28);
      for (let k = -2; k <= 2; k++) {
        add(new THREE.ConeGeometry(r * 0.09, r * (0.75 - Math.abs(k) * 0.15), 4).rotateZ(-k * 0.3), A, k * r * 0.2, r * 2.6, -r * 0.12);
      }
      for (const sx of [-1, 1]) {
        add(new THREE.SphereGeometry(r * 0.4, 8, 6), A, sx * r * 0.95, r * 1.75, 0);
        add(new THREE.ConeGeometry(r * 0.1, r * 0.5, 4).rotateZ(-sx * 0.7), '#ffffff', sx * r * 1.2, r * 2.1, 0);
        add(new THREE.BoxGeometry(r * 0.5, r * 0.5, r * 0.55), B, sx * r * 1.4, r * 0.95, r * 0.45);
        add(new THREE.BoxGeometry(r * 0.54, r * 0.14, r * 0.59), A, sx * r * 1.4, r * 1.12, r * 0.45);
      }
      break;
    }
    case 'reaper': {
      // Hooded spectre: floating tattered robe, void face with red eyes, scythe.
      add(new THREE.ConeGeometry(r * 0.95, r * 2.4, 8), B, 0, r * 1.5, 0);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        add(new THREE.ConeGeometry(r * 0.2, r * 0.5, 4).rotateX(Math.PI), B, Math.cos(a) * r * 0.75, r * 0.2, Math.sin(a) * r * 0.75);
      }
      add(new THREE.SphereGeometry(r * 0.55, 10, 8), B, 0, r * 2.4, 0);
      add(new THREE.ConeGeometry(r * 0.35, r * 0.6, 6).rotateX(-0.5), B, 0, r * 2.85, -r * 0.15);
      add(new THREE.CylinderGeometry(r * 0.36, r * 0.36, 0.04, 10).rotateX(Math.PI / 2), DARK, 0, r * 2.35, r * 0.5);
      for (const sx of [-1, 1]) add(new THREE.SphereGeometry(r * 0.08, 5, 4), '#ff3d5a', sx * r * 0.14, r * 2.42, r * 0.54);
      add(new THREE.BoxGeometry(r * 0.3, r * 0.3, r * 0.8), B, r * 0.55, r * 1.7, r * 0.35);
      add(new THREE.SphereGeometry(r * 0.14, 6, 4), '#f4f4f4', r * 0.85, r * 1.7, r * 0.6);
      add(new THREE.CylinderGeometry(0.05, 0.05, r * 3.6, 5), '#566c86', r * 0.85, r * 1.7, r * 0.6);
      // Blade hooks out and down from the top of the staff.
      add(new THREE.TorusGeometry(r * 0.9, r * 0.09, 3, 10, Math.PI * 0.75).rotateZ(-Math.PI / 4), A, r * 0.85, r * 2.6, r * 0.6);
      break;
    }
    case 'dj':
    case 'jack':
    case 'airship':
      buildBosses3Model(def, add); // biome bosses (src/game/bosses3Models.ts)
      break;
    default:
      buildBiomeModel(def, add); // biome-native enemies (src/game/biomeFoes.ts)
  }
}

/** Portrait cues stay oversized: crown/eye, ivory snout, antennae/wings and emperor visor. */
function addBossDetails(def: EnemyDef, add: Part): void {
  const r = def.radius, A = def.accentColor;
  const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) =>
    add(new THREE.BoxGeometry(w * r, h * r, d * r), c, x * r, y * r, z * r);
  let cy = 0.7, cz = 0.96;
  switch (def.model) {
    case 'king':
      add(new THREE.TorusGeometry(r * 0.57, r * 0.07, 4, 10).rotateX(Math.PI / 2), A, 0, r * 1.86, 0);
      box(0.7, 0.12, 0.08, DARK, 0, 1.64, 0.78); // determined brow
      box(0.42, 0.1, 0.08, DARK, 0, 0.99, 1.01); // smiling mouth
      box(0.27, 0.04, 0.09, '#ffffff', 0, 1.02, 1.02);
      for (const side of [-1, 1]) {
        add(new THREE.SphereGeometry(r * 0.27, 6, 4), A, side * r * 0.92, r * 0.88, 0);
        box(0.18, 0.08, 0.34, A, side * 0.5, 0.26, 0.18);
      }
      break;
    case 'rex':
      cy = 1.0; cz = 1.88;
      box(1.08, 0.36, 0.28, '#f4f4f4', 0, 1, 1.64);
      box(0.84, 0.07, 0.3, DARK, 0, 0.82, 1.66);
      for (const side of [-1, 1]) {
        box(0.14, 0.09, 0.04, DARK, side * 0.28, 1.1, 1.8); // nostrils
        box(0.45, 0.12, 0.2, A, side * 0.47, 1.52, 1.43);
        box(0.15, 0.48, 1.2, A, side * 0.79, 1.05, -0.12);
        for (let k = 0; k < 3; k++) box(0.13, 0.11, 0.16, '#f4f4f4', side * (0.4 + k * 0.15), 0.12, 0.84);
      }
      break;
    case 'queen':
      cy = 0.9; cz = 1.02;
      for (const side of [-1, 1]) {
        add(new THREE.CylinderGeometry(r * 0.035, r * 0.055, r * 0.7, 5).rotateZ(-side * 0.5), DARK, side * r * 0.52, r * 2.2, r * 0.32);
        add(new THREE.SphereGeometry(r * 0.11, 6, 4), A, side * r * 0.68, r * 2.52, r * 0.32);
        add(new THREE.ConeGeometry(r * 0.1, r * 0.3, 4).rotateZ(side * 0.35).rotateX(Math.PI), A, side * r * 0.24, r * 1.02, r * 1.05);
        add(new THREE.BoxGeometry(r * 1.5, r * 0.07, r * 0.065).rotateZ(side * -0.35), '#41a6f6', side * r * 1.3, r * 1.96, -r * 0.3);
        box(0.3, 0.16, 0.35, A, side * 0.65, 1.58, -0.2);
      }
      break;
    case 'omega':
      cy = 1.35; cz = 0.64;
      box(0.8, 0.25, 0.11, DARK, 0, 2.1, 0.33);
      box(0.69, 0.085, 0.12, '#ff3d5a', 0, 2.12, 0.36);
      box(0.5, 0.15, 0.08, DARK, 0, 1.89, 0.34);
      for (let i = -1; i <= 1; i++) box(0.05, 0.11, 0.09, A, i * 0.12, 1.89, 0.35);
      for (const side of [-1, 1]) {
        box(0.52, 0.14, 0.59, A, side * 1.4, 0.73, 0.45);
        for (let k = 0; k < 3; k++) box(0.1, 0.22, 0.09, A, side * (1.23 + k * 0.17), 0.91, 0.74);
        box(0.16, 0.53, 0.12, A, side * 0.68, 1.4, 0.52);
      }
      break;
  }
  // Inset reactor: dark socket, bright rim and a smaller self-lit crystal.
  add(new THREE.CylinderGeometry(r * 0.23, r * 0.23, r * 0.1, 8).rotateX(Math.PI / 2), DARK, 0, cy * r, cz * r);
  add(new THREE.TorusGeometry(r * 0.19, r * 0.035, 4, 8), A, 0, cy * r, (cz + 0.06) * r);
  add(modelDetail(new THREE.OctahedronGeometry(r * 0.15), 0, 0.85), '#73eff7', 0, cy * r, (cz + 0.08) * r);
  // Authored zig-zag fissures and small steady sparks emerge at the phase HP gates.
  const gates = def.phases ?? [0.66, 0.33];
  for (let phase = 0; phase < 2; phase++) {
    const side = phase ? 1 : -1, threshold = gates[phase] ?? (phase ? 0.33 : 0.66);
    for (let k = 0; k < 3; k++) {
      const y = cy + 0.06 + k * 0.13, x = side * (0.26 + (k % 2) * 0.07);
      const g = new THREE.BoxGeometry(r * 0.035, r * 0.2, r * 0.025).rotateZ(side * (k % 2 ? -0.55 : 0.55));
      add(modelDetail(g, threshold, 0.85), '#ffcd75', x * r, y * r, (cz + 0.065) * r);
    }
    for (let k = 0; k < 2; k++) {
      const spark = new THREE.OctahedronGeometry(r * 0.045).scale(0.65, 2, 0.65).rotateZ(side * 0.5);
      add(modelDetail(spark, threshold, 1), '#ffcd75', side * r * (0.5 + k * 0.13), (cy + 0.45 + k * 0.15) * r, (cz + 0.12) * r);
    }
  }
}

const geoCache = new Map<string, THREE.BufferGeometry>();
export function enemyGeometry(def: EnemyDef, biome: BiomeSkinKey = 'meadow'): THREE.BufferGeometry {
  const skinned = hasBiomeSkin(def), damage = hasBossDamage(def);
  const key = def.id + (skinned ? ':' + biome : '');
  const cached = geoCache.get(key);
  if (cached) return cached;
  const parts: THREE.BufferGeometry[] = [];
  const add: Part = (g, color, x, y, z) => {
    const ng = (g.index ? g.toNonIndexed() : g).translate(x, y, z);
    if (damage && !ng.getAttribute('modelDetail')) modelDetail(ng);
    parts.push(paint(ng, color));
    if (ng !== g) g.dispose();
  };
  buildModel(def, (g, color, x, y, z) => add(g, skinned && color !== '#ffffff' ? biomePaint(color, def, biome) : color, x, y, z));
  // A lilac spectral halo and a three-dot brood marking survive biome recolours.
  const r = def.radius;
  if (def.armour === 'ethereal') {
    add(new THREE.TorusGeometry(r * 0.72, r * 0.10, 4, 8).rotateX(Math.PI / 2), '#b13eec', 0, r * 2.6, 0);
  } else if (def.armour === 'swarm') {
    const top = def.model === 'swarmer' ? 0.9 + r : 1.8 * r;
    for (let i = -1; i <= 1; i++) add(new THREE.BoxGeometry(r * 0.21, r * 0.16, r * 0.26), '#a7f070', i * 0.34 * r, top, 0);
  }
  if (skinned) addBiomeParts(def, biome, add);
  if (damage && def.model !== 'cake') addBossDetails(def, add);
  // Keep damage-only shards out of the inverted hull (the body retains its own outline).
  if (damage) parts.sort((a, b) => Number(a.getAttribute('modelDetail').getX(0) !== 0) - Number(b.getAttribute('modelDetail').getX(0) !== 0));
  const outlineCount = damage ? parts.reduce((n, g) => n + (g.getAttribute('modelDetail').getX(0) !== 0 ? 0 : g.getAttribute('position').count), 0) : undefined;
  const merged = mergeGeometries(parts)!;
  if (REFRESHED_ENEMY_MODELS.includes(def.model)) shadeEnemyGeometry(merged);
  const built = mergeVertices(merged);
  if (outlineCount !== undefined) built.userData.modelOutlineCount = outlineCount;
  merged.dispose();
  for (const g of parts) g.dispose();
  geoCache.set(key, built);
  return built;
}

// ------------------------------------------------------------------ state

let nextUid = 1;

export interface SpawnOpts {
  hpMul?: number;
  speedMul?: number;
  dmgMul?: number;
  elite?: boolean;
  /** Elite modifier (only used with `elite`). */
  eliteMod?: EliteModId;
  instant?: boolean;
}

/** Simulation state for one enemy. Pure data; drawn by `Enemies` via instancing. */
export class Enemy {
  floorY = 0;
  perch?: HeightSite;
  uid = 0;
  /** Run-local spawn order for AI variation. Pool IDs also count title demos and earlier games. */
  ordinal = 0;
  active = false;
  state: EnemyState = 'spawning';
  t = 0;
  x = 0;
  z = 0;
  px = 0;
  pz = 0;
  vx = 0;
  vz = 0;
  kx = 0; // knockback velocity
  kz = 0;
  hp = 0;
  maxHp = 0;
  speedMul = 1;
  dmgMul = 1;
  scale = 1;
  radius = 0;
  elite = false;
  /** Elite modifier, if any (src/data/eliteMods.ts). */
  mod: EliteModDef | null = null;
  mod2: EliteModDef | null = null;
  phaseOut = false;
  eliteAge = 0;
  eliteSummonT = elites2Tuning.summonEvery;
  eliteFrostT = 0;
  elitePulseT = 0;
  eliteHits = 0;
  eliteRageSpeed = 1;
  eliteRageDamage = 1;
  /** Shielded elites: hit points the shield still absorbs (clients only use > 0). */
  shield = 0;
  /** Id of the last bomb wave that hit this enemy (each bomb hits once). */
  bombStamp = 0;
  flash = 0;
  frozen = 0;
  slowT = 0;
  slowAmt = 0;
  shatter = 0; // bonus damage taken while frozen
  burnT = 0;
  burnDps = 0;
  burnAcc = 0;
  /** Hero index credited for burn damage. */
  burnOwner = 0;
  shockT = 0;
  /** Exposed by a right-click hit: takes more damage from everyone. */
  exposeT = 0;
  /** PvP: index of the hero this invisible stand-in belongs to (-1 for real enemies). */
  pvpOwner = -1;
  lungeX = 0;
  lungeZ = 0;
  facing = 0;
  hitPlayer = false;
  /** Boss past its first phase: faster, bigger attacks. */
  enraged = false;
  /** Boss phase: 1 + phase thresholds crossed (EnemyDef.phases, src/game/bosses.ts). */
  phase = 1;
  timerA = 0;
  action: BossAction = 'ring';
  hopY = 0;
  fromX = 0;
  fromZ = 0;
  targetX = 0;
  targetZ = 0;
  strafe = 1;
  /** Boss attack counters: sub-attacks left, spiral angle, pattern timer. */
  burst = 0;
  spin = 0;
  timerB = 0;
  /** Boss attack queue position. */
  step = 0;
  /** Bosses: seconds left of a phase-change roar or entrance (idle and invulnerable). */
  roarT = 0;
  /** Bosses: special move in progress (BOSS_MOVES in src/game/bosses.ts, '' = none). */
  move = '';
  /** Bosses: arena twist timer. */
  twistT = 0;
  /** Ka-Boomer fuse tick countdown (sound only). */
  tickT = 0;
  /** Elite modifier timer (teleport). */
  modT = 0;
  /** Squash-and-stretch spring: displacement and velocity. */
  sq = 0;
  sqV = 0;
  /** Crowd AI: approach bend at long range (radians, see aiTuning). */
  flank = 0;
  /** Shooters and mortars: cover spot behind a box, and the search timer. */
  coverX = 0;
  coverZ = 0;
  hasCover = false;
  coverT = 0;
  /** Chargers: sidestepping because the charge line is walled. */
  reroute = 0;
  /** Elite squads: the elite this enemy escorts (valid while its uid matches) and its formation slot. */
  leader: Enemy | null = null;
  leaderUid = 0;
  slot = 0;
  /** Rallied by its elite (faster), elite's rally cooldown, fleeing after the elite died. */
  rallyT = 0;
  rallyCd = 0;
  scatterT = 0;
  /** Hiding behind a Shield Bot facing `guardAng`. */
  guardT = 0;
  guardAng = 0;
  /** Shield Bot "BLOCK" popup cooldown. */
  blockT = 0;
  armourCueAt = -Infinity;
  /** AI state clients draw (synced in the enemy record): 1 squad member, 2 rallied, 4 guarded. */
  aiBits = 0;
  /** Biome foes' synced sub-state (3 bits): the shark underground (1), the snowball's size step. */
  sub = 0;
  /** Burrowed under the sand: can't be hit or touched (see `alive`). */
  under = false;
  /** Separate family state; never packed into the full boss-action bits. */
  familyState = 0;
  familyFled = false;
  copyKind = 0;
  copyShots = 1;
  copyRange = 14;
  copyArc = 0;
  copyWidth = 0.28;
  copyDamage = 3.5;
  copyRadius = 2.2;
  copyZaps = 3;
  copyInterval = 0.25;
  copySpeed = 12;
  copyFlash = 0;
  /** Gameplay lane: mutated (left alive too long), seconds alive toward mutating, and the spit timer (src/game/systems/gameplay.ts). */
  mutated = false;
  mutAge = 0;
  mutT = 0;
  /** Cosmetic animation state (src/game/enemyAnim.ts). */
  readonly anim = new EnemyAnim();

  constructor(public def: EnemyDef) {}

  reset(x: number, z: number, o: SpawnOpts): void {
    this.armourCueAt = -Infinity;
    this.familyState = this.copyKind = this.copyFlash = 0;
    this.familyFled = false;
    this.copyShots = 1;
    this.copyRange = 14;
    this.copyArc = 0;
    this.copyWidth = 0.28;
    this.copyDamage = 3.5;
    this.copyRadius = 2.2;
    this.copyZaps = 3;
    this.copyInterval = 0.25;
    this.copySpeed = 12;
    this.targetX = this.fromX = x;
    this.targetZ = this.fromZ = z;
    this.lungeX = 0;
    this.lungeZ = 1;
    this.ordinal = this.uid = nextUid++;
    this.floorY = 0;
    this.perch = undefined;
    this.active = true;
    this.pvpOwner = -1;
    this.state = 'spawning';
    this.t = o.instant ? 0.01 : SPAWN_TIME;
    this.x = this.px = x;
    this.z = this.pz = z;
    this.vx = this.vz = this.kx = this.kz = 0;
    this.elite = !!o.elite;
    this.scale = this.elite ? 1.6 : 1;
    this.radius = this.def.radius * this.scale;
    this.hp = this.maxHp = Math.round(this.def.hp * (o.hpMul ?? 1) * (this.elite ? 10 : 1));
    this.speedMul = (o.speedMul ?? 1) * (this.elite ? eliteTuning.speed : 1);
    this.dmgMul = (o.dmgMul ?? 1) * (this.elite ? 1.3 : 1);
    this.mod = this.elite && o.eliteMod ? ELITE_MODS[o.eliteMod] : null;
    if (this.mod) {
      this.hp = this.maxHp = Math.round(this.maxHp * (this.mod.hpMul ?? 1));
      this.speedMul *= this.mod.speedMul ?? 1;
    }
    this.mod2 = null;
    this.phaseOut = false;
    this.eliteAge = this.eliteFrostT = this.elitePulseT = this.eliteHits = 0;
    this.eliteSummonT = elites2Tuning.summonEvery;
    this.eliteRageSpeed = this.eliteRageDamage = 1;
    this.shield = Math.round(this.maxHp * (this.mod?.shield ?? 0));
    this.modT = this.mod?.teleport ?? 0;
    this.bombStamp = 0;
    this.flash = this.frozen = this.slowT = this.shatter = 0;
    this.burnT = this.burnDps = this.burnAcc = this.shockT = this.burnOwner = this.exposeT = 0;
    this.sq = this.sqV = this.hopY = 0;
    this.timerA = this.def.boss ? bossTuning.firstAttack : aggro(this, 1 + Math.random() * 2);
    this.enraged = false;
    this.phase = 1;
    this.burst = this.spin = this.timerB = this.step = 0;
    this.roarT = 0;
    this.twistT = 4;
    this.move = '';
    this.action = 'ring';
    this.strafe = Math.random() < 0.5 ? -1 : 1;
    const t = aiTuning;
    const side = Math.random() < 0.5 ? -1 : 1;
    this.flank = Math.random() < t.wideShare ? side * (t.wideMin + Math.random() * (t.wideMax - t.wideMin)) : (Math.random() * 2 - 1) * t.flankMax;
    this.coverT = Math.random() * t.coverSearch;
    this.hasCover = false;
    this.reroute = this.rallyT = this.scatterT = this.guardT = this.blockT = this.aiBits = this.slot = this.leaderUid = 0;
    this.leader = null;
    this.sub = 0;
    this.under = false;
    this.mutated = false;
    this.mutAge = this.mutT = 0;
    this.rallyCd = squadTuning.rallyEvery * (0.5 + Math.random() * 0.5);
    if (this.def.behavior === 'egg') this.timerA = familyTuning.eggHatch;
    if (this.def.behavior === 'swarmwall') this.timerA = familyTuning.wallLife;
    if (this.def.treasure) this.timerA = this.def.treasure.life;
    if (this.def.leap) this.timerA = 0.5 + Math.random();
  }

  /** Last area query to visit this pooled enemy (several cells can contain it). */
  radiusQuery = 0;

  get alive(): boolean {
    return this.active && this.state !== 'spawning' && !this.under && !this.phaseOut;
  }

  get underground(): boolean { return !!this.def.burrow && (this.familyState === 1 || this.familyState === 2); }
  get targetable(): boolean { return this.alive && !this.underground && !this.phaseOut; }

  get contactDamage(): number {
    if (this.underground || this.phaseOut) return 0;
    return this.def.contactDamage * this.dmgMul;
  }

  /** Kick the squash spring: positive = stretch up, negative = squash down. */
  squash(amount: number): void {
    this.sqV += amount;
  }
}

/** Side effects enemies need from the game. */
export interface EnemyCtx {
  readonly heights?: HeightField;
  /** Every player that can be chased. Each enemy picks the nearest living one. */
  targets: { x: number; z: number; radius: number; alive: boolean; floorY?: number }[];
  /** Set per enemy during update: the target it is currently chasing. */
  target: { x: number; z: number; radius: number; floorY?: number };
  targetAlive: boolean;
  hash: SpatialHash<Enemy>;
  colliders: AABB[];
  /** Grid over `colliders` (rebuilt whenever they change). */
  readonly walls: StaticBoxGrid;
  halloweenVine?(x: number, z: number): void;
  onWindup(e: Enemy): void;
  onEnrage(e: Enemy): void;
  fireBullet(e: Enemy, dirX: number, dirZ: number, speed: number, damage: number): void;
  spawnChild(defId: string, x: number, z: number, parent: Enemy): void;
  detonate(e: Enemy): void;
  slam(e: Enemy): void;
  /** Mark a ground strike: telegraphed, then hits players inside after `delay`. */
  strike(x: number, z: number, r: number, delay: number, damage: number): void;
  /** Leaper lands: shockwave of radius `r` hurting heroes inside. */
  land(e: Enemy, r: number, damage: number): void;
  /** Medic pulse: heals allies within `r` by `frac` of their max life. */
  heal(e: Enemy, r: number, frac: number): void;
  /** Elite rallies its squad. */
  rally(e: Enemy): void;
  /** Goldbug: sparkle trail, and escaping when its time is up. */
  sparkle(e: Enemy): void;
  escape(e: Enemy): void;
  /** Arena half size (fleeing enemies steer away from the edge). */
  bounds(): number;
  family?: FamilyApi;
  /** Boss moves and arena twists (src/game/bosses.ts). */
  boss?: BossApi;
  /** Biome foes: shark dust, snowball crashes, kite gusts (src/game/biomeFoes.ts). */
  foe?: BiomeFoeApi;
  /**
   * Stealth stages (src/game/systems/worldEvents.ts): a spot an unaware enemy walks to instead of
   * chasing (patrol or investigate), at `speed` x its own; null = chase as usual. It doesn't attack.
   */
  lure?: (e: Enemy) => { x: number; z: number; radius: number; speed: number } | null;
  /** Rhythm stages (src/game/systems/modes.ts): move speed x this, a pulse that peaks on the beat (unset = x1). */
  beatStep?: number;
  /** Rhythm stages: true on steps between beats, so wind-ups that end then wait for the next beat. */
  beatHold?: boolean;
  /** Sound-reactive enemies (`EnemyDef.ears`, src/game/systems/sound2.ts): same contract as `lure`, asked when lure says null. */
  hear?: (e: Enemy, nearestDistance2: number) => { x: number; z: number; radius: number; speed: number } | null;
}

// ------------------------------------------------------------------ rendering helpers

/** One InstancedMesh per enemy type, with a per-instance hit-flash attribute. */
class EnemyBatch {
  readonly material: RetroMaterial;
  readonly mesh: THREE.InstancedMesh;
  readonly flash: THREE.InstancedBufferAttribute;
  readonly health?: THREE.InstancedBufferAttribute;

  constructor(readonly def: EnemyDef, scene: THREE.Scene, biome: BiomeSkinKey) {
    const geo = enemyGeometry(def, biome).clone();
    this.flash = new THREE.InstancedBufferAttribute(new Float32Array(BATCH_CAP * 4), 4);
    this.flash.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('instanceFlash', this.flash);
    const map = REFRESHED_ENEMY_MODELS.includes(def.model) ? enemyPaintTexture() : undefined;
    const mat = this.material = createRetroMaterial({ vertexColors: true, instanceFlash: true, map });
    if (hasBossDamage(def)) {
      this.health = new THREE.InstancedBufferAttribute(new Float32Array(BATCH_CAP).fill(1), 1).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('modelHealth', this.health);
      bossDamageMaterial(mat);
    }
    this.mesh = new THREE.InstancedMesh(geo, mat, BATCH_CAP);
    this.mesh.userData.bopper = def.model === 'bopper';
    this.mesh.castShadow = !!(def.boss || def.miniboss || def.titanPart);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }
}

/** Set a batch's colour multiplier (other passes may swap or wrap the material: only retro ones are tinted). */
function tintBatch(mesh: THREE.InstancedMesh, c: THREE.Color): void {
  const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as RetroMaterial;
  m?.uniforms?.uColor?.value.copy(c);
}

/** Instanced ground decals: blob shadows, spawn rings, charge lines, blast-radius rings. */
const AURA_CAP = 128;

// Ring UVs are (turns, distance across the stroke). Bake them once so even
// the smallest landing circle has a continuous contour without atan per pixel.
function warningRing(inner: number, outer: number, segments: number) {
  const g = new THREE.RingGeometry(inner, outer, segments).rotateX(-Math.PI / 2);
  for (let i = 0; i <= segments; i++) {
    g.attributes.uv.setXY(i, i / segments, 0);
    g.attributes.uv.setXY(i + segments + 1, i / segments, 1);
  }
  return g;
}

// Straight alpha over the world, no contribution to bloom. Keep a continuous
// carmine line against snow and a moving coral highlight against dark floors.
// Wide charge lanes have two rails, narrow sights collapse to a single stroke.
type Warning = 'spawn' | 'strike' | 'lane' | 'copy';
function warningPaint(scene: THREE.Scene, kind: Warning, phase: THREE.IUniform<number>, contrast: THREE.IUniform<number>) {
  const ring = kind === 'strike' || kind === 'spawn';
  const m = readableMaterial('#ff2d4a');
  m.forceSinglePass = true;
  m.uniforms.uTravel = phase;
  m.uniforms.uInk = { value: new THREE.Color(kind === 'copy' ? 0xbb45ff : kind === 'spawn' ? 0xff972f : 0xf50410) };
  m.uniforms.uEdge = { value: new THREE.Color(kind === 'copy' ? 0xeaabff : kind === 'spawn' ? 0xffbd5d : 0xffb878) };
  m.uniforms.uWeight = { value: kind === 'spawn' ? 0.62 : 1 };
  m.uniforms.uHighContrast = contrast;
  // Compare in the view plane at the decal depth. This protects the head
  // through camera orbits without creating a hole in a warning at the feet.
  m.uniforms.uHero = noiseFor(scene).heroUniform;
  m.vertexShader = /* glsl */ `
    uniform vec4 uHero;
    uniform float uTravel;
    out vec2 vUvP;
    out vec2 vEnd;
    out vec2 vChest;
    flat out float vNarrow;
    void main() {
      vec3 local = position;
      // Leave enough ink to sample on a 288-line LOW target.
      ${ring ? 'if (uTravel < 0.0 && uv.y < 0.5) local.xz *= 0.93;' : ''}
      vEnd = vec2(5.0);
      ${kind === 'lane' ? `
        // Pack the final height band's flag in the unused Y scale. Expand
        // only in the shader so the original end point stays exact.
        if (uTravel >= 0.0 && instanceMatrix[1].y > 1.5) {
          float w = length(instanceMatrix[0].xz), len = max(0.01,length(instanceMatrix[2].xz));
          local.x *= max(1.0, 1.1 / w);
          local.z += (1.0 - uv.y) * 0.55 / len;
          vEnd = vec2(local.x*w, (local.z-1.0)*len);
        }
      ` : ''}
      vec4 world = instanceMatrix * vec4(local, 1.0);
      vec4 mv = viewMatrix * world;
      vec4 hero = viewMatrix * vec4(uHero.x, world.y + ${ring ? '1.94' : '1.52'}, uHero.y, 1.0);
      vChest = mv.xy - hero.xy * mv.z / min(-0.01, hero.z);
      vec2 width = instanceMatrix[0].xz;
      vNarrow = ${ring ? '0.0' : '1.0 - step(0.301 * 0.301, dot(width, width))'};
      vUvP = uv;
      ${kind === 'lane' ? 'vUvP = vec2(local.x+0.5,1.0-local.z);' : ''}
      gl_Position = projectionMatrix * mv;
    }`;
  m.fragmentShader = /* glsl */ `
    in vec2 vChest;
    flat in float vNarrow;
    uniform vec3 uInk, uEdge;
    uniform float uWeight;
    uniform float uTravel;
    uniform float uHighContrast;
    in vec2 vUvP;
    in vec2 vEnd;
    layout(location=0) out vec4 outColor;
    void main() {
      if (uTravel < 0.0) {
        ${ring ? `
          float a = mix(.18 + uHighContrast*.23, .85, step(.98,dot(vChest,vChest)));
        ` : `
          float line = step(.41,abs(vUvP.x-.5));
          float a = mix(mix(.10,.85,line), .88, vNarrow);
        `}
        outColor = vec4(mix(uInk, vec3(1.0), uHighContrast), a * uWeight);
        return;
      }
      ${ring ? `
        float across = vUvP.y;
        float along = vUvP.x * 12.0;
        float pixel = fwidth(across);
        float rail = 1.0;
        float ink = step(0.73, across) * (1.0 - step(0.42, pixel));
      ` : `
        float across = min(vUvP.x, 1.0 - vUvP.x);
        float along = vUvP.y * 7.0;
        ${kind === 'lane' ? `
          float r = length(vEnd);
          float crossTick = min(abs(vEnd.x),abs(vEnd.y));
          if (abs(r-0.33)<0.080 || (r<0.5 && crossTick<0.045)) {
            outColor = vec4(mix(uInk,vec3(1.0),max(uHighContrast,step(0.042,abs(r-0.33)))),1.0);
            return;
          }
          if (across<0.0 || vUvP.y<0.0) discard;
        ` : ''}
        float pixel = fwidth(vUvP.x);
        float rail = 1.0 - step(clamp(4.0 * pixel, 0.057, 0.5), across);
        float ink = (1.0 - step(pixel * 0.86, across)) * (1.0 - step(0.1, pixel));
      `}
      float dash = step(0.79, fract(along + uTravel));
      vec3 edge = mix(uInk, uEdge, dash);
      edge = mix(edge, vec3(1.0), uHighContrast);
      vec3 c = mix(edge, vec3(0.105,0.009,0.036) * (1.0-uHighContrast), ink);
      float clear = smoothstep(0.95, 3.1, dot(vChest, vChest));
      // Never fade the lane rails. Only thin overlapping circular
      // countdowns across the face, well above the foot marker.
      float alpha = mix(mix(0.026, 0.11, clear), 0.79 + dash * 0.12 + uHighContrast * 0.09, rail);
      ${ring ? 'alpha *= mix((0.32 + 0.4*uHighContrast) * step(0.42,across), 1.0, smoothstep(0.55, 1.46, dot(vChest, vChest)));' : ''}
      outColor = vec4(c, alpha * uWeight);
    }`;
  return m;
}

// Resolve overlaps within a strike volley in the existing fill draw. Later
// discs only add the area outside earlier ones. Keep every countdown stroke.
const STRIKE_MASKS = 8;
function strikeFill(scene: THREE.Scene) {
  const m = readableMaterial('#ff2d4a');
  m.forceSinglePass = true;
  m.uniforms.uHero = noiseFor(scene).heroUniform;
  m.uniforms.uDiscs = { value: new Float32Array(STRIKE_MASKS * 3) };
  m.uniforms.uMasks = { value: 0 };
  m.uniforms.uFill = { value: 0.21 };
  m.vertexShader = /* glsl */ `
    uniform vec4 uHero;
    out vec2 vHead;
    out vec2 vGround;
    flat out int vMasks;
    uniform int uMasks;
    void main() {
      vec4 world = instanceMatrix * vec4(position, 1.0);
      vGround = world.xz;
      vec4 hero = viewMatrix * vec4(uHero.x, world.y + 1.55, uHero.y, 1.0);
      vec4 mv = viewMatrix * world;
      vHead = mv.xy - hero.xy * mv.z / min(-0.01,hero.z);
      vMasks = min(gl_InstanceID, uMasks);
      gl_Position = projectionMatrix * viewMatrix * world;
    }`;
  m.fragmentShader = /* glsl */ `
    in vec2 vGround;
    in vec2 vHead;
    flat in int vMasks;
    uniform vec3 uDiscs[${STRIKE_MASKS}];
    uniform vec3 uColor;
    uniform float uFill;
    layout(location=0) out vec4 outColor;
    void main() {
      for (int i = 0; i < vMasks; ++i) {
        vec2 d = vGround - uDiscs[i].xy;
        if (dot(d, d) < uDiscs[i].z) discard;
      }
      outColor = vec4(uColor, uFill * mix(.18,1.0,smoothstep(.45,1.45,dot(vHead,vHead))));
    }`;
  return m;
}

class GroundDecals {
  readonly shadows: THREE.InstancedMesh;
  readonly markers: THREE.InstancedMesh;
  readonly lines: THREE.InstancedMesh;
  readonly zones: THREE.InstancedMesh;
  /** Filled danger discs (boss strike zones). */
  readonly discs: THREE.InstancedMesh;
  /** Elite modifier rings (per-instance colour) and shield bubbles. */
  readonly auras: THREE.InstancedMesh;
  readonly bubbles: THREE.InstancedMesh;
  /** Medic heal-pulse telegraph rings (green). */
  readonly heals: THREE.InstancedMesh;
  readonly mounds: THREE.InstancedMesh;
  readonly copyBeams: THREE.InstancedMesh;
  private healMat: THREE.MeshBasicMaterial;
  private bubbleMat: THREE.MeshBasicMaterial;
  private discMat: THREE.ShaderMaterial;
  private readonly travel = { value: 0 };
  private readonly contrast = { value: 0 };

  constructor(scene: THREE.Scene, cap: number) {
    this.mounds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), createRetroMaterial({ color: '#b86f50' }), 64);
    const rails = warningPaint(scene, 'lane', this.travel, this.contrast);
    const stroke = warningPaint(scene, 'strike', this.travel, this.contrast);
    const lane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    this.copyBeams = new THREE.InstancedMesh(lane, warningPaint(scene, 'copy', this.travel, this.contrast), 512);
    const blobMat = new THREE.MeshBasicMaterial({ map: textures.blob(), transparent: true, depthWrite: false });
    this.shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat, cap);
    this.markers = new THREE.InstancedMesh(warningRing(0.63, 0.75, 16), warningPaint(scene, 'spawn', this.travel, this.contrast), cap);
    this.lines = new THREE.InstancedMesh(lane, rails, cap * 2);
    this.zones = new THREE.InstancedMesh(warningRing(0.90, 1, 32), stroke, cap * 2);
    this.discMat = strikeFill(scene);
    this.discs = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), this.discMat, cap);
    this.auras = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.78, 1, 6).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }),
      AURA_CAP,
    );
    this.auras.setColorAt(0, new THREE.Color('#ffffff'));
    this.bubbleMat = new THREE.MeshBasicMaterial({ color: '#73eff7', transparent: true, opacity: 0.3, depthWrite: false });
    this.bubbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), this.bubbleMat, AURA_CAP);
    this.healMat = new THREE.MeshBasicMaterial({ color: '#a7f070', transparent: true, opacity: 0.5, depthWrite: false });
    this.heals = new THREE.InstancedMesh(new THREE.RingGeometry(0.88, 1, 32).rotateX(-Math.PI / 2), this.healMat, 32);
    for (const m of [this.shadows, this.markers, this.lines, this.zones, this.discs, this.auras, this.bubbles, this.heals, this.mounds, this.copyBeams]) {
      m.frustumCulled = false;
      m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.renderOrder = 1;
      scene.add(m);
    }
    dangerLayer(this.discs, 99);
    for (const m of [this.lines, this.zones, this.markers, this.copyBeams]) dangerLayer(m);
  }

  // Independent strikes always keep a solid fill. Exact duplicate footprints
  // (stacked volleys) share one dose of ink, preserving each countdown ring.
  finishDiscs(): void {
    const { count, instanceMatrix } = this.discs;
    if (!count) return;
    const m = instanceMatrix.array;
    let coincident = true;
    for (let i = 16; i < count * 16; i += 16) {
      if (m[i] !== m[0] || m[i + 12] !== m[12] || m[i + 14] !== m[14]) {
        coincident = false;
        break;
      }
    }
    const u = this.discMat.uniforms;
    u.uFill.value = this.discMat.opacity = coincident ? 0.21 / count : Math.max(0.16, 0.21 - 0.015 * count);
    const masks = u.uMasks.value = coincident || !renderQuality.worldEffects ? 0 : Math.min(count - 1, STRIKE_MASKS);
    const discs = u.uDiscs.value;
    for (let i = 0; i < masks; i++) {
      discs[i * 3] = m[i * 16 + 12];
      discs[i * 3 + 1] = m[i * 16 + 14];
      // Inscribed radius of the 24-sided fill, avoiding cracks at the edge.
      discs[i * 3 + 2] = m[i * 16] ** 2 * 0.98296;
    }
  }

  setPulse(time: number, calm: boolean, highContrast: boolean): void {
    this.travel.value = !renderQuality.worldEffects ? -1 : calm ? 0 : time * 1.6;
    this.contrast.value = Number(highContrast);
    this.discMat.uniforms.uColor.value.setHex(highContrast ? 0xffffff : 0xff2d4a);
    this.bubbleMat.opacity = calm ? 0.26 : 0.26 + 0.08 * Math.sin(time * 9);
    this.healMat.opacity = calm ? 0.45 : 0.45 + 0.3 * Math.sin(time * 22);
  }
}

// ------------------------------------------------------------------ manager

function panel(w: number, h: number, d: number, x: number, y: number, z: number, color: string) {
  return paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
}
function marker(scene: THREE.Scene, parts: THREE.BufferGeometry[], reticle = false) {
  const geo = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  const mat = createRetroMaterial({ vertexColors: true, unlit: 1 });
  if (reticle) { mat.depthTest = false; mat.depthWrite = false; }
  const mesh = new THREE.InstancedMesh(geo, mat, 1024);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  if (reticle) mesh.renderOrder = 3;
  scene.add(mesh);
  return mesh;
}
// The core reticle sits on the aiming plane, including on tall bosses. Markers use
// the actual facing, independent of animation lean, biome paint and hit flashes.
class ArmourView {
  private readonly scale = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly plate: THREE.InstancedMesh;
  private readonly shield: THREE.InstancedMesh;
  private readonly core: THREE.InstancedMesh;
  private readonly layers: THREE.InstancedMesh[];

  constructor(scene: THREE.Scene) {
    this.plate = marker(scene, [
      panel(1.65, 0.80, 0.24, 0, 1.28, 0.94, '#333c57'),
      panel(1.44, 0.52, 0.26, 0, 1.40, 0.96, '#94b0c2'),
      panel(1.17, 0.19, 0.25, 0, 1.30, -1, '#ffcd75'),
      panel(0.88, 0.14, 0.25, 0, 0.99, -1, '#ef7d57'),
    ]);
    // A cyan powered rim outside the bot's physical riot shield; vanishes on break.
    this.shield = marker(scene, [
      panel(2.42, 0.18, 0.24, 0, 2.01, 1.03, '#73eff7'),
      panel(0.16, 1.61, 0.2, -1.13, 1.20, 1.03, '#73eff7'),
      panel(0.16, 1.61, 0.2, 1.13, 1.20, 1.03, '#73eff7'),
    ]);
    this.core = marker(scene, [
      paint(new THREE.RingGeometry(0.66, 1.28, 8).rotateX(-Math.PI / 2).toNonIndexed(), '#1a1c2c'),
      paint(new THREE.RingGeometry(0.76, 1.06, 8).rotateX(-Math.PI / 2).toNonIndexed(), '#ffcd75'),
      paint(new THREE.OctahedronGeometry(0.58), '#f4f4f4'),
    ], true);
    this.layers = [this.plate, this.shield, this.core];
  }

  begin(): void {
    for (const mesh of this.layers) mesh.count = 0;
  }

  put(e: Enemy, x: number, y: number, z: number, time: number, calm: boolean): void {
    const armour = armourOf(e.def, e.elite);
    const r = e.radius;
    const mesh = armour === 'plated' ? this.plate : armour === 'shielded' && !e.familyState ? this.shield : null;
    if (mesh && mesh.count < mesh.instanceMatrix.count) {
      this.matrix.makeRotationY(e.facing).scale(this.scale.setScalar(r)).setPosition(x, y, z);
      instanceMatrix(mesh, mesh.count++, this.matrix);
    }
    if (e.def.weakPoint === 'core' && this.core.count < this.core.instanceMatrix.count) {
      const s = r * armourTuning.coreRadius * (calm ? 1 : 1 + 0.10 * Math.sin(4 * time));
      this.matrix.makeScale(s, s, s).setPosition(x + r * armourTuning.coreOffset * Math.cos(e.facing), BULLET_Y, z - r * armourTuning.coreOffset * Math.sin(e.facing));
      instanceMatrix(this.core, this.core.count++, this.matrix);
    }
  }

  end(): void {
    for (const mesh of this.layers) commit(mesh.instanceMatrix, mesh.count);
  }
}

/** Pool, behaviour and rendering for all enemies. */
export class Enemies {
  readonly list: Enemy[] = [];
  spawned = 0;
  private free: Enemy[] = [];
  private batches = new Map<string, EnemyBatch>();
  private decals: GroundDecals;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private col = new THREE.Color();
  private alive = 0;
  oozeCount = 0;
  private counts = new Map<string, number>();
  /** Danger zones to draw this frame (owned by the game's effects bus). */
  renderWalls: AABB[] = [];
  renderBounds = 55;
  familyReduceFlash = false;
  familyColorblind = false;
  zones: { x: number; z: number; r: number; t: number; life: number }[] = [];
  /** Flung corpses (cosmetic, src/game/enemyAnim.ts). */
  readonly corpses = new Corpses();
  private pose: EnemyPose = { y: 0, ox: 0, oz: 0, sx: 1, sy: 1, sz: 1, pitch: 0, roll: 0, yaw: 0 };
  private euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private lastTime = -1;
  private readonly armourView: ArmourView;
  /** Biome foes' telegraphs and lava puddles. */
  private biomeView: BiomeFoeView;
  private tumbleScale = 1;
  private tumbleShadow = 1;
  private putCorpse = (def: EnemyDef, m: THREE.Matrix4, r: number, g: number, b: number, a: number): void => {
    // A batch kill otherwise replaces the whole contact ring with enlarged
    // white bodies. Keep the arc and bounce but reduce the debris footprint.
    this.tumbleShadow = def.boss || def.miniboss ? 1 : this.tumbleScale;
    const bt = this.batch(def);
    if (bt.mesh.count >= BATCH_CAP) return;
    const i = bt.mesh.count++;
    if (this.tumbleShadow < 1) m.scale(this.s.setScalar(this.tumbleShadow));
    instanceMatrix(bt.mesh, i, m);
    const flash = this.familyReduceFlash ? 0.22 : 0.4 * this.tumbleShadow;
    bt.flash.setXYZW(i, r, g, b, r === 1 ? Math.min(a, flash) : a);
    bt.health?.setX(i, 0);
  };
  private putShadow = (x: number, z: number, size: number): void => {
    const d = this.decals;
    if (d.shadows.count >= 2048) return;
    size *= this.tumbleShadow;
    this.m4.makeScale(size, 1, size).setPosition(x, 0.02, z);
    instanceMatrix(d.shadows, d.shadows.count++, this.m4);
  };

  constructor(private scene: THREE.Scene) {
    this.armourView = new ArmourView(scene);
    this.decals = new GroundDecals(scene, 2048);
    this.biomeView = new BiomeFoeView(scene);
  }

  private batch(def: EnemyDef): EnemyBatch {
    let b = this.batches.get(def.id);
    if (!b) {
      this.batches.set(def.id, (b = new EnemyBatch(def, this.scene, this.biomeSkin)));
      tintBatch(b.mesh, this.tint);
      if (def.id === 'ghost') ghostMaterial(b.material);
    }
    return b;
  }

  private biomeSkin: BiomeSkinKey = 'meadow';
  /** Arena-local geometry/vertex paint; no gameplay or network state is added. */
  setBiome(key: string): void {
    const skin = biomeSkinKey(key);
    if (skin === this.biomeSkin) return;
    this.biomeSkin = skin;
    for (const b of this.batches.values()) {
      if (!hasBiomeSkin(b.def)) continue;
      const previous = b.mesh.geometry;
      const next = enemyGeometry(b.def, skin).clone();
      next.setAttribute('instanceFlash', b.flash);
      // Preserve the existing outline's two passes when replacing the geometry.
      for (const group of previous.groups) next.addGroup(group.start, group.count, group.materialIndex);
      b.mesh.geometry = next;
      previous.dispose();
    }
  }

  /** Biome palette: multiplies every enemy's colours (Neon City's neon tint; white = none). */
  private tint = new THREE.Color(1, 1, 1);
  setTint(c: THREE.ColorRepresentation): void {
    this.tint.set(c);
    for (const b of this.batches.values()) tintBatch(b.mesh, this.tint);
  }

  /** Cosmetic death: the body is flung along (dirX, dirZ), tumbling (bosses shake apart in place). */
  fling(def: EnemyDef, x: number, y: number, z: number, scale: number, facing: number, dirX: number, dirZ: number): void {
    this.corpses.add(def, x, y, z, scale, facing, dirX, dirZ);
  }

  spawn(def: EnemyDef, x: number, z: number, o: SpawnOpts = {}): Enemy {
    let e = this.free.pop();
    if (e) e.def = def;
    else {
      e = new Enemy(def);
      this.list.push(e);
    }
    this.batch(def);
    e.reset(x, z, o);
    e.ordinal = ++this.spawned;
    this.alive++;
    if (def.ooze) this.oozeCount++;
    this.counts.set(def.id, (this.counts.get(def.id) ?? 0) + 1);
    return e;
  }

  get activeCount(): number {
    return this.alive;
  }

  /** Active enemies of a given type (as of the last update or spawn). */
  countOf(id: string): number {
    return this.counts.get(id) ?? 0;
  }

  kill(e: Enemy): void {
    if (!e.active) return;
    e.active = false;
    this.free.push(e);
    this.alive--;
    if (e.def.ooze) this.oozeCount--;
    this.counts.set(e.def.id, (this.counts.get(e.def.id) ?? 1) - 1);
  }

  clear(): void {
    for (const e of this.list) if (e.active) this.kill(e);
    this.corpses.clear();
  }

  update(dt: number, ctx: EnemyCtx): void {
    const steering = 1 - Math.exp(-10 * dt);
    const knockbackDecay = Math.exp(-9 * dt);
    const away = { x: 1e6, z: 1e6, radius: 0 };
    for (const e of this.list) {
      if (!e.active) continue;
      e.px = e.x;
      e.pz = e.z;
      if (e.phaseOut) { e.vx = e.vz = 0; continue; }
      e.flash = Math.max(0, e.flash - dt);
      e.sqV += (-220 * e.sq - 14 * e.sqV) * dt;
      e.sq += e.sqV * dt;
      if (e.slowT > 0) e.slowT -= dt;
      if (e.underground || e.def.behavior === 'reaper') e.frozen = e.slowT = 0; // nothing slows the Reaper
      if (e.guardT > 0) e.guardT -= dt;
      if (e.def.armour === 'shielded' && e.familyState === 1 && (e.tickT -= dt) <= 0) e.familyState = 0;
      if (e.blockT > 0) e.blockT -= dt;
      if (e.rallyT > 0) e.rallyT -= dt;
      if (e.scatterT > 0) e.scatterT -= dt;
      // Escorts whose elite is gone scatter.
      if (e.leader && (!e.leader.active || e.leader.uid !== e.leaderUid)) {
        e.leader = null;
        e.scatterT = Math.max(e.scatterT, squadTuning.scatter);
      }
      e.aiBits = (e.leader ? 1 : 0) | (e.rallyT > 0 ? 2 : 0) | (e.guardT > 0 ? 4 : 0);

      if (e.state === 'spawning') {
        e.floorY = ctx.heights?.floor(e.x, e.z, e.floorY > 1) ?? 0;
        e.t -= dt;
        if (e.t <= 0) {
          e.state = 'move';
          e.squash(5);
        }
        continue;
      }
      // Frozen solid: no thinking, no moving (knockback still slides a little).
      if (e.frozen > 0) {
        e.frozen -= dt;
        const kd = Math.exp(-6 * dt);
        e.kx *= kd;
        e.kz *= kd;
        e.x += e.kx * dt * 0.3;
        e.z += e.kz * dt * 0.3;
        if (ctx.heights) e.floorY = ctx.heights.move(e, e.px, e.pz, e.floorY);
        continue;
      }

      // Chase the nearest living player (an unaware enemy on a stealth stage patrols instead: ctx.lure).
      let lure = ctx.lure?.(e) ?? director2Hooks.lure?.(e);
      let best: EnemyCtx['target'] | null = null;
      if (!lure) {
        let bd = Infinity;
        for (const t of ctx.targets) {
          if (!t.alive) continue;
          const d = (t.x - e.x) ** 2 + (t.z - e.z) ** 2;
          if (d < bd) {
            bd = d;
            best = t;
          }
        }
        lure = ctx.hear?.(e, bd);
      }
      ctx.target = lure ?? best ?? away;
      ctx.targetAlive = !lure && !!best;
      const tgt = ctx.target;
      const dx = tgt.x - e.x;
      const dz = tgt.z - e.z;
      const dist = Math.sqrt(dx * dx + dz * dz) || 1;
      const nx = dx / dist;
      const nz = dz / dist;
      const speed = e.def.speed * e.speedMul * (e.slowT > 0 ? 1 - e.slowAmt : 1) * (e.rallyT > 0 ? squadTuning.rallySpeed : 1) * (lure ? lure.speed : 1) * (ctx.beatStep ?? 1);
      let wantX = 0;
      let wantZ = 0;
      let rigid = false; // attack movement ignores steering smoothing
      e.t -= dt;
      // Rhythm stages: attacks (the end of a wind-up) land on the beat.
      if (ctx.beatHold && e.state === 'windup' && e.t <= 0 && e.def.behavior !== 'reaper') e.t = 1e-6;

      // Elites rally their squad now and then.
      if (e.elite && (e.rallyCd -= dt) <= 0) {
        e.rallyCd = squadTuning.rallyEvery;
        ctx.rally(e);
      }

      if (e.scatterT > 0 && e.state === 'move' && !e.def.boss) {
        // Their elite is down: run for it.
        wantX = -nx * speed * 1.1;
        wantZ = -nz * speed * 1.1;
        e.facing = Math.atan2(-dx, -dz);
      } else if (!this.behave(e, dt, ctx, dx, dz, nx, nz, dist, speed)) continue;
      else {
        wantX = this.wantX;
        wantZ = this.wantZ;
        rigid = this.rigid;
      }

      // Escorts hold formation behind their elite until a hero is close.
      const L = e.leader;
      if (L && e.state === 'move' && e.scatterT <= 0 && dist > squadTuning.engage) {
        const row = (e.slot >> 1) + 1;
        const lx = (e.slot & 1 ? 1 : -1) * row * squadTuning.spacing * 0.8;
        const lz = -row * squadTuning.spacing;
        const fs = Math.sin(L.facing);
        const fc = Math.cos(L.facing);
        const ox = L.x + fc * lx + fs * lz - e.x;
        const oz = L.z - fs * lx + fc * lz - e.z;
        const od = Math.hypot(ox, oz);
        if (od > 0.3) {
          const v = Math.min(speed * squadTuning.catchUp, od * 4);
          wantX = (ox / od) * v;
          wantZ = (oz / od) * v;
        } else {
          wantX = L.vx;
          wantZ = L.vz;
        }
        e.facing = L.facing;
      }

      this.move(e, dt, ctx, wantX, wantZ, rigid, steering, knockbackDecay);
    }
  }

  /** Keep the crowd/collision loop small enough to optimise independently of AI selection. */
  private move(e: Enemy, dt: number, ctx: EnemyCtx, wantX: number, wantZ: number, rigid: boolean, steering: number, knockbackDecay: number): void {
    // Separation from neighbours so crowds spread out instead of stacking.
    let sx = 0;
    let sz = 0;
    let hx = 0;
    let hz = 0;
    let jam = 0;
    if (!e.def.boss && e.def.behavior !== 'reaper') {
      const r = e.radius;
      // Traverse the existing bucket arrays. Repeated neighbours contribute once per cell, in hash order.
      const near = this.near;
      const separates = !e.underground && !(e.def.behavior === 'swarmwall' && e.timerA > 0) && e.def.behavior !== 'egg';
      const n = separates ? ctx.hash.queryBuckets(e.x, e.z, r * 2, near) : 0;
      for (let k = 0; k < n; k++) {
        const bucket = near[k];
        for (let i = 0; i < bucket.n; i++) {
          const o = bucket.items[i];
          if (o === e) continue;
          const ox = e.x - o.x;
          const oz = e.z - o.z;
          const d2 = ox * ox + oz * oz;
          const min = r + o.radius;
          if (d2 > 0.0001 && d2 < min * min) {
            if (!o.targetable || Math.abs(o.floorY - e.floorY) > 1.1) continue;
            const d = Math.sqrt(d2);
            const push = ((min - d) / min) * (o.def.boss ? 3 : 1);
            sx += (ox / d) * push;
            sz += (oz / d) * push;
            jam += push;
            // Readability: deep overlaps are corrected outright (src/game/crowd.ts).
            const hard = min * crowdTuning.hardGap;
            if (d < hard) {
              const f = ((hard - d) / d) * crowdTuning.hardFix;
              hx += ox * f;
              hz += oz * f;
            }
          }
        }
      }
      const steer = rigid ? 1 : steering;
      if (!rigid && jam > 0) {
        // Jammed in a crowd: push on less, so the swarm doesn't pack into one blob.
        const k = 1 / (1 + jam * crowdTuning.jam);
        wantX *= k;
        wantZ *= k;
      }
      e.vx += (wantX - e.vx) * steer;
      e.vz += (wantZ - e.vz) * steer;
    }

    e.kx *= knockbackDecay;
    e.kz *= knockbackDecay;
    e.x += (e.vx + e.kx + sx * crowdTuning.push) * dt + hx;
    e.z += (e.vz + e.kz + sz * crowdTuning.push) * dt + hz;
    if (!rigid && e.hopY <= 0 && !e.def.boss && !e.def.hidden && e.def.behavior !== 'reaper') keepOffHeroes(e, ctx.targets);
    if (e.def.behavior === 'reaper') {
      e.x = Math.max(-58, Math.min(58, e.x));
      e.z = Math.max(-58, Math.min(58, e.z));
    }
    // Rex smashes straight through cover while it charges.
    const walled = e.def.behavior !== 'ghost' && e.def.id !== 'bat' && e.def.behavior !== 'queen' && e.def.behavior !== 'reaper' && !(rigid && (e.def.behavior === 'rex' || e.def.behavior === 'boxer')) && !isFlyer3(e) && e.hopY <= 0 && !ignoresWalls(e) && ctx.walls.resolveCircle(e, e.radius);
    if (ctx.heights) {
      const x = e.x, z = e.z;
      if (e.def.boss || e.def.hidden || e.underground || isFlyer3(e) || e.def.behavior === 'reaper')
        e.floorY = ctx.heights.floor(x, z, true);
      else e.floorY = ctx.heights.move(e, e.px, e.pz, e.floorY);
      if ((x !== e.x || z !== e.z) && rigid && e.def.behavior === 'charger' && e.state === 'attack')
        this.enter(e, 'recover', aggro(e, e.def.charge!.recover), -7);
    }
    if (walled && e.reroute > 0 && e.state === 'move') e.strafe *= -1;
    if (walled && rigid && e.def.behavior === 'charger') {
      // Rhinos stop (and wobble) when they hit a wall mid-charge.
      this.enter(e, 'recover', aggro(e, e.def.charge!.recover), -7);
    }
  }

  /** Behaviour outputs of behave(). */
  private readonly rampAim = { x: 0, z: 0 };
  private wantX = 0;
  private wantZ = 0;
  private rigid = false;

  /**
   * One enemy's behaviour for this step (split out of update() so both stay
   * small enough for the optimizing compiler). Writes the wanted velocity to
   * wantX/wantZ and whether it is an attack move to rigid; returns false if
   * the enemy is gone (detonated, escaped).
   */
  private behave(e: Enemy, dt: number, ctx: EnemyCtx, dx: number, dz: number, nx: number, nz: number, dist: number, speed: number): boolean {
    const tgt = ctx.target;
    if (ctx.heights && ctx.targetAlive && e.state === 'move' && !e.def.boss && !e.def.hidden) {
      const sniper = e.def.shoot?.pattern === 'sniper';
      let site = (tgt.floorY ?? 0) >= 1.2 ? ctx.heights.site(tgt.x, tgt.z) : undefined;
      if (sniper && !site && dist > 4) {
        let best = 4 * 4; // Only divert a sniper already within one deck-width of a perch.
        for (const s of ctx.heights.sites) {
          // Retain the chosen approach while circling the wall to the ramp mouth.
          const d = s === e.perch ? -1 : (s.x - e.x) ** 2 + (s.z - e.z) ** 2;
          const inRange = (siteX(s, 3.8) - tgt.x) ** 2 + (siteZ(s, 3.8) - tgt.z) ** 2 < (20 * heightTuning.sight) ** 2;
          if (d < best && inRange && ctx.walls.segmentClear(siteX(s, 3.8), siteZ(s, 3.8), tgt.x, tgt.z, aiTuning.losPad)) {
            best = d;
            site = s;
          }
        }
      }
      if (sniper) e.perch = site;
      const exit = sniper && !site && e.floorY >= DECK - 0.05 && dist >= 20 * heightTuning.sight
        ? ctx.heights.site(e.x, e.z) : undefined;
      if (exit) {
        this.rampAim.x = siteX(exit, 5.6);
        this.rampAim.z = siteZ(exit, 5.6);
      } else if (site && (sniper || e.def.behavior === 'charger' || e.def.behavior === 'chase') &&
                 (e.floorY < DECK - 0.05 || ctx.heights.site(e.x, e.z) !== site || (sniper && dist >= 20 * heightTuning.sight))) {
        rampWaypoint(site, e.x, e.z, e.floorY, this.rampAim);
      } else site = undefined;
      if (exit || site) {
        const ax = this.rampAim.x - e.x, az = this.rampAim.z - e.z;
        const scale = speed / (Math.hypot(ax, az) || 1);
        this.wantX = ax * scale; this.wantZ = az * scale; this.rigid = false;
        e.facing = Math.atan2(ax, az);
        return true;
      }
    }
    if (e.def.behavior === 'chase') {
      this.bend(e, nx, nz, dist);
      this.wantX = this.ax * speed;
      this.wantZ = this.az * speed;
      this.rigid = false;
      e.facing = Math.atan2(this.ax, this.az);
      return true;
    }
    return this.attackBehavior(e, dt, ctx, dx, dz, nx, nz, dist, speed);
  }

  private attackBehavior(e: Enemy, dt: number, ctx: EnemyCtx, dx: number, dz: number, nx: number, nz: number, dist: number, speed: number): boolean {
    const tgt = ctx.target;
    let wantX = 0;
    let wantZ = 0;
    let rigid = false;
    switch (e.def.behavior) {
      case 'jellyfish':
        jellyfishBrain(e, dt, ctx, nx, nz, dist, speed);
        wantX = e.vx; wantZ = e.vz;
        break;
      case 'pumpking':
        pumpkinBrain(e, dt, ctx, nx, nz, dist, speed);
        wantX = e.vx; wantZ = e.vz; rigid = true;
        break;
      case 'ghost':
        wantX = nx * speed; wantZ = nz * speed; e.facing = Math.atan2(nx, nz);
        break;
      case 'burrower':
      case 'mirror':
      case 'swarmqueen':
      case 'egg':
      case 'swarmwall':
        updateFamily(e, dt, ctx, nx, nz, dist, speed);
        if (!e.active) return false;
        wantX = e.vx;
        wantZ = e.vz;
        rigid = true;
        break;
      case 'lunge': {
        const L = e.def.lunge!;
        if (e.state === 'move') {
          this.bend(e, nx, nz, dist);
          wantX = this.ax * speed;
          wantZ = this.az * speed;
          e.facing = Math.atan2(this.ax, this.az);
          if (dist < L.range * e.scale && ctx.targetAlive) this.enter(e, 'windup', aggro(e, L.windup, true), -5, ctx);
        } else if (e.state === 'windup') {
          if (e.t > aggro(e, L.windup, true) * (e.elite ? eliteTuning.track : 0.5)) this.lockOn(e, nx, nz, dx, dz);
          e.sq = Math.min(e.sq, -0.25);
          if (e.t <= 0) this.enter(e, 'attack', L.duration, 9);
        } else if (e.state === 'attack') {
          wantX = e.lungeX * L.speed;
          wantZ = e.lungeZ * L.speed;
          rigid = true;
          if (e.t <= 0) this.enter(e, 'recover', aggro(e, L.recover), -4);
        } else if (e.t <= 0) e.state = 'move';
        break;
      }

      case 'shooter': {
        const S = e.def.shoot!;
        e.facing = Math.atan2(dx, dz);
        if (e.state === 'move') {
          // Hold a ring around the player, strafing sideways, or wait behind cover between shots.
          this.coverMove(e, dt, ctx, nx, nz, dist, speed, S.keepDistance);
          wantX = this.ax;
          wantZ = this.az;
          e.timerA -= dt;
          const perched = e.floorY >= DECK - 0.01 && S.pattern === 'sniper';
          if (perched && dist >= 4 && this.canSee(e, ctx)) wantX = wantZ = 0;
          const reach = (S.pattern === 'sniper' ? 20 : 15) * (e.floorY >= DECK - 0.01 ? heightTuning.sight : 1);
          if (e.timerA <= 0 && dist < reach && ctx.targetAlive && S.pattern !== 'spiral' && !this.canSee(e, ctx)) {
            // A wall is in the way: keep strafing out of cover and look again shortly.
            e.timerA = aiTuning.losRetry;
            e.hasCover = false;
          } else if (e.timerA <= 0 && dist < reach && ctx.targetAlive) {
            if (S.pattern === 'sniper') {
              // Long aim: the line tracks you, then locks just before the shot.
              this.lockOn(e, nx, nz, dx, dz);
              this.enter(e, 'windup', aggro(e, 1.1, true), -3, ctx);
            } else this.enter(e, 'windup', aggro(e, 0.45, true), -4, ctx);
          }
        } else if (e.state === 'windup') {
          if (S.pattern === 'sniper' && e.t > 0.25) this.lockOn(e, nx, nz, dx, dz);
          if (e.t <= 0) {
            const base = Math.atan2(nz, nx);
            const bulletSpeed = S.speed * (e.elite ? eliteTuning.bulletSpeed : 1);
            if (S.pattern === 'sniper') {
              ctx.fireBullet(e, e.lungeX, e.lungeZ, bulletSpeed, S.damage);
              this.endVolley(e, S);
            } else if (S.pattern === 'spiral' || S.pattern === 'burst') {
              // Spirals stream bullets for a while; bursts fire three quick fans.
              e.burst = S.pattern === 'spiral' ? S.bullets : 3;
              e.spin = base;
              e.timerB = 0;
              this.enter(e, 'attack', 2, 4);
            } else {
              const n = S.bullets + (e.elite ? eliteTuning.extraBullets : 0);
              const spread = THREE.MathUtils.degToRad(S.spreadDeg) * ((n - 1) / Math.max(1, S.bullets - 1));
              for (let i = 0; i < n; i++) {
                const a = base + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
                ctx.fireBullet(e, Math.cos(a), Math.sin(a), bulletSpeed, S.damage);
              }
              this.endVolley(e, S);
            }
          }
        } else if (e.state === 'attack') {
          wantX = wantZ = 0;
          e.timerB -= dt;
          if (e.timerB <= 0 && e.burst > 0) {
            e.burst--;
            const bulletSpeed = S.speed * (e.elite ? eliteTuning.bulletSpeed : 1);
            if (S.pattern === 'spiral') {
              e.timerB = 0.075;
              e.spin += 0.55;
              for (const k of [0, Math.PI]) ctx.fireBullet(e, Math.cos(e.spin + k), Math.sin(e.spin + k), bulletSpeed, S.damage);
            } else {
              e.timerB = 0.22;
              const base = Math.atan2(nz, nx);
              const n = S.bullets + (e.elite ? eliteTuning.extraBullets : 0);
              const spread = THREE.MathUtils.degToRad(S.spreadDeg) * ((n - 1) / Math.max(1, S.bullets - 1));
              for (let i = 0; i < n; i++) {
                const a = base + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
                ctx.fireBullet(e, Math.cos(a), Math.sin(a), bulletSpeed, S.damage);
              }
            }
            e.squash(3);
          }
          if (e.burst <= 0 || e.t <= 0) this.endVolley(e, S);
        }
        break;
      }

      case 'charger': {
        const C = e.def.charge!;
        if (e.state === 'move' && e.reroute > 0) {
          // The charge line was walled: sidestep to find a clear one.
          e.reroute -= dt;
          wantX = (-nz * e.strafe + nx * 0.3) * speed;
          wantZ = (nx * e.strafe + nz * 0.3) * speed;
          e.facing = Math.atan2(dx, dz);
        } else if (e.state === 'move') {
          wantX = nx * speed;
          wantZ = nz * speed;
          e.facing = Math.atan2(dx, dz);
          if (dist < C.range && ctx.targetAlive) {
            if (this.walled(e.x, e.z, nx, nz, Math.min(dist - 0.5, C.speed * C.duration), e.radius * 0.8, ctx.colliders)) {
              // Keep sidestepping the same way (it turns round if it bumps into something).
              e.reroute = aiTuning.rerouteTime;
            } else {
              this.lockOn(e, nx, nz, dx, dz);
              this.enter(e, 'windup', aggro(e, C.windup, true), -5, ctx);
            }
          }
        } else if (e.state === 'windup') {
          // Elites keep re-aiming the charge line for most of the wind-up.
          if (e.elite && e.t > aggro(e, C.windup, true) * eliteTuning.track) this.lockOn(e, nx, nz, dx, dz);
          e.sq = Math.min(e.sq, -0.2);
          if (e.t <= 0) this.enter(e, 'attack', C.duration, 8);
        } else if (e.state === 'attack') {
          wantX = e.lungeX * C.speed;
          wantZ = e.lungeZ * C.speed;
          rigid = true;
          if (e.t <= 0) this.enter(e, 'recover', aggro(e, C.recover), -5);
        } else if (e.t <= 0) e.state = 'move';
        break;
      }

      case 'exploder': {
        const F = e.def.fuse!;
        if (e.state === 'move') {
          wantX = nx * speed;
          wantZ = nz * speed;
          e.facing = Math.atan2(dx, dz);
          if (dist < F.range && ctx.targetAlive) this.enter(e, 'windup', aggro(e, F.time, true), -3, ctx);
        } else if (e.state === 'windup') {
          // Keeps creeping toward you while the fuse burns.
          wantX = nx * speed * 0.25;
          wantZ = nz * speed * 0.25;
          if (e.t <= 0) {
            ctx.detonate(e);
            return false;
          }
        }
        break;
      }

      case 'spawner': {
        const P = e.def.spawn!;
        if (e.state === 'move') {
          e.timerA -= dt;
          if (e.timerA <= 0) this.enter(e, 'windup', aggro(e, 0.7, true), -4, ctx);
        } else if (e.state === 'windup' && e.t <= 0) {
          for (let i = 0; i < P.count; i++) {
            const a = (i / P.count) * Math.PI * 2;
            ctx.spawnChild(P.into, e.x + Math.cos(a) * 1.6, e.z + Math.sin(a) * 1.6, e);
          }
          e.squash(8);
          e.timerA = aggro(e, P.interval);
          e.state = 'move';
        }
        break;
      }

      case 'shielder': {
        const G = e.def.guard!;
        const L = e.def.lunge!;
        // Turns slowly toward its target, so getting round the side beats the shield.
        let da = Math.atan2(dx, dz) - e.facing;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        const turn = G.turn * (e.elite ? 1.3 : 1) * dt * (e.state === 'move' ? 1 : 0.3);
        e.facing += Math.max(-turn, Math.min(turn, da));
        if (e.state === 'move') {
          wantX = nx * speed;
          wantZ = nz * speed;
          if (dist < L.range * e.scale && ctx.targetAlive && Math.abs(da) < 0.6) {
            e.lungeX = Math.sin(e.facing);
            e.lungeZ = Math.cos(e.facing);
            this.enter(e, 'windup', aggro(e, L.windup, true), -5, ctx);
          }
        } else if (e.state === 'windup') {
          e.sq = Math.min(e.sq, -0.2);
          if (e.t <= 0) this.enter(e, 'attack', L.duration, 8);
        } else if (e.state === 'attack') {
          // Shield bash.
          wantX = e.lungeX * L.speed;
          wantZ = e.lungeZ * L.speed;
          rigid = true;
          if (e.t <= 0) this.enter(e, 'recover', aggro(e, L.recover), -4);
        } else if (e.t <= 0) e.state = 'move';
        if ((e.timerB -= dt) <= 0) {
          e.timerB = 0.25;
          if (!e.familyState) this.guardAllies(e, G.range * e.scale, ctx);
        }
        break;
      }

      case 'leaper': {
        const P = e.def.leap!;
        if (e.state === 'move') {
          this.bend(e, nx, nz, dist);
          wantX = this.ax * speed;
          wantZ = this.az * speed;
          e.facing = Math.atan2(this.ax, this.az);
          e.timerA -= dt;
          if (e.timerA <= 0 && dist < P.range && ctx.targetAlive) {
            e.targetX = tgt.x;
            e.targetZ = tgt.z;
            this.enter(e, 'windup', aggro(e, P.windup, true), -6, ctx);
          }
        } else if (e.state === 'windup') {
          e.sq = Math.min(e.sq, -0.3);
          // The landing ring follows you for the first half, then commits.
          if (e.t > aggro(e, P.windup, true) * 0.5) {
            e.targetX = tgt.x;
            e.targetZ = tgt.z;
          }
          e.facing = Math.atan2(e.targetX - e.x, e.targetZ - e.z);
          if (e.t <= 0) {
            const jx = e.targetX - e.x;
            const jz = e.targetZ - e.z;
            const jd = Math.hypot(jx, jz);
            const max = P.range * 1.2;
            if (jd > max) {
              e.targetX = e.x + (jx / jd) * max;
              e.targetZ = e.z + (jz / jd) * max;
            }
            e.fromX = e.x;
            e.fromZ = e.z;
            this.enter(e, 'attack', P.air, 10);
          }
        } else if (e.state === 'attack') {
          // Airborne: walls don't stop it (the wall check skips hopping enemies).
          const k = 1 - Math.max(0, e.t) / P.air;
          e.x = e.fromX + (e.targetX - e.fromX) * k;
          e.z = e.fromZ + (e.targetZ - e.fromZ) * k;
          e.hopY = Math.sin(k * Math.PI) * P.height * e.scale;
          rigid = true;
          if (e.t <= 0) {
            e.hopY = 0;
            ctx.land(e, P.radius * e.scale, P.damage);
            e.timerA = aggro(e, P.cooldown * (0.8 + Math.random() * 0.4));
            this.enter(e, 'recover', aggro(e, P.recover), -10);
          }
        } else if (e.t <= 0) e.state = 'move';
        break;
      }

      case 'medic': {
        const H = e.def.heal!;
        e.facing = Math.atan2(dx, dz);
        if (e.state === 'move') {
          // Hangs back behind the crowd.
          const radial = dist > H.keepDistance + 1 ? 1 : dist < H.keepDistance - 2 ? -1.2 : 0;
          wantX = (nx * radial - nz * e.strafe * 0.5) * speed;
          wantZ = (nz * radial + nx * e.strafe * 0.5) * speed;
          if ((e.timerA -= dt) <= 0) this.enter(e, 'windup', aggro(e, H.windup, true), -4, ctx);
        } else if (e.state === 'windup' && e.t <= 0) {
          ctx.heal(e, H.radius * e.scale, H.frac);
          e.squash(8);
          e.timerA = aggro(e, H.interval);
          e.state = 'move';
        }
        break;
      }

      case 'mortar': {
        const M = e.def.mortar!;
        e.facing = Math.atan2(dx, dz);
        if (e.state === 'move') {
          this.coverMove(e, dt, ctx, nx, nz, dist, speed, M.keepDistance);
          wantX = this.ax;
          wantZ = this.az;
          e.timerA -= dt;
          if (e.timerA <= 0 && dist < 18 && ctx.targetAlive) this.enter(e, 'windup', aggro(e, 0.7, true), -6, ctx);
        } else if (e.state === 'windup' && e.t <= 0) {
          const n = M.shells + (e.elite ? 2 : 0);
          const dmg = M.damage * (e.elite ? 1.3 : 1);
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = i === 0 ? 0 : 1.6 + Math.random() * 2.2;
            ctx.strike(tgt.x + Math.cos(a) * r, tgt.z + Math.sin(a) * r, M.radius, M.delay + i * 0.15, dmg);
          }
          e.squash(10);
          e.timerA = aggro(e, M.interval * (0.85 + Math.random() * 0.3));
          e.state = 'move';
        }
        break;
      }

      case 'golden': {
        // Runs away, zig-zagging, and escapes when its time is up.
        e.timerA -= dt;
        e.t = e.timerA; // synced so clients can blink it before it escapes
        if (e.timerA <= 0) {
          ctx.escape(e);
          return false;
        }
        const wob = Math.sin(e.timerA * 3.1 + e.ordinal) * 0.7;
        const c = Math.cos(wob);
        const sn = Math.sin(wob);
        let fx = -nx * c + nz * sn;
        let fz = -nz * c - nx * sn;
        const lim = ctx.bounds() - goldenTuning.edge;
        if (Math.abs(e.x) > lim) fx -= Math.sign(e.x) * ((Math.abs(e.x) - lim) / goldenTuning.edge) * 2;
        if (Math.abs(e.z) > lim) fz -= Math.sign(e.z) * ((Math.abs(e.z) - lim) / goldenTuning.edge) * 2;
        const fd = Math.hypot(fx, fz) || 1;
        const v = speed * (dist < goldenTuning.panic ? goldenTuning.panicSpeed : 1);
        wantX = (fx / fd) * v;
        wantZ = (fz / fd) * v;
        e.facing = Math.atan2(wantX, wantZ);
        if ((e.timerB -= dt) <= 0) {
          e.timerB = 0.2;
          ctx.sparkle(e);
        }
        break;
      }

      case 'boss':
      case 'rex':
      case 'queen':
      case 'omega':
      case 'titan': // the Titan and its weak points (src/game/titan.ts)
      case 'titanpart':
      case 'cake':
      case 'kraken':
      case 'glitch': // biome bosses (src/game/bosses3.ts)
      case 'boxer':
      case 'gale':
        rigid = updateBoss(e, dt, ctx, nx, nz, dist, speed);
        wantX = e.vx;
        wantZ = e.vz;
        break;
      case 'reaper':
        // Straight at you, ignoring the speed scaling: just faster than a hero's base speed.
        wantX = e.vx = nx * e.def.speed;
        wantZ = e.vz = nz * e.def.speed;
        e.facing = Math.atan2(dx, dz);
        break;
      default: {
        // Biome-native enemies (src/game/biomeFoes.ts).
        const o = this.biomeOut;
        if (!behaveBiome(e, dt, ctx, dx, dz, nx, nz, dist, speed, o)) return false;
        wantX = o.x;
        wantZ = o.z;
        rigid = o.rigid;
      }
    }
    this.wantX = wantX;
    this.wantZ = wantZ;
    this.rigid = rigid;
    return true;
  }

  private near: SpatialBucket<Enemy>[] = [];
  private biomeOut: BiomeOut = { x: 0, z: 0, rigid: false };

  /** Scratch output of bend() / coverMove(). */
  private ax = 0;
  private az = 0;

  /** Chasers approach at their own angle so the crowd surrounds you instead of queueing. */
  private bend(e: Enemy, nx: number, nz: number, dist: number): void {
    const b = flankBend(e.flank, dist);
    const c = Math.cos(b);
    const s = Math.sin(b);
    this.ax = nx * c - nz * s;
    this.az = nx * s + nz * c;
  }

  /** Shooter movement: wait behind nearby cover between shots, otherwise strafe a ring around the target. */
  private coverMove(e: Enemy, dt: number, ctx: EnemyCtx, nx: number, nz: number, dist: number, speed: number, keep: number): void {
    if ((e.coverT -= dt) <= 0) {
      e.coverT = aiTuning.coverSearch * (0.8 + Math.random() * 0.4);
      this.findCover(e, ctx, keep);
    }
    if (e.hasCover && e.timerA > aiTuning.coverPeek && dist > 5) {
      const ox = e.coverX - e.x;
      const oz = e.coverZ - e.z;
      const od = Math.hypot(ox, oz);
      const v = od > 0.3 ? (speed * Math.min(1, od)) / od : 0;
      this.ax = ox * v;
      this.az = oz * v;
      return;
    }
    const radial = dist > keep + 1 ? 1 : dist < keep - 1.5 ? -1 : 0;
    this.ax = (nx * radial - nz * e.strafe * 0.6) * speed;
    this.az = (nz * radial + nx * e.strafe * 0.6) * speed;
  }

  /** Nearest spot behind a small box (as seen from the target) at about the shooter's range. */
  private findCover(e: Enemy, ctx: EnemyCtx, keep: number): void {
    e.hasCover = false;
    if (!ctx.targetAlive) return;
    const tgt = ctx.target;
    const R2 = aiTuning.coverRange * aiTuning.coverRange;
    let best = R2;
    for (const b of ctx.colliders) {
      const hw = (b.maxX - b.minX) / 2;
      const hd = (b.maxZ - b.minZ) / 2;
      if (hw > 3.5 || hd > 3.5) continue;
      const cx = b.minX + hw;
      const cz = b.minZ + hd;
      if ((cx - e.x) ** 2 + (cz - e.z) ** 2 > R2) continue;
      const vx = cx - tgt.x;
      const vz = cz - tgt.z;
      const vd = Math.hypot(vx, vz) || 1;
      if (vd < keep - 4 || vd > keep + 6) continue;
      const off = Math.max(hw, hd) + e.radius + 0.5;
      const px = cx + (vx / vd) * off;
      const pz = cz + (vz / vd) * off;
      const d = (px - e.x) ** 2 + (pz - e.z) ** 2;
      if (d >= best) continue;
      // The peek spot (a sidestep in the shooter's strafe direction) must see the target.
      const sx = (-vz / vd) * e.strafe * off;
      const sz = (vx / vd) * e.strafe * off;
      if (!ctx.walls.segmentClear(px + sx, pz + sz, tgt.x, tgt.z, aiTuning.losPad)) continue;
      {
        best = d;
        e.coverX = px;
        e.coverZ = pz;
        e.hasCover = true;
      }
    }
  }

  /** Line of sight from a shooter to its target past the static walls (for bullets of `aiTuning.losPad`). */
  private canSee(e: Enemy, ctx: EnemyCtx): boolean {
    const t = ctx.target;
    if (e.floorY >= DECK - 0.01 && (ctx.heights?.grateCell(e.x, e.z) ?? -1) >= 0) {
      // A shooter on a bridge traces from its deck even when the same cell has an underpass.
      const sight: (x: number, z: number, tx: number, tz: number, pad: number, floor: number) => boolean = ctx.walls.segmentClear;
      return sight.call(ctx.walls, e.x, e.z, t.x, t.z, aiTuning.losPad, e.floorY);
    }
    return ctx.walls.segmentClear(e.x, e.z, t.x, t.z, aiTuning.losPad);
  }

  /** Is a charge from (x, z) along (dx, dz) for `len` metres blocked by a wall? */
  private walled(x: number, z: number, dx: number, dz: number, len: number, pad: number, boxes: AABB[]): boolean {
    for (const b of boxes) if (segmentHitsBox(x, z, dx, dz, len, pad, b)) return true;
    return false;
  }

  /** Shield Bot: allies just behind it are covered by its shield for a moment. */
  private guardSrc: Enemy | null = null;
  private guardR = 0;
  private markGuard = (o: Enemy): void => {
    const s = this.guardSrc!;
    if (o === s || !o.alive || o.def.guard || o.def.boss) return;
    const rx = o.x - s.x;
    const rz = o.z - s.z;
    if (rx * Math.sin(s.facing) + rz * Math.cos(s.facing) > -0.2 || rx * rx + rz * rz > this.guardR * this.guardR) return;
    o.guardT = 0.4;
    o.guardAng = s.facing;
  };
  private guardAllies(e: Enemy, r: number, ctx: EnemyCtx): void {
    this.guardSrc = e;
    this.guardR = r;
    ctx.hash.query(e.x, e.z, r, this.markGuard);
    this.guardSrc = null;
  }

  private enter(e: Enemy, s: EnemyState, t: number, squash: number, ctx?: EnemyCtx): void {
    e.state = s;
    e.t = t;
    e.squash(squash);
    if (s === 'attack') e.hitPlayer = false;
    if (s === 'windup' && ctx) ctx.onWindup(e);
  }

  private endVolley(e: Enemy, S: NonNullable<EnemyDef['shoot']>): void {
    e.squash(6);
    e.timerA = aggro(e, S.interval * (0.8 + Math.random() * 0.4));
    e.state = 'move';
  }

  private lockOn(e: Enemy, nx: number, nz: number, dx: number, dz: number): void {
    e.lungeX = nx;
    e.lungeZ = nz;
    e.facing = Math.atan2(dx, dz);
  }

  // ---------------------------------------------------------------- render

  /** Write every active enemy into its type's instanced mesh, plus ground decals. */
  /** Optional visibility for bodies/shadows; dangerous ground telegraphs remain visible. */
  bodyVisible: ((x: number, z: number) => boolean) | null = null;
  heightMap?: HeightField;
  private readonly sightBands = new Float32Array(2 * (Math.ceil(20 * heightTuning.sight * 4) + 1));

  private dangerLine(e: Enemy, x: number, z: number, width: number, length: number, charge: boolean) {
    const lines = this.decals.lines, bands = this.sightBands;
    this.q.setFromAxisAngle(this.up, Math.atan2(e.lungeX, e.lungeZ));
    let count = 2;
    if (this.heightMap && e.floorY > 0)
      count = this.heightMap.telegraphBands(x, z, e.lungeX, e.lungeZ, e.floorY, length, charge && !e.def.boss, bands);
    else { bands[0] = length; bands[1] = e.floorY; }
    let start = 0;
    for (let i = 0; i < count && lines.count < lines.instanceMatrix.count; i += 2) {
      const end = bands[i];
      this.v.set(x + start * e.lungeX, bands[i + 1] + (charge ? 0.04 : 0.05), z + start * e.lungeZ);
      this.m4.compose(this.v, this.q, this.s.set(width, i + 2 === count ? 2 : 1, end - start));
      instanceMatrix(lines, lines.count++, this.m4);
      start = end;
    }
  }

  render(alpha: number, time: number): void {
    for (const b of this.batches.values()) b.mesh.count = 0;
    const d = this.decals;
    d.shadows.count = d.markers.count = d.lines.count = d.zones.count = d.discs.count = d.auras.count = d.bubbles.count = d.heals.count = d.mounds.count = d.copyBeams.count = 0;
    d.setPulse(time, this.familyReduceFlash, this.familyColorblind);
    // Hits are feedback even at point-blank range. Share one pressure
    // sample across all batches, including LOW.
    const hitFlash = this.familyReduceFlash ? 0.17 : 0.74 - noiseFor(this.scene).pressure * 0.29;
    this.armourView.begin();
    this.biomeView.begin();
    const fdt = this.lastTime < 0 ? 0 : Math.max(0, Math.min(0.05, time - this.lastTime));
    this.lastTime = time;
    const P = this.pose;

    for (const e of this.list) {
      if (!e.active || e.def.hidden) continue;
      const x = e.px + (e.x - e.px) * alpha;
      const z = e.pz + (e.z - e.pz) * alpha;
      let sx = (1 - e.sq * 0.5) * e.scale;
      let sy = (1 + e.sq) * e.scale;
      let y = e.hopY + e.floorY;

      if (e.state === 'spawning') {
        const k = 1 - e.t / SPAWN_TIME;
        const ring = (1.6 - k * 0.6) * e.radius * 1.6;
        this.m4.makeScale(ring, 1, ring).setPosition(x, e.floorY + 0.03, z);
        instanceMatrix(d.markers, d.markers.count++, this.m4);
        const pop = Math.max(0, (k - 0.4) / 0.6);
        if (pop <= 0) continue;
        sx *= pop;
        sy *= pop * 1.3;
      }
      // Family telegraphs derive entirely from snapshot state, with no render-time gameplay.
      if (e.underground) {
        if (d.mounds.count < 64) {
          const rumble = 1 + (this.familyReduceFlash ? 0 : 0.045) * Math.sin(time * 16 + e.uid);
          this.m4.makeScale(e.radius * 1.6, e.radius * 0.42 * rumble, e.radius * 1.3).setPosition(x, e.floorY + 0.13, z);
          instanceMatrix(d.mounds, d.mounds.count++, this.m4);
        }
        if (e.familyState === 2 && d.zones.count < d.zones.instanceMatrix.count - 2) {
          this.m4.makeScale(e.def.burrow!.radius * e.scale, 1, e.def.burrow!.radius * e.scale).setPosition(e.targetX, 0.055, e.targetZ);
          if (d.zones.count < d.zones.instanceMatrix.count) instanceMatrix(d.zones, d.zones.count++, this.m4);
        }
        continue;
      }
      if (e.def.mirror && e.frozen <= 0 && (e.state === 'windup' || e.copyFlash > 0 && (e.copyKind === 2 || e.copyKind === 4))) {
        const n = e.state === 'windup' ? 1 : e.copyShots;
        for (let j = 0; j < n && d.copyBeams.count < 512; j++) {
          const angle = Math.atan2(e.lungeX, e.lungeZ) + copyFan(j, n, e.copyArc);
          const reach = beamReach(x, z, Math.sin(angle), Math.cos(angle), e.copyRange, this.renderWalls);
          this.q.setFromAxisAngle(this.up, angle);
          this.m4.compose(this.v.set(x, e.state === 'windup' ? 0.08 : 0.85, z), this.q, this.s.set(e.state === 'windup' ? 0.07 : e.copyWidth * 2, 1, reach));
          instanceMatrix(d.copyBeams, d.copyBeams.count++, this.m4);
        }
      }
      if (e.def.special && e.state === 'windup' && e.familyState === 1 && d.lines.count < d.lines.instanceMatrix.count) {
        this.q.setFromAxisAngle(this.up, Math.atan2(e.lungeX, e.lungeZ));
        this.m4.compose(this.v.set(Math.abs(e.lungeX) > 0.5 ? -this.renderBounds : e.targetX, 0.055, Math.abs(e.lungeZ) > 0.5 ? -this.renderBounds : e.targetZ), this.q, this.s.set(1.2, 1, this.renderBounds * 2));
        instanceMatrix(d.lines, d.lines.count++, this.m4);
      }
      if (e.def.behavior === 'egg' && d.heals.count < 32) {
        this.m4.makeScale(e.radius * (1 + Math.max(0, e.t) / familyTuning.eggHatch), 1, e.radius * (1 + Math.max(0, e.t) / familyTuning.eggHatch)).setPosition(x, e.floorY + 0.06, z);
        instanceMatrix(d.heals, d.heals.count++, this.m4);
      }
      if (this.bodyVisible && !this.bodyVisible(x, z)) continue;
      // Body language: gait, lean, slope tilt, wind-up pose, directional weighted flinch.
      poseEnemy(e, e.anim, x, z, fdt, time, P, this.heightMap);
      if (e.def.biomes) this.biomeView.enemy(e, x, z, time, P);
      y += P.y;

      // Telegraphs drawn on the ground.
      if (e.state === 'windup' && e.frozen <= 0) {
        if (e.def.shoot?.pattern === 'sniper') {
          // Sniper aim line: widen once direction locks.
          const w = e.t < 0.3 ? 0.30 : renderQuality.worldEffects ? 0.22 : 0.12;
          const reach = 20 * (e.floorY >= DECK - 0.01 ? heightTuning.sight : 1);
          this.dangerLine(e, x, z, w, reach, false);
        } else if (e.def.behavior === 'charger' || ((e.def.behavior === 'rex' || e.def.behavior === 'omega') && e.action === 'charge')) {
          const C = e.def.charge ?? { speed: 24, duration: 0.5 };
          const len = C.speed * C.duration + 1;
          this.dangerLine(e, x, z, e.radius * 1.6, len, true);
        } else if (e.def.behavior === 'exploder') {
          const F = e.def.fuse!;
          const k = 1 - e.t / aggro(e, F.time, true);
          sx *= 1 + k * 0.35;
          sy *= 1 + k * 0.35;
          this.m4.makeScale(F.radius, 1, F.radius).setPosition(x, e.floorY + 0.05, z);
          if (d.zones.count < d.zones.instanceMatrix.count) instanceMatrix(d.zones, d.zones.count++, this.m4);
        }
      }
      // Leaper landing ring (filled while it's in the air) and the medic's heal pulse.
      if (e.def.leap && (e.state === 'windup' || e.state === 'attack') && d.discs.count < d.discs.instanceMatrix.count && d.zones.count < d.zones.instanceMatrix.count - 2) {
        const lr = e.def.leap.radius * e.scale;
        this.m4.makeScale(lr, 1, lr).setPosition(e.targetX, 0.05, e.targetZ);
        if (d.zones.count < d.zones.instanceMatrix.count) instanceMatrix(d.zones, d.zones.count++, this.m4);
        if (e.state === 'attack') {
          this.m4.setPosition(e.targetX, 0.045, e.targetZ);
          instanceMatrix(d.discs, d.discs.count++, this.m4);
        }
      }
      if (e.def.heal && e.state === 'windup' && d.heals.count < 32) {
        const hr = e.def.heal.radius * e.scale * (0.7 + 0.3 * Math.min(1, Math.max(0, 1 - e.t / e.def.heal.windup)));
        this.m4.makeScale(hr, 1, hr).setPosition(x, e.floorY + 0.05, z);
        instanceMatrix(d.heals, d.heals.count++, this.m4);
      }
      if ((e.def.behavior === 'boss' || e.def.behavior === 'omega' || e.def.behavior === 'boxer') && e.action === 'slam' && (e.state === 'windup' || e.state === 'attack')) {
        this.m4.makeScale(3.8, 1, 3.8).setPosition(e.targetX, 0.05, e.targetZ);
        if (d.zones.count < d.zones.instanceMatrix.count) instanceMatrix(d.zones, d.zones.count++, this.m4);
      }

      // Off screen: no body, shadow or aura (telegraphs above still draw; they can be long).
      if (!viewCull.sphere(x, y + e.radius, z, e.radius * 2)) continue;
      const b = this.batches.get(e.def.id)!;
      if (b.mesh.count >= BATCH_CAP) continue;
      if (e.def.id === 'ghost') b.material.uniforms.haCalm.value = (this.familyReduceFlash || halloweenMotion.calm) ? 1 : 0;
      if (e.phaseOut) continue; // phase ring remains visible; body is outside reality
      const i = b.mesh.count++;
      this.q.setFromEuler(this.euler.set(P.pitch, e.facing + P.yaw, P.roll));
      this.m4.compose(this.v.set(x + P.ox, y, z + P.oz), this.q, this.s.set(sx * P.sx, sy * P.sy, sx * P.sz));
      instanceMatrix(b.mesh, i, this.m4);
      if (e.targetable) this.armourView.put(e, x, y, z, time, this.familyReduceFlash);
      b.health?.setX(i, Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp))));

      // Keep a nonzero red floor even at the trough of a lunge pulse.
      if (e.state === 'windup' && e.frozen <= 0) {
        const family = !!(e.def.id === 'pumpking' || e.def.id === 'witch' || e.def.burrow || e.def.mirror || e.def.special);
        const fast = family ? 6 : e.def.behavior === 'exploder' ? 70 : 40;
        b.flash.setXYZW(i, 1, 0.19, 0.22, this.familyReduceFlash ? 0.22 : 0.52 + 0.2 * Math.sin(time * fast));
      } else if (e.flash > 0) {
        b.flash.setXYZW(i, 1, 0.94, 0.78, e.def.boss ? Math.min(0.51, hitFlash) : hitFlash);
      } else if (e.frozen > 0) {
        b.flash.setXYZW(i, 0.6, 0.95, 1, 0.6);
      } else if (e.burnT > 0 && e.shockT > 0) b.flash.setXYZW(i, 1, 0.9, 0.3, 0.5);
      else if (e.burnT > 0) b.flash.setXYZW(i, 1, 0.45, 0.1, 0.3 + 0.2 * Math.sin(time * 18 + e.uid));
      else if (e.shockT > 0) b.flash.setXYZW(i, 1, 1, 0.4, Math.sin(time * 50 + e.uid) > 0.3 ? 0.55 : 0.1);
      else if (e.def.treasure) {
        // Goldbug shimmer; blinks in its last two seconds before escaping.
        const blink = e.t < 2 && Math.sin(time * 30) > 0;
        b.flash.setXYZW(i, 1, 0.95, 0.55, blink ? 0.75 : 0.2 + 0.2 * Math.sin(time * 10 + e.uid));
      } else if (e.def.boss && e.enraged) b.flash.setXYZW(i, 1, 0.15, 0.2, (e.phase >= 3 ? 0.35 : 0.2) + 0.15 * Math.sin(time * (e.phase >= 3 ? 14 : 8)));
      else if (e.exposeT > 0) b.flash.setXYZW(i, 0.8, 0.6, 1, 0.3 + 0.15 * Math.sin(time * 12 + e.uid));
      else if (e.mutated) b.flash.setXYZW(i, 0.55, 1, 0.3, 0.28 + 0.14 * Math.sin(time * 7 + e.uid)); // mutated (gameplay lane)
      else if (e.mod) b.flash.setXYZW(i, e.mod.glow[0], e.mod.glow[1], e.mod.glow[2], this.familyReduceFlash ? 0.3 : 0.3 + 0.15 * Math.sin(time * 6));
      else if (e.elite) b.flash.setXYZW(i, 1, 0.85, 0.2, 0.25 + 0.15 * Math.sin(time * 6));
      else if (e.aiBits & 2) b.flash.setXYZW(i, 1, 0.8, 0.3, 0.25 + 0.15 * Math.sin(time * 14 + e.uid));
      else if (e.aiBits & 4) b.flash.setXYZW(i, 0.45, 0.85, 1, 0.22);
      else b.flash.setXYZW(i, 0, 0, 0, 0);

      // Elite squad escorts: a small gold ring underfoot while their elite lives.
      if (e.aiBits & 1 && e.state !== 'spawning' && d.auras.count < AURA_CAP) {
        const ar = e.radius * 1.35;
        this.q.setFromAxisAngle(this.up, -time * 2);
        this.m4.compose(this.v.set(x, e.floorY + 0.034, z), this.q, this.s.set(ar, 1, ar));
        instanceMatrix(d.auras, d.auras.count, this.m4);
        d.auras.setColorAt(d.auras.count++, this.col.set('#ffcd75'));
      }

      // Elite modifier: a coloured ground ring, plus a bubble while a shield holds.
      if (e.mod && e.state !== 'spawning' && d.auras.count < AURA_CAP) {
        const ar = e.radius * (1.7 + 0.08 * Math.sin(time * 8 + e.uid));
        this.q.setFromAxisAngle(this.up, time * 1.5);
        this.m4.compose(this.v.set(x, e.floorY + 0.035, z), this.q, this.s.set(ar, 1, ar));
        instanceMatrix(d.auras, d.auras.count, this.m4);
        d.auras.setColorAt(d.auras.count++, this.col.set(e.mod.color));
        if (e.mod2 && d.auras.count < AURA_CAP && renderQuality.worldEffects) {
          // Champion's second modifier uses a counter-rotating, inset hex.
          this.q.setFromAxisAngle(this.up, -time * 1.5);
          this.m4.compose(this.v, this.q, this.s.set(ar * 0.74, 1, ar * 0.74));
          instanceMatrix(d.auras, d.auras.count, this.m4);
          d.auras.setColorAt(d.auras.count++, this.col.set(e.mod2.color));
        }
        if (e.shield > 0) {
          const br = e.radius * 1.45;
          this.m4.compose(this.v.set(x, y + e.radius * 0.9, z), this.q, this.s.set(br, br, br));
          instanceMatrix(d.bubbles, d.bubbles.count++, this.m4);
        }
      }

      const ss = e.radius * 2.6 * Math.min(1, sx / e.scale) * (1 - Math.min(0.6, e.hopY * 0.1));
      this.m4.makeScale(ss, 1, ss).setPosition(x, e.floorY + 0.02, z);
      instanceMatrix(d.shadows, d.shadows.count++, this.m4);
    }

    this.tumbleScale = renderQuality.worldEffects ? 1 - Math.min(0.42, Math.max(0, this.corpses.list.length - 2) * 0.05) : 1;
    this.corpses.render(fdt, time, this.m4, this.putCorpse, this.putShadow);
    this.armourView.end();
    this.biomeView.end(time);

    for (const zn of this.zones) {
      if (d.zones.count >= d.zones.instanceMatrix.count - 2 || d.discs.count >= d.discs.instanceMatrix.count) break;
      this.m4.makeScale(zn.r, 1, zn.r).setPosition(zn.x, 0.045, zn.z);
      instanceMatrix(d.discs, d.discs.count++, this.m4);
      this.m4.makeScale(zn.r, 1, zn.r).setPosition(zn.x, 0.05, zn.z);
      instanceMatrix(d.zones, d.zones.count++, this.m4);
      const k = Math.max(0.05, zn.t / zn.life) * zn.r;
      this.m4.makeScale(k, 1, k).setPosition(zn.x, 0.05, zn.z);
      instanceMatrix(d.zones, d.zones.count++, this.m4);
    }
    for (const b of this.batches.values()) {
      commit(b.mesh.instanceMatrix, b.mesh.count);
      commit(b.flash, b.mesh.count);
      if (b.health) commit(b.health, b.mesh.count);
    }
    d.finishDiscs();
    for (const m of [d.shadows, d.markers, d.lines, d.zones, d.discs, d.auras, d.bubbles, d.heals, d.mounds, d.copyBeams]) commit(m.instanceMatrix, m.count);
    if (d.auras.instanceColor) commit(d.auras.instanceColor, d.auras.count);
  }
}

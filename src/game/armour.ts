import { armourTuning as tuning, countersArmour, armourOf, intactDef, withoutPlate } from '../data/armour';
import type { Tag } from '../data/tags';
import { isRightClick } from '../data/weapons';
import type { BurstOptions } from './particles';
import type { Enemy } from './enemies';
import { BULLET_KINDS, type Game } from './game';
import { lagOut, lagSteps, rewindEnemy } from './systems/netcode';
import type { Hero } from './hero';
import type { Timeline } from './timeline';
import type { DamageOpts } from './weapons';

/** Shots and beams supply a point on the incoming line. Intersect that line with
 * the shoulder socket in the simulation plane; a large body hitbox alone isn't a core hit. */
export function hitsCore(e: Enemy, o: DamageOpts, centre: { x: number; z: number } = e): boolean {
  if (o.hx === undefined || o.hz === undefined || o.dirX === undefined || o.dirZ === undefined) return false;
  const lengthSq = o.dirX * o.dirX + o.dirZ * o.dirZ;
  if (lengthSq < 1e-8) return false;
  const offset = e.radius * tuning.coreOffset;
  const x = centre.x + Math.cos(e.facing) * offset - o.hx;
  const z = centre.z - Math.sin(e.facing) * offset - o.hz;
  const cross = x * o.dirZ - z * o.dirX;
  return cross * cross <= lengthSq * (e.radius * tuning.coreRadius + (o.beamRadius ?? 0)) ** 2;
}

// A pooled slot gets a new uid on each life. Only the authority needs the
// reserve. The break itself reaches clients through the effects bus.
const plates = new WeakMap<Enemy, { uid: number; left: number }>();
const chips: BurstOptions = {
  shape: 'chip', count: 6, color: '#94b0c2', color2: '#73eff7', speed: [2, 5],
  size: [0.22, 0.42], life: [0.3, 0.55], up: 6, gravity: 19, debris: 3,
};

/** Only broken ids need to travel, including on a late join. Cache a single
 * list for the entire team snapshot. The reserve stays authoritative. */
export function brokenPlates(g: Game, ids: number[]): void {
  ids.length = 0;
  for (const e of g.enemies.list) if (e.active && e.def !== intactDef(e.def)) ids.push(e.uid);
}

export function mirrorBreaks(g: Game, ids: number[] | undefined, previous: Enemy[]): void {
  if (!ids) return;
  // A rewind can repair a plate without changing the mirrored enemy's UID.
  for (const e of previous) e.def = intactDef(e.def);
  previous.length = 0;
  for (const uid of ids) {
    const e = g.netEnemies.get(uid);
    if (e) {
      e.def = withoutPlate(e.def);
      previous.push(e);
    }
  }
}

/** -1 means untouched. A break survives even if the timeline had to respawn the slot. */
export function plateReserve(e: Enemy): number {
  const plate = plates.get(e);
  if (plate?.uid === e.uid) return plate.left;
  return e.def === intactDef(e.def) ? -1 : 0;
}

export function plateLeft(e: Enemy): number {
  const left = plateReserve(e);
  return left < 0 ? e.maxHp * tuning.plateLife : left;
}

export function restorePlate(e: Enemy, left: number): void {
  const def = intactDef(e.def);
  if (left < 0 && def === e.def && !plates.has(e)) return;
  if (left >= 0 && armourOf(def, e.elite) !== 'plated') return;
  e.def = left === 0 ? withoutPlate(def) : def;
  const plate = plates.get(e);
  if (plate) {
    plate.uid = left < 0 ? -1 : e.uid;
    plate.left = left;
  } else if (left >= 0) plates.set(e, { uid: e.uid, left });
}

/** Like ranked points, store the extra state alongside the game's circular frames.
 * Preserve fractional wear exactly. Only grow storage when the enemy pool grows. */
export function installPlateHistory(timeline: Timeline): void {
  const reserves = new Map(timeline.frames.map(f => [f, new Float64Array(f.uid.length)]));
  const record = timeline.record.bind(timeline);
  timeline.record = g => {
    const frame = record(g);
    let rows = reserves.get(frame)!;
    if (rows.length < frame.enN) {
      rows = new Float64Array(frame.uid.length);
      reserves.set(frame, rows);
    }
    // Same row filter and order as Timeline.record.
    let i = 0;
    for (const e of g.enemies.list) if (e.active && e.pvpOwner < 0) rows[i++] = plateReserve(e);
    return frame;
  };
  const restore = timeline.restore.bind(timeline);
  timeline.restore = (g, frame, mode, next, k) => {
    restore(g, frame, mode, next, k);
    const rows = reserves.get(frame);
    if (!rows) return;
    // Reconcile after the timeline brings back fallen enemies, even during playback.
    for (const e of g.enemies.list) if (e.active && e.pvpOwner < 0) {
      const row = frame.rowOf(e.uid, timeline.stamp);
      if (row >= 0) restorePlate(e, rows[row]);
    }
  };
}

/** Only the front fraction wears the plate. Carry excess through on the
 * breaking hit. Wear uses weapon power before crits, Mods and statuses. */
function strikePlate(g: Game, e: Enemy, tags: readonly Tag[], power: number): number {
  if (power <= 0) return 1;
  let plate = plates.get(e);
  if (!plate) {
    plate = { uid: e.uid, left: e.maxHp * tuning.plateLife };
    plates.set(e, plate);
  } else if (plate.uid !== e.uid) {
    plate.uid = e.uid;
    plate.left = e.maxHp * tuning.plateLife;
  }
  const speed = countersArmour(tags, 'plated') ? tuning.plateCounter : 1;
  const wear = Math.min(plate.left, power * (1 - tuning.front) * speed);
  plate.left -= wear;
  if (plate.left <= 0) {
    e.def = withoutPlate(e.def);
    const x = e.x + Math.sin(e.facing) * e.radius, z = e.z + Math.cos(e.facing) * e.radius;
    g.vfx.burst(x, 1, z, chips);
    g.vfx.star(x, 1, z, 1.6, '#73eff7', 0.14);
    g.vfx.sound('shieldBreak', x, z, 0.8);
  }
  return 1 - wear / (power * speed);
}

export function armourFactor(e: Enemy, tags: readonly Tag[], o: DamageOpts, centre: { x: number; z: number } = e, g?: Game, power = 0): number {
  if (e.def.weakPoint === 'core' && hitsCore(e, o, centre)) return tuning.core;
  // Rear vents remain vulnerable after the plate disappears.
  const armour = armourOf(intactDef(e.def), e.elite);
  if (armour === 'plated') {
    const dx = o.dirX ?? 0, dz = o.dirZ ?? 0;
    const length = Math.hypot(dx, dz);
    const face = length ? -(dx * Math.sin(e.facing) + dz * Math.cos(e.facing)) / length : 0;
    if (face <= -tuning.arcCos) return tuning.rear;
    if (face >= tuning.arcCos && plateLeft(e) > 0) return g ? strikePlate(g, e, tags, power) : tuning.front;
  } else if (armour === 'ethereal') return countersArmour(tags, armour) ? tuning.counter : tuning.physical;
  else if (armour === 'swarm' && countersArmour(tags, armour)) return tuning.counter;
  return 1;
}

/** Shielders already have a frontal arc and shelter units behind them. A secondary
 * hit opens that arc for the whole team. Their otherwise unused family state and
 * tick timer survive rewind; the family state is also in the enemy snapshot. */
export function routeArmour(g: Game, e: Enemy, tags: readonly Tag[], o: DamageOpts, by: Hero): number {
  if (e.def.armour === 'shielded' && isRightClick(o.source)) {
    if (e.familyState === 0) g.breakShield(e);
    e.familyState = 1;
    e.tickT = tuning.recharge;
  }
  const guard = e.def.armour === 'shielded' && e.familyState === 1 ? 1 : g.guardMul(e, o, by);
  const power = g.incomingBase * by.stats.damageMul * guard;
  // A remote pooled bullet collides with the historical body position. Use the
  // same host-clamped history for its socket. Hitscan uses the current body.
  if (g.role === 'host' && by.remote && e.def.weakPoint === 'core' && o.hx !== undefined) {
    const steps = lagSteps(g, by.index);
    if (steps > 0) for (const kind of BULLET_KINDS) {
      if (kind.source !== o.source) continue;
      if (rewindEnemy(g, e, steps)) return armourFactor(e, tags, o, lagOut, g, power) * guard;
      break;
    }
  }
  return armourFactor(e, tags, o, e, g, power) * guard;
}

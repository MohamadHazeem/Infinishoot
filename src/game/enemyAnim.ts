import * as THREE from 'three';
import type { EnemyDef } from '../data/enemies';
import type { Enemy } from './enemies';
import { GAIT_FREQ, gaitOf, toLocal, type Gait } from './animMath';
import { beatPulse } from '../render/beatPulse';
import { enemySlopeTilt, enemyWeightOf, evalEnemyFlinch, type FloorSampler } from './procAnim';

/**
 * Enemy body language, computed locally in render from synced state (no
 * netcode): gait per model (hop, flutter, trundle, stomp, waddle, jiggle,
 * pulse, hover, glide), lean into movement and away from knockback, wind-up
 * poses that sell the telegraph (rear back, crouch, shake), hit wobble, and
 * flung corpses that tumble away (drawn into the same instanced batches).
 */
export const enemyAnimTuning = {
  /** Overall gait amplitude (0 = stiff). */
  gait: 1,
  bodyScale: 1.11,
  bossScale: 1.045,
  /** Max lean (radians) into movement / away from knockback. */
  leanMax: 0.45,
  hitWobble: 1,
  /** Corpses: launch speed, upward speed, gravity, tumble rate, life (seconds). */
  flingSpeed: 7,
  flingUp: 7,
  gravity: 30,
  tumble: 13,
  corpseLife: 0.75,
  /** March bounce on the music beat, as a share of the beat pulse (which never passes 6% scale). */
  beat: 1,
};

/** Per-enemy cosmetic animation state (one per pooled Enemy, reused). */
export class EnemyAnim {
  uid = -1;
  ph = 0;
  rx = 0;
  rz = 0;
  move = 0;
  leanF = 0;
  leanS = 0;
  wind = 0;
  wound = false;
  release = 0;
  roarAge = 0;
  wob = 0;
  hitF = -1;
  hitS = 0;
  /** Pending authoritative world-space direction, in the wire format (milliradians). */
  cueAngle = 0;
  cueUid = -1;
  weight = 1;
  slopeP = 0;
  slopeR = 0;
  lastTime = 0;
  flashSeen = false;
  gait: Gait = 'hop';
}

/** Pose written by poseEnemy: offsets and multipliers on top of the base transform. */
export interface EnemyPose {
  y: number;
  ox: number;
  oz: number;
  sx: number;
  sy: number;
  sz: number;
  pitch: number;
  roll: number;
  yaw: number;
}

const loc = { f: 0, s: 0 };
const slopeOut = { pitch: 0, roll: 0 };
const flinchOut = { pitch: 0, roll: 0, squash: 0, ox: 0, oz: 0 };
// All enemies in one render pass use the same interpolation interval.
let poseDt = NaN, follow = 0, wobble = 0, windUp = 0, recover = 0, slopeK = 0;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Fill `o` with this frame's pose for `e` drawn at (x, z). `dt` is the frame time (0 while frozen). */
export function poseEnemy(e: Enemy, a: EnemyAnim, x: number, z: number, dt: number, time: number, o: EnemyPose, heights?: FloorSampler): void {
  o.y = o.ox = o.oz = o.pitch = o.roll = o.yaw = 0;
  const def = e.def;
  if (a.uid !== e.uid) {
    a.uid = e.uid;
    a.ph = (e.uid * 1.7) % (Math.PI * 2);
    a.rx = x;
    a.rz = z;
    a.move = a.leanF = a.leanS = a.wind = a.wob = a.slopeP = a.slopeR = 0;
    a.release = a.roarAge = 0;
    a.wound = false;
    a.hitF = -1;
    a.hitS = 0;
    if (a.cueUid !== e.uid) a.cueUid = -1;
    a.weight = enemyWeightOf(def, e.scale);
    a.lastTime = time;
    a.flashSeen = false;
    a.gait = gaitOf(def.model);
  }
  if (dt !== poseDt) {
    poseDt = dt;
    const step = dt > 0 ? dt : 0;
    follow = 1 - Math.exp(-10 * step);
    wobble = Math.exp(-9 * step);
    windUp = 1 - Math.exp(-14 * step);
    recover = 1 - Math.exp(-8 * step);
    slopeK = 1 - Math.exp(-14 * step);
  }
  if (dt > 0) a.lastTime = time;
  const tm = a.lastTime;
  const T = enemyAnimTuning;
  const sc = e.scale;
  const boss = !!(def.boss || def.miniboss);
  o.sx = o.sy = o.sz = boss ? T.bossScale : T.bodyScale;

  // Velocity from the drawn motion (works the same on hosts and clients).
  if (dt > 0) {
    const vx = (x - a.rx) / dt;
    const vz = (z - a.rz) / dt;
    a.rx = x;
    a.rz = z;
    const sp = Math.hypot(vx, vz);
    if (sp < 60) {
      // ignore teleports (blinking elites, recycling)
      toLocal(vx, vz, e.facing, loc);
      const ref = Math.max(1.5, def.speed * e.speedMul);
      const k = follow;
      a.move += (Math.min(1, sp / ref) - a.move) * k;
      a.leanF += (loc.f / ref - a.leanF) * k;
      a.leanS += (loc.s / ref - a.leanS) * k;
    }
  }
  // A cue starts its own flinch even if a guest never saw the flash go dark.
  if (dt > 0) {
    const hasCue = a.cueUid === e.uid;
    if (hasCue || (e.flash > 0 && !a.flashSeen)) {
      a.wob = 1;
      a.weight = enemyWeightOf(def, sc);
      if (hasCue) {
        const angle = a.cueAngle / 1000 - e.facing;
        a.hitF = Math.cos(angle);
        a.hitS = Math.sin(angle);
        a.cueUid = -1;
      } else {
        a.hitF = -1;
        a.hitS = 0;
      }
    }
    a.flashSeen = e.flash > 0;
  }
  a.wob *= wobble;
  const winding = e.state === 'windup' && e.frozen <= 0;
  // Catch the release even on patterns with no separate attack state.
  // roarT is a flag on guests. Only use its edge, never the host's countdown.
  if (dt > 0) {
    a.release = a.wound && !winding && e.frozen <= 0 ? a.wind : a.release * wobble;
    a.wound = winding;
    a.roarAge = boss && e.roarT > 0 ? a.roarAge + dt : 0;
  }
  a.wind += ((winding ? 1 : 0) - a.wind) * (winding ? windUp : recover);

  if (e.state === 'spawning' || e.frozen > 0) return; // frozen solid: no life in it

  // --- Gait ---
  const m = a.move * T.gait;
  const g = a.gait;
  a.ph += dt * Math.PI * 2 * GAIT_FREQ[g] * (g === 'pulse' || g === 'hover' || g === 'glide' ? 1 : 0.35 + 0.65 * a.move) / Math.sqrt(sc);
  const s = Math.sin(a.ph);
  const as = Math.abs(s);
  const breathe = s * (1 - a.move) * (boss ? 0.05 : 0.029);
  o.sy *= 1 + breathe;
  o.sx *= 1 - 0.38 * breathe;
  switch (g) {
    case 'hop': {
      // Bouncy hops: stretch in the air, squash on landing.
      o.y += as * 0.32 * m * sc * (boss ? 0.6 : 1);
      const land = (1 - as) ** 6 * m;
      o.sy *= 1 + as * 0.08 * m - land * 0.18;
      o.sx *= 1 + land * 0.12;
      o.sz *= 1 + land * 0.12;
      o.pitch += 0.12 * m * Math.cos(a.ph) * Math.sign(s);
      break;
    }
    case 'flutter':
      o.y += s * 0.12 * sc;
      o.sx *= 1 + Math.sin(a.ph * 2) * 0.08;
      o.roll += Math.sin(a.ph * 0.5) * 0.18;
      o.pitch += 0.09 * m - 0.15;
      break;
    case 'trundle':
      o.y += as * 0.035 * m * sc;
      o.roll += Math.sin(a.ph * 0.5) * 0.06 * m;
      break;
    case 'stomp': {
      // Heavy: weight rolls side to side, body drops on each footfall.
      o.roll += s * 0.1 * m;
      o.y += as * 0.08 * m * sc;
      const fall = (1 - as) ** 5 * m;
      o.sy *= 1 - fall * 0.12;
      o.sx *= 1 + fall * 0.075;
      o.pitch += 0.05 * m;
      break;
    }
    case 'waddle':
      o.roll += s * 0.26 * (0.25 + m);
      o.yaw += s * 0.18 * m;
      o.y += as * 0.07 * m * sc;
      break;
    case 'jiggle': {
      const j = Math.sin(a.ph * 2) * 0.11 * (0.35 + m);
      o.sx *= 1 + j;
      o.sz *= 1 + j;
      o.sy *= 1 - j;
      o.roll += s * 0.05 * m;
      break;
    }
    case 'pulse':
      o.sx *= 1 + s * 0.04;
      o.sz *= 1 + s * 0.04;
      o.sy *= 1 - s * 0.03;
      o.yaw += tm * 0.6;
      break;
    case 'hover':
      o.y += s * 0.22 * sc;
      o.roll += Math.sin(a.ph * 0.5) * 0.05;
      break;
    case 'glide':
      o.y += s * 0.15 * sc;
      o.roll += Math.sin(a.ph * 0.5) * 0.08;
      o.pitch += 0.12;
      break;
  }

  // --- Lean: into movement, and tipped back by knockback ---
  const lk = boss ? 0.4 : 1;
  o.pitch += clamp(a.leanF * 0.12, -T.leanMax, T.leanMax * 0.6) * lk;
  o.roll -= clamp(a.leanS * (g === 'hover' ? 0.25 : 0.1), -T.leanMax, T.leanMax) * lk;

  // --- Wind-ups: make the telegraph read in the body ---
  const w = a.wind * (1 - a.release);
  if (a.release > 0.005) {
    const snap = a.release;
    o.pitch += (def.behavior === 'shooter' ? -0.26 : 0.24) * snap;
    o.sy *= 1 - 0.135 * snap;
    o.sz *= 1 + 0.09 * snap;
    o.sx *= 1 + 0.08 * snap;
  }
  if (w > 0.01) {
    const bh = def.behavior;
    const charge = bh === 'charger' || ((bh === 'rex' || bh === 'omega') && e.action === 'charge');
    if (charge) {
      // Rear back, paw the ground.
      o.pitch -= 0.42 * w - Math.sin(tm * 15) * 0.08 * w;
      o.y += 0.14 * w * sc;
      o.oz -= 0.08 * w;
    } else if (bh === 'lunge') {
      // Crouch (the sim squashes) and lean back, quivering with tension.
      o.pitch -= 0.3 * w;
      o.ox += Math.sin(tm * 61 + e.uid) * 0.035 * w * sc;
      o.oz += Math.cos(tm * 53 + e.uid) * 0.035 * w * sc;
    } else if (bh === 'exploder') {
      // Shake harder and harder as the fuse burns down.
      const F = def.fuse!;
      const k = clamp(1 - e.t / F.time, 0, 1);
      const amp = (0.03 + 0.11 * k * k) * sc;
      o.ox += Math.sin(tm * 71 + e.uid) * amp;
      o.oz += Math.cos(tm * 83 + e.uid * 3) * amp;
      o.roll += Math.sin(tm * 47) * (0.06 + 0.16 * k) * w;
      o.yaw += Math.sin(tm * 39) * 0.12 * k;
    } else if (bh === 'shooter') {
      // Sniper hunkers down to aim; the others rock back to fire.
      if (def.shoot?.pattern === 'sniper') {
        o.sy *= 1 - 0.1 * w;
        o.pitch += 0.06 * w;
      } else {
        o.pitch -= 0.18 * w;
        o.sy *= 1 + 0.06 * w;
      }
    } else if (bh === 'spawner') {
      o.yaw += tm * 9 * w;
      o.sx *= 1 + 0.12 * w;
      o.sz *= 1 + 0.12 * w;
    } else if (boss) {
      // Bosses rear up before every move.
      o.pitch -= 0.22 * w;
      o.y += 0.12 * w * sc;
      o.roll += Math.sin(tm * 30) * 0.03 * w;
    }
  }
  // The grooving diorama: idle and walking enemies bob on the music beat, never
  // while winding up, attacking or roaring, so telegraphs stay clean.
  const groove = beatPulse.kick * T.beat;
  if (groove > 0 && !boss && a.wind < 0.02 && a.roarAge <= 0 && e.state === 'move' && e.frozen <= 0 && e.hopY <= 0) {
    o.sy *= 1 + groove;
    o.sx *= 1 - groove * 0.45;
    o.sz *= 1 - groove * 0.45;
  }
  if (e.state === 'attack') {
    const bh = def.behavior;
    if (bh === 'lunge' || bh === 'charger' || ((bh === 'rex' || bh === 'omega') && e.action === 'charge')) {
      // Diving forward, stretched along the attack.
      o.pitch += 0.32;
      o.sz *= 1.15;
      o.sy *= 0.92;
    } else if (bh === 'shooter' && def.shoot?.pattern === 'spiral') o.yaw += tm * 11;
  } else if (a.roarAge > 0) {
    // Gather low, throw the head up, then land with a short damped shudder.
    const t = a.roarAge;
    const coil = Math.max(0, 1 - Math.abs(t - 0.16) / 0.16);
    const arc = Math.sin(Math.PI * clamp((t - 0.22) / 0.52, 0, 1));
    const slam = Math.max(0, 1 - Math.abs(t - 0.76) / 0.13);
    const squash = 0.21 * coil + 0.15 * slam - 0.14 * arc;
    o.sy *= 1 - squash;
    o.sx *= 1 + squash * 0.58;
    o.sz *= 1 + squash * 0.58;
    o.pitch += 0.21 * coil - 0.33 * arc + 0.15 * slam;
    o.y += arc * sc * (e.phase > 1 ? 0.32 : 0.54);
    o.yaw += (0.22 * coil - 0.16 * arc) + Math.sin(35 * t) * 0.06 * (slam + arc);
  } else if (e.state === 'recover') {
    // Dizzy wobble after an attack.
    o.roll += Math.sin(tm * 9 + e.uid) * 0.13;
    o.yaw += Math.sin(tm * 6 + e.uid) * 0.15;
  }

  // --- Terrain ramp alignment for grounded enemies (skip completely on flat tiles) ---
  if (heights && (e.floorY > 0.001 || a.slopeP !== 0 || a.slopeR !== 0)) {
    if (dt > 0) {
      const flying = g === 'flutter' || g === 'hover' || g === 'glide' || g === 'pulse' || e.hopY > 0.04;
      enemySlopeTilt(heights, x, z, e.floorY, e.facing, e.radius, flying, slopeOut);
      a.slopeP += (slopeOut.pitch - a.slopeP) * slopeK;
      a.slopeR += (slopeOut.roll - a.slopeR) * slopeK;
      if (Math.abs(a.slopeP) < 1e-4 && slopeOut.pitch === 0) a.slopeP = 0;
      if (Math.abs(a.slopeR) < 1e-4 && slopeOut.roll === 0) a.slopeR = 0;
    }
    o.pitch += a.slopeP;
    o.roll += a.slopeR;
  }

  // --- Hit reaction: directional recoil tilt, squash and ring scaled by enemy weight ---
  if (a.wob > 0.005) {
    evalEnemyFlinch(a.wob, a.hitF, a.hitS, a.weight, T.hitWobble, tm, e.uid, flinchOut);
    const sq = flinchOut.squash;
    if (sq > 0.001) {
      o.sy *= 1 - sq;
      o.sx *= 1 + sq * 0.67;
      o.sz *= 1 + sq * 0.67;
      o.pitch += flinchOut.pitch;
      o.roll += flinchOut.roll;
      // Rotate enemy-local flinch displacement (ox = side +X, oz = forward +Z) back into world XZ.
      const sn = Math.sin(e.facing);
      const cs = Math.cos(e.facing);
      o.ox += (flinchOut.oz * sn + flinchOut.ox * cs) * sc;
      o.oz += (flinchOut.oz * cs - flinchOut.ox * sn) * sc;
    }
  }
}

// ------------------------------------------------------------------ corpses

interface Corpse {
  def: EnemyDef;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  /** Tumble axis (horizontal) and angle. */
  axX: number;
  axZ: number;
  ang: number;
  spin: number;
  scale: number;
  t: number;
  life: number;
  bounces: number;
  impact: number;
  /** 0 = flung, 1 = boss (stays and shakes apart under the explosion chain). */
  kind: number;
}

const CORPSE_CAP = 160;

/** Cosmetic corpses that tumble away. Pooled; rendered by Enemies into the enemy batches. */
export class Corpses {
  readonly list: Corpse[] = [];
  private pool: Corpse[] = [];
  private q = new THREE.Quaternion();
  private q2 = new THREE.Quaternion();
  private axis = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private seed = 1;

  private rand(): number {
    // Cosmetic only: a tiny LCG so corpses never touch the gameplay RNG.
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /** Fling a corpse along (dirX, dirZ) (0, 0 = straight up). */
  add(def: EnemyDef, x: number, y: number, z: number, scale: number, facing: number, dirX: number, dirZ: number): void {
    if (this.list.length >= CORPSE_CAP || def.hidden) return;
    const c = this.pool.pop() ?? ({} as Corpse);
    const T = enemyAnimTuning;
    const boss = !!def.boss;
    const heavy = scale > 1.2 || def.radius > 0.9;
    let l = Math.hypot(dirX, dirZ);
    if (l < 0.01) {
      const a = this.rand() * Math.PI * 2;
      dirX = Math.cos(a);
      dirZ = Math.sin(a);
      l = 0.3;
    } else {
      dirX /= l;
      dirZ /= l;
      l = 1;
    }
    // A little sideways scatter so a line of kills doesn't fly in lockstep.
    const sp = (this.rand() - 0.5) * 0.7;
    const cx = dirX - dirZ * sp;
    const cz = dirZ + dirX * sp;
    const speed = boss ? 0 : T.flingSpeed * (heavy ? 0.55 : 1) * (0.7 + this.rand() * 0.6) * l;
    c.def = def;
    c.x = x;
    c.y = y;
    c.z = z;
    c.vx = cx * speed;
    c.vz = cz * speed;
    c.vy = boss ? 0 : T.flingUp * (heavy ? 0.65 : 1) * (0.8 + this.rand() * 0.4);
    c.yaw = facing;
    const invAxis = 1 / Math.hypot(cx, cz);
    c.axX = cz * invAxis;
    c.axZ = -cx * invAxis;
    c.ang = 0;
    c.spin = boss ? 0 : T.tumble * (heavy ? 0.5 : 1) * (0.7 + this.rand() * 0.6);
    c.scale = scale;
    c.t = 0;
    c.life = boss ? 1.5 : T.corpseLife * (heavy ? 1.35 : 1);
    c.bounces = c.impact = 0;
    c.kind = boss ? 1 : 0;
    this.list.push(c);
  }

  clear(): void {
    while (this.list.length) this.pool.push(this.list.pop()!);
  }

  /**
   * Advance and draw every corpse. `put` receives the instance matrix and
   * flash colour for the corpse's enemy type; `shadow` gets a blob shadow.
   */
  render(dt: number, time: number, m4: THREE.Matrix4, put: (def: EnemyDef, m: THREE.Matrix4, r: number, g: number, b: number, a: number) => void, shadow: (x: number, z: number, size: number) => void): void {
    const T = enemyAnimTuning;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      c.t += dt;
      if (c.t >= c.life) {
        this.pool.push(c);
        this.list[i] = this.list[this.list.length - 1];
        this.list.pop();
        continue;
      }
      let ox = 0;
      let oz = 0;
      let swell = 1;
      if (c.kind === 0) {
        c.impact = Math.max(0, c.impact - 10 * dt);
        c.vy -= T.gravity * dt;
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        c.y += c.vy * dt;
        c.ang += c.spin * dt;
        if (c.y < 0 && c.vy < 0) {
          c.y = 0;
          if (c.bounces++ < 1) {
            c.impact = 1;
            c.vy *= -0.32;
            c.vx *= 0.45;
            c.vz *= 0.45;
            c.spin *= 0.4;
          } else {
            c.vy = 0;
            c.vx *= 0.6;
            c.vz *= 0.6;
            c.spin = 0;
          }
        }
      } else {
        // Boss: rooted, shaking harder and swelling until the last blast.
        const u = c.t / c.life;
        const amp = (0.06 + 0.22 * u) * c.scale;
        ox = Math.sin(time * 67) * amp;
        oz = Math.cos(time * 59) * amp;
        swell = 1 + 0.27 * u * u + 0.045 * Math.sin(c.t * 26);
        c.ang = Math.sin(time * 23) * 0.1 * (0.5 + u);
      }
      const end = c.life - c.t;
      const pop = (c.t < 0.08 ? 1 + (0.08 - c.t) * 3 : 1) * (end < 0.14 ? end / 0.14 : 1) * swell;
      const sc = c.scale * pop * (c.kind ? T.bossScale : T.bodyScale);
      const stretch = c.kind ? 0 : 0.19 * Math.max(0, 1 - c.t / 0.16) - 0.22 * c.impact;
      this.axis.set(c.axX, 0, c.axZ);
      this.q.setFromAxisAngle(this.axis, c.ang);
      this.q2.setFromAxisAngle(this.up, c.yaw);
      this.q.multiply(this.q2);
      m4.compose(this.v.set(c.x + ox, c.y, c.z + oz), this.q, this.s.set(sc * (1 - stretch * 0.5), sc * (1 + stretch), sc * (1 - stretch * 0.5)));
      if (c.t < 0.09) put(c.def, m4, 1, 1, 1, 0.9);
      else if (c.kind === 1) put(c.def, m4, 1, Math.sin(time * 30) > 0 ? 1 : 0.3, 0.3, 0.55);
      else put(c.def, m4, 0.16, 0.12, 0.22, 0.2 + 0.25 * (c.t / c.life));
      shadow(c.x, c.z, c.def.radius * 2.6 * sc * Math.max(0.3, 1 - c.y * 0.15));
    }
  }
}

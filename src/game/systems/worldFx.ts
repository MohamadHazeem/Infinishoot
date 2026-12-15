/**
 * World effects derived from what every machine already sees: dust from
 * dashes, landings, charges and boss steps, footprints in sand and snow,
 * the stage's animated surfaces and the rainy sky. All cosmetic and local
 * (no netcode): clients compute the same things from the synced heroes and
 * enemies. A Game method installed as a field (`worldFx = WorldFxSys.worldFx`)
 * and called once per frame from render(), after the sky is set.
 */
import type { Game } from '../game';
import { biomeForStage } from '../../data/biomes';
import { fxQuality } from '../ambience';
import { worldFxTuning } from '../particles';
import { access } from '../settings';
import { blastRings } from '../../render/blastRings';
import { combatLights } from '../../render/combatLights';
import { renderQuality } from '../../render/quality';
import { dressingOf, worldRender } from '../../world/worldRender';
import { effectWeapon } from '../streaks';
import { lookHooks } from './look';
import { music } from '../../audio/music';
import { feedBeat, quietBeat, beatPulse } from '../../render/beatPulse';
import { followDressing, forgetBeatLights, pulseBeatLights, pulseDecoLights, scanBeatLights } from '../../render/beatScenery';
import { retroGlobals } from '../../render/retroMaterial';
import { reduceMotion } from '../../ui/hud';

export const worldDustTuning = {
  /** Metres walked between footprints. */
  stride: 0.85,
  /** Seconds between dust puffs behind a dash or a charge. */
  trailEvery: 0.045,
  footSize: 0.6,
};

/** Blast rings from render state (ground stamps add their own in groundScars.ts). */
export const worldBlastTuning = {
  /** A dash start: reach in metres, strength 0..1. */
  dashReach: 3.2,
  dash: 0.62,
  /** A hero coming down from a jump pad. */
  landReach: 4.6,
  land: 0.7,
  /** Enemy landings (hoppers, boss slams): reach and strength grow with the radius. */
  hopReach: 2.6,
  hopReachPerRadius: 2.4,
  hop: 0.3,
  hopPerRadius: 0.3,
  /** Boss footfalls. */
  stepReach: 2.2,
  step: 0.3,
  /** Kills: a light pop for every enemy that falls within `killRange` of the local hero... */
  killRange: 26,
  /** ...a small ring when it was a big one (radius at least `killRing`)... */
  killRing: 0.8,
  killReach: 1.8,
  killReachPerRadius: 2,
  kill: 0.2,
  killPerRadius: 0.16,
  /** ...and on Magma Isle a short-lived glowing scorch on the basalt, at most one every `killScorchEvery` s. */
  killScorchEvery: 0.25,
  killScorch: 0.45,
  killScorchPerRadius: 0.5,
  killScorchStrength: 0.3,
  /** Explosion rings (Fx.ring, played on every machine): final radius at least `ringMin` m pushes the grass... */
  ringMin: 1.1,
  ringReach: 2.1,
  ringReachPerRadius: 1.7,
  ring: 0.42,
  ringPerRadius: 0.2,
  /** ...lights the ground for a moment as if it were a ground mark of `ringGlow` x radius... */
  ringGlow: 0.62,
  /** ...and leaves an ember spot (heat only, no lasting scar) at least `emberEvery` s apart. */
  emberEvery: 0.08,
  ember: 0.55,
  emberPerRadius: 0.22,
};

/** Seconds a lightning bolt stays drawn (src/game/weapons/lightning.ts BOLT_LIFE). */
const BOLT_LIFE = 0.16;
/** One hop of a bolt is 12 points. */
const HOP = 36;

/** Read-only views of weapon render state (no `net()`: that allocates). */
interface BoltsView {
  bolts: { pts: number[]; t: number }[];
}
interface MissilesView {
  list: { x: number; z: number }[];
}

let hooked = false;
let scorchWait = 0;
let emberWait = 0;
let hookedFx: Game['fx'] | null = null;

const DANGER = new Set(['#ff3df0', '#ff2d4a']);

/** An explosion ring as it is drawn: the world answers (grass ring, light pool, ember spot). */
function onRing(g: Game, x: number, z: number, size: number, grow: number, color: unknown, style: unknown): void {
  // Telegraphs and implosions shrink or wear the warning colours: no blast yet.
  if (grow < 1.2 || (style !== undefined && style !== 'friendly') || (typeof color === 'string' && DANGER.has(color))) return;
  const B = worldBlastTuning;
  const R = 0.5 * size * grow;
  if (R < B.ringMin) return;
  blastRings.spawn(x, z, B.ringReach + R * B.ringReachPerRadius, B.ring + R * B.ringPerRadius);
  combatLights.blast('scorch', x, z, R * B.ringGlow);
  if (renderQuality.worldEffects && emberWait <= 0) {
    emberWait = B.emberEvery;
    g.scars.ground.map.stamp('ember', x, z, B.ember + R * B.emberPerRadius, 1);
  }
}

function hookRings(g: Game): void {
  const fx = g.fx;
  if (hookedFx === fx) return;
  hookedFx = fx;
  const prev = fx.ring.bind(fx);
  fx.ring = (x, z, size, grow, color, life = 0.3, style) => {
    prev(x, z, size, grow, color, life, style);
    onRing(g, x, z, size, grow, color, style);
  };
}

/** Lightning strike points and missiles in flight become this frame's light pools. */
function sampleCombat(g: Game): void {
  for (const h of g.heroes) {
    if (h.left) continue;
    const ws = h.weapons;
    for (let i = 0; i < ws.length; i++) {
      const lt = effectWeapon(ws[i], 'lightning') as unknown as BoltsView | undefined;
      if (lt?.bolts) {
        for (let j = lt.bolts.length - 1; j >= 0; j--) {
          const b = lt.bolts[j];
          const p = b.pts;
          for (let k = HOP; k <= p.length; k += HOP) combatLights.bolt(p[k - 3], p[k - 1], b.t / BOLT_LIFE);
        }
      }
      const ms = effectWeapon(ws[i], 'missiles') as unknown as MissilesView | undefined;
      if (ms?.list) for (let j = 0; j < ms.list.length; j++) combatLights.missile(ms.list[j].x, ms.list[j].z);
    }
  }
}


interface HeroFx {
  dash: boolean;
  trail: number;
  walked: number;
  side: number;
  lx: number;
  lz: number;
  air: boolean;
}

interface WorldFxState {
  arena: unknown;
  heroes: Map<object, HeroFx>;
  hop: Float32Array;
  walked: Float32Array;
  trail: Float32Array;
  side: Uint8Array;
  ex: Float32Array;
  ez: Float32Array;
  uid: Int32Array;
  /** Hit flash seen last frame (combat light on the rising edge). */
  hit: Uint8Array;
}

const states = new WeakMap<Game, WorldFxState>();

function state(g: Game): WorldFxState {
  let s = states.get(g);
  if (!s) {
    const n = 1024;
    s = { arena: null, heroes: new Map(), hop: new Float32Array(n), walked: new Float32Array(n), trail: new Float32Array(n), side: new Uint8Array(n), ex: new Float32Array(n), ez: new Float32Array(n), uid: new Int32Array(n).fill(-1), hit: new Uint8Array(n) };
    states.set(g, s);
  }
  const need = g.enemies.list.length;
  if (need > s.hop.length) {
    const grow = <T extends Float32Array | Uint8Array | Int32Array>(a: T, fill = 0): T => {
      const b = new (a.constructor as new (n: number) => T)(need * 2);
      b.fill(fill);
      b.set(a);
      return b;
    };
    s.hop = grow(s.hop);
    s.walked = grow(s.walked);
    s.trail = grow(s.trail);
    s.side = grow(s.side);
    s.ex = grow(s.ex);
    s.ez = grow(s.ez);
    s.uid = grow(s.uid, -1);
    s.hit = grow(s.hit);
  }
  return s;
}

export function worldFx(this: Game, frameDt: number): void {
  const s = state(this);
  // Animated scenery, crusher presses and boss arena dressing (src/world/worldRender.ts).
  const previousLast = this.scene.children[this.scene.children.length - 1];
  worldRender(this, frameDt);
  // A new arena: build its surfaces; the title screen never rains.
  if (s.arena !== this.arena) {
    s.arena = this.arena;
    if (this.mode === 'title') this.ambience.setRain(false);
    this.ambience.loadSurfaces(this.arena, (x, z) => this.walls.hitCircle(x, z, 0.5), this.particles);
    s.heroes.clear();
    s.uid.fill(-1);
    emberWait = scorchWait = 0;
    blastRings.clear();
    combatLights.clear();
    forgetBeatLights();
  }
  hookRings(this);
  // The look system asks for this frame's combat pools through its hook list.
  if (!hooked) {
    hooked = true;
    lookHooks.push((pk, night) => combatLights.offer(pk, night, access.reduceFlash));
  }
  worldFxTuning.amount = renderQuality.worldEffects ? (fxQuality.ambience < 0.5 ? 0.5 : 1) : 0;
  this.ambience.reduceFlash = access.reduceFlash;
  this.ambience.tintSky();

  const frozen = (this.paused && this.role === 'solo') || this.mode === 'levelup' || this.mode === 'shop';
  // Rings hold still with the world and run on every quality level (LOW keeps two).
  const step = frozen ? 0 : Math.min(frameDt, 0.1);
  blastRings.advance(step);
  combatLights.advance(step);
  combatLights.beginFrame();
  // The grooving diorama: one pulse from the live music beat (a steady clock when it is silent).
  if (frozen) quietBeat(frameDt);
  else feedBeat(Math.min(frameDt, 0.1), music.pulse, NaN, 120, this.hero?.skill?.style.rank ?? 0, reduceMotion());
  retroGlobals.uBeat.value.set(beatPulse.value, beatPulse.strength);
  followDressing(this.scene, previousLast, !!dressingOf(this));
  scanBeatLights(this.arena.group);
  pulseBeatLights(access.reduceFlash);
  pulseDecoLights(this.arena.deco?.lights, access.reduceFlash);
  if (!frozen && renderQuality.lights > 2) sampleCombat(this);
  if (frozen || frameDt <= 0 || this.mode === 'title' || !renderQuality.ambience) return;
  const detailed = renderQuality.worldEffects;
  // Dust tint and footprint tint come from the biome (no prints on grass, tiles or ash).
  const b = biomeForStage(this.arenaStage);
  const biome = b.id;
  const dust = b.dust;
  const print = b.prints;
  const soft = this.particles.soft;
  const decals = this.particles.decals;
  const T = worldDustTuning;
  const B = worldBlastTuning;
  const client = this.role === 'client';
  scorchWait -= frameDt;
  emberWait -= frameDt;
  const me = this.player;

  // Heroes: a puff of dust as a dash starts and a trail behind it; footprints in sand and snow.
  for (const h of this.heroes) {
    const p = h.player;
    let hs = s.heroes.get(h);
    if (!hs) {
      hs = { dash: false, trail: 0, walked: 0, side: 0, lx: p.x, lz: p.z, air: false };
      s.heroes.set(h, hs);
    }
    if (h.left || p.dead) {
      hs.air = hs.dash = false;
      hs.lx = p.x;
      hs.lz = p.z;
      continue;
    }
    const dx = p.x - hs.lx;
    const dz = p.z - hs.lz;
    const moved = Math.hypot(dx, dz);
    hs.lx = p.x;
    hs.lz = p.z;
    const dashing = p.dashing;
    if (dashing && !hs.dash) {
      if (detailed) soft.dust(p.x, p.z, 6, 0.9, dust, Math.random, -p.vel.x, -p.vel.z, 3);
      blastRings.spawn(p.x, p.z, B.dashReach, B.dash);
    }
    // Coming down from a jump pad lands with weight.
    const air = this.toys.jumpT01(h.index, client && h !== this.hero) >= 0;
    if (hs.air && !air) {
      blastRings.spawn(p.x, p.z, B.landReach, B.land);
      if (detailed) soft.dust(p.x, p.z, 8, 1, dust, Math.random, 0, 0, 3.4);
    }
    hs.air = air;
    hs.dash = dashing;
    if (!detailed) continue;
    if (dashing && (hs.trail -= frameDt) <= 0) {
      hs.trail = T.trailEvery;
      soft.dust(p.x, p.z, 1, 0.7, dust, Math.random, -p.vel.x, -p.vel.z, 1.2);
    }
    if (moved > 2) continue; // teleport or respawn
    hs.walked += moved;
    if (hs.walked >= T.stride) {
      hs.walked -= T.stride;
      hs.side ^= 1;
      if (print && !dashing && moved > 0.001) {
        const a = Math.atan2(dz, dx);
        const o = (hs.side ? 1 : -1) * 0.17;
        decals.foot(p.x - Math.sin(a) * o, p.z + Math.cos(a) * o, a, T.footSize, print);
      }
      if (biome === 'dunes' && hs.side) soft.dust(p.x, p.z, 1, 0.45, dust, Math.random, -dx, -dz, 0.8);
    }
  }

  if (!detailed) return;
  // Enemies: landings, charges and the heavy steps of bosses.
  const list = this.enemies.list;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    const gone = s.uid[i] !== -1 && (!e.active || s.uid[i] !== e.uid);
    if (gone) {
      // The enemy this slot held last frame fell (far ones are recycled out of sight: no pop).
      const kx = s.ex[i];
      const kz = s.ez[i];
      const dx = kx - me.x;
      const dz = kz - me.z;
      if (dx * dx + dz * dz < B.killRange * B.killRange) {
        const kr = e.active ? 0.5 : e.radius;
        combatLights.spark(kx, kz, kr);
        if (kr >= B.killRing) blastRings.spawn(kx, kz, B.killReach + kr * B.killReachPerRadius, B.kill + kr * B.killPerRadius);
        if (biome === 'magma' && scorchWait <= 0) {
          scorchWait = B.killScorchEvery;
          this.scars.ground.stamp('scorch', kx, kz, B.killScorch + kr * B.killScorchPerRadius, B.killScorchStrength);
        }
      }
    }
    if (!e.active || e.def.hidden) {
      s.uid[i] = -1;
      continue;
    }
    if (s.uid[i] !== e.uid) {
      // A new enemy in this slot: start its history fresh.
      s.uid[i] = e.uid;
      s.hop[i] = e.hopY;
      s.ex[i] = e.x;
      s.ez[i] = e.z;
      s.walked[i] = 0;
      s.hit[i] = 0;
      continue;
    }
    const r = e.radius;
    // A hit lights the enemy and the ground around it for a moment.
    const flashing = e.flash > 0 ? 1 : 0;
    if (flashing && !s.hit[i]) {
      const dx = e.x - me.x;
      const dz = e.z - me.z;
      if (dx * dx + dz * dz < B.killRange * B.killRange) combatLights.hit(e.x, e.z, r);
    }
    s.hit[i] = flashing;
    // Landed from a jump (boss slams, hoppers).
    if (s.hop[i] > 0.4 && e.hopY <= 0.05 && e.state !== 'spawning') {
      soft.dust(e.x, e.z, Math.round(8 + r * 4), Math.max(0.8, r * 1.1), dust, Math.random, 0, 0, 3 + r * 2);
      blastRings.spawn(e.x, e.z, B.hopReach + r * B.hopReachPerRadius, B.hop + r * B.hopPerRadius);
    }
    // Keep the apex through a smooth descent, even at high frame rates.
    s.hop[i] = e.hopY <= 0.05 ? 0 : Math.max(s.hop[i], e.hopY);
    const b = e.def.behavior;
    const charging = e.state === 'attack' && (b === 'charger' || ((b === 'rex' || b === 'omega') && e.action === 'charge'));
    if (charging && (s.trail[i] -= frameDt) <= 0) {
      s.trail[i] = T.trailEvery * (r > 1 ? 0.8 : 1.4);
      soft.dust(e.x, e.z, 1, Math.max(0.6, r * 0.9), dust, Math.random, -e.lungeX, -e.lungeZ, 1.5);
    }
    if (e.def.boss && e.hopY <= 0.3) {
      const dx = e.x - s.ex[i];
      const dz = e.z - s.ez[i];
      const moved = Math.hypot(dx, dz);
      if (moved < 3) {
        s.walked[i] += moved;
        const stride = 1.1 * Math.max(1, r);
        if (s.walked[i] >= stride) {
          s.walked[i] -= stride;
          s.side[i] ^= 1;
          const a = Math.atan2(dz, dx);
          const o = (s.side[i] ? 1 : -1) * r * 0.45;
          const fx = e.x - Math.sin(a) * o;
          const fz = e.z + Math.cos(a) * o;
          soft.dust(fx, fz, 3, Math.max(0.7, r * 0.6), dust, Math.random, 0, 0, 1.6);
          blastRings.spawn(fx, fz, B.stepReach + r * 0.6, B.step);
          if (print) decals.foot(fx, fz, a, r * 0.9, print, 8);
        }
      }
    }
    s.ex[i] = e.x;
    s.ez[i] = e.z;
  }
}

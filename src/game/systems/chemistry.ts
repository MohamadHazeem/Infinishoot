import type { Game } from '../game';
import type { Enemy } from '../enemies';
import type { Hero } from '../hero';
import {
  BURN,
  CHEM_N,
  CHEM_TICK,
  ChemGrid,
  EV_ARC,
  EV_BRUSH,
  EV_ICE,
  EV_STEAM,
  FIRE,
  FROST,
  ICE,
  PERM_ICE,
  PERM_LAVA,
  PERM_WATER,
  SHOCK,
  bindChem,
  chemTuning,
} from '../chemistry';
import { ChemistryView } from '../../render/chemistryView';
import { hazardTuning } from '../hazards';
import { bossLike } from '../bossRules';
import { isFlyer3 } from '../bosses3';
import { ignoresWalls } from '../biomeFoes';
import { biomeForStage } from '../../data/biomes';

/**
 * Playground chemistry on the ground (v3r6-chem lane, notes/lanes/v3r6-chem.md).
 *
 * The rules live in the pure grid (src/game/chemistry.ts). This file is the glue to the game:
 * - seeds the grid per arena (ponds, lava, grass as fuel) and binds it for the weapon hooks;
 * - on the host: ticks it at 10 Hz and applies it to enemies (ice slide and wall SPLAT, brushfire
 *   Burn, electrified-ground Shock and zap, steam blinding shooters), with one cue per reaction;
 * - sends it in the snapshot field `ch` and mirrors it on clients;
 * - draws it (src/render/chemistryView.ts) and raises the four first-time tips.
 *
 * Player-made chemistry never damages heroes; heroes only get a light slip on created ice.
 */

interface ChemState {
  arena: unknown;
  grid: ChemGrid;
  acc: number;
  ticks: number;
  /** The arena has ice ponds (their own slide rule lives in systems/arena.ts). */
  ponds: boolean;
  // Per enemy slot (index in enemies.list), checked against the uid in that slot.
  uid: Int32Array;
  pvx: Float32Array;
  pvz: Float32Array;
  splat: Float32Array;
  frozen: Uint8Array;
  /** Cue cooldowns per reaction (EV_*), so a busy fight plays each cue at a readable rate. */
  cue: Float32Array;
  blindCue: number;
  tipAcc: number;
}

/** Seconds between two cues of the same reaction. */
const CUE_GAP = [0.5, 0.45, 2.5, 1.5];

const states = new WeakMap<Game, ChemState>();
const views = new WeakMap<Game, ChemistryView>();

/** Damage sources credited to the ground (pause chart, death recap). */
export const CHEM_SOURCE_NAMES: Record<string, string> = { chem: 'Electrified Ground' };

function chemOf(g: Game): ChemState {
  let s = states.get(g);
  if (!s) {
    s = {
      arena: null,
      grid: new ChemGrid(),
      acc: 0,
      ticks: 0,
      ponds: false,
      uid: new Int32Array(256).fill(-1),
      pvx: new Float32Array(256),
      pvz: new Float32Array(256),
      splat: new Float32Array(256),
      frozen: new Uint8Array(256),
      cue: new Float32Array(4),
      blindCue: 0,
      tipAcc: 0,
    };
    states.set(g, s);
  }
  if (s.arena !== g.arena) seed(g, s);
  return s;
}

/** A new arena: clear the grid, pin ponds and lava, mark grass as fuel. Same result on every machine. */
function seed(g: Game, s: ChemState): void {
  const grid = s.grid;
  s.arena = g.arena;
  s.acc = 0;
  s.ticks = 0;
  s.uid.fill(-1);
  s.cue.fill(0);
  grid.reset((g.seed ^ Math.imul(g.arenaStage + 1, 0x9e3779b1)) >>> 0);
  grid.live = g.authority;
  const zones = g.arena.hazards;
  s.ponds = false;
  for (const zn of zones) if (zn.kind === 'ice') s.ponds = true;
  const grass = /grass/i.test(biomeForStage(g.arenaStage).ground);
  const lim = g.arena.halfSize - 1;
  for (let i = 0; i < CHEM_N * CHEM_N; i++) {
    const x = grid.cellX(i);
    const z = grid.cellZ(i);
    let perm = 0;
    for (const zn of zones) {
      if (zn.kind !== 'ice' && zn.kind !== 'lava') continue;
      const dx = x - zn.x;
      const dz = z - zn.z;
      if (dx * dx + dz * dz <= zn.r * zn.r) perm = zn.kind === 'ice' ? PERM_ICE : PERM_LAVA;
    }
    if (perm) grid.setPerm(i, perm);
    else if (grass && Math.abs(x) < lim && Math.abs(z) < lim && !g.walls.hitCircle(x, z, 0.6)) grid.fuel[i] = 1;
  }
  // Weapons stamp through their ctx (the Enemies object), specials through their api (its list).
  bindChem(g.enemies, grid);
  bindChem(g.enemies.list, grid);
}

/** This game's surface grid (tests, probes, other lanes that want to read the ground). */
export function chemGridOf(g: Game): ChemGrid {
  return chemOf(g).grid;
}

function grow(s: ChemState, n: number): void {
  if (s.uid.length >= n) return;
  const cap = Math.max(n, s.uid.length * 2);
  const uid = new Int32Array(cap).fill(-1);
  uid.set(s.uid);
  s.uid = uid;
  const pvx = new Float32Array(cap);
  pvx.set(s.pvx);
  s.pvx = pvx;
  const pvz = new Float32Array(cap);
  pvz.set(s.pvz);
  s.pvz = pvz;
  const splat = new Float32Array(cap);
  splat.set(s.splat);
  s.splat = splat;
  const frozen = new Uint8Array(cap);
  frozen.set(s.frozen);
  s.frozen = frozen;
}

/** Stands on the ground where the surface can reach it (no fliers, burrowed, hopping or boss-rule enemies). */
function grounded(e: Enemy): boolean {
  if (e.hp <= 0 || e.def.hidden || e.pvpOwner >= 0 || e.phaseOut || e.under || e.underground || e.hopY > 0 || e.state === 'spawning') return false;
  if (bossLike(e) || isFlyer3(e) || ignoresWalls(e) || e.def.id === 'bat') return false;
  const b = e.def.behavior;
  return !(b === 'ghost' || b === 'queen' || b === 'reaper' || b === 'kite' || b === 'diver' || b === 'swarmwall');
}

/** Rooted things burn and conduct but have no footing to lose. */
function rooted(e: Enemy): boolean {
  const b = e.def.behavior;
  return b === 'egg' || b === 'spawner';
}

function nearestHero(g: Game, x: number, z: number): Hero | null {
  let best: Hero | null = null;
  let bd = Infinity;
  const hs = g.heroes;
  for (let i = 0; i < hs.length; i++) {
    const h = hs[i];
    if (h.left || h.player.dead) continue;
    const dx = h.player.x - x;
    const dz = h.player.z - z;
    const d = dx * dx + dz * dz;
    if (d < bd) {
      bd = d;
      best = h;
    }
  }
  return best;
}

function inPond(g: Game, x: number, z: number): boolean {
  const zones = g.arena.hazards;
  for (let i = 0; i < zones.length; i++) {
    const zn = zones[i];
    if (zn.kind !== 'ice') continue;
    const dx = x - zn.x;
    const dz = z - zn.z;
    if (dx * dx + dz * dz < zn.r * zn.r) return true;
  }
  return false;
}

/** Host step (end of updateStatuses, so after enemies moved and statuses ticked). */
export function updateChemistry(g: Game, dt: number): void {
  const s = chemOf(g);
  const grid = s.grid;
  if (!g.authority) {
    grid.live = false;
    return;
  }
  if (!grid.live) {
    // This machine just became the host: take over with fresh timers.
    grid.adopt();
    grid.live = true;
  }
  if (demos.has(g)) runDemo(g, s, dt);
  for (let k = 0; k < 4; k++) if (s.cue[k] > 0) s.cue[k] -= dt;
  if (s.blindCue > 0) s.blindCue -= dt;

  const list = g.enemies.list;
  const n = list.length;
  grow(s, n);
  const anyIce = grid.wetOrIce > 0;
  const H = hazardTuning;
  const T = chemTuning;
  for (let i = 0; i < n; i++) {
    const e = list[i];
    if (!e.active) {
      s.uid[i] = -1;
      continue;
    }
    const fz = e.frozen > 0 ? 1 : 0;
    if (s.uid[i] !== e.uid) {
      s.uid[i] = e.uid;
      s.pvx[i] = e.vx;
      s.pvz[i] = e.vz;
      s.splat[i] = 0;
      s.frozen[i] = fz;
    }
    // Whatever froze it (Frost Nova, Cryo evolutions, Cryo Rounds) leaves ice under it.
    if (fz && !s.frozen[i] && e.hp > 0 && !e.def.hidden) grid.stamp(FROST, e.x, e.z, 0, 0);
    s.frozen[i] = fz;
    if (s.splat[i] > 0) s.splat[i] -= dt;
    if (anyIce && !fz && grounded(e) && !rooted(e)) {
      const ci = grid.index(e.x, e.z);
      if (ci >= 0 && grid.base[ci] === ICE) {
        // No footing: only a part of this step's steering change takes hold, the rest is slide.
        const nvx = s.pvx[i] + (e.vx - s.pvx[i]) * T.iceSteer;
        const nvz = s.pvz[i] + (e.vz - s.pvz[i]) * T.iceSteer;
        const cx = (nvx - e.vx) * dt;
        const cz = (nvz - e.vz) * dt;
        if (cx !== 0 || cz !== 0) {
          e.x += cx;
          e.z += cz;
          e.vx = nvx;
          e.vz = nvz;
          g.walls.resolveCircle(e, e.radius);
        }
        // Knocked enemies keep sliding and splat on walls, like on a pond (systems/arena.ts), but
        // for less: this ice is wherever the player wants it.
        if (grid.perm[ci] !== PERM_ICE && !(s.ponds && inPond(g, e.x, e.z))) {
          const sp = Math.hypot(e.kx, e.kz);
          if (sp >= 0.5) {
            if (sp < 14) {
              const keep = Math.exp(H.iceSlide * dt);
              e.kx *= keep;
              e.kz *= keep;
            }
            if (sp > H.splatSpeed && s.splat[i] <= 0 && g.walls.hitCircle(e.x + (e.kx / sp) * (e.radius + 0.3), e.z + (e.kz / sp) * (e.radius + 0.3), 0.2)) {
              const tough = e.elite || e.def.behavior === 'reaper';
              e.kx = e.kz = 0;
              s.splat[i] = T.splatCooldown;
              g.vfx.num(e.x, 2, e.z, 'SPLAT!', 'crit');
              g.vfx.star(e.x, 1, e.z, 1.6, '#bfefff', 0.15);
              g.vfx.burst(e.x, 0.8, e.z, { count: 10, color: '#bfefff', color2: '#ffffff', speed: [2, 6], size: [0.15, 0.3], life: [0.25, 0.5], up: 4, gravity: 12 });
              g.vfx.sound('impact', e.x, e.z, 1.8);
              g.envHit(e, 'splat', e.maxHp * (tough ? T.splatToughFrac : T.splatFrac));
              if (!e.active) {
                s.uid[i] = -1;
                continue;
              }
            }
          }
        }
      }
    }
    s.pvx[i] = e.vx;
    s.pvz[i] = e.vz;
  }

  s.acc += dt;
  if (s.acc >= CHEM_TICK) {
    s.acc -= CHEM_TICK;
    s.ticks++;
    grid.tick();
    if (grid.burning > 0 || grid.shockCells > 0 || grid.steamCells > 0) react(g, s, list, n);
  }
  cues(g, s);
}

/** 10 Hz: what the live cells do to the enemies standing on (or aiming through) them. */
function react(g: Game, s: ChemState, list: Enemy[], n: number): void {
  const grid = s.grid;
  const T = chemTuning;
  const hot = grid.burning > 0 || grid.shockCells > 0;
  const zapNow = s.ticks % Math.max(1, Math.round(T.zapEvery / CHEM_TICK)) === 0;
  const burnDps = T.brushDps + T.brushPerLevel * g.level;
  const zap = T.zapDamage + T.zapPerLevel * g.level;
  // The hits below re-enter ignite/shock: their ground stamps must not feed the grid back.
  grid.busy = true;
  for (let i = 0; i < n; i++) {
    const e = list[i];
    if (!e.active || e.hp <= 0 || e.def.hidden || e.pvpOwner >= 0) continue;
    // Steam: a shooter whose line to its target crosses a cloud holds its fire.
    if (grid.steamCells > 0 && e.def.behavior === 'shooter' && e.state === 'move' && e.def.shoot?.pattern !== 'spiral' && e.timerA < T.blindHold) {
      const h = nearestHero(g, e.x, e.z);
      if (h && grid.steamBetween(e.x, e.z, h.player.x, h.player.z)) {
        e.timerA = T.blindHold;
        if (s.blindCue <= 0) {
          s.blindCue = 0.7;
          g.vfx.num(e.x, 2.4, e.z, '?', 'score');
        }
      }
    }
    if (!hot || !grounded(e)) continue;
    const ci = grid.index(e.x, e.z);
    if (ci < 0) continue;
    if (grid.base[ci] === BURN && e.burnT < 1) g.ignite(e, burnDps, g.heroes[grid.owner[ci]] ?? g.hero);
    if (grid.shock[ci] && e.active && e.hp > 0) {
      if (e.shockT < 0.3) g.shock(e, g.heroes[grid.owner[ci]] ?? g.hero);
      if (zapNow && e.active && e.hp > 0) g.envHit(e, 'chem', zap);
    }
  }
  grid.busy = false;
}

/** One visual and one sound per reaction, at the centre of the cells it changed. */
function cues(g: Game, s: ChemState): void {
  const grid = s.grid;
  const v = g.vfx;
  for (let k = 0; k < grid.evCount; k++) {
    const kind = grid.evKind[k];
    const cells = grid.evN[k];
    if (s.cue[kind] > 0 || (kind === EV_ICE && cells < 4)) continue;
    s.cue[kind] = CUE_GAP[kind];
    const x = grid.evX[k];
    const z = grid.evZ[k];
    if (kind === EV_STEAM) {
      v.burst(x, 0.4, z, { count: 14, color: '#f4f4f4', color2: '#bfe6f2', speed: [0.6, 2.2], size: [0.35, 0.7], life: [0.5, 1.0], up: 3.2, gravity: -1, drag: 2 });
      v.sound('whoosh', x, z, 1.5);
    } else if (kind === EV_ARC) {
      v.ring(x, z, 1, 2.5 + Math.sqrt(cells) * 2.2, '#73eff7', 0.35);
      v.star(x, 0.6, z, 1.8, '#ffffff', 0.12);
      v.sound('zap', x, z, 0.75);
    } else if (kind === EV_BRUSH) {
      v.burst(x, 0.3, z, { count: 10, color: '#ff9a3c', color2: '#ffd75e', speed: [1, 3.5], size: [0.14, 0.3], life: [0.3, 0.6], up: 3.5, gravity: 6 });
      v.sound('flame', x, z, 0.8);
    } else {
      v.ring(x, z, 1, 2 + Math.sqrt(cells) * 1.6, '#dff6ff', 0.4);
      v.sound('freeze', x, z, 1.3);
    }
  }
  grid.evCount = 0;
}

/** The lighter hero version of ice: a little slip on created ice (ponds keep their own full slip). */
export function chemGround(g: Game, x: number, z: number, out: { slip: number }): void {
  const grid = chemOf(g).grid;
  if (grid.wetOrIce === 0) return;
  const i = grid.index(x, z);
  if (i >= 0 && grid.base[i] === ICE && grid.perm[i] !== PERM_ICE && out.slip < chemTuning.heroSlip) out.slip = chemTuning.heroSlip;
}

/** Snapshot field `ch`: run-length cells; the same array object while nothing drawn has changed. */
export function chemistryNet(g: Game): number[] {
  return chemOf(g).grid.encode();
}

export function applyChemistryNet(g: Game, v: unknown): void {
  const grid = chemOf(g).grid;
  grid.live = false;
  if (Array.isArray(v)) grid.decode(v as number[]);
}

/** Draws the ground layer on every machine and raises the first-time tips for what is near this hero. */
export function renderChemistry(g: Game, frameDt: number): void {
  const s = chemOf(g);
  let view = views.get(g);
  if (!view) {
    view = new ChemistryView(g.scene);
    views.set(g, view);
  }
  view.update(s.grid, frameDt);
  if (g.mode !== 'fight') return;
  s.tipAcc += frameDt;
  if (s.tipAcc < 0.5) return;
  s.tipAcc = 0;
  const grid = s.grid;
  if (grid.wetOrIce + grid.burning + grid.steamCells + grid.shockCells === 0) return;
  const p = g.hero.player;
  const c = grid.index(p.x, p.z);
  if (c < 0) return;
  const cx = c % CHEM_N;
  const cz = (c - cx) / CHEM_N;
  let ice = false;
  let arc = false;
  let brush = false;
  let steam = false;
  for (let z = Math.max(0, cz - 5); z <= Math.min(CHEM_N - 1, cz + 5); z++) {
    for (let x = Math.max(0, cx - 5); x <= Math.min(CHEM_N - 1, cx + 5); x++) {
      const i = z * CHEM_N + x;
      const b = grid.base[i];
      if (b === ICE && grid.perm[i] !== PERM_ICE) ice = true;
      else if (b === BURN) brush = true;
      if (grid.shock[i]) arc = true;
      if (grid.steam[i]) steam = true;
    }
  }
  const o = g.onboarding;
  if (steam) o.want('chemSteam');
  if (arc) o.want('chemArc');
  if (brush) o.want('chemBrush');
  if (ice) o.want('chemIce');
}

// ---------------------------------------------------------------------------------------------
// Test link: &chem=ice,wet,fire,shock,steam (or demo for all). Patches are laid around where the
// hero stands at the first fight step and kept alive, so screenshots and probes show lasting state.

interface Demo {
  kinds: Set<string>;
  arena: unknown;
  x: number;
  z: number;
  t: number;
  beat: number;
}
const demos = new WeakMap<Game, Demo>();

export function chemistryLinks(g: Game, q: URLSearchParams): void {
  const v = q.get('chem');
  if (!v) return;
  const kinds = new Set(v.split(',').map((k) => k.trim()).filter(Boolean));
  if (kinds.has('demo')) for (const k of ['ice', 'wet', 'fire', 'shock', 'steam']) kinds.add(k);
  demos.set(g, { kinds, arena: null, x: 0, z: 0, t: 0, beat: -1 });
}

function disc(grid: ChemGrid, x: number, z: number, r: number, fn: (i: number) => void): void {
  for (let i = 0; i < CHEM_N * CHEM_N; i++) {
    const dx = grid.cellX(i) - x;
    const dz = grid.cellZ(i) - z;
    if (dx * dx + dz * dz <= r * r) fn(i);
  }
}

function runDemo(g: Game, s: ChemState, dt: number): void {
  const d = demos.get(g)!;
  if (g.mode !== 'fight') return;
  const grid = s.grid;
  if (d.arena !== g.arena) {
    d.arena = g.arena;
    d.x = g.hero.player.x;
    d.z = g.hero.player.z;
    d.t = 0;
    d.beat = -1;
    if (d.kinds.has('wet')) disc(grid, d.x + 9, d.z, 4, (i) => grid.setPerm(i, PERM_WATER));
  }
  d.t += dt;
  const beat = Math.floor(d.t * 2); // two beats a second
  if (beat === d.beat) return;
  d.beat = beat;
  if (d.kinds.has('ice') && beat % 4 === 0) grid.stamp(FROST, d.x - 9, d.z, 5, 0);
  if (d.kinds.has('shock')) {
    if (beat % 4 === 0) grid.stamp(FROST, d.x, d.z + 9, 4, 0);
    if (beat % 2 === 1) grid.stamp(SHOCK, d.x, d.z + 9, 0, 0);
  }
  if (d.kinds.has('fire') && beat % 3 === 0) grid.stamp(FIRE, d.x - 6, d.z - 8 - 2 * ((beat / 3) % 6), 0, 0, 1, 0);
  if (d.kinds.has('steam')) {
    if (beat % 8 === 0) grid.stamp(FROST, d.x + 9, d.z - 9, 3, 0);
    if (beat % 8 === 3) grid.stamp(FIRE, d.x + 9, d.z - 9, 3, 0);
  }
}

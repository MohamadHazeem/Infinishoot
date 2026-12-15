/**
 * FEVER BREAK and the jackpot chest reveal (lane v3r6-fever, notes/lanes/v3r6-fever.md).
 *
 * FEVER is the payoff for the top of the style meter: when any hero reaches SS
 * (or the team combo reaches 500, then every 250 more, where OVERDRIVE used to
 * fire), the whole team gets `feverTuning.duration` seconds of double damage
 * (OVERDRIVE's number, now `runEvents.feverT`), every gem on the field flies in,
 * and fever stars fall from the sky near the heroes: shoot one (any of your
 * bullets, or firing straight at it) or walk into it and it bursts into XP,
 * score and sometimes a coin. FEVER ends in a release blast around every hero
 * that clears nearby enemy shots, and the starter's style meter is spent back
 * to A, so the next one has to be earned. One FEVER at a time for the team, then
 * a cooldown.
 *
 * Host-authoritative: triggers, stars, hits and rewards run in `feverStep`
 * (solo and host, seeded RNG only). Clients get the timer and the stars in the
 * gameplay lane's team field (`gpw.fv`) and draw everything locally: the gold
 * grade and sky, edge speed lines, the biome confetti, the gem vortex, the
 * style meter turned FEVER timer and the music's FEVER layer. The cosmetic
 * one-offs (banner, blasts, pops, chest reveals) go through `game.vfx`.
 */
import type { Game } from '../game';
import type { ChestFind, Hero } from '../hero';
import * as StatusesSys from './statuses';
import * as THREE from 'three';
import { FeverCore, aimHits, feverEnvelope, popNote, starLanded, starReward, type FeverStar } from '../fever';
import { feverTuning } from '../style';
import { Team } from '../bullets';
import { PickupType } from '../pickups';
import { GP_SOURCE_NAMES, gpPower } from '../gameplay';
import { OWNED_CHEST } from '../game';
import { CHAMPION_CHEST } from '../../data/eliteMods';
import { RARITY } from '../../data/rarity';
import { ChestReveals, REVEAL_TIERS, type RevealTier } from '../chests';
import { FeverView, type FeverFrame } from '../../render/feverView';
import { easeGrade, mixGrade, postfx, setGradeTarget, type Grade } from '../../render/postfx';
import { retroGlobals } from '../../render/retroMaterial';
import { gfxPostUniforms } from '../../render/graphicsPost';
import { renderQuality } from '../../render/quality';
import { currentBiome } from '../../render/biomeLook';
import { music } from '../../audio/music';
import { feverHud } from '../../ui/styleMeter';
import { reduceMotion } from '../../ui/hud';
import { access, settings } from '../settings';

GP_SOURCE_NAMES.fever = 'Fever Release'; // damage breakdown name for the release blast

/** Presentation knobs (every machine; the rules are `feverTuning` in src/game/style.ts). */
export const feverLookTuning = {
  /** Share of the FEVER grade at full strength (halved with reduced flashing). */
  grade: 1,
  /** How far the sun, sky and fog lean to gold. */
  sun: 0.38,
  sky: 0.4,
  fog: 0.55,
  /** Edge speed lines: strength and the clear radius around the hero (screen heights). */
  lines: 0.4,
  linesClear: 0.46,
  /** The gold flash through the grade at the start and at the release (seconds to fade). */
  surge: 0.55,
};

/** The FEVER grade: warm gold highlights, rosier lift, a lot more colour; the lift shimmers (iridescence). */
const FEVER_GRADE: Grade = { lift: [0.045, 0.025, -0.02], gamma: [1.1, 1.04, 0.92], gain: [1.16, 1.05, 0.88], saturation: 1.4 };
const SUN = new THREE.Color(1.05, 0.86, 0.52);
const SKY = new THREE.Color(1, 0.78, 0.62);
const FOG = new THREE.Color(1, 0.8, 0.46);

interface FeverWorld {
  core: FeverCore;
  stage: number;
  runTime: number;
  /** pickups.vacuum before FEVER started (restored after). */
  vacuumWas: boolean;
  /** Evolutions per hero (the reveal fires when one goes up); -1 = baseline not taken. */
  evo: number[];
  hooked: boolean;
  /** Test link `fever`: start one at the first live step. */
  force: boolean;
  // ------------------------------------------------ presentation (every machine)
  view: FeverView | null;
  reveals: ChestReveals | null;
  vis: number;
  surge: number;
  /** Seconds since this machine saw the current FEVER start (gem vortex). */
  since: number;
  seen: number;
  /** Was FEVER on last frame (the release surge). */
  wasOn: boolean;
  frame: number;
  live: Grade;
  out: Grade;
  base: Grade | null;
  lineBase: number;
  /** Reused every frame (no per-frame garbage). */
  frameData: FeverFrame;
  heroAt: ((i: number) => { x: number; z: number } | null) | null;
}

const worlds = new WeakMap<Game, FeverWorld>();
const cloneGrade = (g: Grade): Grade => ({ lift: [...g.lift] as Grade['lift'], gamma: [...g.gamma] as Grade['gamma'], gain: [...g.gain] as Grade['gain'], saturation: g.saturation });

export function feverWorld(g: Game): FeverWorld {
  let w = worlds.get(g);
  if (!w) {
    w = {
      core: new FeverCore(), stage: g.stage, runTime: g.runTime, vacuumWas: false, evo: [], hooked: false, force: false,
      view: null, reveals: null, vis: 0, surge: 0, since: 99, seen: 0, wasOn: false, frame: 0,
      live: cloneGrade(FEVER_GRADE), out: cloneGrade(FEVER_GRADE), base: null, lineBase: 0,
      frameData: { vis: 0, vortex: 0, stars: [], heroX: 0, heroZ: 0, biome: 'meadow', calm: false }, heroAt: null,
    };
    worlds.set(g, w);
  }
  return w;
}

/** The team FEVER state (tests, tools, the HUD). */
export function feverState(g: Game): FeverCore {
  return feverWorld(g).core;
}

/** FEVER runs only in a real fight: not on the title, in training, in a PvP duel or between stages. */
function liveFight(g: Game): boolean {
  return g.mode === 'fight' && g.isCombatMode && !g.onboarding.training && g.pvp?.phase !== 'duel' && g.pvp?.phase !== 'over' && g.aliveHeroes.length > 0;
}

function evoCount(h: Hero): number {
  let n = h.specialEvo ? 1 : 0;
  for (const w of h.weapons) if (w.evolved) n++;
  return n;
}

// ---------------------------------------------------------------- host step

/** One simulation step (solo and host), from updateGameplay. */
export function feverStep(g: Game, dt: number): void {
  const W = feverWorld(g);
  const core = W.core;
  if (!W.hooked) {
    W.hooked = true;
    g.runEvents.onFever = () => tryStart(g, -1); // the 500 / 750 / ... combo climax (runEvents.ts)
  }
  if (g.runTime < W.runTime) {
    core.reset();
    W.evo.length = 0;
  } else if (g.stage !== W.stage && core.on) core.stop();
  W.runTime = g.runTime;
  W.stage = g.stage;
  watchEvolutions(g, W);
  if (!liveFight(g)) {
    if (core.on) core.stop();
    g.runEvents.feverT = 0;
    return;
  }
  if (W.force && core.ready()) {
    W.force = false;
    tryStart(g, g.hero.index);
  }
  // The climax: any hero at the top of the style meter.
  if (core.ready()) for (const h of g.aliveHeroes) if (h.skill.style.rank >= feverTuning.rank) { tryStart(g, h.index); break; }
  if (core.on) hitStars(g, W);
  const lim = g.arena.halfSize - 3;
  const ended = core.step(dt, g.rng, () => {
    const a = g.aliveHeroes;
    return a.length ? a[Math.floor(g.rng.next() * a.length)].player : null;
  }, (v) => Math.max(-lim, Math.min(lim, v)));
  g.runEvents.feverT = core.t;
  if (ended) release(g, W);
}

/** Start FEVER (`starter` = hero index, -1 for the combo). False if it can't start now. */
function tryStart(g: Game, starter: number): boolean {
  const W = feverWorld(g);
  if (!liveFight(g) || !W.core.start(starter)) return false;
  g.runEvents.feverT = W.core.t;
  W.vacuumWas = g.pickups.vacuum;
  g.pickups.vacuum = true; // every gem on the field flies in (the vortex is drawn around the hero)
  const h = g.heroes[starter] && !g.heroes[starter].player.dead ? g.heroes[starter] : g.aliveHeroes[0];
  const p = h.player;
  g.vfx.banner('FEVER BREAK!', 'DOUBLE DAMAGE · SHOOT THE STARS', 1.6);
  if (g.heroes.length > 1 && starter >= 0) g.vfx.toast(`${h.name.toUpperCase()} HIT SS STYLE!`, 2);
  g.vfx.sound('evo:fever.start', NaN, NaN);
  g.vfx.ring(p.x, p.z, 1, 18, '#ffd23f', 0.6);
  g.vfx.ring(p.x, p.z, 0.5, 9, '#ffffff', 0.35);
  g.vfx.burst(p.x, 1.2, p.z, { count: 34, color: '#ffd23f', color2: '#ffffff', speed: [4, 10], size: [0.15, 0.32], life: [0.5, 1], up: 6, gravity: 8 });
  g.vfx.shake(p.x, p.z, 0.5);
  g.juice.freeze(0.1);
  return true;
}

/** Stars that a hero's shot, aim or body reaches burst into XP, score and sometimes a coin. */
function hitStars(g: Game, W: FeverWorld): void {
  const T = feverTuning;
  const core = W.core;
  const b = g.bullets;
  const heroes = g.aliveHeroes;
  for (let i = core.stars.length - 1; i >= 0; i--) {
    const s = core.stars[i];
    if (!starLanded(s.age)) continue;
    let by: Hero | null = null;
    for (const h of heroes) {
      const p = h.player;
      const dx = p.x - s.x;
      const dz = p.z - s.z;
      if (dx * dx + dz * dz < T.starTouch * T.starTouch || (h.ctx.firing && aimHits(p.x, p.z, p.aim.x, p.aim.z, s.x, s.z, T.aimReach, T.starRadius))) {
        by = h;
        break;
      }
    }
    if (!by) {
      for (let j = 0; j < b.count; j++) {
        if (b.team[j] !== Team.Player) continue;
        const dx = b.x[j] - s.x;
        const dz = b.z[j] - s.z;
        const r = T.starRadius + b.radius[j];
        if (dx * dx + dz * dz < r * r) {
          by = g.heroes[b.owner[j]] ?? g.hero;
          break;
        }
      }
    }
    if (by) popStar(g, W, i, by);
  }
}

function popStar(g: Game, W: FeverWorld, i: number, by: Hero): void {
  const s = W.core.pop(i);
  const rw = starReward(g.xpNext, g.stage);
  g.pickups.spawn(PickupType.Gem, s.x, s.z, rw.xp); // flies straight in (FEVER vacuums gems)
  if (g.rng.next() < feverTuning.starGold) g.pickups.spawn(PickupType.Bolt, s.x + 0.4, s.z, 1);
  g.score += rw.score;
  g.vfx.burst(s.x, 1.4, s.z, { count: 16, color: '#ffd23f', color2: '#ffffff', speed: [3, 7], size: [0.14, 0.3], life: [0.35, 0.7], up: 5, gravity: 10 });
  g.vfx.ring(s.x, s.z, 0.6, 4, '#ffe08a', 0.3);
  g.vfx.num(s.x, 2.4, s.z, `+${rw.score}`, 'score', by.index);
  g.vfx.sound(`evo:fever.pop${popNote(W.core.pops - 1)}`, s.x, s.z);
}

/** FEVER ran out: a release blast around every hero, enemy shots nearby cleared, the starter's meter spent. */
function release(g: Game, W: FeverWorld): void {
  const T = feverTuning;
  const pw = gpPower(g.director.hpMul);
  const b = g.bullets;
  for (const h of g.aliveHeroes) {
    const p = h.player;
    g.blast(p.x, p.z, T.releaseRadius, T.releaseDmg * pw, '#ffd23f', 'fever', ['explosive'], false, h);
    for (let i = 0; i < b.count; i++) {
      if (b.team[i] === Team.Enemy && (b.x[i] - p.x) ** 2 + (b.z[i] - p.z) ** 2 < T.releaseRadius * T.releaseRadius) b.kill(i--);
    }
    g.vfx.ring(p.x, p.z, 1, T.releaseRadius * 2, '#ffffff', 0.45);
    g.vfx.ring(p.x, p.z, 0.5, T.releaseRadius * 1.4, '#ffd23f', 0.6);
    g.vfx.burst(p.x, 1, p.z, { count: 26, color: '#ffd23f', color2: '#ff9ecb', speed: [5, 11], size: [0.15, 0.3], life: [0.4, 0.8], up: 4, gravity: 10 });
    g.vfx.shake(p.x, p.z, 0.6);
  }
  g.vfx.sound('evo:fever.release', NaN, NaN);
  const st = g.heroes[W.core.starter];
  if (st) st.skill.style.spendTo(T.spendTo);
  if (!W.vacuumWas) g.pickups.vacuum = false;
  g.runEvents.feverT = 0;
}

/** Test link `?test&fever`: FEVER starts as soon as the fight is live (src/dev/testLinks.ts). */
export function feverLink(g: Game): void {
  feverWorld(g).force = true;
}

// ---------------------------------------------------------------- chests (jackpot reveal)

/** Start a reveal on every machine (the sound is placed where it happens). */
function reveal(g: Game, x: number, z: number, tier: RevealTier, color: string, color2: string, hero: number): void {
  g.vfx.cine('fvchest', hero, x, z, `${tier}|${color}|${color2}`);
  g.vfx.sound(`evo:jackpot.${tier}`, x, z);
}

/**
 * Game.openChest (map chests): the usual opening (systems/statuses.ts), then the reveal in the
 * colour of what was found. The find is read by catching the hero's chestItem() roll.
 */
export function openChest(this: Game, i: number, h: Hero): void {
  const c = this.chests.list[i];
  const roll = h.chestItem;
  let found: ChestFind | null = null;
  h.chestItem = function (this: Hero): ChestFind {
    return (found = roll.call(this));
  };
  try {
    StatusesSys.openChest.call(this, i, h);
  } finally {
    delete (h as unknown as { chestItem?: unknown }).chestItem;
  }
  const f = found as ChestFind | null;
  if (!f || !c) return;
  const tier: RevealTier = f.rarity ?? 'common';
  reveal(this, c.x, c.z, tier, f.id === 'gold' ? '#ffcd75' : RARITY[tier].color, f.color, h.index);
}

/** An elite or boss chest picked up (Game.collect): elites rare, champions and owned boss chests legendary. */
export function chestPickupReveal(g: Game, h: Hero, value: number): void {
  const big = value === CHAMPION_CHEST || value >= OWNED_CHEST;
  const tier: RevealTier = big ? 'legendary' : 'rare';
  reveal(g, h.player.x, h.player.z, tier, RARITY[tier].color, '#ffffff', h.index);
}

/** A hero's evolution count went up (a pick or a fusion): the biggest reveal, over the hero. */
function watchEvolutions(g: Game, W: FeverWorld): void {
  for (const h of g.heroes) {
    const n = evoCount(h);
    const was = W.evo[h.index];
    W.evo[h.index] = n;
    if (was === undefined || was < 0 || n <= was || h.left || g.mode === 'title') continue;
    reveal(g, h.player.x, h.player.z, 'evo', '#ffd23f', '#ffffff', h.index);
  }
}

/** Game.onCine for this lane's kinds ('fv...'), on every machine. */
export function feverCine(g: Game, kind: string, hero: number, x: number, z: number, data: string): void {
  if (kind !== 'fvchest') return;
  const [tier, color, color2] = data.split('|');
  const W = feverWorld(g);
  W.reveals ??= new ChestReveals(g.scene);
  W.reveals.start(x, z, (REVEAL_TIERS as readonly string[]).includes(tier) ? (tier as RevealTier) : 'common', color || '#ffcd75', color2 || '#ffffff', hero);
}

// ---------------------------------------------------------------- online

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Team FEVER for clients (rides `gpw.fv`): [seconds left, starter, count, then id, x, z, age per star]. */
export function feverNet(g: Game): number[] {
  const c = feverWorld(g).core;
  const out = [r2(c.t), c.starter, c.count];
  if (c.on) for (const s of c.stars) out.push(s.id, r2(s.x), r2(s.z), r2(s.age));
  return out;
}

export function applyFeverNet(g: Game, a: unknown): void {
  if (!Array.isArray(a)) return;
  const c = feverWorld(g).core;
  c.t = Number(a[0]) || 0;
  c.starter = Number(a[1]);
  c.count = Number(a[2]) || 0;
  // Keep the local star objects (their age runs smoothly between snapshots).
  const old = c.stars.splice(0);
  for (let i = 3; i + 3 < a.length; i += 4) {
    const id = Number(a[i]);
    const age = Number(a[i + 3]);
    const prev = old.find((s) => s.id === id);
    const s: FeverStar = prev ?? { id, x: 0, z: 0, age };
    s.x = Number(a[i + 1]);
    s.z = Number(a[i + 2]);
    if (!prev || Math.abs(prev.age - age) > 0.25) s.age = age;
    c.stars.push(s);
  }
}

// ---------------------------------------------------------------- presentation (every machine)

/** Stars, confetti, vortex, chest reveals, the style meter and the music layer; from renderGameplay. */
export function renderFever(g: Game, rdt: number): void {
  const W = feverWorld(g);
  const c = W.core;
  const client = g.role === 'client';
  if (client && rdt > 0) {
    // Between snapshots: run the timer and the falling stars on locally.
    c.t = Math.max(0, c.t - rdt);
    for (const s of c.stars) s.age += rdt;
  }
  const on = c.t > 0 && g.mode !== 'title';
  if (on && c.count !== W.seen) {
    W.seen = c.count;
    W.since = 0;
    W.surge = 1;
  }
  if (!on && W.wasOn && c.count === W.seen) W.surge = Math.max(W.surge, 0.8); // the release
  W.wasOn = on;
  W.since += rdt;
  W.surge = Math.max(0, W.surge - rdt / feverLookTuning.surge);
  const target = on ? feverEnvelope(c.t) : 0;
  W.vis += (target - W.vis) * Math.min(1, rdt * (target > W.vis ? 10 : 3));
  if (W.vis < 0.002) W.vis = 0;
  feverHud.k = on ? c.t / feverTuning.duration : 0;
  music.setFever(on && g.isCombatMode);
  const cam = g.cam.camera;
  if (W.vis > 0 || c.stars.length || W.view) {
    W.view ??= new FeverView(g.scene);
    const p = g.hero.player;
    const calm = access.reduceFlash || reduceMotion() || settings.reduceScreenEffects;
    const f = W.frameData;
    f.vis = W.vis;
    f.vortex = on && W.since < feverTuning.vortex ? 1 - W.since / feverTuning.vortex : 0;
    f.stars = on ? c.stars : NO_STARS;
    f.heroX = p.x;
    f.heroZ = p.z;
    f.biome = currentBiome()?.id ?? 'meadow';
    f.calm = calm;
    W.view.render(rdt, f, cam.quaternion);
  }
  if (W.reveals) W.reveals.render(rdt, cam.quaternion, (W.heroAt ??= (i: number) => {
    const h = g.heroes[i];
    return h && !h.left ? h.player : null;
  }));
}
const NO_STARS: FeverStar[] = [];

/** The gold grade and sky (after the time of day is applied, before the look eases the grade). */
export function feverLook(g: Game, frameDt: number): void {
  const W = feverWorld(g);
  const k = W.vis;
  if (k <= 0 && W.surge <= 0) {
    W.base = null;
    return;
  }
  const L = feverLookTuning;
  const flashSafe = !access.reduceFlash;
  const amt = Math.min(1, k * L.grade * (flashSafe ? 1 : 0.5));
  const live = W.live;
  const F = FEVER_GRADE;
  // Iridescence: the lift drifts between rose and cyan; the surge pushes the highlights to gold.
  const shimmer = reduceMotion() ? 0 : 1;
  const t = g.runTime;
  const surge = flashSafe ? W.surge : 0;
  live.lift[0] = F.lift[0] + 0.02 * shimmer * Math.sin(t * 1.9);
  live.lift[1] = F.lift[1];
  live.lift[2] = F.lift[2] + 0.025 * shimmer * Math.sin(t * 1.9 + 2.2);
  for (let i = 0; i < 3; i++) {
    live.gamma[i] = F.gamma[i];
    live.gain[i] = F.gain[i] + surge * (i === 2 ? 0.08 : 0.22);
  }
  live.saturation = F.saturation + surge * 0.15;
  // The time of day set the target this frame; lean it toward FEVER.
  const base = postfx.target === W.out && W.base ? W.base : postfx.target;
  W.base = base;
  setGradeTarget(mixGrade(base, live, Math.min(1, amt + surge * 0.5), W.out));
  // Crisp flips: ease faster while FEVER comes in or goes out.
  if (W.surge > 0 || k < 0.98) easeGrade(frameDt * 2.5);
  const s = Math.min(1, amt + surge * 0.4);
  retroGlobals.uSunColor.value.lerp(SUN, L.sun * s);
  retroGlobals.uSkyColor.value.lerp(SKY, L.sky * s);
  retroGlobals.uFogColor.value.lerp(FOG, L.fog * s);
}

const scratch = new THREE.Vector3();

/** Edge speed lines (after the graphics lane wrote its dash lines: a dash keeps its own). */
export function feverPost(g: Game): void {
  const W = feverWorld(g);
  W.frame++;
  const sp = gfxPostUniforms.uSpeed.value;
  if (W.vis <= 0.05 || sp.x > 0 || access.reduceFlash || reduceMotion() || settings.reduceScreenEffects || renderQuality.glow === 0 || g.screens.current !== 'none') return;
  const L = feverLookTuning;
  // Rising streaks, re-rolled every few frames, kept clear of the middle of the screen.
  sp.set(L.lines * W.vis, 0, 1, (Math.floor(W.frame / 4) % 97) + 7);
  const v = scratch.set(g.playerPos.x, 1, g.playerPos.z).project(g.cam.camera);
  gfxPostUniforms.uSpeedCenter.value.set((v.x + 1) / 2, (v.y + 1) / 2, L.linesClear);
}

import * as THREE from 'three';
/**
 * The boss as a set piece (lane v3r6-boss; research idea 13, signature moment 3):
 *
 * - Sky drop. In the last seconds of the stage timer the host picks where the
 *   boss will land and a shadow grows there (with a danger rim the size of the
 *   landing hit). At 0:00 the boss spawns high above that spot, falls, and
 *   slams down: crater, shockwave, nearby cover and props burst, enemies are
 *   blown away and heroes under it take a hit (dash or i-frames dodge it).
 *   A ~0.6 s comic splash card plays on every machine (BOSS INTROS) and the
 *   boss acts almost at once: the old 2.2 s close-up and 1.5 s idle are gone
 *   for every boss that drops.
 * - Phase weather. A local "mood" 0..1 (shadow countdown, then boss phase)
 *   drives cloud speed, cover and sun shafts (src/render/sky.ts `skyMood`),
 *   grass and mote wind (Ambience.storm) and a lightning flash at each phase
 *   break (phase 3 keeps flashing now and then). Everything derives from
 *   synced state, so clients need no extra messages.
 * - Kill-cam. The boss's death explosions (Game.bossBoom) are taken over: the
 *   host's world drops to 0.15x, six blasts climb the boss's body, the last
 *   one peaks in one comic impact frame, then time eases back. About 1.1 s
 *   real time, skippable on the host; REDUCE FLASHING drops the flashes and
 *   the impact frame, reduced motion uses a milder 0.35x and fewer shakes.
 *
 * Host state lives in a WeakMap per game; clients get `sd` (drop) and `kc`
 * (kill-cam clock) inside the boss snapshot field (systems/bossFight.ts).
 */
import type { Game } from './game';
import type { Enemy } from './enemies';
import type { EnemyDef } from '../data/enemies';
import { bossForStage } from '../data/enemies';
import { textures } from '../render/textures';
import { skyMood } from '../render/sky';
import { grassTuning } from '../render/terrainGrass';
import { gfxPostUniforms } from '../render/graphicsPost';
import { SCAR_COLORS } from './scars';
import { smashCover } from './coverBreak';
import { localize } from '../i18n';
import { access, settings } from './settings';
import { reduceMotion } from '../ui/hud';
import { BossSplash, splashTuning } from '../ui/bossSplash';

export const skyDropTuning = {
  /** Seconds of growing shadow before the stage timer runs out. */
  lead: 3,
  /** A boss that arrives without the timer (Boss Rush, test links) still shows its shadow this long. */
  shortLead: 0.9,
  /** Landing spot distance from a hero (m): close enough to see the drop on screen at 720p. */
  near: 9,
  far: 12,
  /** Seconds of the fall itself (the boss is up out of view before it). */
  fall: 0.35,
  /** Metres the boss falls from. */
  height: 22,
  /** Heroes within this many boss radii take the landing hit. */
  hitRadius: 1.3,
  /** Enemies, cover and props within this many boss radii are blown away / broken. */
  pushRadius: 3,
  /** Landing hit before the stage's damage multiplier (one strike, capped like any other hit). */
  damage: 16,
  /** Enemy knockback speed at the centre (falls off to 0 at the push radius). */
  push: 18,
  /** Seconds the boss stays put after landing: core bosses, other bosses. */
  landIdle: 0.45,
  otherIdle: 0.8,
};

export const killCamTuning = {
  /** World speed during the cascade (reduced motion: calmScale). */
  scale: 0.15,
  calmScale: 0.35,
  /** Blasts climbing the body, the first at `first`, then every `every` seconds (real time). */
  pops: 6,
  first: 0.06,
  every: 0.11,
  /** The peak (big blast + impact frame), then time eases back to full speed. */
  peak: 0.78,
  release: 0.3,
  /** Presses before this are ignored (the killing click may still be held). */
  minSkip: 0.25,
};

export const moodTuning = {
  /** Mood by boss phase (index = phase), and the shadow countdown's peak. */
  phase: [0, 0.35, 0.65, 1],
  drop: 0.7,
  /** Ease rate (1/s) toward the target. */
  rate: 1.1,
  /** Phase 3: a distant lightning flash every this many seconds (min, max). */
  bolt: [5, 9] as [number, number],
  /** Knob reach at mood 1. */
  wind: 3,
  cloud: 0.7,
  cut: -0.1,
  shafts: 1.2,
  grass: 1.8,
};

/** Which bosses drop from the sky: every stage boss except the Titan (it rises) and the Architect (its own arena). */
export function skyDrops(def: EnemyDef): boolean {
  return !!def.boss && !def.miniboss && !def.hidden && def.behavior !== 'titan' && def.id !== 'architect';
}

/** Height above the ground `t` seconds before touchdown: up out of view, then an accelerating fall. */
export function dropHeight(t: number, fall = skyDropTuning.fall, height = skyDropTuning.height): number {
  if (t <= 0) return 0;
  if (t >= fall) return height;
  const k = (fall - t) / fall;
  return height * (1 - k * k);
}

/** Shadow size 0..1 while `left` of `total` seconds remain before touchdown. */
export function shadowGrowth(left: number, total: number): number {
  if (total <= 0) return 1;
  const k = Math.max(0, Math.min(1, 1 - left / total));
  return 0.3 + 0.7 * k * Math.sqrt(k);
}

/** World speed `t` real seconds into the kill-cam. */
export function killCamScale(t: number, slow = killCamTuning.scale): number {
  const T = killCamTuning;
  if (t < 0 || t >= T.peak + T.release) return 1;
  if (t <= T.peak) return slow;
  const k = (t - T.peak) / T.release;
  return slow + (1 - slow) * k * k;
}

/** Mood target from the synced picture: a growing shadow, else the boss phase. */
export function moodTarget(dropLeft: number, dropTotal: number, bossPhase: number): number {
  const ph = moodTuning.phase[Math.max(0, Math.min(3, bossPhase))] ?? 0;
  if (dropLeft > 0 && dropTotal > 0) return Math.max(ph, moodTuning.drop * Math.min(1, 1 - dropLeft / dropTotal + 0.15));
  return ph;
}

interface Drop {
  x: number;
  z: number;
  /** Seconds until touchdown (negative after it). */
  t: number;
  total: number;
  /** Danger rim radius (the landing hit). */
  r: number;
  uid: number;
  /** Clients: the splash already played. */
  shown: boolean;
}

interface KillCam {
  x: number;
  z: number;
  r: number;
  color: string;
  t: number;
  pops: number;
  peaked: boolean;
}

interface State {
  drop: Drop | null;
  kc: KillCam | null;
  /** Client mirror of the host's kill-cam clock (-1 = none). */
  kcT: number;
  /** The impact frame is due on this machine. */
  impact: number;
  /** Local presentation. */
  mood: number;
  phase: number;
  bolt: number;
  seed: number;
  splash: BossSplash | null;
  view: DropView | null;
}

const states = new WeakMap<Game, State>();

function state(g: Game): State {
  let s = states.get(g);
  if (!s) {
    s = { drop: null, kc: null, kcT: -1, impact: 0, mood: 0, phase: 0, bolt: 6, seed: 0x9e37, splash: null, view: null };
    states.set(g, s);
  }
  return s;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

// ------------------------------------------------------------------ host

/** Host step (from updateBossFight): pick the landing spot as the timer runs out, run the fall and the touchdown. */
export function skyDropStep(g: Game, dt: number, select?: (this: Game, def: EnemyDef) => EnemyDef): void {
  if (!g.authority) return;
  const s = state(g);
  const d = g.director;
  const T = skyDropTuning;
  if (g.mode !== 'fight') {
    s.drop = null;
    return;
  }
  const timed = g.runMode === 'standard' || g.runMode === 'endless' || g.runMode === 'daily' || g.runMode === 'weekly';
  if (!s.drop && timed && !g.pvp && !d.bossSpawned && !d.hold && d.duration > 0) {
    const left = d.duration - d.time;
    if (left > 0 && left <= T.lead) {
      const base = bossForStage(g.stage);
      const def = select ? select.call(g, base) : base;
      if (!skyDrops(def)) return; // a scheduled Titan rises without a landing strike
      const pos = g.ringPoint(T.near, T.far, def.radius + 0.5);
      if (pos) {
        s.drop = { x: pos.x, z: pos.z, t: left + T.fall, total: left + T.fall, r: def.radius * T.hitRadius, uid: 0, shown: false };
        landingStrike(g, s.drop, def.name);
        g.vfx.sound('bossWindup', pos.x, pos.z, 0.7);
        g.vfx.shake(pos.x, pos.z, 0.25);
      }
    }
  }
  const drop = s.drop;
  if (!drop) return;
  const before = drop.t;
  drop.t -= dt;
  const e = drop.uid ? g.boss : null;
  if (drop.uid && (!e || !e.active || e.uid !== drop.uid)) {
    s.drop = null;
    return;
  }
  if (e) {
    if (drop.t > 0) {
      e.hopY = dropHeight(drop.t);
      e.vx = e.vz = 0;
    } else if (before > 0) {
      e.hopY = 0;
      touchdown(g, e);
    }
  }
  if (!drop.uid && drop.t < -0.5) s.drop = null; // the boss never came (the run moved on)
  else if (drop.t < -1) s.drop = null;
}

/**
 * Host, from startBossIntro: the boss just spawned. Put it over its shadow (or
 * give it a short one) and return how long it should idle (fall + landing), or
 * -1 if this boss doesn't drop.
 */
export function beginSkyDrop(g: Game, e: Enemy): number {
  const s = state(g);
  const T = skyDropTuning;
  if (!skyDrops(e.def)) {
    s.drop = null;
    return -1;
  }
  let drop = s.drop;
  if (drop && !drop.uid && g.bossApi.open(drop.x, drop.z, e.radius)) {
    e.x = e.px = drop.x;
    e.z = e.pz = drop.z;
    drop.t = Math.max(T.fall, drop.t);
  } else {
    drop = s.drop = { x: e.x, z: e.z, t: T.shortLead + T.fall, total: T.shortLead + T.fall, r: e.radius * T.hitRadius, uid: 0, shown: false };
    landingStrike(g, drop, e.def.name);
    g.vfx.sound('bossWindup', e.x, e.z, 0.7);
  }
  drop.uid = e.uid;
  return drop.t + (isCore(e.def) ? T.landIdle : T.otherIdle);
}

/** The landing hit is an ordinary telegraphed ground strike: the standard red zone on every
 * machine, the usual hit rules (i-frames, the hit cap), and bots read it like any other. */
function landingStrike(g: Game, d: Drop, name: string): void {
  g.strikes.push({ x: d.x, z: d.z, r: d.r, t: d.t, dmg: skyDropTuning.damage * g.director.dmgMul, cause: localize(name) });
  g.vfx.zone(d.x, d.z, d.r, d.t);
}

function isCore(def: EnemyDef): boolean {
  return def.id === 'king' || def.id === 'rex' || def.id === 'queen' || def.id === 'omega';
}

/** The slam: crater, shockwave, broken cover and a blown-away crowd (the hit itself is the landing strike). */
function touchdown(g: Game, e: Enemy): void {
  const T = skyDropTuning;
  const x = e.x, z = e.z, R = e.radius;
  const push = R * T.pushRadius;
  const calm = reduceMotion();
  g.vfx.sound('bomb', x, z, 0.8);
  g.vfx.sound('explode', x, z, 0.6);
  g.vfx.shake(x, z, calm ? 0.5 : 1.2);
  if (!access.reduceFlash) g.vfx.flash(0.22);
  g.vfx.ring(x, z, R, push * 1.6, '#ffcd75', 0.45);
  g.vfx.ring(x, z, R * 0.8, push, e.def.bodyColor, 0.35);
  g.vfx.star(x, 1, z, R * 2.4, '#ffffff', 0.14);
  g.vfx.burst(x, 0.4, z, { count: 34, color: '#94b0c2', color2: e.def.bodyColor, speed: [5, 13], size: [0.2, 0.45], life: [0.4, 0.9], up: 9, gravity: 18, debris: 14, smoke: 8 });
  g.vfx.scar(x, z, R * 1.5, SCAR_COLORS.crater, 40);
  // Cover and toys around the impact burst.
  smashCover(g, x, z, push * 0.6);
  for (const p of g.toys.props) {
    if (!p.alive) continue;
    const b = p.def.box;
    const cx = Math.max(b.minX, Math.min(x, b.maxX)), cz = Math.max(b.minZ, Math.min(z, b.maxZ));
    const dx = cx - x, dz = cz - z, dd = Math.hypot(dx, dz);
    if (dd < push) g.damageProp(p, 1e6, g.hero.index, dd > 0.01 ? dx / dd : 1, dd > 0.01 ? dz / dd : 0);
  }
  g.barrels.igniteNear(x, z, push * 0.6, 0);
  // The crowd is thrown clear (no damage: the landing is a stage, not a nuke).
  for (const o of g.enemies.list) {
    if (!o.active || o === e || o.def.boss || o.def.hidden) continue;
    const dx = o.x - x, dz = o.z - z, dd = Math.hypot(dx, dz);
    if (dd >= push || dd < 0.01) continue;
    const k = T.push * (1 - dd / push);
    o.kx += (dx / dd) * k;
    o.kz += (dz / dd) * k;
  }
  e.squash(14);
}

/** Host step, before the old death explosions run: take them over as the slow-motion kill-cam. True while it plays. */
export function killCamStep(g: Game, dt: number): boolean {
  if (!g.authority) return false;
  const s = state(g);
  const T = killCamTuning;
  if (s.kc && (g.mode === 'title' || g.mode === 'transition')) resetSkyDrop(g);
  if (!s.kc && g.slowMoScale !== 0.35) g.slowMoScale = 0.35; // an interrupted kill-cam leaves no slow world behind
  const b = g.bossBoom;
  if (b && b.n === 7 && b.t === 0 && !s.kc) {
    g.bossBoom = null;
    s.kc = { x: b.x, z: b.z, r: b.r / 2.2, color: b.color, t: 0, pops: 0, peaked: false };
  }
  const kc = s.kc;
  if (!kc) return false;
  kc.t += dt;
  const calm = reduceMotion();
  // Skip (host): a fresh press after the killing click.
  // Use the game input edges recorded by the replay tape, never raw DOM events.
  const input = g.input;
  if (kc.t > T.minSkip && (input.keyPressed('Space') || input.keyPressed('Enter') ||
      input.mousePressed() || input.mousePressed(2) || padSkip(g))) {
    s.impact = 0;
    kc.t = T.peak + T.release;
    kc.peaked = true;
  }
  while (!kc.peaked && kc.pops < T.pops && kc.t >= T.first + kc.pops * T.every) pop(g, kc, calm);
  if (!kc.peaked && kc.t >= T.peak) peak(g, kc, calm);
  const end = T.peak + T.release;
  if (kc.t >= end) {
    s.kc = null;
    g.cam.syncKillCam(1);
    g.slowMoT = 0;
    g.slowMoScale = 0.35;
    return false;
  }
  const slow = settings.slowMo === false ? 1 : calm ? T.calmScale : T.scale;
  g.slowMoScale = killCamScale(kc.t, slow);
  g.slowMoT = end - kc.t;
  return true;
}
function padSkip(g: Game): boolean {
  for (let i = 0; i < 17; ++i) if (g.input.padButtonPressed(i)) return true;
  return false;
}

/** One blast on the boss's body, each higher than the last. */
function pop(g: Game, kc: KillCam, calm: boolean): void {
  const T = killCamTuning;
  const i = kc.pops++;
  const k = i / Math.max(1, T.pops - 1);
  const a = i * 2.39996; // golden angle: spread round the body without the RNG
  const d = kc.r * (0.75 - 0.35 * k);
  const x = kc.x + Math.cos(a) * d, z = kc.z + Math.sin(a) * d;
  const y = 0.4 + k * kc.r * 2.1;
  g.vfx.burst(x, y, z, { count: 12, color: kc.color, color2: '#ffcd75', speed: [3, 8], size: [0.2, 0.4], life: [0.3, 0.6], up: 5, gravity: 10, smoke: 3, sparks: 4 });
  g.vfx.star(x, y + 0.2, z, 1.6 + k * 1.4, '#ffffff', 0.12);
  g.vfx.sound('explode', x, z, 0.85 + k * 0.4);
  if (!calm || i % 2) g.vfx.shake(x, z, 0.2 + k * 0.2);
}

/** The top of the cascade: the big blast and the impact frame. */
function peak(g: Game, kc: KillCam, calm: boolean): void {
  kc.peaked = true;
  const x = kc.x, z = kc.z, r = kc.r * 2.2;
  g.vfx.sound('bossFinisher', x, z);
  g.vfx.ring(x, z, 1, r * 5, '#ffffff', 0.45);
  g.vfx.ring(x, z, 1, r * 3.5, kc.color, 0.4);
  g.vfx.burst(x, 1.2 + kc.r, z, { count: 50, color: kc.color, color2: '#ffffff', speed: [6, 14], size: [0.25, 0.5], life: [0.5, 1], up: 8, gravity: 12, smoke: 12, debris: 14, scorch: 0 });
  g.vfx.scar(x, z, r * 1.4, SCAR_COLORS.crater, 30);
  g.vfx.sound('bomb', x, z);
  g.vfx.shake(x, z, calm ? 0.5 : 1);
  if (!access.reduceFlash) g.vfx.flash(0.6);
  state(g).impact = 1;
}

// ------------------------------------------------------------------ net

export type SkyDropNet = { sd?: [x: number, z: number, t: number, total: number, r: number, uid: number]; kc?: [elapsed: number, scale: number] };

export function skyDropNet(g: Game): SkyDropNet {
  const s = state(g);
  const d = s.drop;
  return {
    sd: d ? [r2(d.x), r2(d.z), r2(d.t), r2(d.total), r2(d.r), d.uid] : undefined,
    kc: s.kc ? [s.kc.t, g.slowMoScale] : undefined,
  };
}

/** Client: mirror the host clock. A snapshot may jump across the peak, or skip straight to the end. */
export function applySkyDropNet(g: Game, n: SkyDropNet | undefined): void {
  const s = state(g);
  const sd = n?.sd;
  if (Array.isArray(sd) && sd.length === 6 && sd.every(Number.isFinite)) {
    const shown = s.drop?.uid === sd[5] && s.drop.shown;
    s.drop = { x: sd[0], z: sd[1], t: sd[2], total: sd[3], r: sd[4], uid: sd[5], shown };
  } else s.drop = null;
  const kc = n?.kc;
  if (Array.isArray(kc) && kc.length === 2 && kc.every(Number.isFinite) &&
      kc[0] >= 0 && kc[0] < killCamTuning.peak + killCamTuning.release && kc[1] > 0 && kc[1] <= 1) {
    if (s.kcT < killCamTuning.peak && kc[0] >= killCamTuning.peak) s.impact = 1;
    s.kcT = kc[0];
    g.slowMoScale = kc[1];
    g.slowMoT = killCamTuning.peak + killCamTuning.release - s.kcT;
  } else if (s.kcT >= 0) {
    s.kcT = -1;
    s.impact = 0;
    g.slowMoT = 0;
    g.slowMoScale = 0.35;
    g.cam.syncKillCam(1);
  }
}

/** Scale local prediction and effects only during the host's cascade. */
export function clientKillScale(g: Game): number {
  return (states.get(g)?.kcT ?? -1) >= 0 ? g.slowMoScale : 1;
}

// ------------------------------------------------------------------ every machine: presentation

/** The growing landing shadow (the red strike zone marks the hit). */
class DropView {
  readonly shadow: THREE.Mesh;
  constructor(scene: THREE.Scene) {
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: textures.blob(), transparent: true, depthWrite: false, color: '#000000' }));
    this.shadow.renderOrder = 2;
    this.shadow.visible = false;
    scene.add(this.shadow);
  }
  draw(d: Drop | null): void {
    const on = !!d && d.t > 0;
    this.shadow.visible = on;
    if (!on) return;
    const grow = shadowGrowth(d.t, d.total);
    this.shadow.position.set(d.x, 0.04, d.z);
    this.shadow.scale.setScalar(Math.max(0.5, d.r * 1.5) * grow);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.6 * grow;
  }
}

const grassBase = grassTuning.wind;

/**
 * Client, every frame before the enemies draw: the boss's height comes from
 * the drop clock (the enemy record can't carry a 22 m fall).
 */
export function preRenderSkyDrop(g: Game, frameDt: number, paused: boolean): void {
  const s = state(g);
  const t = s.kc?.t ?? s.kcT;
  if (t >= 0) g.cam.syncKillCam(reduceMotion() ? 1 : t / (killCamTuning.peak + killCamTuning.release));
  if (g.role !== 'client') return;
  const d = s.drop;
  if (!d || d.t <= 0) return;
  if (!paused) d.t -= frameDt;
  if (!d.uid) return;
  const e = g.netEnemies.get(d.uid);
  if (e?.active) e.hopY = dropHeight(d.t);
}

/** Every machine, every frame (from renderBossFight): shadow, splash card, mood knobs, impact frame cue. */
export function renderSkyDrop(g: Game, frameDt: number, paused: boolean, boss: Enemy | null | undefined): void {
  const s = state(g);
  s.view ??= new DropView(g.scene);
  const dt = paused ? 0 : frameDt;
  const d = s.drop;
  const live = g.mode === 'fight' || g.mode === 'cleared';
  s.view.draw(live ? d : null);
  // The splash card at touchdown.
  if (d && d.uid && d.t <= 0 && !d.shown) {
    d.shown = true;
    const def = boss?.uid === d.uid ? boss.def : g.role === 'client' ? g.netEnemies.get(d.uid)?.def : g.boss?.def;
    if (def && settings.bossIntros !== false && settings.cinematics !== 'off' && d.t > -0.4) {
      if (!s.splash) {
        const root = document.getElementById('ingame')?.parentElement;
        if (root) s.splash = new BossSplash(root);
      }
      s.splash?.show(def.name, def.title ?? '', def.bodyColor, reduceMotion());
    }
    if (d.t > -0.4) g.ambience.stormFlash();
  }
  if (s.splash?.active && (!live || (s.splash.t >= splashTuning.minSkip && padSkip(g)))) s.splash.hide();
  s.splash?.update(dt);

  // Mood: the shadow countdown, then the boss phase; phase breaks flash the sky.
  const phase = live && boss?.active && boss.def.boss && boss.hp > 0 ? Math.min(3, boss.phase) : 0;
  if (phase > s.phase && s.phase > 0) g.ambience.stormFlash();
  s.phase = phase;
  const target = live ? moodTarget(d && !d.uid ? d.t : d && d.t > 0 ? d.t : 0, d?.total ?? 0, phase) : 0;
  s.mood += (target - s.mood) * (1 - Math.exp(-dt * moodTuning.rate));
  if (Math.abs(s.mood - target) < 0.001) s.mood = target;
  if (phase >= 3 && dt > 0 && (s.bolt -= dt) <= 0) {
    s.seed = (Math.imul(s.seed, 1103515245) + 12345) >>> 0;
    const [a, b] = moodTuning.bolt;
    s.bolt = a + ((s.seed >>> 8) / 16777216) * (b - a);
    g.ambience.stormFlash();
  }
  applyMood(g, reduceMotion() ? 0 : s.mood);
}

function applyMood(g: Game, m: number): void {
  const M = moodTuning;
  skyMood.wind = 1 + M.wind * m;
  skyMood.cloud = 1 + M.cloud * m;
  skyMood.cut = M.cut * m;
  skyMood.shafts = 1 + M.shafts * m;
  g.ambience.storm = m;
  grassTuning.wind = grassBase * (1 + M.grass * m);
}

/** Every machine, after the graphics pass sets its uniforms: one comic impact frame at the kill-cam's peak. */
export function lateSkyDropFx(g: Game): void {
  const s = states.get(g);
  if (!s || s.impact <= 0) return;
  s.impact = 0;
  if (reduceMotion()) return;
  gfxPostUniforms.uImpact.value.set(1, 0, 0.42);
}

/** The current mood 0..1 (tests and tools). */
export function skyMoodOf(g: Game): number {
  return states.get(g)?.mood ?? 0;
}

/** Tests and tools: the host's drop state. */
export function skyDropOf(g: Game): Readonly<Drop> | null {
  return states.get(g)?.drop ?? null;
}

/** Tests and tools: the host's kill-cam clock (-1 = none). */
export function killCamOf(g: Game): number {
  return states.get(g)?.kc?.t ?? -1;
}

/** A new run or stage: forget any drop, kill-cam and mood. */
export function resetSkyDrop(g: Game): void {
  const s = states.get(g);
  if (!s) return;
  g.slowMoScale = 0.35;
  g.slowMoT = 0;
  s.view?.draw(null);
  s.drop = null;
  s.kc = null;
  s.kcT = -1;
  s.impact = 0;
  s.mood = 0;
  s.phase = 0;
  s.splash?.hide();
  applyMood(g, 0);
}

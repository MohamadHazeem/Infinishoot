import { trialParryShot } from './trials';
/**
 * Skill layer: perfect dashes, parries, the style meter, hero ultimates and
 * per-weapon feel (src/game/style.ts, src/game/ultimates.ts, WEAPON_FEEL in
 * src/data/weapons.ts). These are Game methods (`this` is the Game),
 * installed on the class as fields, e.g. `updateSkill = SkillSys.updateSkill;`.
 *
 * Everything gameplay runs on the host in update(): clients send their
 * parry/ultimate presses (`parry` / `ult` messages) and the host simulates
 * them like its own. Snapshots carry each hero's style, ultimate charge and
 * buff (`sk`) plus a short list of skill events (perfect dash, parry,
 * ultimate, rank up) that every machine turns into sounds and, for its own
 * hero, local feedback (dash refund, flash, banner, announcer).
 */
import { hostileBullet } from './followups';
import { dropTuning } from '../game';
import { lootMul } from '../eightp';
import { PickupType } from '../pickups';
import { combatJuiceTuning } from '../../data/juice';
import { ImpactBudget, juiceTuning } from '../juice';
import { playerTuning } from '../player';
import { handsTuning, hoverClears } from '../skillHands';
import { save } from '../save';
import { TIPS } from '../tips';
import { t } from '../../i18n';
import { promptText } from '../../ui/prompts';
import type { Game } from '../game';
import { dashKeyPressed } from '../heroMechs';
import { parryWhiff, parryWindowMul } from './heroMechs';
import type { Hero } from '../hero';
import type { Enemy } from '../enemies';
import { BULLET_Y, Team } from '../bullets';
import { brokenPlates, installPlateHistory, mirrorBreaks } from '../armour';
import { timeState } from './time';
import { rankHit } from '../weapons/rankHits';
import { type DamageOpts } from '../weapons';
import { settings } from '../settings';
import { onBeat } from '../modes/rhythm';
import { music } from '../../audio/music';
import { sfx } from '../../audio/sfx';
import { PAD_PARRY, PAD_ULT } from '../../core/keybinds';
import { feelOf, WEAPONS } from '../../data/weapons';
import { bulletThreat, rankName, skillTuning, styleTuning, type StyleNote } from '../style';
import { endUlt, startUlt, ultHitGain, ultKillGain, ultOf, ultTuning, updateUlt } from '../ultimates';
import { preloadSkillAudio, skillSound } from '../skillAudio';
import { SkillHud } from '../../ui/styleMeter';
import { bossLike } from '../bossRules';
import { bulletWasInReach, clientHeartbeat, clientRtt, heroParryLag, markParryPredicted, onlineStop, parryPredicted, refundRewoundHits, remoteParry } from '../netFeel';
import { heroes4Tuning } from '../heroes4';

// Update the existing live tuning object so the debug panel and the mortal pilot
// share the host’s threat horizon. Durations are fixed simulation seconds.
Object.assign(skillTuning, {
  perfectLead: 0.10, perfectScan: 0.10, perfectSlowMo: 0.4,
  parryWindowRemote: 9 / 60, reflectDmg: 3,
});

/** Skill events: [seq, kind, hero index, x, z, extra]. pd = perfect dash, pa = parry, ul = ultimate, rk = rank up (extra = rank), hs = online hit-stop (extra = seconds), sw = parry swing (every attempt). */
type SkillEvent = [number, 'pd' | 'pa' | 'ul' | 'rk' | 'hs' | 'sw', number, number, number, number];

interface SkillWorld {
  seq: number;
  /** Recent events with the time they happened (host keeps ~1 s for snapshots). */
  events: { ev: SkillEvent; at: number }[];
  perfectSlowEnd: number;
  hud: SkillHud | null;
  dashCells?: HTMLElement | null;
  refill?: number;
  preloaded: boolean;
  /** Last rank each hero announced (index -> rank). */
  ranks: number[];
  heroStop: ImpactBudget[];
  broken: number[];
  mirroredBreaks: Enemy[];
  plateStep: number;
}

const worlds = new WeakMap<Game, SkillWorld>();
function world(g: Game): SkillWorld {
  let w = worlds.get(g);
  if (!w) {
    w = { seq: 0, events: [], perfectSlowEnd: 0, hud: null, preloaded: false, ranks: [], heroStop: [], broken: [], mirroredBreaks: [], plateStep: -1 };
    worlds.set(g, w);
  }
  return w;
}

const now = () => performance.now() / 1000;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Kills with the clicks (left/right weapons) can land on the beat. */
function isClick(source: string): boolean {
  return !!WEAPONS[source]?.slot || source === 'charge';
}

// Enemy and bullet slots are reused independently. Both generation IDs must
// match before a returned shot can stun or aim at its original shooter.
interface ShotOwners {
  shotIds: Uint32Array;
  enemyIds: Uint32Array;
  enemies: (Enemy | undefined)[];
}
const shotOwners = new WeakMap<Game, ShotOwners>();
function shooterOf(g: Game, slot: number): Enemy | undefined {
  const owners = shotOwners.get(g);
  if (!owners) return;
  const id = g.bullets.uid[slot], key = id % owners.shotIds.length;
  const e = owners.enemies[key];
  if (owners.shotIds[key] === id && e?.alive && e.uid === owners.enemyIds[key]) return e;
}

// The net rewind discards the original bullet after impact. Preserve its base
// damage and shooter until the latency window closes (normal hit i-frames exceed it).
const lastImpact = new WeakMap<Hero, { at: number; raw: number; enemy?: Enemy; enemyId?: number }>();

export function installHands(g: Game): void {
  installPlateHistory(timeState(g).tl);
  const owners: ShotOwners = { shotIds: new Uint32Array(8192), enemyIds: new Uint32Array(8192), enemies: [] };
  shotOwners.set(g, owners);
  const mark = (slot: number, e: Enemy) => {
    for (let i = slot; i < g.bullets.count; i++) {
      if (g.bullets.team[i] !== Team.Enemy) continue;
      const id = g.bullets.uid[i], key = id % owners.shotIds.length;
      owners.shotIds[key] = id;
      owners.enemyIds[key] = e.uid;
      owners.enemies[key] = e;
    }
  };
  // The client extrapolates bullets between snapshots. Scale that motion with
  // its locally predicted hero, while the network, rhythm and UI clocks stay live.
  const integrate = g.bullets.integrate.bind(g.bullets);
  g.bullets.integrate = dt => integrate(g.role === 'client' && g.player.predictionSlowT > 0 ? dt * 0.35 : dt);
  const fire = g.enemyCtx.fireBullet;
  g.enemyCtx.fireBullet = (e, dx, dz, speed, damage) => {
    const slot = g.bullets.count;
    fire(e, dx, dz, speed, damage);
    mark(slot, e);
  };
  const family = g.enemyCtx.family;
  if (family) {
    const copiedWeapon = family.fire;
    family.fire = e => {
      const slot = g.bullets.count;
      copiedWeapon(e);
      mark(slot, e);
    };
  }
  const shot = g.bossApi.shot;
  g.bossApi.shot = (e, dx, dz, speed, damage, color, life, radius) => {
    const slot = g.bullets.count;
    shot(e, dx, dz, speed, damage, color, life, radius);
    mark(slot, e);
  };
  const hurt = g.hurtHero.bind(g);
  g.hurtHero = (h, raw, x, z, src, cause) => {
    if (h.player.hoverT > 0 && !src && hoverClears(cause)) return;
    const hp = h.player.hp;
    hurt(h, raw, x, z, src, cause);
    if (h.remote && cause === 'Enemy fire' && h.player.hp < hp) {
      const b = g.bullets;
      let enemy: Enemy | undefined;
      for (let i = 0; i < b.count; i++) {
        if (b.team[i] === Team.Enemy && b.px[i] === x && b.pz[i] === z && b.damage[i] === raw) {
          enemy = shooterOf(g, i);
          break;
        }
      }
      lastImpact.set(h, { at: g.runTime, raw, enemy, enemyId: enemy?.uid });
    }
  };
  const message = g.onHostMessage.bind(g);
  g.onHostMessage = (from, m) => {
    if (m.t === 'dash') {
      const h = g.heroByPeer(from);
      if (!h) return;
      const p = h.player;
      p.dashSerial++;
      if (h.left || !g.isCombatMode || p.remoteDashT > 0.04 || !p.spendDash()) return;
      p.remoteDashT = playerTuning.dashTime;
    }
    message(from, m);
  };
}

// Use the normal onboarding panel: the queue handles menu interruptions,
// stage titles, tip duration, settings and persistence after display.
TIPS.perfectdash.text = () => t('hands.movement', { dash: promptText('dash'), move: promptText('move') });
TIPS.parry.text = () => t('hands.parry', { parry: promptText('parry'), hp: handsTuning.parryHeal });
TIPS.style.text = () => t('hands.style');

function teachMovement(g: Game): void {
  if (settings.tips === false) return;
  // Existing saves may have seen the pre-stamina version of this tutorial.
  if (!save.tips.includes('hands-movement')) {
    const previous = save.tips.indexOf('perfectdash');
    if (previous >= 0) save.tips.splice(previous, 1);
    save.tips.push('hands-movement');
  }
  g.onboarding.want('perfectdash');
}

// ---------------------------------------------------------------- input

/** Local hero (solo/host): parry and ultimate presses. */
export function skillInput(this: Game, h: Hero, control: boolean): void {
  if (!control) return;
  const input = this.input;
  // The Duelist has no dash: its dash key parries (src/game/heroMechs.ts).
  if (input.actionPressed('parry') || PAD_PARRY.some((b) => input.padButtonPressed(b)) || (h.player.noDash && dashKeyPressed(input))) this.tryParry(h);
  if (input.actionPressed('ult') || PAD_ULT.some((b) => input.padButtonPressed(b))) this.tryUlt(h);
}

/** Client: send presses to the host (it simulates them) and show the swing right away. */
export function skillClientInput(this: Game, control: boolean): void {
  const h = this.hero;
  const sk = h.skill;
  sk.parryCd = Math.max(0, sk.parryCd - (h.player.predictionSlowT > 0 ? 0.35 : 1) / 60);
  clientHeartbeat(this);
  if (control && h.player.hoverT > 0 && dashKeyPressed(this.input)) teachMovement(this);
  if (!control || !this.client) return;
  const input = this.input;
  if ((input.actionPressed('parry') || PAD_PARRY.some((b) => input.padButtonPressed(b)) || (h.player.noDash && dashKeyPressed(input))) && sk.parryCd <= 0) {
    sk.parryCd = parryWhiff(h, skillTuning.parryCooldown);
    // The round trip lets the host rewind the judgement (src/game/netFeel.ts).
    this.client.send({ t: 'parry', rtt: clientRtt(this) });
    parrySwing(this, h);
    predictParry(this, h);
  }
  if ((input.actionPressed('ult') || PAD_ULT.some((b) => input.padButtonPressed(b))) && sk.ult >= 1 && sk.ultT <= 0) this.client.send({ t: 'ult' });
}

/** Host: a client's parry or ultimate press. */
export function skillMessage(this: Game, h: Hero, t: string): void {
  if (!this.isCombatMode || h.player.dead) return;
  if (t === 'parry') this.tryParry(h);
  else if (t === 'ult') this.tryUlt(h);
}

// ---------------------------------------------------------------- perfect dash

/** A dash just started (any hero, host): check for a last-moment dodge. */
export function skillDash(this: Game, h: Hero): void {
  const sk = h.skill;
  if (h === this.hero) teachMovement(this);
  sk.dashPerfect = false;
  sk.dashScanT = skillTuning.perfectScan;
  if (threatened(this, h, true)) this.perfectDash(h);
}

/**
 * Is something about to hit (or passing through) hero h? `lead` = look ahead
 * (dash start: would it have hit within perfectLead s?); otherwise only what
 * overlaps right now (grazing through it mid-dash).
 */
function threatened(g: Game, h: Hero, lead: boolean): boolean {
  const p = h.player;
  const T = skillTuning;
  const b = g.bullets;
  for (let i = 0; i < b.count; i++) {
    if (!hostileBullet(g, h.index, i)) continue;
    const dx = b.x[i] - p.x;
    const dz = b.z[i] - p.z;
    if (dx * dx + dz * dz > 64) continue;
    const reach = b.radius[i] + p.radius * 0.8 + T.perfectMargin;
    if (lead ? bulletThreat(p.x, p.z, b.x[i], b.z[i], b.vx[i], b.vz[i], reach, T.perfectLead) : dx * dx + dz * dz <= reach * reach) return true;
  }
  let hit = false;
  g.hash.query(p.x, p.z, 4, (e) => {
    if (hit || !e.alive || e.frozen > 0 || e.pvpOwner >= 0 || e.contactDamage <= 0) return;
    const attacking = e.state === 'attack' || (lead && e.state === 'windup' && e.t < T.perfectLead);
    if (!attacking) return;
    const rr = e.radius + p.radius + T.perfectMargin + (lead ? 0.5 : 0);
    if ((e.x - p.x) ** 2 + (e.z - p.z) ** 2 < rr * rr) hit = true;
  });
  if (hit) return true;
  // Telegraphed ground strikes about to land on you.
  if (lead) for (const s of g.strikes) if (s.t <= T.perfectLead && (s.x - p.x) ** 2 + (s.z - p.z) ** 2 < (s.r + p.radius) ** 2) return true;
  return false;
}

export function perfectDash(this: Game, h: Hero): void {
  const sk = h.skill;
  const p = h.player;
  const T = skillTuning;
  if (sk.dashPerfect) return;
  sk.dashPerfect = true;
  this.mods2Event(h, 'perfectDash');
  sk.dashScanT = 0;
  sk.buffT = T.buffTime;
  p.invuln = Math.max(p.invuln, T.perfectIframes);
  sk.style.add(styleTuning.perfectDash, 'PERFECT DODGE');
  chargeUlt(this, h, ultTuning.perfectGain);
  p.refundDash();
  if (settings.slowMo !== false && !this.pvp) {
    this.slowMoT = Math.max(this.slowMoT, T.perfectSlowMo);
    if (this.online) world(this).perfectSlowEnd = this.stepN + Math.ceil(T.perfectSlowMo * 60);
  }
  this.vfx.star(p.x, 1.2, p.z, 3, '#ffcd75', 0.2);
  this.vfx.ring(p.x, p.z, 0.6, 5, '#ffffff', 0.3);
  this.vfx.burst(p.x, 1, p.z, { count: 22, color: '#ffcd75', color2: '#ffffff', speed: [3, 8], size: [0.12, 0.26], life: [0.3, 0.6], up: 4, gravity: 4, drag: 2 });
  this.vfx.num(p.x, 2.8, p.z, 'PERFECT!', 'score');
  emit(this, 'pd', h);
}

// ---------------------------------------------------------------- parry

/** Press parry: open a short window; a whiff costs the full cooldown. */
export function tryParry(this: Game, h: Hero): void {
  const sk = h.skill;
  if (sk.parryCd > 0 || h.player.dead || !this.isCombatMode) return;
  // Remote parries: with a measured ping the host rewinds (src/game/netFeel.ts), else the old fixed allowance.
  const lag = heroParryLag(this, h);
  const active = skillTuning.parryWindow * handsTuning.parryActiveFraction;
  const window = lag > 0 ? remoteParry(lag, skillTuning.parryReach, active).window : h.remote ? skillTuning.parryWindowRemote : active;
  sk.parryT = window * parryWindowMul(h);
  sk.parryCd = parryWhiff(h, skillTuning.parryCooldown);
  sk.parried = 0;
  // The client already drew its own swing; everyone else draws it from the 'sw' event.
  if (!h.remote) parrySwing(this, h);
  emit(this, 'sw', h);
  doParry(this, h, lag);
  if (lag > 0) {
    // Bullets that hit in the last `lag` seconds would have been parried on the client's screen: undo and reflect them.
    const p = h.player;
    const impact = lastImpact.get(h);
    const n = refundRewoundHits(this, h, lag, (vx, vz) => {
      const l = Math.hypot(vx, vz) || 1;
      const before = this.bullets.count;
      this.bullets.spawn({ x: p.x - (vx / l) * 0.6, z: p.z - (vz / l) * 0.6, dirX: -vx / l, dirZ: -vz / l, speed: 10, life: 1, radius: 0.26, damage: impact && this.runTime - impact.at <= lag + 1e-6 ? impact.raw : 0, knockback: 0, team: Team.Enemy, color: '#ff3df0', width: 0.5, length: 0.5 });
      if (this.bullets.count > before) reflectBullet(this, h, this.bullets.count - 1, impact?.enemy?.alive && impact.enemy.uid === impact.enemyId ? impact.enemy : undefined);
    });
    if (n > 0) parried(this, h, n);
  }
}

/**
 * Client: judge the parry on our own screen for instant feedback. Bullets in
 * reach flip locally (cosmetic: the next snapshot brings the host's verdict).
 */
function predictParry(g: Game, h: Hero): void {
  const p = h.player;
  const T = skillTuning;
  const reach = p.radius + T.parryReach;
  const b = g.bullets;
  let n = 0;
  for (let i = 0; i < b.count; i++) {
    if (!hostileBullet(g, h.index, i)) continue;
    const dx = b.x[i] - p.x;
    const dz = b.z[i] - p.z;
    const rr = reach + b.radius[i];
    if (dx * dx + dz * dz > rr * rr) continue;
    b.team[i] = Team.Player;
    b.owner[i] = h.index;
    b.vx[i] = -b.vx[i];
    b.vz[i] = -b.vz[i];
    b.setColor(i, '#7df9ff');
    n++;
  }
  if (!n) return;
  markParryPredicted(g, true);
  skillSound('parry', true, 1);
  p.skillGlow = Math.max(p.skillGlow, 0.5);
  g.hud.flash(0.22);
  g.juice.shake(0.2);
  g.input.rumble(0.7, 0.5, 140);
  onlineStop(g, T.parryFreeze);
}

const swingHand = { x: 0, z: 0 };

/**
 * The swing itself (cosmetic, local fx on each machine): a ring at the hand
 * and an arc of sparks sweeping across the aim. Every machine draws every
 * hero's swing: its own on the press, the others from the 'sw' skill event.
 */
function parrySwing(g: Game, h: Hero): void {
  const p = h.player;
  p.muzzle(swingHand);
  g.fx.ring(swingHand.x, swingHand.z, 0.5, 2.2, '#73eff7', 0.14);
  const a0 = Math.atan2(p.aim.z, p.aim.x);
  const r = p.radius + 0.9;
  for (let k = 0; k < 7; k++) {
    const t = k / 6;
    const a = a0 - 1.1 + t * 2.2;
    g.fx.star(p.x + Math.cos(a) * r, 1.1, p.z + Math.sin(a) * r, 0.4 + 0.4 * Math.sin(t * Math.PI), k === 3 ? '#ffffff' : '#73eff7', 0.1 + t * 0.08);
  }
  p.recoil = Math.max(p.recoil, 1.4);
  p.bounce(-3);
}

/** Enemies already handled by this parry check (reused, no allocation). */
const parrySeen = new Set<Enemy>();

/** Return the incoming round to its shooter, or along its incoming line. */
function reflectBullet(g: Game, h: Hero, i: number, shooter = shooterOf(g, i)): void {
  const T = skillTuning;
  const b = g.bullets;
  // Unattributed shots (arena volleys, PvP) return on their incoming line.
  let ux = -b.vx[i];
  let uz = -b.vz[i];
  if (shooter) {
    stunAttacker(shooter);
    ux = shooter.x - b.x[i];
    uz = shooter.z - b.z[i];
  }
  const l = Math.hypot(ux, uz) || 1;
  b.team[i] = Team.Player;
  b.vx[i] = (ux / l) * T.reflectSpeed;
  b.vz[i] = (uz / l) * T.reflectSpeed;
  trialParryShot(g);
  b.damage[i] = T.reflectDmg * b.damage[i];
  b.knockback[i] = 8;
  b.life[i] = 1.2;
  b.owner[i] = h.index;
  b.kind[i] = 13;
  b.pierce[i] = 2;
  b.blast[i] = 0;
  b.clearHits(i);
  b.setColor(i, '#7df9ff');
  g.vfx.star(b.x[i], BULLET_Y, b.z[i], 1, '#ffffff', 0.08);
}

function stunAttacker(e: Enemy): void {
  if (e.def.behavior === 'reaper') return;
  if (bossLike(e)) {
    // A flinch preserves the boss's telegraph and phase state.
    e.frozen = Math.max(e.frozen, 0.10);
  } else {
    e.frozen = Math.max(e.frozen, skillTuning.parryStun);
    e.state = 'move';
  }
}

/** While the window is open: reflect bullets and stun attackers in reach. `rewind` > 0: judge bullets over the last `rewind` s (remote parry). */
function doParry(g: Game, h: Hero, rewind = 0): void {
  const p = h.player;
  const T = skillTuning;
  const lag = heroParryLag(g, h);
  const reach = p.radius + (lag > 0 ? remoteParry(lag, T.parryReach, T.parryWindow).reach : h.remote ? T.parryReachRemote : T.parryReach);
  const b = g.bullets;
  let n = 0;
  for (let i = 0; i < b.count; i++) {
    if (!hostileBullet(g, h.index, i)) continue;
    const dx = b.x[i] - p.x;
    const dz = b.z[i] - p.z;
    const rr = reach + b.radius[i];
    if (dx * dx + dz * dz > rr * rr && !(rewind > 0 && bulletWasInReach(p.x, p.z, b.x[i], b.z[i], b.vx[i], b.vz[i], b.radius[i], reach, rewind))) continue;
    reflectBullet(g, h, i);
    n++;
  }
  parrySeen.clear();
  g.hash.query(p.x, p.z, reach + 2, (e) => {
    // Big enemies sit in several hash cells: handle each one once.
    if (parrySeen.has(e) || e.frozen > 0 || !e.alive || e.pvpOwner >= 0 || e.contactDamage <= 0) return;
    parrySeen.add(e);
    const dx = e.x - p.x;
    const dz = e.z - p.z;
    const rr = reach + e.radius;
    if (dx * dx + dz * dz > rr * rr) return;
    // Only what's actually coming at you: lunging, charging or touching.
    const touching = dx * dx + dz * dz < (p.radius + e.radius + 0.35) ** 2;
    if (!touching && e.state !== 'attack' && e.state !== 'windup') return;
    const d = Math.hypot(dx, dz) || 1;
    const k = T.parryKnock * (1 - e.def.knockbackResist);
    e.kx += (dx / d) * k;
    e.kz += (dz / d) * k;
    e.squash(-8);
    stunAttacker(e);
    e.flash = 0.12;
    g.vfx.num(e.x, 2 * e.scale, e.z, 'STUN', 'crit');
    n++;
  });
  if (n > 0) parried(g, h, n);
}

function parried(g: Game, h: Hero, n: number): void {
  const sk = h.skill;
  const p = h.player;
  const T = skillTuning;
  const first = sk.parried === 0;
  sk.parried += n;
  p.invuln = Math.max(p.invuln, T.parryIframes);
  sk.parryCd = Math.min(sk.parryCd, 0.12); // a clean parry gives the button straight back
  sk.buffT = T.buffTime;
  chargeUlt(g, h, ultTuning.parryGain * Math.min(4, n));
  sk.style.add(first ? styleTuning.parry + styleTuning.parryExtra * (n - 1) : styleTuning.parryExtra * n, first ? (n > 1 ? `PARRY x${n}` : 'PARRY!') : undefined);
  if (!first) return;
  const healed = p.heal(handsTuning.parryHeal);
  if (healed > 0) g.mods2Heal(h, healed);
  g.mods2Event(h, 'parry');
  g.onParryLanded(h);
  if (!g.online && h === g.hero) g.juice.freeze(T.parryFreeze);
  else if (h === g.hero) onlineStop(g, T.parryFreeze); // host's own parry; clients get theirs from the `pa` event
  g.vfx.ring(p.x, p.z, 0.8, 4.5, '#73eff7', 0.25);
  g.vfx.star(p.x, 1.2, p.z, 2.6, '#ffffff', 0.14);
  g.vfx.burst(p.x, 1.1, p.z, { count: 18, color: '#73eff7', color2: '#ffffff', speed: [4, 10], size: [0.12, 0.24], life: [0.15, 0.35], up: 2, gravity: 6 });
  g.vfx.num(p.x, 2.8, p.z, 'PARRY!', 'crit');
  g.vfx.shake(p.x, p.z, 0.25);
  emit(g, 'pa', h);
}

// ---------------------------------------------------------------- ultimate

export function tryUlt(this: Game, h: Hero): void {
  const sk = h.skill;
  if (sk.ult < 1 || sk.ultT > 0 || h.player.dead || !this.isCombatMode || this.pvp?.phase === 'duel' || this.modesHolster(h)) return;
  sk.ult = 0;
  sk.style.add(styleTuning.ult, ultOf(h).name);
  this.mods2Event(h, 'ultimate');
  startUlt(this, h);
  // Mega Barrage opens with a beat of real bullet time (solo, setting on).
  if (ultOf(h).id === 'barrage' && !this.online && settings.slowMo !== false) this.slowMoT = Math.max(this.slowMoT, 0.5);
  emit(this, 'ul', h);
}

function chargeUlt(g: Game, h: Hero, v: number): void {
  const sk = h.skill;
  if (sk.ultT > 0 || g.pvp?.phase === 'duel') return;
  const was = sk.ult;
  sk.ult = Math.min(1, sk.ult + v);
  if (was < 1 && sk.ult >= 1) {
    g.vfx.num(h.player.x, 3, h.player.z, 'ULTIMATE READY', 'score');
    g.vfx.ring(h.player.x, h.player.z, 0.6, 3, ultOf(h).color, 0.35);
  }
}

// ---------------------------------------------------------------- per step (host)

export function updateSkill(this: Game, dt: number): void {
  const fighting = this.mode === 'fight';
  const w = world(this);
  for (const h of this.heroes) {
    if (h.left) continue;
    const sk = h.skill;
    const p = h.player;
    sk.buffT = Math.max(0, sk.buffT - dt);
    sk.parryCd = Math.max(0, sk.parryCd - dt);
    sk.style.tick(dt, fighting && !p.dead);
    if (p.dead) {
      sk.parryT = sk.dashScanT = 0;
      if (sk.ultT > 0) endUlt(this, h);
      continue;
    }
    if (sk.dashScanT > 0) {
      sk.dashScanT -= dt;
      if (!sk.dashPerfect && threatened(this, h, false)) this.perfectDash(h);
    }
    if (sk.parryT > 0) {
      const left = sk.parryT - dt;
      sk.parryT = left > 1e-7 ? left : 0;
      doParry(this, h);
    }
    if (sk.ultT > 0) updateUlt(this, h, dt);
    // Announce new ranks of A and up.
    const r = sk.style.rank;
    const last = w.ranks[h.index] ?? 0;
    if (r > last && r >= 3) emit(this, 'rk', h, r);
    w.ranks[h.index] = r;
  }
}

/** Per step after the heroes' weapons ran: kick and recoil on each new shot. */
export function weaponFeel(this: Game, h: Hero): void {
  const p = h.player;
  for (const wpn of h.weapons) {
    if (!wpn.shotStarted()) continue;
    const f = wpn.feel;
    if (h === this.hero && f.kick > 0) this.juice.kick(-p.aim.x, -p.aim.z, f.kick);
    if (f.recoil > 0) p.recoil = Math.max(p.recoil, f.recoil);
  }
}

/** Muzzle flash size for a hero: the biggest feel of the weapons flashing now. */
export function muzzleScale(this: Game, h: Hero): number {
  let s = 0;
  for (const wpn of h.weapons) if (wpn.muzzleT > 0) s = Math.max(s, wpn.feel.flash);
  return s || 1;
}

// ---------------------------------------------------------------- combat hooks

/** Every damage hit (Game.damage): ultimate charge and weapon crit / hit-stop feel. */
export function skillHit(this: Game, e: Enemy, o: DamageOpts, dealt: number, crit: boolean, by: Hero): void {
  if (o.source !== 'ult' && dealt > 0) chargeUlt(this, by, ultHitGain(dealt, e.maxHp, !!e.def.boss, this.director.targetAlive));
  if (dealt <= 0) return;
  rankHit(by, e, o.source, o.dirX ?? 0, o.dirZ ?? 0);
  const f = feelOf(o.source);
  const hx = o.hx ?? e.x;
  const hz = o.hz ?? e.z;
  // Loud hits and crits already have a material tick and spark in combat.
  if (!o.loud && !crit) {
    this.vfx.star(hx, BULLET_Y, hz, 0.48, WEAPONS[o.source]?.color ?? '#ffffff', 0.065);
    this.vfx.sound('hit', hx, hz, f.critPitch * 0.8);
  } else if (crit && o.loud && f.critFlash > 1.05) {
    this.vfx.star(hx, BULLET_Y, hz, 1.5 * f.critFlash, '#fff35c', 0.12);
  }
  if (e.hp > 0 && e.maxHp > combatJuiceTuning.stopLife && f.hitStop > 0) heroHitStop(this, by, f.hitStop);
}

/** Solo spends the real step cost. Online the authority budgets the visual
 * hold independently for each hitter and never stalls other players. */
export function heroHitStop(g: Game, by: Hero, seconds: number): void {
  if (seconds <= 0 || by.left) return;
  if (!g.online) {
    if (by !== g.hero) return;
    const stop = g.juice.impacts.take(g.stepN, seconds * juiceTuning.hitStopScale);
    if (stop) g.juice.hitStop = Math.max(g.juice.hitStop, stop);
    return;
  }
  const budgets = world(g).heroStop;
  const stop = (budgets[by.index] ??= new ImpactBudget()).take(g.stepN, seconds);
  if (!stop) return;
  if (by === g.hero) onlineStop(g, stop);
  else if (by.remote) emit(g, 'hs', by, stop);
}

export function killSeconds(e: Enemy, source: string): number {
  const stop = feelOf(source).killStop;
  if (e.elite || e.def.miniboss || e.def.behavior === 'reaper') return 2 * (stop || 0.03);
  if (e.def.boss || e.def.model === 'swarmer') return 0;
  return stop * Math.min(1, e.def.knockbackResist / 0.75);
}

/** Every kill (Game.killEnemy): style and ultimate charge for the killer. */
export function skillKill(this: Game, e: Enemy, source: string, by: Hero | null): void {
  if (!by) return;
  heroHitStop(this, by, killSeconds(e, source));
  if (source !== 'ult') chargeUlt(this, by, ultKillGain(e.elite, !!e.def.boss, this.director.targetAlive));
  const bonus = handsTuning.styleGold[by.skill.style.rank];
  if (bonus > 0 && !e.elite && !bossLike(e) && e.def.behavior !== 'reaper' && this.runMode !== 'gauntlet') {
    const thin = Math.min(1, dropTuning.dropRef / Math.max(1, this.director.targetAlive)) * lootMul(this.director.players);
    if (this.rng.chance(bonus * thin)) this.pickups.spawn(PickupType.Bolt, e.x, e.z, 1);
  }
  // Style affects XP. Use the host's combat grid even when music is muted or no frames render.
  const { beat, bpm } = this.beatCombat;
  by.skill.style.kill({ source, elite: e.elite, boss: !!e.def.boss, beat: isClick(source) && onBeat(beat, bpm, 0.09, 0.09) });
}

/** A hero got hit: the style meter drops. */
export function skillHurt(this: Game, h: Hero): void {
  const before = h.skill.style.hit();
  if (before >= 3 && h.skill.style.rank < before) this.vfx.num(h.player.x, 3.2, h.player.z, `STYLE ${rankName(before)} > ${rankName(h.skill.style.rank)}`, 'player');
}

/** Score multiplier for kills by hero `by` (its style rank). */
export function styleScoreMul(this: Game, by: Hero | null): number {
  return by ? by.skill.style.scoreMul : 1;
}

/** XP multiplier for gems from kills by hero `by`. */
export function styleXpMul(this: Game, by: Hero | null): number {
  return by ? by.skill.style.xpMul : 1;
}

// ---------------------------------------------------------------- events and network

function emit(g: Game, kind: SkillEvent[1], h: Hero, extra = 0): void {
  const w = world(g);
  const ev: SkillEvent = [++w.seq, kind, h.index, r2(h.player.x), r2(h.player.z), extra];
  if (g.role === 'host') {
    const t = now();
    w.events.push({ ev, at: t });
    while (w.events.length && t - w.events[0].at > 1.5) w.events.shift();
  }
  playEvent(g, ev);
}

/** Every machine: sounds for a skill event, plus local feedback when it's this machine's hero. */
function playEvent(g: Game, ev: SkillEvent): void {
  const [, kind, i, x, z, extra] = ev;
  const h = g.heroes[i];
  if (!h) return;
  const mine = i === g.local;
  const me = g.hero.player;
  const d = Math.hypot(x - me.x, z - me.z);
  const gain = mine ? 1 : Math.max(0, 1 - d / 30) * 0.7;
  const p = h.player;
  if (kind === 'pd') {
    p.skillGlow = Math.max(p.skillGlow, 0.6);
    skillSound('perfect', mine, gain);
    if (mine) {
      g.hud.flash(0.12);
      g.juice.shake(0.12);
      g.input.rumble(0.3, 0.6, 120);
    }
  } else if (kind === 'pa') {
    p.skillGlow = Math.max(p.skillGlow, 0.5);
    // A client that predicted this parry already played its feedback.
    const predicted = mine && g.role === 'client' && parryPredicted(g);
    if (!predicted) skillSound('parry', mine, gain);
    if (mine) {
      g.hero.skill.parryCd = 0;
      markParryPredicted(g, false);
      if (!predicted) {
        g.hud.flash(0.22);
        g.juice.shake(0.2);
        g.input.rumble(0.7, 0.5, 140);
        if (g.role === 'client') onlineStop(g, skillTuning.parryFreeze);
      }
    }
  } else if (kind === 'hs') {
    if (mine && g.role === 'client') onlineStop(g, extra);
  } else if (kind === 'ul') {
    if (mine) music.silence(0.4);
    const def = ultOf(h);
    p.skillGlow = Math.max(p.skillGlow, def.duration);
    skillSound('ult', mine, gain);
    if (def.id === 'blitz' && (g.authority || mine)) p.refundDash(true);
    if (mine) {
      g.hud.showBanner(def.name, 'ULTIMATE!', 1.3);
      g.hud.flash(0.4);
    }
  } else if (kind === 'rk' && mine) skillSound(extra >= 4 ? 'rankS' : 'rankA', true, 1);
  else if (kind === 'sw' && !mine && !p.dead) parrySwing(g, h);
}

/** Host snapshot part: every hero's skill state, plus the events this client hasn't had. */
export function skillNet(this: Game, forHero: Hero): Record<string, unknown> {
  const w = world(this);
  const ev: SkillEvent[] = [];
  for (const e of w.events) if (e.ev[0] > forHero.skill.sentEv) ev.push(e.ev);
  forHero.skill.sentEv = w.seq;
  if (w.plateStep !== this.stepN) {
    brokenPlates(this, w.broken);
    w.plateStep = this.stepN;
  }
  const st = forHero.skill.style;
  const notes = st.seq !== forHero.skill.netSeq ? [st.seq, ...st.notes.map((n) => [n.text, n.pts])] : null;
  forHero.skill.netSeq = st.seq;
  return {
    h: this.heroes.map((h) => {
      const sk = h.skill;
      const dur = ultOf(h).duration;
      return [Math.round(sk.style.points), sk.style.best, r2(sk.ult), r2(sk.ultT / dur), sk.buffT > 0 ? 1 : 0, r2(h.player.hoverT)];
    }),
    slow: r2(Math.max(0, Math.min(this.slowMoT, (w.perfectSlowEnd - this.stepN) / 60))),
    broken: w.broken,
    stamina: [forHero.player.dashStock, r2(forHero.player.dashCd), forHero.player.dashSerial],
    n: notes,
    e: ev,
  };
}

/** Client: mirror skill state and play the new events. */
export function applySkillNet(this: Game, data: unknown): void {
  const s = data as { h?: number[][]; broken?: number[]; slow?: number; stamina?: number[]; n?: [number, ...[string, number][]] | null; e?: SkillEvent[] } | undefined;
  if (!s) return;
  if (this.role === 'client') {
    const p = this.hero.player;
    mirrorBreaks(this, s.broken, world(this).mirroredBreaks);
    p.predictionSlowT = s.slow ?? 0;
    // Keep the predicted spend until the host sees the takeoff. Quiet peers
    // (including reconnects) converge even if a dash was refused.
    if (s.stamina && (p.dashSerial === s.stamina[2] || p.hoverT <= 0)) {
      p.dashSerial = s.stamina[2];
      p.dashStock = s.stamina[0];
      p.dashCd = s.stamina[1];
    }
  }
  s.h?.forEach((a, i) => {
    const h = this.heroes[i];
    if (!h) return;
    const sk = h.skill;
    const def = ultOf(h);
    if (h !== this.hero) h.player.hoverT = a[5] ?? 0;
    sk.style.points = a[0];
    sk.style.best = a[1];
    sk.ult = a[2];
    sk.ultT = a[3] * def.duration;
    sk.buffT = a[4] ? 1 : 0;
    if (h === this.hero) h.player.ultSpeed = sk.ultT > 0 && def.id === 'blitz' ? ultTuning.blitzSpeed : sk.ultT > 0 && def.id === 'wrecking' ? heroes4Tuning.wrecking.speed : 1; // (heroes4: Wrecking Ball)
  });
  if (s.n) {
    const [seq, ...notes] = s.n;
    const st = this.hero.skill.style;
    st.notes.length = 0;
    for (const [text, pts] of notes) st.notes.push({ text, pts } as StyleNote);
    st.seq = seq;
  }
  for (const ev of s.e ?? []) {
    // Older hosts confirmed a perfect dash exclusively through its event.
    if (!s.stamina && ev[1] === 'pd' && ev[2] === this.local) this.player.refundDash();
    playEvent(this, ev);
  }
}

// ---------------------------------------------------------------- render (every machine)

const DASH_FILL = Array.from({ length: 11 }, (_, i) => i * 10 + '%');

export function renderSkill(this: Game, frameDt: number, frozen: boolean): void {
  const w = world(this);
  if (!w.hud) {
    const root = document.getElementById('ingame')?.parentElement;
    if (!root) return;
    w.hud = new SkillHud(root);
    w.dashCells = root.querySelector('#dashpip .dash-cells');
    if (w.dashCells) {
      const style = document.createElement('style');
      style.textContent = `
        #hud #ingame #meters #dashpip.stamina .dash-cells {
          top: auto; bottom: calc(var(--footer, 8 * var(--p)) + 2 * var(--p));
          height: calc(4 * var(--p)); gap: var(--p);
        }
        #dashpip.stamina .dash-cells i { background: var(--night); }
        #dashpip.stamina .dash-cells i.full { background: var(--sky); }
        #dashpip.stamina .dash-cells i:not(.full):first-child::before,
        #dashpip.stamina .dash-cells i.full + i:not(.full)::before {
          content: ""; display: block; height: 100%; width: var(--refill); background: var(--yellow);
        }`;
      document.head.append(style);
    }
  }
  // Load the recorded cues once audio is unlocked and a run is on.
  if (!w.preloaded && this.mode !== 'title' && sfx.output('sfx')) {
    w.preloaded = true;
    preloadSkillAudio();
  }
  const h = this.hero;
  if (w.dashCells && !h.player.noDash) {
    const step = Math.floor(h.player.dashRefill01 * 10);
    if (w.refill !== step) {
      w.refill = step;
      w.dashCells.style.setProperty('--refill', DASH_FILL[step]);
    }
  }
  // Buffed and ultimate-running heroes shimmer on every machine.
  for (const o of this.heroes) if (!o.left && (o.skill.buffT > 0 || o.skill.ultT > 0)) o.player.skillGlow = Math.max(o.player.skillGlow, 0.1);
  // Clients don't simulate weapons: kick the camera when our own shots arrive.
  if (this.role === 'client' && !frozen) this.weaponFeel(h);
  const st = h.skill.style;
  const def = ultOf(h);
  w.hud.update(
    {
      points: st.points,
      rank: st.rank,
      notes: st.notes,
      seq: st.seq,
      ult01: h.skill.ult,
      ultActive: h.skill.ultT > 0 ? h.skill.ultT / def.duration : 0,
      ultName: def.name,
      visible: this.mode !== 'title',
    },
    frozen ? 0 : frameDt,
  );
}

/** Best style rank this run, for the game-over summary. */
export function bestStyle(this: Game, h: Hero): string {
  return rankName(h.skill.style.best);
}

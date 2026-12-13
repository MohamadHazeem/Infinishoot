import { ENEMIES } from '../data/enemies';
import { labelLift, rewardSlow, stackAnchor } from '../data/juice';
import { WEAPONS } from '../data/weapons';
import type { DamageOpts } from './weapons';
import { crowd } from '../audio/crowd';
import { pet2Sound } from '../audio/pets2';
import { sfx } from '../audio/sfx';
import { threatAt } from '../audio/captions';
import { threatOf } from '../audio/threats';
import { playVoiceCue } from '../audio/voices';
import { teamWeaponMix } from '../audio/mix';
import type { DamageNumbers } from '../ui/damageNumbers';
import type { Hud } from '../ui/hud';
import type { Enemy } from './enemies';
import type { Fx } from './fx';
import type { Juice } from './juice';
import type { BurstOptions, Particles } from './particles';
import type { Scars } from './scars';

/**
 * Cosmetic effects bus. Gameplay code calls these instead of fx/particles/
 * sfx directly. They play locally and, on an online host, are also recorded
 * so clients can replay them (positioned events are filtered by distance).
 */
export type VfxEvent =
  | ['b', number, number, number, BurstOptions]
  | ['r', number, number, number, number, string, number]
  | ['s', number, number, number, number, string, number]
  | ['n', number, number, number, string | number, NumKind, number?]
  | ['a', number, number, string, number]
  | ['k', number, number, number]
  | ['h', 'banner' | 'toast' | 'flash', string, string, number]
  | ['z', number, number, number, number]
  | ['g', number, number, number, string, number]
  | ['c', number, number, number, string, number, number, number, number]
  | ['F', string, number, number, number]
  | ['P', string, string, string, number]
  | ['C', string, number, number, number, string]
  | ['e', number, number, number, number]
  | ['H', number, number, number, number, number, number];

export interface DangerZone {
  x: number;
  z: number;
  r: number;
  t: number;
  life: number;
}

export type NumKind = 'hit' | 'crit' | 'player' | 'heal' | 'score';

/** Things the bus plays into. `listener()` is where the local player is (for sound and shake falloff). */
export interface VfxTargets {
  fx: Fx;
  particles: Particles;
  dmg: DamageNumbers;
  juice: Juice;
  hud: Hud;
  /** Danger zones drawn on the ground (telegraphed strikes). */
  zones: DangerZone[];
  scars: Scars;
  /** A dead enemy's body is flung (x, y, z, scale, facing, push direction); cosmetic. */
  corpse?(id: string, x: number, y: number, z: number, scale: number, facing: number, dirX: number, dirZ: number): void;
  /** Cosmetic directional hit reaction cue for an enemy mirrored on co-op clients. */
  enemyHit?(uid: number, angle: number): void;
  /** Cosmetic directional hit reaction cue for a hero mirrored on co-op clients. */
  heroHit?(heroIndex: number, dirX: number, dirZ: number, strength: number): void;
  /** A boss finisher starts (boss id, the hero who landed it, where). */
  finisher?(bossId: string, heroIndex: number, x: number, z: number): void;
  /** A character portrait pops in with a line (src/ui/portraits.ts). */
  portrait?(who: string, expression: string, text: string, seconds: number): void;
  /** A cinematics moment (kind, hero index, where, data): jackpot, flawless, ending (src/game/systems/cinematics.ts). */
  cine?(kind: string, hero: number, x: number, z: number, data: string): void;
  rewardSlow?(seconds: number): void;
  hurtBeat?(x: number, z: number, amount: number): void;
  listener(): { x: number; z: number };
}

const HEAR_RANGE = 32;
const PHASE_CHIPS: BurstOptions = {
  shape: 'chip', count: 5, color: '#ffcd75', color2: '#ef7d57', speed: [1, 3],
  size: [0.14, 0.22], life: [0.36, 0.54], up: 9, gravity: 16, drag: 1,
};
const FINISHER_CHIPS: BurstOptions = {
  shape: 'chip', count: 18, color: '#ffcd75', color2: '#73eff7', speed: [3, 6],
  size: [0.13, 0.26], life: [0.55, 0.85], up: 10, gravity: 21, drag: 2,
};

export class Vfx {
  // Scoped to one damage call, including any nested damage caused by Mods.
  contact?: DamageOpts;
  contactPending = false;
  recording = false;
  events: VfxEvent[] = [];
  /** Every gameplay sound played here (solo/host): sound-reactive enemies listen (src/game/systems/sound2.ts). */
  onSound: ((name: string, x: number, z: number) => void) | null = null;

  constructor(private t: VfxTargets) {}

  /** Take the recorded events (host sends them with the next snapshot). */
  drain(): VfxEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  burst(x: number, y: number, z: number, o: BurstOptions): void {
    if (o.flourish === 'level' || o.flourish === 'evolution') this.t.rewardSlow?.(rewardSlow(o.flourish === 'evolution'));
    this.playBurst(x, y, z, o);
    if (this.recording) this.events.push(['b', x, y, z, o]);
  }

  private playBurst(x: number, y: number, z: number, o: BurstOptions): void {
    this.t.particles.burst(x, y, z, o);
    if ((o.flourish === 'level' || o.flourish === 'evolution') && !this.t.juice.noise?.calm) {
      // The glint sits above the column when a pick returns to combat.
      const evolved = o.flourish === 'evolution';
      this.t.fx.star(x, evolved ? 3.3 : 2.1, z, evolved ? 1.8 : 0.95, '#ffcd75', evolved ? 0.38 : 0.22);
    }
  }

  ring(x: number, z: number, size: number, grow: number, color: string, life = 0.3): void {
    this.t.fx.ring(x, z, size, grow, color, life);
    if (this.recording) this.events.push(['r', x, z, size, grow, color, life]);
  }

  star(x: number, y: number, z: number, size: number, color = '#ffffff', life = 0.12): void {
    if (this.contactPending) {
      this.contactPending = false;
      const hit = this.contact;
      if (hit) {
        const tint = WEAPONS[hit.source]?.color;
        if (color === '#ffffff' && tint) {
          color = tint;
          size *= 1.22;
          life += 0.035;
        }
        // The smaller glint follows the bolt past the entry wound. The bus records both positions.
        if ((hit.source === 'charge' || hit.source === 'rail') && (hit.dirX || hit.dirZ)) {
          this.star(x + (hit.dirX ?? 0) * 0.65, y, z + (hit.dirZ ?? 0) * 0.65, size * 0.58, tint, 0.16);
        }
      }
    }
    this.t.fx.star(x, y, z, size, color, life);
    if (this.recording) this.events.push(['s', x, y, z, size, color, life]);
  }

  /** Floating number or label. `by`: index of the hero whose hit it is (DAMAGE NUMBERS: MINE / OFF); left off for messages. */
  num(x: number, y: number, z: number, value: string | number, kind: NumKind = 'hit', by?: number): void {
    if (by !== undefined && (kind === 'hit' || kind === 'crit')) {
      this.contactPending = !!this.contact;
      y += labelLift(value, kind, by);
      if (kind === 'hit') {
        x = stackAnchor(x);
        z = stackAnchor(z);
      }
    }
    if (kind === 'player' && typeof value === 'number') this.t.hurtBeat?.(x, z, value);
    this.playNumber(x, y, z, value, kind, by);
    // Older clients ignore the extra element; events without it always show.
    if (this.recording) this.events.push(by === undefined ? ['n', x, y, z, value, kind] : ['n', x, y, z, value, kind, by]);
  }

  private playNumber(x: number, y: number, z: number, value: string | number, kind: NumKind, by?: number): void {
    this.t.dmg.spawn(x, y, z, value, kind, by);
    if (kind === 'crit') this.t.fx?.impact?.add('crit', x, Math.max(0.8, y * 0.48), z, 1.52, '#ffcd75', 0.24);
  }

  /** Positional sound: plays if the local player is in earshot. `name` is an sfx method or "w:<weapon sound>". */
  sound(name: string, x: number, z: number, pitch = 1): void {
    this.onSound?.(name, x, z);
    this.playSound(name, x, z, pitch);
    if (this.recording) this.events.push(['a', x, z, name, pitch]);
  }

  /** Screen shake, scaled down with distance from the local player. */
  shake(x: number, z: number, amount: number): void {
    this.playShake(x, z, amount);
    if (this.recording) this.events.push(['k', x, z, amount]);
  }

  /** A red danger zone on the ground for `life` seconds, with a ring closing in. */
  zone(x: number, z: number, r: number, life: number): void {
    this.t.zones.push({ x, z, r, t: life, life });
    if (this.recording) this.events.push(['z', x, z, r, life]);
  }

  /** A mark left on the ground (scorch, frost, crater, goo) that fades after `life` seconds. */
  scar(x: number, z: number, r: number, color: string, life = 14): void {
    this.t.scars.add(x, z, r, color, life);
    if (this.recording) this.events.push(['g', x, z, r, color, life]);
  }

  /** A dead enemy's body flies off tumbling along (dirX, dirZ); boss kills also start the kill-cam. */
  corpse(id: string, x: number, y: number, z: number, scale: number, facing: number, dirX: number, dirZ: number): void {
    const r2 = (v: number) => Math.round(v * 100) / 100;
    this.deathAccent(id, x, y, z, scale);
    this.t.corpse?.(id, x, y, z, scale, facing, dirX, dirZ);
    if (this.recording) this.events.push(['c', r2(x), r2(z), r2(y), id, r2(scale), r2(facing), r2(dirX), r2(dirZ)]);
  }

  private deathAccent(id: string, x: number, y: number, z: number, scale: number): void {
    const def = ENEMIES[id];
    if (!def?.death || def.boss) return;
    const color = def.death === 'robot' ? '#ffcd75' : def.death === 'shards' ? '#73eff7' : def.bodyColor;
    this.t.fx?.impact?.add(def.death, x, y + def.radius, z, Math.min(1.65, scale), color, 0.42);
  }

  /** Latch exactly the direction a guest will receive, before gameplay knockback decays. */
  enemyHit(e: Enemy): void {
    const angle = Math.round(Math.atan2(e.kx, e.kz) * 1000);
    e.anim.cueUid = e.uid;
    e.anim.cueAngle = angle;
    if (this.recording) this.events.push(['e', e.x, e.z, e.uid, angle]);
  }

  /** Record a cosmetic hero flinch cue (direction + strength) for co-op clients observing any hero. */
  heroHit(heroIndex: number, x: number, z: number, dirX: number, dirZ: number, strength: number): void {
    if (!this.recording) return;
    const r2 = (v: number) => Math.round(v * 100) / 100;
    this.events.push(['H', r2(x), r2(z), heroIndex, r2(dirX), r2(dirZ), r2(strength)]);
  }

  /** Team-wide: the boss finisher (every machine plays it; the host holds the kill until it ends). */
  finisher(bossId: string, heroIndex: number, x: number, z: number): void {
    this.t.finisher?.(bossId, heroIndex, x, z);
    if (this.recording) this.events.push(['F', bossId, heroIndex, Math.round(x * 100) / 100, Math.round(z * 100) / 100]);
  }

  /** Team-wide: a character portrait pops in ('hero:<index>', 'boss:<id>', 'announcer'). */
  portrait(who: string, expression: string, text: string, seconds: number): void {
    this.t.portrait?.(who, expression, text, seconds);
    if (this.recording) this.events.push(['P', who, expression, text, seconds]);
  }

  /** Team-wide: a cinematics moment ('jackpot', 'flawless', 'ending'); every machine plays its own part locally. */
  cine(kind: string, hero: number, x: number, z: number, data = ''): void {
    this.t.cine?.(kind, hero, x, z, data);
    if (this.recording) this.events.push(['C', kind, hero, Math.round(x * 100) / 100, Math.round(z * 100) / 100, data]);
  }

  /** Team-wide HUD messages. */
  banner(title: string, sub = '', seconds = 1.6): void {
    this.t.hud.showBanner(title, sub, seconds);
    if (this.recording) this.events.push(['h', 'banner', title, sub, seconds]);
  }
  toast(msg: string, seconds = 2.2): void {
    this.t.hud.toast(msg, seconds);
    if (this.recording) this.events.push(['h', 'toast', msg, '', seconds]);
  }
  flash(amount: number): void {
    this.t.hud.flash(amount);
    if (this.recording) this.events.push(['h', 'flash', '', '', amount]);
  }

  private near(x: number, z: number): number {
    if (Number.isNaN(x)) return 0;
    const l = this.t.listener();
    return Math.hypot(x - l.x, z - l.z);
  }

  private playSound(name: string, x: number, z: number, pitch: number): void {
    if (name.startsWith('pet2:')) {
      const mapped = pet2Sound(name.slice(5));
      if (!mapped) return;
      name = mapped;
    }
    const d = this.near(x, z);
    if (d > HEAR_RANGE) return;
    // These accents replay from the same positioned sound record, including with audio muted.
    if (name === 'bossPhase' && Number.isFinite(x)) {
      this.t.fx?.impact?.add('phase', x, 1.4, z, 4.2, '#ffcd75', 0.42);
      // Flank the silhouette. A plume at its centre disappears inside the boss during the roar.
      this.t.particles.burst(x - 1.5, 0.3, z, PHASE_CHIPS);
      this.t.particles.burst(x + 1.5, 0.3, z, PHASE_CHIPS);
    } else if (name === 'bossFinisher' && Number.isFinite(x)) {
      this.t.particles.burst(x, 0.6, z, FINISHER_CHIPS);
      crowd.react('applause', 0.92);
    }
    // Pan by the sideways offset from the listener and fade with distance.
    let gain = d < 6 ? 1 : 1 - ((d - 6) / (HEAR_RANGE - 6)) * 0.7;
    // Co-op: teammates' weapon cues are thinned and ducked under yours (src/audio/mix.ts, eightp lane).
    if (name.startsWith('w:')) {
      const k = teamWeaponMix.gain(name, d, performance.now() / 1000);
      if (k <= 0) return;
      gain *= k;
    }
    if (!Number.isNaN(x)) sfx.at((x - this.t.listener().x) / 14, gain, x, z);
    // 'v:' boss voices and 'm:' material impacts (src/audio/voices.ts); the rest by name (weapon cues with
    // evolution layers, enemy family calls, telegraphs: sfx.named).
    if (!(name[1] === ':' && playVoiceCue(name, pitch, Number.isNaN(x) ? 0 : (x - this.t.listener().x) / 14, gain))) sfx.named(name, pitch);
    sfx.at(0, 1);
    if (threatOf(name)) threatAt(name, x, z); // SOUND ARROWS (off-screen telegraphs)
  }

  private playShake(x: number, z: number, amount: number): void {
    const d = this.near(x, z);
    const k = d < 8 ? 1 : Math.max(0, 1 - (d - 8) / 20);
    if (k > 0) this.t.juice.shake(amount * k);
    // Directional: the camera also punches toward where the impact happened.
    if (k > 0 && d > 1) {
      const l = this.t.listener();
      const kick = Math.min(6, amount * k * 7);
      this.t.juice.kick((x - l.x) / d, (z - l.z) / d, kick);
    }
  }

  /** Client: replay an event received from the host. */
  apply(e: VfxEvent): void {
    switch (e[0]) {
      case 'b':
        this.playBurst(e[1], e[2], e[3], e[4]);
        break;
      case 'r':
        this.t.fx.ring(e[1], e[2], e[3], e[4], e[5], e[6]);
        break;
      case 's':
        this.t.fx.star(e[1], e[2], e[3], e[4], e[5], e[6]);
        break;
      case 'n':
        this.playNumber(e[1], e[2], e[3], e[4], e[5], e[6]);
        break;
      case 'a':
        this.playSound(e[3], e[1], e[2], e[4]);
        break;
      case 'k':
        this.playShake(e[1], e[2], e[3]);
        break;
      case 'z':
        this.t.zones.push({ x: e[1], z: e[2], r: e[3], t: e[4], life: e[4] });
        break;
      case 'g':
        this.t.scars.add(e[1], e[2], e[3], e[4], e[5]);
        break;
      case 'c':
        this.deathAccent(e[4], e[1], e[3], e[2], e[5]);
        this.t.corpse?.(e[4], e[1], e[3], e[2], e[5], e[6], e[7], e[8]);
        break;
      case 'e':
        this.t.enemyHit?.(e[3], e[4]);
        break;
      case 'H':
        this.t.heroHit?.(e[3], e[4], e[5], e[6]);
        break;
      case 'F':
        this.t.finisher?.(e[1], e[2], e[3], e[4]);
        break;
      case 'P':
        this.t.portrait?.(e[1], e[2], e[3], e[4]);
        break;
      case 'C':
        this.t.cine?.(e[1], e[2], e[3], e[4], e[5]);
        break;
      case 'h':
        if (e[1] === 'banner') this.t.hud.showBanner(e[2], e[3], e[4]);
        else if (e[1] === 'toast') this.t.hud.toast(e[2], e[4]);
        else this.t.hud.flash(e[4]);
        break;
    }
  }

  /** Where a positioned event happens (NaN for team-wide ones). */
  static position(e: VfxEvent): [number, number] {
    switch (e[0]) {
      case 'b':
      case 's':
      case 'n':
        return [e[1], e[3]];
      case 'r':
      case 'a':
      case 'k':
      case 'z':
      case 'g':
      case 'c':
      case 'e':
      case 'H':
        return [e[1], e[2]];
      default:
        return [NaN, NaN];
    }
  }
}

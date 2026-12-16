import { noiseTuning, type NoiseGovernor } from '../render/noiseGovernor';
import { localize } from '../i18n';
import * as THREE from 'three';
import { reduceMotion } from './hud';
import type { Enemy } from '../game/enemies';
import type { SpatialHash } from '../core/spatialHash';
import type { HudDock } from './hudLayout';
import { settings } from '../game/settings';

export type DamageNumberKind = 'hit' | 'crit' | 'player' | 'heal' | 'score' | 'fire' | 'shock' | 'frost' | 'shield';
export type DamageAccent = 'fire' | 'shock' | 'frost' | 'shield';
export const damageNumberTuning = { pool: 48, life: 0.8, mergeWindow: 0.25, visible: 4, mergeRadius: 0.35, maxScale: 1.65 };

/** Human-readable labels fit the existing string-valued effects bus, including older clients. */
export function damageNumberLabel(value: number, accent?: DamageAccent): number | string {
  return accent ? `${value} ${accent.toUpperCase()}` : value;
}

export function damageNumberKind(value: number | string, kind: DamageNumberKind): DamageNumberKind {
  if (typeof value !== 'string') return kind;
  if (value === 'SHIELD BROKEN!' || value.endsWith(' SHIELD')) return 'shield';
  if (kind !== 'hit') return kind;
  if (value.endsWith(' FIRE')) return 'fire';
  if (value.endsWith(' SHOCK')) return 'shock';
  if (value.endsWith(' FROST')) return 'frost';
  return kind;
}

const NUMERIC_LABEL = /^[+-]?\d+(?:\.\d+)?(?:!| FIRE| SHOCK| FROST| SHIELD)?$/;

/** Only numeric hits can merge; messages such as “25 COMBO!” must stay messages. */
export function damageNumberValue(value: number | string): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  return NUMERIC_LABEL.test(value) ? parseFloat(value) : NaN;
}

export function damageNumberScale(value: number): number {
  return Number.isFinite(value) ? Math.min(damageNumberTuning.maxScale, 1 + Math.log2(1 + Math.max(0, value) / 25) * 0.16) : 1;
}

export type DamageNumberMode = 'auto' | 'all' | 'mine' | 'off';

/**
 * SETTINGS > DAMAGE NUMBERS. `by` is the hero index that dealt the hit
 * (undefined for messages, heals, hits on heroes and events from older hosts,
 * which always show). MINE keeps only the local hero's hits.
 */
export function showDamageNumber(mode: DamageNumberMode, by: number | undefined, me: number): boolean {
  if (by === undefined || by < 0) return true;
  if (mode === 'off') return false;
  return mode !== 'mine' || by === me;
}

interface Num {
  el: HTMLDivElement;
  x: number;
  y: number;
  z: number;
  t: number;
  pop: number;
  drift: number;
  value: number;
  scale: number;
  kind: DamageNumberKind;
  active: boolean;
  target: number;
  digits: number;
  rank: number;
  sx: number;
  sy: number;
  half: number;
  paintScale: number;
}

/** Fixed DOM pool. Prefer the same target and never extend a number’s lifetime. */
export class DamageNumbers {
  noise?: NoiseGovernor;
  confirm = 0;
  private pool: Num[] = [];
  private next = 0;
  private v = new THREE.Vector3();
  /** Index of this machine's hero (MINE filter); Game sets it. */
  localHero: () => number = () => 0;

  private dock?: HudDock;
  private hash?: SpatialHash<Enemy>;
  private tx = 0;
  private tz = 0;
  private best = 0;
  private uid = -1;
  private winners: Num[] = new Array(damageNumberTuning.visible);
  private readonly identify = (e: Enemy) => {
    const d = (e.x-this.tx)**2 + (e.z-this.tz)**2;
    if (e.active && d < this.best) { this.best = d; this.uid = e.uid; }
  };

  bindArena(hash: SpatialHash<Enemy>, dock: HudDock): void {
    this.hash = hash;
    this.dock = dock;
  }

  constructor(parent: HTMLElement) {
    for (let i = 0; i < damageNumberTuning.pool; i++) {
      const el = document.createElement('div');
      el.className = 'dmg';
      el.style.display = 'none';
      el.setAttribute('aria-hidden', 'true');
      parent.appendChild(el);
      this.pool.push({ el, x: 0, y: 0, z: 0, t: 0, pop: 0, drift: 0, value: NaN, scale: 1, kind: 'hit', active: false, target: -1, digits: 0, rank: 0, sx: 0, sy: 0, half: 0, paintScale: 1 });
    }
  }

  spawn(x: number, y: number, z: number, value: number | string, kind: DamageNumberKind = 'hit', by?: number): void {
    if (!showDamageNumber(settings.damageNumbers, by, this.localHero())) return;
    kind = damageNumberKind(value, kind);
    const amount = damageNumberValue(value);
    if (by === this.localHero() && amount > 0 && kind !== 'heal' && kind !== 'score') this.confirm = .09;
    const automatic = settings.damageNumbers === 'auto' && !!this.noise?.active;
    const pressure = automatic ? this.noise!.pressure : 0;
    const numeric = Number.isFinite(amount);
    const combat = kind !== 'score' && kind !== 'player' && kind !== 'heal';
    // Keep noncombat messages/heals/player damage; combat status labels share the hit budget.
    const big = combat && automatic && numeric ? this.noise!.bigHit(amount, kind === 'crit') : true;
    if (combat && automatic && numeric && pressure >= noiseTuning.numberDensity && !big) return;
    // The effects packet carries a hit position, not an enemy reference.
    // Resolve a unique local id when possible, falling back to tight proximity
    // on clients missing a sample or older packets without a matching enemy.
    this.uid = -1;
    if (numeric && combat && this.hash) {
      this.tx = x;
      this.tz = z;
      this.best = .28 ** 2;
      this.hash.query(x, z, .28, this.identify);
    }
    let n: Num | undefined;
    let distance = (damageNumberTuning.mergeRadius + (noiseTuning.clusterRadius - damageNumberTuning.mergeRadius) * pressure) ** 2;
    const window = this.hash ? damageNumberTuning.mergeWindow : .14 + (noiseTuning.clusterWindow - .14) * pressure;
    if (this.hash) distance = damageNumberTuning.mergeRadius ** 2;
    if (Number.isFinite(amount) && kind !== 'score' && kind !== 'player') {
      for (const candidate of this.pool) {
        if (!candidate.active || candidate.t > window || !Number.isFinite(candidate.value)) continue;
        if (this.uid >= 0 && candidate.target === this.uid) { n = candidate; break; }
        if (candidate.kind !== kind || (this.uid >= 0 && candidate.target >= 0)) continue;
        const d = (candidate.x - x) ** 2 + (candidate.z - z) ** 2;
        if (d <= distance && Math.abs(candidate.y - y) < 0.25) {
          n = candidate;
          distance = d;
        }
      }
    }
    if (n) {
      n.value += amount;
      n.pop = 0;
      n.x = x; n.z = z;
      if (kind === 'crit') {
        n.kind = kind;
        n.el.className = 'dmg dmg-crit';
      }
      kind = n.kind;
    } else {
      if (combat && automatic && !this.noise!.take('numbers')) return;
      // Prefer a free slot before evicting the next (oldest) slot at capacity.
      for (let i = 0; i < this.pool.length; i++) {
        const index = (this.next + i) % this.pool.length;
        if (!this.pool[index].active) { this.next = index; break; }
      }
      n = this.pool[this.next];
      this.next = (this.next + 1) % this.pool.length;
      n.x = x;
      n.y = y;
      n.z = z;
      n.t = n.pop = 0;
      n.drift = (this.next % 2 ? -1 : 1) * (16 + this.next % 4 * 4);
      n.value = amount;
      n.kind = kind;
      n.active = true;
      n.target = this.uid;
      n.el.className = `dmg dmg-${kind}`;
      n.el.style.display = '';
    }
    n.scale = damageNumberScale(n.value);
    n.rank = !combat || !numeric ? 5 : (kind === 'crit' ? 3 : 1) + n.scale - 1;
    const number = Math.round(n.value);
    n.digits = numeric ? 1 + Math.floor(Math.log10(Math.max(1, Math.abs(number)))) +
      Number(kind === 'crit' || kind === 'heal') + Number(number < 0) : 0;
    n.el.textContent = localize(Number.isFinite(n.value)
      ? kind === 'crit' ? `${number}!` : kind === 'heal' ? `+${number}` : String(number)
      : String(value));
  }

  clear(): void {
    for (const n of this.pool) {
      n.active = false;
      n.el.style.display = 'none';
    }
    this.next = this.confirm = 0;
  }

  render(frameDt: number, camera: THREE.Camera, boss?: Enemy | null): void {
    this.confirm = Math.max(0, this.confirm - frameDt);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const still = reduceMotion();
    const cap = this.hash && settings.damageNumbers === 'auto';
    let count = 0;
    const picked = this.winners;
    // Leave the face and crown legible, using the same boss on either peer.
    let bossX = 0, bossY = 0, radius = 0;
    if (boss?.active) {
      this.v.set(boss.x, boss.floorY + boss.hopY + boss.radius * 1.6, boss.z).applyMatrix4(camera.matrixWorldInverse);
      if (this.v.z < -.1) {
        const px = -.5 * h * camera.projectionMatrix.elements[5] / this.v.z;
        bossX = .5 * w + px * this.v.x;
        bossY = .5 * h - px * this.v.y;
        radius = 1.23 * px * boss.radius;
      }
    }
    for (const n of this.pool) {
      if (!n.active) continue;
      n.t += frameDt;
      n.pop += frameDt;
      if (n.t >= damageNumberTuning.life) {
        n.active = false;
        n.el.style.display = 'none';
        continue;
      }
      const k = n.t / damageNumberTuning.life;
      this.v.set(n.x, n.y, n.z).project(camera);
      let sx = ((this.v.x + 1) / 2) * w + (still ? 0 : n.drift * k);
      const arc = still ? 0 : 10 + 85*k - 36*k*k;
      const sy = ((1 - this.v.y) / 2) * h - arc;
      const pop = still ? 1 : 1 + .24*Math.sin(Math.min(1, n.pop/.19)*Math.PI);
      const scale = n.scale * pop;
      const dh = Math.min(51,Math.max(32,h*.042)) * scale * .55 + 5;
      const dw = dh * (.53*n.digits + .44);
      if (radius && n.digits && n.rank < 5 && Math.abs(sy-bossY) < radius+dh && Math.abs(sx-bossX) < radius+dw)
        sx = bossX + (bossX < w*.5 ? 1 : -1) * (radius+dw);
      n.sx = sx; n.sy = sy; n.half = dw; n.paintScale = scale;
      if (this.v.z < -1 || this.v.z > 1 || (this.dock && n.digits &&
          (sx < dw || sx > w-dw || sy < dh+h*.135 || sy > h-dh-h*.1 ||
           (sy < h*.36 && (sx < w*.30+dw || sx > w*.70-dw)) || this.dock.obscures(sx,sy,dw,dh)))) {
        n.el.style.opacity = '0';
        continue;
      }
      if (!cap || n.rank === 5) {
        this.paint(n, scale, still);
        continue;
      }
      // Fixed-size insertion by importance, then recency. The retained
      // source pool still accepts merges on numbers hidden by a panel.
      let i = count;
      while (i && picked[i-1].rank - picked[i-1].pop < n.rank - n.pop) i--;
      if (i >= damageNumberTuning.visible) {
        n.el.style.opacity = '0';
        continue;
      }
      if (count < damageNumberTuning.visible) count++;
      else picked[count-1].el.style.opacity = '0';
      for (let j = count-1; j > i; j--) picked[j] = picked[j-1];
      picked[i] = n;
    }
    for (let i = 0; i < count; i++) {
      const n = picked[i];
      let clear = true;
      for (let j = 0; j < i; j++) {
        const m = picked[j];
        if (Math.abs(n.sx-m.sx) < n.half+m.half && Math.abs(n.sy-m.sy) < h*.066) clear = false;
      }
      if (clear) this.paint(n, n.paintScale, still);
      else n.el.style.opacity = '0';
    }
  }

  private paint(n: Num, scale: number, still: boolean) {
    const k = n.t / damageNumberTuning.life;
    const tilt = still || !n.digits ? 0 : n.drift < 0 ? -6 : 5;
    n.el.style.transform = `translate(${Math.round(n.sx)}px, ${Math.round(n.sy)}px) translate(-50%, -50%) rotate(${tilt}deg) scale(${scale})`;
    n.el.style.opacity = String(k > .65 ? (1-k)/.35 : 1);
  }
}

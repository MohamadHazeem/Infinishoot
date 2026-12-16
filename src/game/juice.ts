import { combatJuiceTuning } from '../data/juice';
import { noiseTuning, type NoiseGovernor } from '../render/noiseGovernor';
import { sfx } from '../audio/sfx';

/**
 * Game-feel state shared by all systems: hit-stop (brief simulation freeze),
 * trauma-based random screen shake, and directional camera kicks (recoil,
 * impacts) that spring back to rest.
 */
export const juiceTuning = {
  shakeMax: 0.7, // world units of camera offset at full trauma
  shakeDecay: 1.6, // trauma lost per second
  hitStopScale: 1, // multiply all hit-stops (0 disables)
  shakeScale: 1, // multiply all shake and kicks (player setting)
  kickStiffness: 380,
  kickDamping: 26,
};

/** The fixed step consumes a full frame even on an 8 ms stop. Record the
 * last seven frozen frames, merging simultaneous hits by maximum duration. */
export class ImpactBudget {
  private readonly stamps = new Float64Array(Math.floor(60 * combatJuiceTuning.stopBudget)).fill(-Infinity);
  private next = 0;
  private last = -Infinity;
  private frames = 0;
  reset(): void {
    this.stamps.fill(-Infinity);
    this.last = -Infinity;
  }
  take(step: number, seconds: number): number {
    if (step < this.last) this.reset();
    const want = Math.ceil(seconds * 60);
    if (want <= 0) return 0;
    if (step !== this.last) {
      // Space out small contacts. A heavy kill may still take priority.
      if (step - this.last < (want === 1 ? 8 : 4)) return 0;
      this.frames = 0;
    }
    if (want <= this.frames) return 0;
    const before = this.frames;
    while (this.frames < want && step - this.stamps[this.next] >= 60) {
      this.stamps[this.next] = step;
      this.next = (this.next + 1) % this.stamps.length;
      this.frames++;
    }
    if (before === this.frames) return 0;
    this.last = step;
    return Math.min(seconds, this.frames / 60 - 1e-8);
  }
}

export class Juice {
  readonly impacts = new ImpactBudget();
  enemyStep = -1;
  killing = false;
  noise?: NoiseGovernor;
  hitStop = 0;
  trauma = 0;
  private t = 0;
  private kx = 0;
  private kz = 0;
  private kvx = 0;
  private kvz = 0;

  /** Freeze the simulation for `seconds` (the longest pending request wins). */
  freeze(seconds: number): void {
    // The old flat elite stop in killEnemy is now handled by skillKill.
    if (this.killing && seconds === 0.08) return;
    this.hitStop = Math.max(this.hitStop, seconds * juiceTuning.hitStopScale);
    // Big freezes also muffle the sound for a beat.
    if (seconds >= 0.08 && juiceTuning.hitStopScale > 0) sfx.muffle(seconds);
  }

  shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount * juiceTuning.shakeScale);
  }

  /** Directional camera punch, e.g. opposite the aim when firing. */
  kick(dirX: number, dirZ: number, amount: number): void {
    const a = amount * juiceTuning.shakeScale;
    this.kvx += dirX * a;
    this.kvz += dirZ * a;
    const speed = Math.hypot(this.kvx, this.kvz);
    if (speed > 12) { this.kvx *= 12 / speed; this.kvz *= 12 / speed; }
  }

  reset(): void {
    this.impacts.reset();
    this.hitStop = this.trauma = this.kx = this.kz = this.kvx = this.kvz = 0;
  }

  /** Advances decay and springs; called every render frame (keeps going during hit-stop). */
  tick(frameDt: number): void {
    const dt = Math.min(frameDt, 1 / 30);
    this.t += dt;
    this.trauma = Math.max(0, this.trauma - juiceTuning.shakeDecay * dt);
    const k = juiceTuning.kickStiffness;
    const c = juiceTuning.kickDamping;
    this.kvx += (-k * this.kx - c * this.kvx) * dt;
    this.kvz += (-k * this.kz - c * this.kvz) * dt;
    this.kx += this.kvx * dt;
    this.kz += this.kvz * dt;
  }

  /** Current camera offset (x, z): smooth pseudo-noise shake plus kick spring. */
  shakeOffset(out: { x: number; z: number }): void {
    if (juiceTuning.shakeScale <= 0 || this.noise?.calm) { out.x = out.z = 0; return; }
    const s = this.trauma * this.trauma * juiceTuning.shakeMax;
    const t = this.t * 40;
    out.x = this.kx + s * (Math.sin(t * 1.1) * 0.6 + Math.sin(t * 2.3 + 1.7) * 0.4);
    out.z = this.kz + s * (Math.sin(t * 1.3 + 4.1) * 0.6 + Math.sin(t * 2.9 + 0.3) * 0.4);
    const cap = (this.noise?.shakeCap ?? noiseTuning.shakeMax) * Math.min(1, juiceTuning.shakeScale);
    const length = Math.hypot(out.x, out.z);
    if (length > cap) { out.x *= cap / length; out.z *= cap / length; }
  }
}

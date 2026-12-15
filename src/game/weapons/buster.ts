import * as THREE from 'three';
import { BulletShape } from '../bulletShapes';
import type { Enemy } from '../enemies';
import { BULLET_Y, Team } from '../bullets';
import { Weapon, type WeaponCtx } from './base';

/**
 * The default left click: rapid aimed shots while fire is held. Evolutions:
 * Flare Buster fires big orange bolts that ignite; Volt Buster fires
 * crackling cyan bolts that Shock and pierce.
 */
export class Buster extends Weapon {
  private volley = 0;
  private opening = true;
  private targets: Enemy[] = [];
  private shotCd = 0;
  private mz = { x: 0, z: 0 };

  net(): number[] {
    return [this.muzzleT];
  }
  setNet(a: number[]): void {
    this.muzzleT = a[0] ?? 0;
  }

  update(dt: number, ctx: WeaponCtx): void {
    this.muzzleT = Math.max(0, this.muzzleT - dt);
    this.shotCd -= dt;
    const p = this.p;
    if (p.bank) this.bankShot(ctx);
    if (!ctx.firing || ctx.player.dead || ctx.flags.busterDisabled || ctx.player.dashing) {
      this.opening = true;
      this.shotCd = Math.max(this.shotCd, 0);
      return;
    }
    let shots = 0;
    while (this.shotCd <= 0 && shots < 3) {
      shots++;
      // Rapid Coil also speeds the buster up.
      this.shotCd += 1 / (p.rate / ctx.stats.cooldownMul);
    }
    for (let s = 0; s < shots; s++) this.fire(ctx);
  }

  // A wing round stores its initial pierce count in its unused bounce slot.
  // Once the collision loop spends one, redirect only that round, once.
  private bankShot(ctx: WeaponCtx): void {
    const b = ctx.bullets;
    for (let i = 0; i < b.count; i++) {
      if (!b.bounce[i] || b.team[i] !== Team.Player || b.owner[i] !== ctx.owner ||
          (b.kind[i] !== 0 && b.kind[i] !== 6 && b.kind[i] !== 7) || b.pierce[i] >= b.bounce[i]) continue;
      b.bounce[i] = 0;
      const x = b.x[i], z = b.z[i];
      let best = 25, target: Enemy | undefined;
      for (const e of ctx.inRadius(x, z, 5, this.targets)) {
        const d = (e.x - x) ** 2 + (e.z - z) ** 2;
        if (d < best && e.targetable && !b.hasHit(i, e.uid)) { best = d; target = e; }
      }
      if (!target || best < 1e-6) continue;
      const speed = Math.hypot(b.vx[i], b.vz[i]) / Math.sqrt(best);
      b.vx[i] = (target.x - x) * speed;
      b.vz[i] = (target.z - z) * speed;
      ctx.fx.star(x, BULLET_Y, z, 1, '#ffcd75', 0.12);
    }
  }

  private fire(ctx: WeaponCtx): void {
    const pl = ctx.player;
    const p = this.p;
    pl.muzzle(this.mz);
    const base = Math.atan2(pl.aim.z, pl.aim.x);
    const arc = THREE.MathUtils.degToRad(p.arc);
    // Hair Trigger: every Nth shot is a mega shot.
    const mega = this.megaShot(ctx);
    const size = p.size * Math.sqrt(ctx.stats.areaMul) * (mega ? 2.2 : 1);
    const evo = this.evoId;
    const color = mega ? '#ff7a2f' : evo === 'flare' ? '#ff7a2f' : evo === 'volt' ? '#7df9ff' : '#fff36b';
    const kind = evo === 'flare' ? 6 : evo === 'volt' ? 7 : 0;
    const tracer = p.tracer && ++this.volley % 6 === 0;
    const snap = p.snap && this.opening;
    this.opening = false;
    const pierce = p.pierce + (tracer ? 2 : 0) + (mega ? 5 : 0) + (ctx.combos.has('ricochet') ? 1 : 0);
    for (let i = 0; i < p.shots; i++) {
      const fan = p.shots > 1 ? (i / (p.shots - 1) - 0.5) * arc : 0;
      const lead = i === Math.floor(p.shots / 2);
      const a = base + (snap && lead ? 0 : fan + (ctx.rng.next() - 0.5) * 0.05);
      const offset = p.crossfire ? -fan * 1.8 : 0;
      ctx.bullets.spawn({
        x: this.mz.x - pl.aim.z * offset,
        z: this.mz.z + pl.aim.x * offset,
        dirX: Math.cos(a),
        dirZ: Math.sin(a),
        speed: p.speed * (snap ? 1.45 : 1),
        life: 0.75,
        radius: 0.2 * size,
        damage: p.dmg * (mega ? 4 : 1),
        knockback: mega ? 12 : p.slug && lead ? 7 : 4,
        team: Team.Player,
        color: tracer ? '#ffe9a8' : color,
        shape: tracer ? BulletShape.Lance : snap && lead ? BulletShape.Star : undefined,
        width: (evo === 'volt' ? 0.24 : 0.32) * size,
        length: tracer ? 1.5 : (evo === 'volt' ? 1.3 : 0.8) * size,
        pierce,
        bounce: p.bank && i === 0 ? pierce : 0,
        owner: ctx.owner,
        kind,
      });
    }
    this.muzzleT = 0.05;
    pl.recoil = 1;
    ctx.sound('shoot');
    ctx.particles.burst(this.mz.x, BULLET_Y, this.mz.z, {
      count: evo ? 5 : 3,
      color: evo ? color : '#fff36b',
      color2: '#ffffff',
      speed: [3, 7],
      size: [0.08, 0.16],
      life: [0.06, 0.14],
      dir: { x: pl.aim.x, z: pl.aim.z, spread: 1.2 },
    });
  }
}

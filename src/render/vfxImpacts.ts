import * as THREE from 'three';
import type { Game } from '../game/game';
import { SpritePool } from '../game/fx';
import type { BurstOptions } from '../game/particles';
import { Cell, cells, fireFrame, vfxAtlas } from './vfxAtlas';
import { ImpactPulse } from './vfxPunch';
import { renderQuality } from './quality';
import type { NoiseGovernor } from './noiseGovernor';
import { BlastVolume } from './blastVolume';
import { gfxPostUniforms } from './graphicsPost';
import { cluster } from './lightCluster';

// Inputs are authored display colours. Only modify our own working copy:
// a hero skin may have supplied a cached colour shared by several shooters.
export function friendlyTint(c: THREE.Color): THREE.Color {
  if (c.r > 0.72 && c.b > 0.6 && c.g < 0.55 && c.b - c.g > 0.16) c.setRGB(c.r, 0.57, 0.16);
  return c;
}

export const impactTuning = {
  capacity: 48,
  blastTime: 0.43,
  salvoTime: 0.57,
  salvoRadius: 1.95,
  finisherTime: 0.74,
  peakRadius: 3.6,
};

export function blastRadius(o: BurstOptions): number {
  // Smoke also travels with spent shells and quiet dust. Only hot bursts
  // have a fast launch AND sparks or shattered casing.
  if (!o.smoke || o.speed[1] < 6 || !(o.sparks || o.debris)) return 0;
  const size = 0.62 + 0.17 * o.smoke + o.size[1] * 0.85;
  // The replicated blast template requests sparks and smoke. Apply a
  // consistent floor to that tier, including reskinned missile salvos.
  const salvo = o.sparks && o.smoke >= 2;
  return Math.min(
    impactTuning.peakRadius,
    salvo ? Math.max(size, impactTuning.salvoRadius) : size,
  );
}

type Beat =
  'blast' | 'kill' | 'crit' | 'robot' | 'goo' | 'shards' | 'phase' | NonNullable<BurstOptions['flourish']>;
class Accent {
  kind: Beat = 'blast';
  x = 0;
  y = 0;
  z = 0;
  size = 1;
  angle = 0;
  age = 0;
  life = 0;
  color = new THREE.Color();
}

/** Small, persistent list of accents on events the effects bus already delivers.
 * Particle simulation, terrain scars and warning rings keep their own budgets. */
export class ImpactView {
  readonly pulse: ImpactPulse;
  private slots = Array.from({ length: impactTuning.capacity }, () => new Accent());
  private count = 0;
  private ink: SpritePool;
  private glow: SpritePool;
  // Separate short FIFO for jets. A rapid salvo must never use up hit credits.
  private jets = new Float32Array(24 * 4);
  private nextJet = 0;
  private volume?: BlastVolume;
  private comicGap = 0;
  private pending = false;

  comic() {
    if (this.comicGap <= 0 && !this.noise.calm && renderQuality.worldEffects) this.pending = true;
  }

  presentComic(enabled: boolean) {
    if (!this.pending) return;
    this.pending = false;
    if (!enabled || this.noise.calm || !renderQuality.worldEffects) return;
    this.comicGap = .9;
    const u = gfxPostUniforms.uImpact.value;
    // Nuke HUD flash may already own this tick’s flash budget. This is a
    // tone change in the same frame, capped again by renderReadability.
    if (!u.x) u.set(this.noise.flashCap, 0, .42);
  }

  constructor(
    private scene: THREE.Scene,
    private noise: NoiseGovernor,
  ) {
    this.pulse = new ImpactPulse(scene, noise);
    const map = vfxAtlas();
    this.ink = new SpritePool(scene, {
      mode: 'billboard',
      max: 160,
      map,
      frames: cells,
      renderOrder: 4,
    });
    this.glow = new SpritePool(scene, {
      mode: 'billboard',
      max: 256,
      map,
      frames: cells,
      additive: true,
      renderOrder: 5,
    });
    // Keep the dark contour out of the bloom mask. A separate sprite carries
    // the glow, so overexposure can't erase the fireball's scalloped rim.
    const ink = this.ink.mesh.material as THREE.ShaderMaterial;
    ink.blending = THREE.CustomBlending;
    ink.blendSrc = THREE.SrcAlphaFactor;
    ink.blendDst = THREE.OneMinusSrcAlphaFactor;
    ink.blendSrcAlpha = THREE.ZeroFactor;
    ink.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    this.ink.mesh.name = 'impact-ink';
    this.glow.mesh.name = 'impact-glow';
  }

  add(
    kind: Beat,
    x: number,
    y: number,
    z: number,
    size: number,
    color: THREE.ColorRepresentation,
    life: number,
  ) {
    if (!(size > 0 && life > 0) || !Number.isFinite(x + y + z)) return;
    if (kind === 'phase') this.comic();
    const major = kind === 'phase' || kind === 'evolution' || (kind === 'blast' && size >= 3);
    if (major) this.pulse.trigger(x, z, kind === 'evolution' ? 0.65 : 1);
    if (this.noise.calm && kind !== 'blast') return;
    const limit = Math.min(this.slots.length, this.noise.impactLimit(renderQuality.level));
    if (this.count >= limit && !major) return;
    // Give the salvo a core even when the preceding ring and hit stars
    // spent the last impact credit. The live cap and shot pressure still apply.
    const salvo = kind === 'blast' && size >= impactTuning.salvoRadius;
    if (!major && !salvo && !this.noise.take('impacts')) return;
    // A boss finisher should stay visible if the crowd cap falls mid-blast.
    const slot = this.count >= limit ? 0 : this.count++;
    const s = this.slots[slot];
    if (major && slot > 0) {
      this.slots[slot] = this.slots[0];
      this.slots[0] = s;
    }
    s.kind = kind;
    s.x = x;
    s.y = y;
    s.z = z;
    s.size = size;
    s.age = 0;
    s.life = life;
    s.angle = Math.round(x * 10) * 0.13 + Math.round(z * 10) * 0.47;
    friendlyTint(s.color.set(color));
    if (kind === 'kill') {
      // Warm the cut edges while retaining the hull's hue.
      s.color.r = .42 + .58 * s.color.r;
      s.color.g *= .86;
      s.color.b *= .42;
    }
  }

  clear() {
    this.volume?.dispose();
    this.volume = undefined;
    this.comicGap = 0;
    this.pending = false;
    this.count = 0;
    this.jets.fill(0);
    this.pulse.clear();
    this.ink.begin();
    this.ink.end();
    this.glow.begin();
    this.glow.end();
  }

  exhaust(x: number, y: number, z: number) {
    if (this.noise.calm || !renderQuality.streaks || this.noise.pressure > 0.75) return;
    const at = this.nextJet;
    this.nextJet = (at + 4) % this.jets.length;
    this.jets[at] = x;
    this.jets[at + 1] = y;
    this.jets[at + 2] = z;
    this.jets[at + 3] = 1;
  }

  update(dt: number) {
    this.pulse.update(dt);
    this.comicGap -= dt;
    for (let i = 3; i < this.jets.length; i += 4) {
      if (this.jets[i] > 0) this.jets[i] -= dt * 7;
    }
    for (let i = 0; i < this.count;) {
      const s = this.slots[i];
      if ((s.age += dt) < s.life) {
        i++;
        continue;
      }
      this.slots[i] = this.slots[--this.count];
      this.slots[this.count] = s;
    }
  }

  private inBlast(x: number, z: number, limit: number) {
    for (let i = 0; i < limit; i++) {
      const s = this.slots[i];
      if (s.kind === 'blast' && (x-s.x)**2 + (z-s.z)**2 < s.size*s.size) return true;
    }
    return false;
  }

  /** Called after updateLook publishes the cluster and before the GPU upload. */
  light() {
    if (!(cluster.transform.w > 0) || this.noise.calm) return;
    for (let i = 0; i < this.jets.length; i += 4) {
      const a = this.jets[i + 3];
      if (a < 0.72) continue;
      const x = this.jets[i],
        z = this.jets[i + 2];
      cluster.offer(x, 0.85, z, 2.55, 1, 0.34, 0.045, a * this.noise.alpha(x, z) * 0.7);
    }
    for (let i = 0; i < this.count; i++) {
      const s = this.slots[i];
      if (s.kind === 'kill' && s.age < .09 && renderQuality.worldEffects)
        cluster.offer(s.x, .64, s.z, 1.8, 1, .36, .07, .72 * (1 - s.age / .09) * this.noise.alpha(s.x, s.z));
      if (s.kind !== 'blast') continue;
      const k = s.age / s.life;
      const a = Math.min(1, k * 8) * (1 - k) ** 2 * this.noise.alpha(s.x, s.z);
      if (a > 0.02)
        cluster.offer(s.x, 1.3, s.z, 2.5 + s.size * 1.5, 1, 0.16 + 0.32 * (1 - k), 0.035, 1.18 * a);
    }
  }

  render(camera: THREE.Camera, game?: Game) {
    this.pulse.render(camera);
    const { ink, glow, noise } = this;
    if (this.volume) this.volume.mesh.count = 0;
    ink.begin();
    glow.begin();
    const detail = renderQuality.worldEffects && !noise.calm && noise.pressure < 0.72;
    if (detail)
      for (let i = 0; i < this.jets.length; i += 4) {
        const t = this.jets[i + 3];
        if (t <= 0) continue;
        const x = this.jets[i],
          y = this.jets[i + 1],
          z = this.jets[i + 2];
        const a = t * Math.max(0.5, noise.alpha(x, z));
        glow.push(x, y, z, 1.2 + t, 1, 0.26, 0.025, 0.52 * a, 0, Cell.Halo);
        glow.push(x, y, z, 0.4 + 0.26 * t, 1, 0.72, 0.23, a, 0.2, Cell.Star);
      }
    const limit = Math.min(this.count, noise.impactLimit(renderQuality.level));
    for (let i = 0; i < limit; i++) {
      const s = this.slots[i],
        k = s.age / s.life;
      const { x, y, z, size, color: c, angle, kind } = s;
      const a = noise.alpha(x, z) * (noise.calm ? 0.4 : 1);
      if (kind === 'blast') {
        const boost = detail && size >= impactTuning.salvoRadius ? 1.09 : 1;
        const sc = size * boost * (1 - 0.6 * (1 - k) ** 5);
        const rise = y + size * (0.12 + 0.44 * k);
        const fade = Math.max(a, detail ? 0.42 : 0) * Math.min(1, (1 - k) * 4);
        const volume = game && detail && size >= impactTuning.salvoRadius &&
          (this.volume ??= new BlastVolume(this.scene)).add(x, y, z, sc, k, angle);
        if (!volume && detail && size >= impactTuning.salvoRadius) {
          // Hot lip around the cooling central cavity.
          glow.push(x, rise, z, sc * (1.62 + 0.42 * k), 1, 0.41, 0.025, fade * 0.95, angle, Cell.Crown);
          glow.push(x, rise, z, sc * 1.6, 1, 0.75, 0.27, fade * (1 - k), 0, Cell.Halo);
        }
        if (!volume) ink.push(x, rise, z, sc * 2.13, 1, 0.89, 0.83, fade, angle, fireFrame(k));
        if (!noise.calm) {
          glow.push(x, rise, z, sc * 3.5, 1, 0.25, 0.025, a * (1 - k) * 0.32, 0, Cell.Halo);
          glow.push(x, rise, z, sc * 3, 1, 0.95, 0.66, a * (1 - 4 * k), angle, Cell.Star);
        }
        if (detail) {
          // Break the circle with tapered streaks which outrun the expanding gas.
          for (let j = 0; j < 9; j++) {
            const t = angle + j * 2.4;
            const d = size * (0.5 + 0.47 * (j % 3)) * (1 - (1 - k) ** 4);
            const q = (0.2 + size * 0.074) * (1 - 0.6 * k);
            glow.push(
              x + d * Math.cos(t),
              rise + 0.4 * k,
              z + d * Math.sin(t),
              q,
              1,
              0.64,
              0.13,
              a * (1 - k),
              -t - Math.PI / 2,
              Cell.Needle,
              5.6,
            );
          }
          if (volume) {
            glow.push(x, rise + sc*.32, z, sc*2.43, 1, .54, .12, fade*(1-k), angle, Cell.Crown);
            glow.push(x, rise + sc*.52, z, sc*2.2, 1, .86, .31, fade*(1-k), angle, Cell.Star);
            continue;
          }
          const n = size >= 3 ? 6 : 3;
          for (let j = 0; j < n; j++) {
            const t = angle + (j * 6.283) / n;
            const u = Math.max(0, k - 0.045 * (j % 3));
            const d = sc * (0.42 + u * 0.42);
            ink.push(
              x + Math.cos(t) * d,
              rise + sc * (0.15 + u * 0.33),
              z + Math.sin(t) * d,
              sc * (0.65 + 0.48 * u),
              1,
              0.74,
              0.62,
              fade,
              t,
              fireFrame(u),
            );
          }
        }
        continue;
      }
      if (noise.calm) continue;
      // The body-coloured burst already covers these corpse accents.
      if (game && (kind === 'robot' || kind === 'goo' || kind === 'shards')) continue;
      if (kind === 'kill') {
        if (this.inBlast(x, z, limit)) continue;
        for (let j = 0; j < 2; j++) {
          const t = angle + j * 2.73, d = size * (.31 + .64*k);
          ink.push(x + d*Math.cos(t), y + .35*k, z + d*Math.sin(t), size*(.24-.15*k),
            c.r, c.g, c.b, a*(1-k), -t, Cell.Needle, 2.5);
        }
        if (detail && k < .52) glow.push(x, y, z, size*1.9, 1, .55, .12, a*(1-k*1.9), angle, Cell.Star);
        continue;
      }
      const fade = a * (1 - k * k);
      const crit = kind === 'crit';
      const reward = kind === 'level' || kind === 'evolution' || kind === 'chest';
      const phase = kind === 'phase';
      const e = 1 - (1 - k) ** 3;
      if (crit || phase) {
        glow.push(x, y, z, size * 2.5, 1, 0.74, 0.22, fade, -0.32, Cell.Star);
        glow.push(x, y, z, size * 1.85, 1, 1, 0.86, fade, 0.93, Cell.Needle, 0.14);
      }
      if (detail && !crit && !phase && !reward && k < 0.55) {
        // A short split-second glint as the coloured fragments break away.
        const pop = Math.max(a, 0.64 - 0.35 * noise.pressure) * (1 - k / 0.55);
        glow.push(x, y, z, size * (1.5 + 1.35 * e), c.r, c.g, c.b, pop, angle, Cell.Crown);
        glow.push(x, y, z, size * 2.2, 1, 0.84, 0.38, pop, angle, Cell.Star);
      }
      const n = detail ? (phase ? 14 : reward ? 10 : crit ? 7 : 4) : 3;
      for (let j = 0; j < n; j++) {
        const t = angle + (j * 6.283) / n + (reward ? k * 1.4 : 0);
        const d =
          size * (reward ? 0.96 + e * (0.22 + 0.31 * (j % 2)) : 0.3 + e * (0.5 + 0.3 * (j % 2)));
        const px = x + Math.cos(t) * d,
          pz = z + Math.sin(t) * d;
        if (reward) {
          // Helical twinkles surrounding the column; keep the player's body clear.
          const py = 0.3 + (0.3 + k) * size * (1.1 + 0.45 * (j % 3));
          const alpha = (1 - k * k) * (1 - 0.55 * noise.pressure) * 0.84;
          const cool = kind === 'evolution' && j % 2 === 0;
          glow.push(
            px,
            py,
            pz,
            1.1 + 0.44 * (j % 2),
            cool ? 0.14 : 1,
            0.67,
            cool ? 1 : 0.12,
            alpha * 0.57,
            t,
            Cell.Star,
          );
          ink.push(
            px,
            py,
            pz,
            0.62,
            cool ? 0.05 : c.r,
            cool ? 0.68 : c.g,
            cool ? 1 : c.b,
            alpha,
            k * 3,
            Cell.Crystal,
            1.65,
          );
        } else if (crit || phase) {
          glow.push(
            px,
            y + 0.3 * k,
            pz,
            size * (0.14 - 0.08 * k),
            1,
            0.75,
            0.22,
            fade,
            -t - Math.PI / 2,
            Cell.Needle,
            4,
          );
        } else {
          const py = y + size * 3.2 * k * (1 - k) - k * k * y;
          const frame = kind === 'robot' ? Cell.Gear : kind === 'goo' ? Cell.Slime : Cell.Crystal;
          ink.push(
            px,
            py,
            pz,
            (0.39 + 0.15 * (j % 2)) * size,
            c.r,
            c.g,
            c.b,
            fade,
            t + k * 3,
            frame,
            kind === 'shards' ? 1.8 : 1,
          );
        }
      }
    }
    // Equipped launcher pods stay on their owner's flanks between salvos.
    // Draw them last so actual impacts always get first claim on the pools.
    if (detail && noise.pressure < 0.25 && game?.isCombatMode) {
      const right = camera.matrixWorld.elements;
      for (const hero of game.heroes) {
        if (hero.left || hero.player.dead || !hero.player.rig.root.visible) continue;
        for (const w of hero.weapons) {
          if (w.def.id !== 'missiles') continue;
          const p = hero.player.rig.root.position;
          const a = Math.min(1, (0.25 - noise.pressure) * 8);
          for (let side = -1; side <= 1; side += 2) {
            const x = p.x + side * 1.47 * right[0], z = p.z + side * 1.47 * right[2];
            const y = p.y + 0.89 + 0.085 * Math.sin(5 * game.animTime + side);
            ink.push(x, y, z, 0.94, 1, 1, 1, a, -side * 0.41, Cell.Pod, 1.31);
            glow.push(x - side * 0.18 * right[0], y - 0.58, z - side * 0.18 * right[2],
              1.02, 1, 0.37, 0.06, 0.71 * a, 0, Cell.Halo);
          }
          break;
        }
      }
    }
    this.volume?.end();
    ink.end();
    glow.end();
  }
}

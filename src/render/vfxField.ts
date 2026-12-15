import * as THREE from 'three';
import { biomeForStage } from '../data/biomes';
import { weatherSettings, fxQuality } from '../game/ambience';
import { Wake, wakeFor } from '../game/bulletShapes';
import { BULLET_Y, Team } from '../game/bullets';
import { streaks } from '../game/streaks';
import { trails, TrailStyle } from '../game/trails';
import { friendlyTint } from './vfxImpacts';
import { SpritePool } from '../game/fx';
import type { Game } from '../game/game';
import { access } from '../game/settings';
import { shotColor } from '../game/heroLooks';
import { cluster } from './lightCluster';
import { noiseFor } from './noiseGovernor';
import { postfx } from './postfx';
import { renderQuality } from './quality';
import { Cell, cells, vfxAtlas } from './vfxAtlas';

export const fieldTuning = {
  maxLitShots: 96,
  maxAccents: 128,
  light: 0.82,
  radius: 2.65,
  weather: 1,
  arcLife: 0.72,
  maxArcSegments: 180,
};

const views = new WeakMap<THREE.Scene, FieldView>();

/** Add before the cluster DataTexture is uploaded. The legacy light picker
 * already supplies fill. Match each hot core to its own owner and shot colour,
 * independent of the packing order of the gem, star and other instance pools. */
export function renderField(game: Game, alpha: number, held: boolean): void {
  let view = views.get(game.scene);
  if (!view) views.set(game.scene, (view = new FieldView(game.scene)));
  if (!held) {
    view.volleys(game, alpha);
    if (trails.enabled && renderQuality.streaks && game.heroes?.length) {
      view.charge(game);
      if (renderQuality.worldEffects && !access.reduceFlash && !noiseFor(game.scene).calm && cluster.transform.w > 0) {
        for (let i = 0; i < game.flashes?.length; i++) {
          const m = game.flashes[i];
          if (!m.visible) continue;
          const p = m.position;
          const hero = game.heroes[i]?.player;
          if (hero && hero.recoil > .08) {
            const a = hero.aim;
            const sweep = .36 * Math.min(1, hero.recoil);
            trails.seg(p.x - a.x*.5 + a.z*sweep, p.y+.36, p.z - a.z*.5 - a.x*sweep,
              p.x, p.y+.16, p.z, .012, .19, 0x4efee5, .065);
          }
          cluster.offer(p.x, p.y, p.z, 3.3, 1, .41, .06, 1.3 * Math.min(1, m.scale.z));
        }
      }
    }
  }
  game.fx.impact.light();
  view.air(game);
}

// Snapshot rebuilds replace the arrays. Hash the transmitted, quantized
// jag, not the object address or the presence of another, older volley.
export class IonHistory {
  private keys = new Int32Array(64);
  private until = new Float64Array(64);
  private next = 0;
  private tick = -1;
  private left = 0;

  fresh(packet: readonly number[], clock: number): boolean {
    let key = packet.length;
    for (let i = 0; i < Math.min(12, packet.length); i++) key = Math.imul(key ^ Math.round(packet[i]*100), 16777619);
    for (let i = 0; i < this.keys.length; i++) if (this.keys[i] === key && this.until[i] > clock) return false;
    this.keys[this.next] = key;
    this.until[this.next] = clock + .26;
    this.next = (this.next + 1) % this.keys.length;
    return true;
  }

  draw(scene: THREE.Scene, bolts: readonly {pts: readonly number[]}[], evolved: boolean) {
    const noise = noiseFor(scene);
    if (!trails.enabled || noise.calm || !renderQuality.streaks) return;
    const pressure = noise.pressure;
    if (this.tick !== trails.clock) {
      if (this.tick > trails.clock) this.until.fill(0);
      this.tick = trails.clock;
      this.left = Math.floor(fieldTuning.maxArcSegments * (1 - pressure * .75));
    }
    const life = fieldTuning.arcLife * (1 - .5 * pressure);
    for (const bolt of bolts) {
      const packet = bolt.pts;
      if (!this.fresh(packet, trails.clock)) continue;
      for (let i = 0; i + 5 < packet.length; i += 6) {
        if (this.left-- <= 0) return;
        const x = packet[i],
          y = packet[i + 1],
          z = packet[i + 2];
        const u = packet[i + 3],
          v = packet[i + 4],
          t = packet[i + 5];
        trails.seg(
          x,
          y,
          z,
          u,
          v,
          t,
          0.37,
          0.28,
          evolved ? 0x12ffdd : 0x007aff,
          life,
          TrailStyle.Glow,
        );
        if (pressure < 0.5)
          trails.seg(x, y, z, u, v, t, 1.04, 0.81, 0x004aff, life * 0.85, TrailStyle.Soft);
        // Each transmitted hop comprises six segments. Strike only its
        // endpoint, with two short tapered sparks in the impact plane.
        if ((i + 6) % 36 === 0 && pressure < 0.65) {
          trails.seg(u, v, t, u - 0.46, v + 0.81, t + 0.2, 0.19, 0.01, 0x30baff, 0.21);
          trails.seg(u, v, t, u + 0.57, v + 0.48, t - 0.2, 0.14, 0.01, 0xb3faff, 0.17);
        }
      }
    }
  }
}

const ionHistory = new WeakMap<THREE.Scene, IonHistory>();
export function ionTrails(scene: THREE.Scene, bolts: readonly {pts: readonly number[]}[], evolved: boolean) {
  let history = ionHistory.get(scene);
  if (!history) ionHistory.set(scene, history = new IonHistory());
  history.draw(scene, bolts, evolved);
}

function wrap(v: number, half: number): number {
  const span = half * 2;
  return v - Math.floor((v + half) / span) * span;
}

class FieldView {
  private shots: SpritePool;
  private weather: SpritePool;
  private color = new THREE.Color();
  private lastCharge = -1;

  // Keep the charged coils visible between volleys, including when the
  // nearest target is out of range. Never draw a link to an unhit enemy.
  charge(g: Game): void {
    const t = trails.clock;
    if (t >= this.lastCharge && t - this.lastCharge < 0.1) return;
    this.lastCharge = t;
    const noise = noiseFor(g.scene);
    if (noise.calm || noise.pressure > 0.46) return;
    for (const h of g.heroes) {
      if (h.left || h.player.dead) continue;
      for (const w of h.weapons) {
        if (w.def.id !== 'lightning') continue;
        const { x, z } = h.player;
        const color = w.evolved ? 0x4effec : 0x16baff;
        for (let side = -1; side <= 1; side += 2) {
          const phase = Math.sin(t * 11 + side);
          let px = x + side * 0.59,
            py = 1.68,
            pz = z;
          for (let j = 1; j <= 5; j++) {
            const d = j / 5;
            const u = x + side * (0.59 + d * (1.12 + 0.2 * phase) + (j % 2) * 0.31);
            const v = 1.68 + d * (1.18 + 0.42 * phase) - (j % 2) * 0.18;
            const nextZ = z + d * (0.48 * phase - 0.24);
            trails.seg(px, py, pz, u, v, nextZ, 0.17, 0.16 - d * 0.09, color, 0.18, TrailStyle.Glow);
            if (noise.pressure < 0.2) {
              trails.seg(px, py, pz, u, v, nextZ, 0.48, 0.31, 0x008dff, 0.21, TrailStyle.Soft);
              if (j === 3) {
                const fork = u + side * 0.51;
                trails.seg(u, v, nextZ, fork, v - 0.17, nextZ, 0.1, 0.066, color, 0.19);
                trails.seg(fork, v - 0.17, nextZ, fork + side * 0.24, v + 0.01, nextZ, 0.066, 0.01, color, 0.19);
              }
            }
            px = u;
            py = v;
            pz = nextZ;
          }
        }
      }
    }
  }

  constructor(scene: THREE.Scene) {
    const map = vfxAtlas();
    this.shots = new SpritePool(scene, {
      mode: 'flat',
      map,
      frames: cells,
      max: 512,
      additive: true,
      renderOrder: 4,
    });
    this.weather = new SpritePool(scene, {
      mode: 'billboard',
      map,
      frames: cells,
      max: 220,
      additive: true,
      renderOrder: 6,
    });
    this.shots.mesh.name = 'projectile-light';
    this.weather.mesh.name = 'weather-light';
  }

  volleys(g: Game, alpha: number) {
    const noise = noiseFor(g.scene),
      b = g.bullets,
      shots = this.shots;
    shots.begin();
    const high = renderQuality.worldEffects && !noise.calm;
    const accentLimit = high
      ? Math.round(fieldTuning.maxAccents * (1 - 0.75 * noise.pressure))
      : 20;
    let count = 0;
    for (let i = 0; i < b.count && count < accentLimit; i++) {
      if (b.team[i] !== Team.Player) continue;
      const x = b.px[i] + (b.x[i] - b.px[i]) * alpha,
        z = b.pz[i] + (b.z[i] - b.pz[i]) * alpha;
      if (Math.abs(x - noise.x) > 25 || Math.abs(z - noise.z) > 18) continue;
      const fade = Math.min(1, 0.4 + b.age[i] * 12, b.life[i] * 12.5);
      const w = b.width[i] * fade,
        len = b.length[i] * fade;
      if (w < 0.04 || len < 0.04) continue;
      const angle = Math.atan2(b.vz[i], b.vx[i]);
      const hex = b.colorHex(i);
      const skin = shotColor(b.owner[i], this.color.setHex(hex), Math.round(angle * 3) + 64);
      const { r: red, g: green, b: blue } = friendlyTint(this.color.copy(skin));
      const a = noise.alpha(x, z) * (noise.calm ? 0.38 : 1);
      const family = wakeFor(b.shape[i], hex, b.width[i], b.length[i]);
      const charged = family === Wake.Coil || family === Wake.Lance;
      const y = BULLET_Y + 0.025;
      const rot = -angle - Math.PI / 2;
      const scale = Math.min(1.6, w + 0.2);
      if (cluster.transform.w > 0 && count < fieldTuning.maxLitShots && !noise.calm) {
        cluster.offer(
          x,
          0.92,
          z,
          fieldTuning.radius + scale,
          red * red,
          green * green,
          blue * blue,
          fieldTuning.light * (charged ? 1.35 : 1) * a * fade,
        );
      }
      count++;
      shots.push(x, y, z, scale * 3.7, red, green, blue, 0.53 * a, rot, Cell.Halo);
      const speed = Math.sqrt(b.vx[i] ** 2 + b.vz[i] ** 2);
      const trail =
        Math.min(b.age[i] * speed, (charged ? 2.9 : family === Wake.Buckshot ? 1.3 : 2.15) + w) *
        fade;
      if (trail < 0.06) continue;
      const back = (len * 0.22 + trail * 0.42) / speed;
      const frame = family === Wake.Bolt ? Cell.Arc : charged ? Cell.Wake : Cell.Meteor;
      const width = scale * (charged ? 2 : family === Wake.Buckshot ? 0.62 : 1.15);
      shots.push(
        x - b.vx[i] * back,
        y,
        z - b.vz[i] * back,
        width,
        red,
        green,
        blue,
        a * 0.89,
        rot,
        frame,
        trail / width,
      );
      if (!high) continue;
      if (speed > 18 && trails.enabled && count <= 40 && noise.pressure < .65) {
        const duration = Math.min(.069, b.age[i], 2.5/speed);
        const tailX = x - b.vx[i]*duration, tailZ = z - b.vz[i]*duration;
        trails.seg(tailX, y, tailZ, x, y, z, .008, Math.min(.35,w*.92), charged ? 0x26edff : 0xff631b, .062);
        trails.seg(tailX, y, tailZ, x, y, z, .008, Math.min(.17,w*.47), 0xfff7cb, .043);
      }
      if (family === Wake.Star || family === Wake.Coil) {
        shots.push(x, y, z, scale * 2.15, red, green, blue, a, angle + b.age[i] * 6, Cell.Crown);
      } else if (family === Wake.Flame) {
        shots.push(x, y, z, w * 1.65, 1, 0.73, 0.31, a, rot, Cell.Meteor, (1.6 * len) / w);
      } else {
        shots.push(x, y, z, w * 1.35, 1, 0.98, 0.79, 0.95 * a, rot, Cell.Needle, len / w);
      }
    }
    if (high && trails.enabled) {
      const heads = streaks.rockets;
      for (let i = 0; i < streaks.rocketFloats && count < accentLimit; i += 4, count++) {
        const x = heads[i], z = heads[i + 1], dx = heads[i + 2], dz = heads[i + 3];
        const rot = -Math.atan2(dz, dx) - Math.PI / 2;
        const a = 1 - 0.42 * noise.pressure;
        // A compact ignition star while a missile clears the launcher.
        // Keep the jet attached even before the first trail upload.
        shots.push(x - 0.38 * dx, 1.08, z - 0.38 * dz, 0.48, 1, 0.32, 0.034, a, rot, Cell.Meteor, 2.7);
        if (streaks.ignition[i / 4])
          shots.push(x - 0.22 * dx, 1.12, z - 0.22 * dz, 0.94, 1, 0.74, 0.21, a, rot, Cell.Star);
        // Swept fins at the exhaust and a short, pointed hot cap on the nose.
        shots.push(x - 0.19 * dx, 1.1, z - 0.19 * dz, 1.06, 1, 0.48, 0.04, a, rot, Cell.Wake, 0.78);
        shots.push(x + 0.29 * dx, 1.1, z + 0.29 * dz, 0.37, 1, 0.7, 0.18, a, rot, Cell.Needle, 1.5);
      }
    }
    shots.end();
  }

  air(g: Game) {
    const pool = this.weather,
      noise = noiseFor(g.scene);
    const biome = biomeForStage(g.arenaStage);
    const city = biome.id === 'neon',
      rain = g.ambience.rain;
    const weather = g.ambience.raining ? 'rain' : biome.weather;
    const density = weatherSettings.enabled
      ? fxQuality.ambience * g.ambience.density * fieldTuning.weather
      : 0;
    pool.begin();
    if (density > 0 && !noise.calm) {
      const t = g.animTime,
        cx = g.playerPos.x,
        cz = g.playerPos.z;
      const budget = density * (1 - 0.72 * noise.pressure);
      const snow = weather === 'snow',
        ember = weather === 'embers' || weather === 'ash';
      const flies = weather === 'fireflies' || weather === 'pollen',
        wind = weather === 'wind';
      const wet = weather === 'rain';
      const n = Math.floor(
        budget *
          (wet ? 145 * rain : snow ? 126 : ember ? 137 : wind ? 28 : flies ? 54 : city ? 44 : 0),
      );
      // Stratified positions in a wrapping volume. The phase, hue and size
      // are stable at every quality and draw rate, including during pauses.
      for (let i = 0; i < n; i++) {
        const seed = (g.seed & 1023) + i,
          phase = seed * 2.39996;
        const wave = Math.sin(t * 1.6 + phase),
          variant = 0.5 + 0.5 * Math.sin(phase * 17.4);
        const fall = wet ? -22 : snow ? -1.4 : ember ? 1.7 : wind ? 0 : 0.17;
        const height = wet || snow ? 10 : ember ? 6 : 4;
        const y = wrap(seed * 3.79 + t * fall + wave * 0.33, height * 0.5) + height * 0.5;
        // Reset each wind ribbon at zero opacity. Multiplying the changing
        // gust direction by the whole run clock would fling late-stage trails.
        const cycle = wind ? wrap(t + phase, 1.25) : 0;
        const gust = wind ? cycle * (5 + g.ambience.wind.s) : 0;
        const dx = wind ? gust * g.ambience.wind.x : t * (wet ? -2.6 : 0.48);
        const dz = wind ? gust * g.ambience.wind.z : t * 0.23;
        const x = cx + wrap(seed * 15.278 + Math.sin(phase * 3) * 5 + dx + wave * 0.62 - cx, 19);
        const z = cz + wrap(seed * 9.381 + Math.sin(phase * 7) * 5 + dz - cz, 14);
        const a = noise.alpha(x, z) * Math.min(1, y * 2, (height - y) * 1.2);
        if (wet) {
          pool.push(
            x,
            y,
            z,
            0.115 + variant * 0.07,
            0.47,
            0.8,
            1,
            a * 0.59,
            -0.21,
            Cell.Needle,
            6 + variant * 8,
          );
        } else if (snow) {
          pool.push(
            x,
            y,
            z,
            0.2 + variant * 0.45,
            0.8,
            0.95,
            1,
            a * 0.8,
            phase + t * 0.6,
            Cell.Snow,
          );
        } else if (ember) {
          const cinder = i % 3 === 0;
          pool.push(
            x,
            y,
            z,
            cinder ? 0.14 + 0.12 * variant : 0.36 + 0.46 * variant,
            1,
            0.44 + 0.28 * variant,
            0.08,
            a,
            0.63 * wave,
            cinder ? Cell.Needle : Cell.Star,
            cinder ? 2.9 : 1.45,
          );
          if (cinder) pool.push(x, y, z, 1.82, 1, 0.23, 0.03, a * 0.46, 0, Cell.Halo);
        } else if (wind) {
          const curl = i % 2 === 0;
          pool.push(
            x,
            y,
            z,
            curl ? 1.32 : 0.13,
            0.6,
            0.93,
            1,
            a * (curl ? 0.43 : 0.39) * Math.min(1, (1.25 - Math.abs(cycle)) * 3),
            Math.atan2(g.ambience.wind.x, g.ambience.wind.z),
            curl ? Cell.Ribbon : Cell.Needle,
            curl ? 4.7 : 18,
          );
        } else {
          const a1 = a * (0.62 + 0.38 * wave) * (weather === 'pollen' ? 0.59 : 0.82);
          pool.push(
            x,
            y,
            z,
            0.29 + variant * 0.46,
            city ? 0.28 : 1,
            0.94,
            city ? 1 : 0.37,
            a1,
            phase,
            Cell.Star,
          );
          pool.push(
            x,
            y,
            z,
            1.05 + variant,
            city ? 0.07 : 0.74,
            0.93,
            city ? 1 : 0.15,
            a1 * (0.12 + 0.26 * postfx.night),
            0,
            Cell.Halo,
          );
        }
      }
      if (city || ember || snow || wind) {
        for (let i = 0; i < Math.ceil(budget * (city ? 4 : wind ? 6 : 8)); i++) {
          const x = cx + wrap(i * 13.43 + t * 0.41 - cx, 19);
          const z = cz + wrap(i * 7.18 - cz, 13);
          const a = noise.alpha(x, z);
          const cool = i % 2 === 0;
          pool.push(
            x,
            1.85,
            z,
            (city ? 5.5 : 8.5) + 1.8 * Math.sin(t * 0.45 + i),
            ember ? 1 : city ? (cool ? 0.13 : 0.65) : 0.64,
            ember ? 0.21 : city ? (cool ? 0.79 : 0.18) : 0.84,
            ember ? 0.05 : 1,
            a * (city ? 0.12 : ember ? 0.14 : 0.1),
            0.09,
            Cell.Mist,
            0.38,
          );
        }
      }
    }
    pool.end();
  }
}

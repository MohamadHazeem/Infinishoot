import { noiseFor, type NoiseGovernor } from '../render/noiseGovernor';
import * as THREE from 'three';
import { Rng } from '../core/rng';
import { commit, instanceMatrix } from '../render/instancing';
import { viewCull } from '../render/viewCull';
import { createRetroMaterial, retroGlobals } from '../render/retroMaterial';
import { StylisedLight } from '../render/stylisedLight';
import { GrassField, wildflowers } from '../render/terrainGrass';
import { pathCover, type TerrainGrid } from '../world/terrain';
import { Surfaces, inPatch } from '../render/surfaces';
import type { Particles } from './particles';
import { biomeKey, type BiomeDef, type Weather as BiomeWeather } from '../data/biomes';

/**
 * Living environments, purely cosmetic and local to each machine:
 * - weather motes that drift in a box around the camera (meadow pollen,
 *   desert sand in gusts, mountain snow, volcano embers, factory confetti,
 *   sky-ruin wind streaks, autumn leaves, desert fireflies, aurora glow, ash);
 *   each biome names its weather in src/data/biomes.ts
 * - rain on some meadow and peaks stages (streaks, ground splashes, pond
 *   ripples, a darker sky and the odd lightning flash)
 * - grass tufts on the meadow that sway in the wind and bend away from
 *   whoever walks through them
 * - animated surfaces (water, lava, ice: src/render/surfaces.ts).
 */

type Weather = BiomeWeather | 'rain';

/** Test links can force the weather: 'rain', 'clear' (never rain) or null (seeded roll). */
export const weatherForce: { mode: 'rain' | 'clear' | null } = { mode: null };

export const rainTuning = {
  /** Chance that a stage of this biome is a rainy one. */
  chance: { meadow: 0.35, peaks: 0.3, neon: 0.6 } as Record<string, number>,
  /** Seconds to fade the rain in at the start of a stage. */
  fadeIn: 4,
  /** Sky darkening at full rain (0..1). */
  dark: 0.6,
  /** Seconds between lightning flashes (min, max), only in heavy rain. */
  bolt: [7, 18] as [number, number],
  flash: 0.8,
  /** Flash strength with REDUCE FLASHING on. */
  flashReduced: 0.1,
};

/** Is this stage rainy? Deterministic from the stage seed, so co-op machines agree. Pure, for tests. */
export function rollRain(biomeId: string, seed: number, chance = rainTuning.chance[biomeId] ?? 0): boolean {
  if (chance <= 0) return false;
  return new Rng((seed ^ 0x2a1b9c) >>> 0).next() < chance;
}

/** Lightning brightness `t` seconds after a strike: two quick flickers then a fade. Pure, for tests. */
export function flashCurve(t: number, reduced = false): number {
  if (t < 0 || t > 0.45) return 0;
  if (reduced) return 1 - t / 0.45;
  if (t < 0.06) return 1;
  if (t < 0.12) return 0.25;
  if (t < 0.2) return 0.75;
  return 0.75 * (1 - (t - 0.2) / 0.25);
}

let motionQuery: MediaQueryList | null = null;
/** Cached query (matchMedia() every frame built a new MediaQueryList each time). */
const reducedMotion = () => typeof matchMedia === 'function' && (motionQuery ??= matchMedia('(prefers-reduced-motion: reduce)')).matches;
const RAIN_SKY = new THREE.Color(0.36, 0.42, 0.6);
const RAIN_FOG = new THREE.Color('#7f93b8');


interface WeatherStyle {
  count: number;
  colors: string[];
  /** Box half-extents around the camera target. */
  w: number;
  d: number;
  y: [number, number];
  /** Base velocity (x, y, z) and wobble amplitude. */
  vel: [number, number, number];
  wobble: number;
  /** Mote size (x, y, z) in metres. */
  size: [number, number, number];
}

const STYLES: Record<Weather, WeatherStyle> = {
  sprinkles: { count: 110, colors: ['#ff7eb6', '#ffcd75', '#73eff7', '#a7f070'], w: 24, d: 18, y: [0, 10], vel: [0.25, -0.9, 0.1], wobble: 0.6, size: [0.055, 0.055, 0.18] },
  bubbles: { count: 85, colors: ['#73eff7', '#c8f8f0', '#41a6f6'], w: 24, d: 18, y: [0, 9], vel: [0.2, 0.85, 0.1], wobble: 0.5, size: [0.1, 0.1, 0.1] },
  pollen: { count: 90, colors: ['#fff4a0', '#ffffff', '#ffd6f0'], w: 24, d: 18, y: [0.4, 4], vel: [0.35, 0.05, 0.15], wobble: 0.6, size: [0.07, 0.07, 0.07] },
  sand: { count: 170, colors: ['#ffd0a0', '#ffb36b', '#ffe9c4'], w: 26, d: 18, y: [0.15, 2.6], vel: [9, 0, 1.5], wobble: 0.4, size: [0.55, 0.035, 0.035] },
  snow: { count: 240, colors: ['#ffffff', '#d8f0ff', '#f4f4f4'], w: 24, d: 18, y: [0, 12], vel: [0.5, -1.3, 0.2], wobble: 0.5, size: [0.09, 0.09, 0.09] },
  embers: { count: 150, colors: ['#ff7a2f', '#ffd23f', '#ff4d5e', '#566c86'], w: 24, d: 18, y: [0, 9], vel: [0.2, 1.4, 0.1], wobble: 0.7, size: [0.08, 0.08, 0.08] },
  // Neon City (dry nights): glowing dust drifting up through the sign light.
  neon: { count: 110, colors: ['#ff4fd8', '#4ff2ff', '#ffe95e', '#9a7aff'], w: 24, d: 18, y: [0.2, 7], vel: [0.1, 0.5, 0.1], wobble: 0.5, size: [0.06, 0.06, 0.06] },
  // Sky Fortress: short blue wisps riding the wind (velocity comes from `Ambience.wind`).
  wind: { count: 120, colors: ['#6298ad', '#5188ab', '#78abbc'], w: 26, d: 18, y: [0.3, 6], vel: [1, 0, 0], wobble: 0.3, size: [0.35, 0.023, 0.023] },
  rain: { count: 330, colors: ['#a9cdee', '#c8e2f6', '#8fb8e0'], w: 22, d: 17, y: [0, 13], vel: [-3, -26, 2], wobble: 0, size: [0.045, 0.9, 0.045] },
  confetti: { count: 140, colors: ['#ff5a4a', '#ffcd3a', '#3b8cff', '#38c868', '#ffffff', '#ff9a3a'], w: 24, d: 18, y: [0, 10], vel: [0.4, -1.1, 0.2], wobble: 0.9, size: [0.14, 0.02, 0.1] },
  leaves: { count: 110, colors: ['#ef7d57', '#ffb627', '#e2563c', '#ffcd75'], w: 24, d: 18, y: [0, 9], vel: [1.2, -1.0, 0.4], wobble: 1.1, size: [0.16, 0.02, 0.12] },
  fireflies: { count: 70, colors: ['#e8ff8a', '#a7f070', '#fff4a0'], w: 22, d: 16, y: [0.3, 3.2], vel: [0.15, 0, 0.1], wobble: 0.9, size: [0.09, 0.09, 0.09] },
  aurora: { count: 160, colors: ['#73eff7', '#a7f070', '#b8a8ff', '#ffffff'], w: 24, d: 18, y: [1, 13], vel: [0.25, 0.45, 0.1], wobble: 0.6, size: [0.07, 0.6, 0.07] },
  ash: { count: 190, colors: ['#9a949e', '#c8c4c8', '#6a6670', '#ff7a2f'], w: 24, d: 18, y: [0, 11], vel: [0.5, -0.7, 0.2], wobble: 0.6, size: [0.1, 0.03, 0.1] },
};

/** Weathers whose motes blow in gusts and point along the wind. */
const GUSTY: ReadonlySet<Weather> = new Set<Weather>(['sand']);
/** Flat motes that tumble as they fall. */
const TUMBLE: ReadonlySet<Weather> = new Set<Weather>(['confetti', 'leaves', 'ash']);

const MAX_MOTES = 340;

/** Quality preset scale for weather (set by settings). */
export const fxQuality = { ambience: 1 };
/** SETTINGS > WEATHER: off hides rain, snow and other motes, the rain darkening and lightning (cosmetic, local). */
export const weatherSettings = { enabled: true };
const MAX_TUFTS = 1100;

export class Ambience {
  private motes: THREE.InstancedMesh;
  private flowers: THREE.InstancedMesh;
  private grass?: GrassField;
  private weather: Weather | null = null;
  private style: WeatherStyle | null = null;
  private x = new Float32Array(MAX_MOTES);
  private y = new Float32Array(MAX_MOTES);
  private z = new Float32Array(MAX_MOTES);
  private ph = new Float32Array(MAX_MOTES);
  private tx = new Float32Array(MAX_TUFTS);
  private tz = new Float32Array(MAX_TUFTS);
  private ts = new Float32Array(MAX_TUFTS);
  private tr = new Float32Array(MAX_TUFTS);
  private bendX = new Float32Array(MAX_TUFTS);
  private bendZ = new Float32Array(MAX_TUFTS);
  private light: StylisedLight;
  /** Tuft colours (rgb); visible tufts are packed to the front of the instance buffers each frame. */
  private tCol = new Float32Array(MAX_TUFTS * 3);
  private nTufts = 0;
  private t = 0;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();
  /** 0..1 strength multiplier (quality preset / accessibility). */
  private intensity = 1;
  // The deck flags carry the wind cue. Thin both the motes and the fine
  // weather pass without overwriting the user's density on stage changes.
  get density(): number { return this.intensity * (this.biomeId === 'sky' ? .09 : 1); }
  set density(value: number) { this.intensity = value; }
  /** Water, lava and ice surfaces of the current stage. */
  readonly surfaces: Surfaces;
  /** Rain intensity right now, 0..1 (the sound lane's ambience can follow it). */
  rain = 0;
  /** Lightning brightness right now, 0..1. */
  flash = 0;
  /** Lightning strikes so far (watch it change to play thunder). */
  strikes = 0;
  /** How far the last strike was, 0 = overhead .. 1 = far (thunder delay and volume). */
  strikeDist = 0;
  /** Boss-fight storm 0..1 (lane v3r6-boss, src/game/bossSkyDrop.ts): motes blow harder and thicker, tufts sway wider. */
  storm = 0;
  /** A storm lightning flash (any weather), seconds into it (-1 = none). */
  private stormT = -1;
  private stormF = 0;
  /** Sky Fortress wind (direction and acceleration), set every frame by the look system. */
  readonly wind = { x: 1, z: 0, s: 0 };
  /** REDUCE FLASHING: lightning becomes a faint, smooth glow (set from settings each frame). */
  reduceFlash = false;
  private biomeId = '';
  private biome: BiomeDef | null = null;
  private seed = 0;
  private weatherRng = new Rng(1);
  private rainy = false;
  private rainT = 0;
  private boltT = 8;
  private flashT = -1;
  private fall = new THREE.Quaternion();
  private down = new THREE.Vector3();
  private yAxis = new THREE.Vector3(0, 1, 0);

  private noise: NoiseGovernor;

  constructor(private scene: THREE.Scene) {
    this.noise = noiseFor(scene);
    this.light = new StylisedLight(scene);
    this.surfaces = new Surfaces(scene);
    this.motes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), createRetroMaterial({ unlit: 1 }), MAX_MOTES);
    this.motes.setColorAt(0, this.c.set('#ffffff'));
    // The tall flowers keep a spring after a walker passes. Dense grass
    // underneath is arena-owned and displaced entirely on the GPU.
    this.flowers = new THREE.InstancedMesh(wildflowers(), createRetroMaterial({ vertexColors: true, unlit: .26 }), MAX_TUFTS);
    this.flowers.receiveShadow = true;
    this.flowers.setColorAt(0, this.c.set('#4fd36a'));
    for (const m of [this.motes, this.flowers]) {
      m.frustumCulled = false;
      m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
    }
  }

  /**
   * New arena: pick the biome's weather and scatter grass (where the biome
   * has tufts). `blocked(x, z)` keeps tufts out of walls.
   */
  load(biome: BiomeDef, seed: number, halfSize: number, blocked: (x: number, z: number) => boolean): void {
    const biomeId = biome.id;
    this.biomeId = biomeId;
    this.scene.userData.skyBiome = biomeKey(biome);
    this.light.biome = biomeId;
    this.biome = biome;
    this.grass = undefined;
    this.seed = seed;
    this.weatherRng = new Rng(seed ^ 0x4a1f);
    const f = weatherForce.mode;
    this.rainy = f === 'rain' ? biomeId !== 'magma' : f === 'clear' ? false : rollRain(biomeId, seed, biome.rain);
    this.rainT = 0;
    this.rain = 0;
    this.flash = 0;
    this.flashT = -1;
    this.boltT = rainTuning.bolt[0];
    this.setupMotes();
    const rng = new Rng(seed ^ 0x51ed27);
    this.nTufts = 0;
    if (biome.tufts) {
      const petals = biome.id === 'ruins' ? ['#66ffdf', '#ff8097', '#8cdaf7'] :
        biome.variant === 'haunted' ? ['#f8bbff', '#cda2ff', '#adfdb5'] :
        biome.variant === 'autumn' ? ['#fff491', '#ff8450', '#fffbd6'] : ['#ff8991', '#fffdf5', '#ffe673', '#fffdf5', '#beb2ff'];
      const lim = halfSize - 3;
      for (let k = 0; k < MAX_TUFTS * 3 && this.nTufts < MAX_TUFTS; k++) {
        const x = rng.range(-lim, lim);
        const z = rng.range(-lim, lim);
        if (blocked(x, z) || (Math.abs(x) < 3 && Math.abs(z) < 3)) continue;
        const i = this.nTufts++;
        this.tx[i] = x;
        this.tz[i] = z;
        this.ts[i] = rng.range(0.7, 1.4);
        this.tr[i] = rng.next() * Math.PI * 2;
        this.bendX[i] = this.bendZ[i] = 0;
        this.c.set(rng.pick(petals)).toArray(this.tCol, i * 3);
      }
    }
  }

  /** Scatter the motes for the current weather (rain replaces the biome's own motes). */
  private setupMotes(): void {
    this.weather = this.rainy ? 'rain' : (this.biome?.weather ?? null);
    this.style = this.weather ? STYLES[this.weather] : null;
    const rng = new Rng(this.seed ^ 0x51ed27);
    if (!this.style) return;
    const st = this.style;
    for (let i = 0; i < st.count; i++) {
      this.x[i] = rng.range(-st.w, st.w);
      this.y[i] = rng.range(st.y[0], st.y[1]);
      this.z[i] = rng.range(-st.d, st.d);
      this.ph[i] = rng.next() * Math.PI * 2;
      this.c.set(rng.pick(st.colors));
      if (this.biomeId === 'sky' && this.rainy) this.c.multiplyScalar(.53);
      this.motes.setColorAt(i, this.c);
    }
    if (this.motes.instanceColor) commit(this.motes.instanceColor, st.count);
  }

  /** Turn this stage's rain on or off (the title screen stays dry). */
  setRain(on: boolean): void {
    on = on && this.biomeId !== 'magma';
    if (on === this.rainy) return;
    this.rainy = on;
    this.rain = 0;
    this.rainT = 0;
    this.setupMotes();
  }

  get raining(): boolean {
    return this.rainy;
  }

  /** Build the stage's animated surfaces (call after `load`, once the arena exists). */
  loadSurfaces(arena: { terrain?: TerrainGrid; group?: THREE.Group; halfSize: number; hazards: readonly { x: number; z: number; r: number; kind: string }[] }, blocked: (x: number, z: number) => boolean, fx: Particles | null): void {
    if (this.biome) this.surfaces.load(this.biome, this.seed, arena, blocked, fx);
    const grid = arena.terrain;
    if (grid && arena.group && this.biome && !grid.grass) {
      grid.grass = new GrassField(arena.group, this.biome, grid, blocked, this.surfaces.patches);
    }
    this.grass = grid?.grass;
    // Flowers grow near the verge but never through ponds, decks or a path.
    let k = 0;
    for (let i = 0; i < this.nTufts; i++) {
      if (grid && (pathCover(grid, this.tx[i], this.tz[i]) > .51 || grid.heights?.site(this.tx[i], this.tz[i]))) continue;
      if (inPatch(this.surfaces.patches, this.tx[i], this.tz[i], 'water')) continue;
      this.tx[k] = this.tx[i];
      this.tz[k] = this.tz[i];
      this.ts[k] = this.ts[i];
      this.tr[k] = this.tr[i];
      this.bendX[k] = this.bendZ[k] = 0;
      this.tCol.copyWithin(k * 3, i * 3, i * 3 + 3);
      k++;
    }
    this.nTufts = k;
  }

  /** Rain fades in over the stage's first seconds and swells and eases; heavy rain brings lightning. */
  private updateRain(dt: number, cx: number, cz: number): void {
    if (!this.rainy || !weatherSettings.enabled || fxQuality.ambience === 0) {
      this.rain = Math.max(0, this.rain - dt * 0.5);
      this.flash = 0;
      return;
    }
    if (dt <= 0) {
      this.flash = 0; // paused: no frozen lightning
      return;
    }
    this.rainT += dt;
    const fade = Math.min(1, this.rainT / rainTuning.fadeIn);
    const swell = 0.75 + 0.25 * Math.sin(this.rainT * 0.11) * Math.sin(this.rainT * 0.037 + 1);
    this.rain = fade * swell;
    const calm = reducedMotion();
    if (dt > 0 && this.rain > 0.6 && !calm && (this.boltT -= dt) <= 0) {
      const [a, b] = rainTuning.bolt;
      this.boltT = a + this.weatherRng.next() * (b - a);
      this.flashT = 0;
      this.strikes++;
      this.strikeDist = this.weatherRng.next();
    }
    if (this.flashT >= 0) {
      this.flashT += dt;
      const reduced = this.reduceFlash;
      this.flash = flashCurve(this.flashT, reduced) * (reduced ? rainTuning.flashReduced : rainTuning.flash) * (1 - this.strikeDist * 0.5);
      if (this.flashT > 0.5) this.flashT = -1;
    } else this.flash = 0;
    void cx;
    void cz;
  }

  /** Rain streaks fall along the wind; each drop that lands splashes (or ripples a pond). */
  private renderRain(dt: number, cx: number, cz: number, n: number, st: WeatherStyle): void {
    this.down.set(-st.vel[0], -st.vel[1], -st.vel[2]).normalize();
    this.fall.setFromUnitVectors(this.yAxis, this.down);
    const sf = this.surfaces;
    const length = this.biomeId === 'sky' ? .24 : st.size[1];
    for (let i = 0; i < n; i++) {
      this.x[i] += st.vel[0] * dt;
      this.y[i] += st.vel[1] * dt;
      this.z[i] += st.vel[2] * dt;
      if (this.y[i] < 0) {
        // Landed: splash where it hit, then respawn at the top somewhere in the box.
        if (dt > 0 && (i & 1) === 0) {
          const water = inPatch(sf.patches, this.x[i], this.z[i], 'water');
          if (water) sf.ripple(this.x[i], this.z[i], 0.45, 0.4, 0.6, 0.05);
          else sf.ripple(this.x[i], this.z[i], 0.28, 0.22, 0.55, 0.03);
        }
        this.y[i] += st.y[1];
        this.x[i] = cx + (this.weatherRng.next() * 2 - 1) * st.w;
        this.z[i] = cz + (this.weatherRng.next() * 2 - 1) * st.d;
      }
      if (this.x[i] - cx > st.w) this.x[i] -= st.w * 2;
      else if (this.x[i] - cx < -st.w) this.x[i] += st.w * 2;
      if (this.z[i] - cz > st.d) this.z[i] -= st.d * 2;
      else if (this.z[i] - cz < -st.d) this.z[i] += st.d * 2;
      this.m4.compose(this.v.set(this.x[i], this.y[i] + length * 0.5, this.z[i]), this.fall, this.s.set(st.size[0], length, st.size[2]));
      instanceMatrix(this.motes, i, this.m4);
    }
  }

  /**
   * Darken the sky in the rain and flash it for lightning. Call after the
   * time-of-day light is set for the frame (it rewrites the shared uniforms).
   */
  tintSky(): void {
    const k = this.rain * rainTuning.dark;
    const f = Math.min(Math.max(this.flash, this.stormF), this.noise.flashCap);
    if (k <= 0 && f <= 0) return;
    const g = retroGlobals;
    // Keep the neon glow and sunlit deck visible through a shower.
    const shade = this.biomeId === 'neon' ? 0.3 : this.biomeId === 'sky' ? 0.22 : 1;
    g.uSunColor.value.multiplyScalar(1 - k * shade);
    g.uSkyColor.value.lerp(RAIN_SKY, k * shade * shade);
    g.uGroundColor.value.multiplyScalar(1 - k * 0.6 * shade);
    g.uFogColor.value.lerp(RAIN_FOG, Math.min(1, k * 1.4) * shade * shade);
    if (f > 0) {
      g.uSunColor.value.r += f * 0.9;
      g.uSunColor.value.g += f * 0.95;
      g.uSunColor.value.b += f;
      g.uSkyColor.value.r += f * 0.6;
      g.uSkyColor.value.g += f * 0.65;
      g.uSkyColor.value.b += f * 0.75;
      g.uGroundColor.value.r += f * 0.35;
      g.uGroundColor.value.g += f * 0.35;
      g.uGroundColor.value.b += f * 0.45;
    }
  }

  /** A lightning flash for a boss phase break or storm (cosmetic, local; REDUCE FLASHING keeps it faint). */
  stormFlash(): void {
    if (weatherSettings.enabled && !reducedMotion()) this.stormT = 0;
  }

  /** `cx, cz`: camera target. `walkers`: positions that push grass aside. */
  render(dt: number, cx: number, cz: number, walkers: { x: number; z: number; speed?: number; rig?: { materials: THREE.ShaderMaterial[] } }[]): void {
    this.t += dt;
    this.updateRain(dt, cx, cz);
    if (this.stormT >= 0 && dt > 0) {
      this.stormT += dt;
      this.stormF = flashCurve(this.stormT, this.reduceFlash) * (this.reduceFlash ? rainTuning.flashReduced : rainTuning.flash * 0.75);
      if (this.stormT > 0.5) this.stormT = -1;
    } else if (this.stormT < 0) this.stormF = 0;
    this.light.x = cx;
    this.light.z = cz;
    this.light.rain = weatherSettings.enabled ? this.rain : 0;
    this.light.pressure = this.noise.pressure;
    for (const walker of walkers) if (walker.rig) this.light.watchRig(walker.rig);
    const st = this.style;
    const rainK = this.weather === 'rain' ? this.rain : 1;
    const storm = this.storm;
    const n = st && weatherSettings.enabled ? Math.min(MAX_MOTES, Math.floor(st.count * this.density * fxQuality.ambience * rainK * (1 + storm * 0.6))) : 0;
    if (st && this.weather === 'rain') this.renderRain(dt, cx, cz, n, st);
    else if (st) {
      // Sand blows in gusts; wind streaks follow the Sky Fortress wind; everything else drifts steadily.
      const windy = this.weather === 'wind';
      const gusty = GUSTY.has(this.weather!);
      const tumble = TUMBLE.has(this.weather!);
      const glow = this.weather === 'fireflies' || this.weather === 'aurora';
      const gust = gusty ? 0.35 + 0.65 * Math.max(0, Math.sin(this.t * 0.6) * Math.sin(this.t * 0.23 + 1)) : windy ? Math.min(1, 0.25 + this.wind.s / 6) : 1;
      const blow = 1 + storm * 1.6;
      const vx = (windy ? this.wind.x * (4 + this.wind.s * 3) : st.vel[0] * gust) * blow;
      const vz = (windy ? this.wind.z * (4 + this.wind.s * 3) : st.vel[2]) * blow;
      for (let i = 0; i < n; i++) {
        const w = Math.sin(this.t * 1.3 + this.ph[i]) * st.wobble;
        this.x[i] += (vx + w * 0.5) * dt;
        this.y[i] += (st.vel[1] + Math.cos(this.t * 0.9 + this.ph[i]) * st.wobble * 0.3) * dt;
        this.z[i] += (vz + w * 0.3) * dt;
        // Wrap inside the box around the camera.
        if (this.x[i] - cx > st.w) this.x[i] -= st.w * 2;
        else if (this.x[i] - cx < -st.w) this.x[i] += st.w * 2;
        if (this.z[i] - cz > st.d) this.z[i] -= st.d * 2;
        else if (this.z[i] - cz < -st.d) this.z[i] += st.d * 2;
        if (this.y[i] > st.y[1]) this.y[i] = st.y[0];
        else if (this.y[i] < st.y[0]) this.y[i] = st.y[1];
        // Embers and pollen twinkle by size; sand and wind streaks thin out between gusts; fireflies blink.
        const tw = gusty || windy ? gust : glow ? Math.max(0, Math.sin(this.t * 2.2 + this.ph[i] * 3)) : 0.7 + 0.3 * Math.sin(this.t * 5 + this.ph[i]);
        if (tumble) this.e.set(this.ph[i] + this.t * 2.6, this.ph[i] * 2 + this.t * 1.3, Math.sin(this.t * 3 + this.ph[i]));
        else this.e.set(this.ph[i] + this.t, this.ph[i] * 2 + this.t * 0.7, 0);
        if (gusty) this.e.set(0, -Math.atan2(st.vel[2], st.vel[0]), 0);
        else if (windy) this.e.set(0, -Math.atan2(vz, vx), 0);
        this.q.setFromEuler(this.e);
        this.m4.compose(this.v.set(this.x[i], this.y[i], this.z[i]), this.q, this.s.set(st.size[0] * tw, st.size[1] * tw, st.size[2] * tw));
        instanceMatrix(this.motes, i, this.m4);
      }
    }
    this.motes.count = n;
    commit(this.motes.instanceMatrix, n);
    this.surfaces.render(dt, cx, cz, weatherSettings.enabled ? this.rain : 0, walkers, Math.max(0, fxQuality.ambience));

    // Flower tufts sway with the wind; bend away from nearby walkers and spring back.
    // Only tufts in view are written (packed to the front with their colours), so off-screen grass costs no vertex work.
    // Lower quality thins the flowers (tufts are scattered at random, so a prefix is an even thinning).
    const nt = Math.ceil(this.nTufts * Math.min(1, Math.max(0, fxQuality.ambience)));
    const attack = 1 - Math.exp(-dt * 20);
    const release = 1 - Math.exp(-dt * 4);
    const col = this.flowers.instanceColor!.array as Float32Array;
    let vis = 0;
    for (let i = 0; i < nt; i++) {
      const x = this.tx[i];
      const z = this.tz[i];
      if (Math.abs(x - cx) > 30 || Math.abs(z - cz) > 24 || !viewCull.sphere(x, 0.3, z, 0.5) || this.grass?.covered(x, z)) {
        this.bendX[i] = this.bendZ[i] = 0;
        continue;
      }
      if (this.grass) this.grass.flowerBend(x, z, this.v);
      else {
        // A standalone backdrop can load weather and flowers without an
        // arena. Its only source of contact positions is the walker list.
        this.v.set(0, 0, 0);
        let closest = 1.44;
        for (let j = 0; j < walkers.length; j++) {
          const dx = x - walkers[j].x, dz = z - walkers[j].z;
          const d2 = dx * dx + dz * dz;
          if (d2 >= closest) continue;
          closest = d2;
          this.v.set(dx, 0, dz);
        }
        const distance = Math.sqrt(closest);
        this.v.multiplyScalar(1.1 * (1 - distance / 1.2) / Math.max(.08, distance));
      }
      const ease = this.v.x || this.v.z ? attack : release;
      this.bendX[i] += (this.v.x - this.bendX[i]) * ease;
      this.bendZ[i] += (this.v.z - this.bendZ[i]) * ease;
      const sway = (Math.sin(this.t * 2.1 + x * 0.35 + z * 0.22) * 0.18 + Math.sin(this.t * 3.7 + x) * 0.05) * (1 + storm * 1.5);
      // Yaw the blades first. The contact and its recovery stay in world space.
      this.e.set(this.bendZ[i], this.tr[i], sway - this.bendX[i], 'ZXY');
      this.q.setFromEuler(this.e);
      const s = this.ts[i];
      this.m4.compose(this.v.set(x, 0, z), this.q, this.s.set(s, s, s));
      instanceMatrix(this.flowers, vis, this.m4);
      col[vis * 3] = this.tCol[i * 3];
      col[vis * 3 + 1] = this.tCol[i * 3 + 1];
      col[vis * 3 + 2] = this.tCol[i * 3 + 2];
      vis++;
    }
    this.flowers.count = vis;
    commit(this.flowers.instanceMatrix, vis);
    commit(this.flowers.instanceColor!, vis);
  }
}

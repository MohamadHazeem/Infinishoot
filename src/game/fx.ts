import type { Game } from './game';
import { GroundAim } from '../render/groundAim';
import { friendlyTint, ImpactView } from '../render/vfxImpacts';
import { dangerLayer, fadeFriendlyMaterial, noiseFor, type NoiseGovernor } from '../render/noiseGovernor';
import * as THREE from 'three';
import { commit } from '../render/instancing';
import { retroGlobals } from '../render/retroMaterial';
import { renderQuality } from '../render/quality';

/**
 * Comic impact effects drawn with additive blending:
 *  - stars: camera-facing "POW" bursts at hit points
 *  - rings: flat shockwaves on the ground (kills, explosions, bomb)
 * Each kind is one InstancedMesh. Fading = scaling colour toward black,
 * which is invisible under additive blending.
 */
const MAX = 160;
export const gfx3Tuning = { beamStrength: 0.28, beamLife: 0.7, evolutionLife: 1.1, beamHeight: 4, evolutionHeight: 6 };

interface FxPool {
  mesh: THREE.InstancedMesh;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  t: Float32Array;
  life: Float32Array;
  size: Float32Array;
  grow: Float32Array; // ring: end size multiplier
  rot: Float32Array;
  colors: THREE.Color[];
  count: number;
}

function starGeometry(points: number, inner: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i <= points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? 0.5 : 0.5 * inner;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(shape);
}

function makePool(scene: THREE.Scene, geo: THREE.BufferGeometry, warning = false): FxPool {
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  if (!warning) fadeFriendlyMaterial(mat, noiseFor(scene));
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  if (warning) {
    mat.forceSinglePass = true;
    mat.opacity = 0.82;
    mat.blending = THREE.CustomBlending;
    mat.blendSrc = THREE.SrcAlphaFactor;
    mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    mat.blendSrcAlpha = THREE.ZeroFactor;
    mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    dangerLayer(mesh);
  }
  const colors: THREE.Color[] = [];
  for (let i = 0; i < MAX; i++) {
    colors.push(new THREE.Color());
    mesh.setColorAt(i, colors[i]);
  }
  mesh.count = 0;
  scene.add(mesh);
  const f = () => new Float32Array(MAX);
  return { mesh, x: f(), y: f(), z: f(), t: f(), life: f(), size: f(), grow: f(), rot: f(), colors, count: 0 };
}

export type RingStyle = 'friendly' | 'countdown' | 'danger';
// Compatibility for older six-field ring records. New callers supply the
// style via ringCue, so a skin colour can never override an explicit cue.
function legacyRingStyle(grow: number, color: THREE.ColorRepresentation): RingStyle {
  if (color === '#ff3df0' || color === '#ff2d4a') return 'danger';
  return grow < 1 ? 'countdown' : 'friendly';
}

const sceneFx = new WeakMap<THREE.Scene, Fx>();
export const fxFor = (scene: THREE.Scene): Fx | undefined => sceneFx.get(scene);

export class Fx {
  readonly aim = new GroundAim();
  readonly impact: ImpactView;
  private stars: FxPool;
  private rings: FxPool;
  private warnings: FxPool;
  private readonly danger = new Uint8Array(MAX);
  private beams: FxPool;
  private pools: FxPool[];
  private groundPools: FxPool[];
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private qz = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private zAxis = new THREE.Vector3(0, 0, 1);
  private c = new THREE.Color();

  private noise: NoiseGovernor;

  constructor(scene: THREE.Scene) {
    this.noise = noiseFor(scene);
    sceneFx.set(scene, this);
    this.impact = new ImpactView(scene, this.noise);
    this.beams = makePool(scene, new THREE.CylinderGeometry(0.2, 0.5, 1, 8, 1, true).translate(0, 0.5, 0));
    this.stars = makePool(scene, starGeometry(6, 0.29));
    this.rings = makePool(scene, new THREE.RingGeometry(0.463, 0.5, 48).rotateX(-Math.PI / 2));
    this.warnings = makePool(scene, new THREE.RingGeometry(0.45, 0.5, 24).rotateX(-Math.PI / 2), true);
    this.pools = [this.stars, this.rings, this.warnings, this.beams];
    this.groundPools = [this.rings, this.warnings];
  }

  private add(p: FxPool, x: number, y: number, z: number, size: number, life: number, color: THREE.ColorRepresentation, grow = 1) {
    // Shrinking rings are telegraph cues: never spend the friendly-impact budget.
    if (p.count >= MAX || (p !== this.warnings && !this.noise.take('impacts'))) return;
    const i = p.count++;
    p.x[i] = x;
    p.y[i] = y;
    p.z[i] = z;
    p.t[i] = 0;
    p.life[i] = life;
    p.size[i] = size;
    p.grow[i] = grow;
    p.rot[i] = (Math.round(x * 10) * 0.13 + Math.round(z * 10) * 0.47) % Math.PI;
    p.colors[i].set(color);
    if (p !== this.warnings) friendlyTint(p.colors[i]);
  }

  /** Camera-facing comic star burst. */
  star(x: number, y: number, z: number, size: number, color: THREE.ColorRepresentation = '#ffffff', life = 0.12) {
    const accent = renderQuality.worldEffects && !this.noise.calm && life <= 0.14;
    this.add(this.stars, x, y, z, accent ? size * 1.22 : size, accent ? life * 1.35 : life, color);
  }

  /** The legacy wire has no style byte. Preserve countdown and hazard
   * semantics, then resolve shockwave identity from the mirrored field. */
  ring(x: number, z: number, size: number, grow: number, color: THREE.ColorRepresentation, life = 0.3,
    explicit?: RingStyle) {
    const style = explicit ?? legacyRingStyle(grow, color);
    const warning = style !== 'friendly';
    // Keep the authored warning colour for standalone previews. Apply
    // the live combat palette only when drawing a game on either peer.
    if (warning && this.warnings.count < MAX) this.danger[this.warnings.count] = style === 'danger' ? 1 : explicit ? 2 : 0;
    this.add(warning ? this.warnings : this.rings, x, 0.06, z, size, life, color, grow);
  }

  /** A narrow rising reward column; lower quality keeps just the ground cue. */
  flourish(x: number, z: number, color: THREE.ColorRepresentation, evolution = false): void {
    // The bus already sends a lit ring for evolution. Keep this inner halo
    // out of the light hook so the hero stays legible under the rising beam.
    this.add(this.rings, x, 0.06, z, 0.7, evolution ? 0.8 : 0.55, color, evolution ? 6 : 3.5);
    if (this.noise.calm || !renderQuality.worldEffects) return;
    this.add(this.beams, x, 0.08, z, evolution ? 1.1 : 0.65, evolution ? gfx3Tuning.evolutionLife : gfx3Tuning.beamLife, color, evolution ? gfx3Tuning.evolutionHeight : gfx3Tuning.beamHeight);
    if (evolution) for (let i = 0; i < 3; i++) this.add(this.rings, x, 0.5 + i * 0.75, z, 3.2 - i * 0.5, 0.65 + i * 0.12, color, 0.25);
  }

  clear(): void {
    this.aim.clear();
    this.impact.clear();
    this.beams.count = 0;
    this.stars.count = this.rings.count = this.warnings.count = 0;
  }

  update(dt: number): void {
    this.impact.update(dt);
    for (const p of this.pools) {
      for (let i = 0; i < p.count; i++) {
        p.t[i] += dt;
        if (p.t[i] < p.life[i]) continue;
        const j = --p.count;
        p.x[i] = p.x[j];
        p.y[i] = p.y[j];
        p.z[i] = p.z[j];
        p.t[i] = p.t[j];
        p.life[i] = p.life[j];
        p.size[i] = p.size[j];
        p.grow[i] = p.grow[j];
        if (p === this.warnings) this.danger[i] = this.danger[j];
        p.rot[i] = p.rot[j];
        p.colors[i].copy(p.colors[j]);
        i--;
      }
    }
  }

  render(camera: THREE.Camera, game?: Game): void {
    this.impact.render(camera, game);
    // Stars: pop to full size fast, then shrink while fading.
    let remaining = this.noise.impactLimit(renderQuality.level);
    for (const p of this.pools) {
      if (p === this.warnings) p.mesh.count = p.count;
      else {
        p.mesh.count = p === this.beams && (this.noise.calm || !renderQuality.worldEffects) ? 0 : Math.min(remaining, p.count);
        remaining -= p.mesh.count;
      }
    }
    const st = this.stars;
    for (let i = 0; i < st.mesh.count; i++) {
      const k = st.t[i] / st.life[i];
      const sc = st.size[i] * (k < 0.25 ? 0.5 + k * 3 : 1.25 - (k - 0.25) * 0.6);
      this.qz.setFromAxisAngle(this.zAxis, st.rot[i] + k * 0.6);
      this.q.copy(camera.quaternion).multiply(this.qz);
      this.m4.compose(this.v.set(st.x[i], st.y[i], st.z[i]), this.q, this.s.set(sc * 1.28, sc * 0.92, sc));
      st.mesh.setMatrixAt(i, this.m4);
      st.mesh.setColorAt(i, this.c.copy(st.colors[i]).multiplyScalar(1 - k * k));
    }
    // Rings: ease-out expansion.
    for (const rg of this.groundPools) {
      for (let i = 0; i < rg.mesh.count; i++) {
        const k = rg.t[i] / rg.life[i];
        const e = 1 - (1 - k) * (1 - k);
        const sc = rg.size[i] * (1 + (rg.grow[i] - 1) * e);
        this.m4.makeScale(sc, 1, sc).setPosition(rg.x[i], rg.y[i], rg.z[i]);
        rg.mesh.setMatrixAt(i, this.m4);
        this.c.copy(rg.colors[i]);
        if (rg !== this.warnings) this.c.multiplyScalar(1 - k);
        else if (game && this.danger[i] === 1) this.c.setHex(0xff2d4a);
        else if (game?.bossField && !this.danger[i]) {
          // Both snapshots and the effects bus round positions. Match the
          // delayed front at the same point, irrespective of palette or size.
          for (const wave of game.bossField.waves) {
            if (wave.delay > 0 && Math.abs(wave.x - rg.x[i]) < 0.05 && Math.abs(wave.z - rg.z[i]) < 0.05) {
              this.c.setHex(0xff2d4a);
              break;
            }
          }
        } else if (!this.danger[i] && !game?.bossField && this.c.getHex() === 0xffcd75) {
          // Standalone legacy ring previews have no BossField.
          this.c.setHex(0xff2d4a);
        }
        rg.mesh.setColorAt(i, this.c);
      }
    }
    const bm = this.beams;
    for (let i = 0; i < bm.mesh.count; i++) {
      const k = bm.t[i] / bm.life[i];
      const pulse = (0.7 + 0.3 * Math.sin(Math.PI * k)) * (1 - k);
      const sc = bm.size[i] * (0.7 + pulse * 0.3);
      this.m4.makeScale(sc, bm.grow[i] * (0.6 + k * 0.4), sc).setPosition(bm.x[i], bm.y[i], bm.z[i]);
      bm.mesh.setMatrixAt(i, this.m4);
      bm.mesh.setColorAt(i, this.c.copy(bm.colors[i]).multiplyScalar(pulse * gfx3Tuning.beamStrength));
    }
    for (const p of this.pools) {
      commit(p.mesh.instanceMatrix, p.mesh.count);
      if (p.mesh.instanceColor) commit(p.mesh.instanceColor, p.mesh.count);
    }
  }
}

// ---------------------------------------------------------------------------
// Sprite pools: soft camera-facing or ground-flat quads with per-instance
// colour and alpha (smoke, dust, sparks, ripples, glints, decals). One draw
// call per pool; callers rebuild the live list every frame (begin/push/end).

export interface SpritePoolOptions {
  max: number;
  map: THREE.Texture;
  /** 'billboard' faces the camera, 'flat' lies on the ground (XZ plane). */
  mode: 'billboard' | 'flat';
  additive?: boolean;
  /** Texture atlas cells laid out left to right. */
  frames?: number;
  renderOrder?: number;
}

const spriteVert = /* glsl */ `
uniform float uFogNear;
uniform float uFogFar;
uniform float uFrames;
uniform float uFlat;
in vec4 iPos;  // x, y, z, size
in vec4 iCol;  // r, g, b, alpha
in vec3 iExt;  // rotation, atlas frame, stretch (local y scale)
out vec2 vUv;
out vec4 vCol;
out float vFog;
void main() {
  float c = cos(iExt.x);
  float s = sin(iExt.x);
  vec2 p = position.xy * vec2(1.0, iExt.z);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) * iPos.w;
  vec4 mv;
  if (uFlat > 0.5) mv = viewMatrix * vec4(iPos.x + p.x, iPos.y, iPos.z - p.y, 1.0);
  else {
    mv = viewMatrix * vec4(iPos.xyz, 1.0);
    mv.xy += p;
  }
  vUv = vec2((uv.x + iExt.y) / uFrames, uv.y);
  vCol = iCol;
  vFog = smoothstep(uFogNear, uFogFar, -mv.z);
  gl_Position = projectionMatrix * mv;
}
`;

const spriteFrag = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uFogColor;
uniform float uAdd;
in vec2 vUv;
in vec4 vCol;
in float vFog;
layout(location = 0) out vec4 outColor;
void main() {
  vec4 t = texture(uMap, vUv);
  float a = t.a * vCol.a;
  if (a < 0.02) discard;
  vec3 col = t.rgb * vCol.rgb;
  if (uAdd > 0.5) col *= 1.0 - vFog;
  else col = mix(col, uFogColor, vFog);
  outColor = vec4(col, a);
}
`;

export class SpritePool {
  readonly mesh: THREE.Mesh;
  readonly max: number;
  count = 0;
  private geo: THREE.InstancedBufferGeometry;
  private pos: THREE.InstancedBufferAttribute;
  private col: THREE.InstancedBufferAttribute;
  private ext: THREE.InstancedBufferAttribute;

  constructor(scene: THREE.Scene, o: SpritePoolOptions) {
    this.max = o.max;
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = base.index;
    this.geo.setAttribute('position', base.getAttribute('position'));
    this.geo.setAttribute('uv', base.getAttribute('uv'));
    const attr = (n: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(o.max * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.pos = attr(4);
    this.col = attr(4);
    this.ext = attr(3);
    this.geo.setAttribute('iPos', this.pos);
    this.geo.setAttribute('iCol', this.col);
    this.geo.setAttribute('iExt', this.ext);
    this.geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: spriteVert,
      fragmentShader: spriteFrag,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {
        uMap: spriteSampler(o.map),
        uFrames: { value: o.frames ?? 1 },
        uFlat: { value: o.mode === 'flat' ? 1 : 0 },
        uAdd: { value: o.additive ? 1 : 0 },
        // Shared by reference with every retro material, so sprites fog like the world.
        uFogColor: retroGlobals.uFogColor,
        uFogNear: retroGlobals.uFogNear,
        uFogFar: retroGlobals.uFogFar,
      },
    });
    if (o.mode === 'flat') {
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = -2;
      mat.polygonOffsetUnits = -2;
    }
    mat.forceSinglePass = true;
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = o.renderOrder ?? 1;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  begin(): void {
    this.count = 0;
  }

  /** Add one sprite for this frame. Colour is 0..1 floats. */
  push(x: number, y: number, z: number, size: number, r: number, g: number, b: number, a: number, rot = 0, frame = 0, stretch = 1): void {
    if (this.count >= this.max || a <= 0.01 || size <= 0) return;
    const i = this.count++;
    const p = this.pos.array as Float32Array;
    const c = this.col.array as Float32Array;
    const e = this.ext.array as Float32Array;
    p[i * 4] = x;
    p[i * 4 + 1] = y;
    p[i * 4 + 2] = z;
    p[i * 4 + 3] = size;
    c[i * 4] = r;
    c[i * 4 + 1] = g;
    c[i * 4 + 2] = b;
    c[i * 4 + 3] = a;
    e[i * 3] = rot;
    e[i * 3 + 1] = frame;
    e[i * 3 + 2] = stretch;
  }

  end(): void {
    this.geo.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    commit(this.pos, this.count);
    commit(this.col, this.count);
    commit(this.ext, this.count);
  }
}

/** A small nearest-filtered RGBA texture drawn pixel by pixel: `f(x, y)` returns [r, g, b, a] in 0..1. */
export function pixelTexture(w: number, h: number, f: (x: number, y: number) => [number, number, number, number]): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, gg, b, a] = f(x, y);
      const o = (y * w + x) * 4;
      img.data[o] = Math.round(r * 255);
      img.data[o + 1] = Math.round(gg * 255);
      img.data[o + 2] = Math.round(b * 255);
      img.data[o + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

interface SpriteArt { puff: THREE.Texture; glint: THREE.Texture; ring: THREE.Texture; marks: THREE.Texture }
let modern: SpriteArt | undefined, retro: SpriteArt | undefined;
const samplers = new WeakMap<THREE.Texture, THREE.IUniform<THREE.Texture>>();

function spriteSampler(map: THREE.Texture) {
  return samplers.get(map) ?? { value: map };
}

// Switch existing pools with LOOK, including WebGPU's cached uniform bindings.
export function spriteTextures(): SpriteArt {
  if (!modern || !retro) {
    modern = softArt();
    retro = pixelArt();
    for (const key of Object.keys(modern) as (keyof SpriteArt)[]) {
      const hi = modern[key], lo = retro[key];
      hi.magFilter = hi.minFilter = THREE.LinearFilter;
      const slot = { get value() { return retroGlobals.uRetro.value ? lo : hi; } };
      samplers.set(hi, slot);
      samplers.set(lo, slot);
    }
  }
  return retroGlobals.uRetro.value ? retro : modern;
}

function softArt(): SpriteArt {
  const smooth = THREE.MathUtils.smoothstep;
  const puff = pixelTexture(64, 64, (x, y) => {
    const u = (x - 31.5) / 32, v = (y - 31.5) / 32;
    const a = Math.atan2(v, u);
    const d = Math.hypot(u, v) * (1.08 + .06 * Math.cos(5 * a) + .03 * Math.sin(8 * a));
    const light = .82 + .18 * smooth(-u - v, -.5, .7);
    return [light, light, 1, .78 * (1 - smooth(d, .16, 1))];
  });
  const glint = pixelTexture(64, 64, (x, y) => {
    const u = Math.abs(x - 31.5) / 32, v = Math.abs(y - 31.5) / 32;
    const d = u + v + 20 * u * v;
    const core = 1 - smooth(d, .53, .84);
    return [.25 + .75 * core, .65 + .35 * core, 1, 1 - smooth(d, .76, 1)];
  });
  const ring = pixelTexture(64, 64, (x, y) =>
    [1, 1, 1, 1 - smooth(Math.abs(Math.hypot(x - 31.5, y - 31.5) - 27), .9, 4)]);
  const marks = pixelTexture(128, 64, (x, y) => {
    const u = (x % 64 - 31.5) / 32, v = (y - 31.5) / 32;
    if (x < 64) {
      const d = Math.min(Math.hypot(u / .4, (v + .25) / .55), Math.hypot(u / .35, (v - .56) / .25));
      return [1, 1, 1, 1 - smooth(d, .8, 1.08)];
    }
    const a = Math.atan2(v, u);
    const d = Math.hypot(u, v) * (1.12 + .08 * Math.cos(5 * a) + .04 * Math.sin(13 * a));
    const soot = .73 + .09 * Math.sin(24 * u + 12 * v) * Math.cos(19 * v);
    return [1, 1, 1, soot * (1 - smooth(d, .22, 1))];
  });
  return { puff, glint, ring, marks };
}

function pixelArt(): SpriteArt {
  // Puff: a round cartoon cloud with a lit upper-left and a dithered rim.
  const puff = pixelTexture(16, 16, (x, y) => {
    const dx = (x + 0.5 - 8) / 8;
    const dy = (y + 0.5 - 8) / 8;
    const d = Math.hypot(dx, dy);
    const shade = d < 0.62 && dx + dy < -0.35 ? 1 : dx + dy > 0.55 ? 0.72 : 0.86;
    let a = d < 0.62 ? 1 : d < 0.82 ? 0.8 : d < 1 ? ((x + y) % 2 === 0 ? 0.5 : 0) : 0;
    if (d >= 0.62 && d < 0.82 && (x + y) % 2 === 0) a = 0.6;
    return [shade, shade, shade, a];
  });
  // Glint: a four-point twinkle with a white core and a blue outline, so it reads on snow too.
  const glint = pixelTexture(11, 11, (x, y) => {
    const dx = Math.abs(x - 5);
    const dy = Math.abs(y - 5);
    const arm = (dx === 0 && dy <= 4) || (dy === 0 && dx <= 4) || (dx === 1 && dy === 1);
    if (arm) return [1, 1, 1, 1];
    const edge = (dx <= 1 && dy <= 5) || (dy <= 1 && dx <= 5) || (dx <= 2 && dy <= 2);
    return edge ? [0.25, 0.65, 0.96, 1] : [0, 0, 0, 0];
  });
  // Ring: a thin outline circle for ripples and splashes.
  const ring = pixelTexture(16, 16, (x, y) => {
    const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
    return [1, 1, 1, d > 6 && d < 7.6 ? 1 : d > 5.2 && d <= 6 ? 0.35 : 0];
  });
  // Ground marks atlas: [0] boot print, [1] scorch blob.
  const marks = pixelTexture(32, 16, (x, y) => {
    if (x < 16) {
      // Boot print: oval sole with a gap before the heel.
      const sole = ((x + 0.5 - 8) / 3.2) ** 2 + ((y + 0.5 - 6) / 4.4) ** 2 < 1;
      const heel = ((x + 0.5 - 8) / 2.8) ** 2 + ((y + 0.5 - 12.5) / 2) ** 2 < 1;
      return [1, 1, 1, sole || heel ? 1 : 0];
    }
    const dx = x - 16 + 0.5 - 8;
    const dy = y + 0.5 - 8;
    const d = Math.hypot(dx, dy) / 8;
    const wob = 0.82 + 0.1 * Math.cos(Math.atan2(dy, dx) * 5);
    const grit = Math.sin(dx * 17 + dy * 7) * Math.cos(dy * 5);
    const a = Math.max(0, Math.min(1, (wob - d + 0.13 * grit) * 2.4));
    return [1, 1, 1, a];
  });
  return { puff, glint, ring, marks };
}

export type MuzzleFamily = 'ballistic' | 'spread' | 'energy' | 'explosive' | 'arc';
const MUZZLES = {
  ballistic: { family: 'ballistic', color: '#ffcd75', width: 0.65, length: 1.1 },
  spread: { family: 'spread', color: '#ffcd75', width: 1.25, length: 0.75 },
  energy: { family: 'energy', color: '#73eff7', width: 0.45, length: 1.5 },
  explosive: { family: 'explosive', color: '#ef7d57', width: 0.85, length: 0.8 },
  arc: { family: 'arc', color: '#73eff7', width: 1.1, length: 1.05 },
} as const;
export function muzzleProfile(id: string, tags: readonly string[]): typeof MUZZLES[MuzzleFamily] {
  if (id === 'scatter' || id === 'shotgun') return MUZZLES.spread;
  if (tags.includes('explosive')) return MUZZLES.explosive;
  if (tags.includes('shock') || tags.includes('chain')) return MUZZLES.arc;
  if (id === 'laser' || id === 'rail' || id === 'charge' || id === 'plasma' || tags.includes('beam')) return MUZZLES.energy;
  return MUZZLES.ballistic;
}
const muzzleGeometries = new Map<MuzzleFamily, THREE.BufferGeometry>();
/** Shared geometry, built once per used family. Never dispose it per hero. */
export function muzzleGeometry(family: MuzzleFamily): THREE.BufferGeometry {
  let g = muzzleGeometries.get(family);
  if (g) return g;
  if (family === 'energy') g = new THREE.OctahedronGeometry(0.4).scale(0.8, 0.8, 1.8).translate(0, 0, 0.48);
  else if (family === 'arc') g = starGeometry(4, 0.26).rotateZ(0.36);
  else if (family === 'spread') g = starGeometry(7, 0.34).scale(1.35, 0.8, 1);
  else if (family === 'explosive') g = new THREE.OctahedronGeometry(0.48).translate(0, 0, 0.29);
  else {
    // A jagged star at the barrel, long spear along local +Z.
    const points: number[] = [];
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + .26;
      const r = i % 2 ? .22 : i === 2 ? .72 : .59;
      const b = a + Math.PI / 4;
      const s = i % 2 ? i === 1 ? .72 : .59 : .22;
      const x = Math.cos(a)*r, y = Math.sin(a)*r, u = Math.cos(b)*s, v = Math.sin(b)*s;
      points.push(x,y,.37, u,v,.37, 0,0,1.56, u,v,.37, x,y,.37, 0,0,-.17);
    }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.computeVertexNormals();
  }
  muzzleGeometries.set(family, g);
  return g;
}

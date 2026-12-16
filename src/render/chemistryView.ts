import * as THREE from 'three';
import { retroGlobals } from './retroMaterial';
import { commit } from './instancing';
import { CHEM_HALF, CHEM_N, BURN, ICE, PERM_ICE, WET, type ChemGrid } from '../game/chemistry';

/**
 * The ground layer of the surface chemistry (v3r6-chem lane): one flat quad over the arena that
 * reads the 64x64 surface grid from a small texture (R ice, G wet, B burning, A electrified) and
 * paints frost sheen, wet darkening, crackling arcs and charred ember ribbons; plus two small
 * instanced pools, low flames on burning cells and translucent steam puffs.
 *
 * It sits just above the terrain and scars and under every character, bullet and telegraph
 * (no depth write, render order 0/1), and it blends colour only, so it never adds to the glow mask.
 * Nothing here allocates per frame; the texture is only rewritten while a cell is fading.
 */

const CELLS = CHEM_N * CHEM_N;
const MAX_FLAME_CELLS = 48;
const MAX_PUFF_CELLS = 96;
const FLAMES_PER = 2;
const PUFFS_PER = 2;

export const chemLook = {
  /** Seconds for a cell to fade in / out on the ground. */
  fadeIn: 0.18,
  fadeOut: 0.6,
  /** Steam puff opacity: low, so silhouettes, bullets and tells stay readable through a cloud. */
  steamOpacity: 0.17,
  steamRadius: 1.35,
  flameSize: 0.78,
};

const vertexShader = /* glsl */ `
out vec3 vWorld;
out float vDepth;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mv = viewMatrix * wp;
  // View depth, not the fog factor: the layer is one 128 m quad, and a smoothstep at its four corners
  // interpolated across it fogged every patch to the fog colour.
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform float uExtent;
uniform float uFogNear;
uniform float uFogFar;
uniform float uTime;
uniform vec3 uFogColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec3 uSkyColor;
in vec3 vWorld;
in float vDepth;
layout(location = 0) out vec4 outColor;

// The scene renders in linear light and the post pass tone-maps and encodes (src/render/postfx.ts), so the
// display-space colours authored below are decoded like the retro material's paint.
vec3 linearPaint(vec3 rgb) {
  return max(rgb / 12.92, rgb * (rgb * (rgb * 0.305306 + 0.682171) + 0.012523));
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void over(inout vec3 c, inout float a, vec3 lc, float la) {
  float o = la + a * (1.0 - la);
  if (o > 0.0001) c = (lc * la + c * a * (1.0 - la)) / o;
  a = o;
}

void main() {
  vec2 uv = vWorld.xz / (uExtent * 2.0) + 0.5;
  vec4 s = texture(uMap, uv);
  if (s.r + s.g + s.b + s.a < 0.02) discard;

  // Chunky noise breaks the 2 m cells into organic patch edges.
  float n = vnoise(vWorld.xz * 0.85) * 0.62 + vnoise(vWorld.xz * 2.6) * 0.38;
  float edge = (n - 0.5) * 0.55;
  vec3 light = min(uSkyColor + uSunColor * max(uSunDir.y, 0.0), vec3(1.15));
  vec2 cell = floor(vWorld.xz * 3.0);
  float tw = step(0.962, hash(cell + floor(uTime * 1.5 + hash(cell) * 9.0)));

  vec3 col = vec3(0.0);
  float a = 0.0;

  // Wet: the ground darkens and picks up sparse sky glints.
  float wet = smoothstep(0.3, 0.5, s.g + edge);
  if (wet > 0.0) over(col, a, vec3(0.07, 0.13, 0.22) * light + tw * 0.3 * uSkyColor, wet * 0.46);

  // Ice: a pale sheen with slanted highlights, glints and a bright rim.
  float iv = s.r + edge;
  float ice = smoothstep(0.3, 0.5, iv);
  if (ice > 0.0) {
    float rim = 1.0 - smoothstep(0.5, 0.78, iv);
    float streak = step(0.84, fract((vWorld.x + vWorld.z) * 0.33 + n * 0.7));
    vec3 ic = vec3(0.52, 0.8, 0.96) * light + rim * 0.22 + streak * 0.16 + tw * 0.42;
    over(col, a, ic, ice * (0.5 + rim * 0.28 + streak * 0.1));
  }

  // Burning: charred ground, an ember line along its edge and flickering ember specks.
  float bv = s.b + edge;
  float burn = smoothstep(0.26, 0.48, bv);
  if (burn > 0.0) {
    // Keep the whole ribbon smouldering. Scatter soft sparks inside the
    // noise field, with their falloff reaching zero before each cell edge.
    vec2 p = vWorld.xz * 2.5 + n * 0.7;
    float seed = hash(floor(p));
    vec2 d = fract(p) - 0.5 + (vec2(seed, fract(seed * 17.0)) - 0.5) * 0.52;
    float pulse = 0.5 + 0.5 * sin(uTime * 8.0 + seed * 43.0);
    float spark = (1.0 - smoothstep(0.001, 0.036, dot(d,d))) * pulse * pulse;
    float rim = 1.0 - smoothstep(0.35, 0.86, bv);
    float heat = smoothstep(0.39, 0.83, n + 0.08 * sin(uTime * 5.0 + p.x + p.y));
    float hot = max(rim * 0.82, heat) * smoothstep(0.05, 0.55, s.b);
    vec3 bc = mix(vec3(0.13, 0.055, 0.04), vec3(1.0, 0.34, 0.045), hot);
    over(col, a, mix(bc, vec3(1.0, 0.88, 0.28), spark), burn * (0.62 + 0.34 * max(spark, hot)));
  }

  // Electrified: a faint cyan wash and jagged arcs that re-roll 14 times a second.
  float sh = smoothstep(0.2, 0.42, s.a + edge * 0.6);
  if (sh > 0.0) {
    float T = floor(uTime * 14.0);
    vec2 p = vWorld.xz * 0.8;
    float w1 = abs(sin(p.x * 2.1 + sin(p.y * 1.7 + T * 1.3) * 1.8 + T));
    float w2 = abs(sin(p.y * 2.3 + sin(p.x * 1.9 - T * 0.7) * 1.8 + T * 1.7));
    float arc = max(step(w1, 0.2), step(w2, 0.2));
    float pulse = 0.6 + 0.4 * step(0.5, fract(uTime * 7.0));
    over(col, a, mix(vec3(0.45, 0.94, 0.97), vec3(1.0), arc * 0.55), sh * max(arc * 0.92, 0.2 * pulse));
  }

  if (a < 0.01) discard;
  // Same falloff as the retro material, so a far patch fogs exactly like the ground under it.
  float vFog = smoothstep(uFogNear, uFogFar - 23.0 * smoothstep(33.0, 70.0, uFogFar), vDepth);
  col = mix(linearPaint(min(col, vec3(1.0))), linearPaint(uFogColor), vFog);
  outColor = vec4(col, a);
}
`;

export class ChemistryView {
  readonly group = new THREE.Group();
  private data = new Uint8Array(CELLS * 4);
  private target = new Uint8Array(CELLS * 4);
  private steam = new Uint8Array(CELLS);
  private steamTarget = new Uint8Array(CELLS);
  private tex: THREE.DataTexture;
  private plane: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private flames: THREE.InstancedMesh;
  private puffs: THREE.InstancedMesh;
  private puffMat: THREE.MeshBasicMaterial;
  private flameCells = new Uint16Array(MAX_FLAME_CELLS);
  private flameN = 0;
  private puffCells = new Uint16Array(MAX_PUFF_CELLS);
  private puffN = 0;
  private grid: ChemGrid | null = null;
  private version = -1;
  private settled = true;
  private any = false;
  private time = 0;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);

  constructor(private scene: THREE.Scene) {
    const g = retroGlobals;
    this.tex = new THREE.DataTexture(this.data, CHEM_N, CHEM_N, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.tex.generateMipmaps = false;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.magFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader,
      fragmentShader,
      uniforms: {
        uMap: { value: this.tex },
        uExtent: { value: CHEM_HALF },
        uTime: g.uTime,
        uFogNear: g.uFogNear,
        uFogFar: g.uFogFar,
        uFogColor: g.uFogColor,
        uSunColor: g.uSunColor,
        uSunDir: g.uSunDir,
        uSkyColor: g.uSkyColor,
      },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      // Blend the colour, leave the glow mask (alpha) alone.
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(CHEM_HALF * 2, CHEM_HALF * 2).rotateX(-Math.PI / 2), this.mat);
    this.plane.position.y = 0.03;
    this.plane.frustumCulled = false;
    this.plane.renderOrder = 0;
    this.plane.visible = false;
    this.group.add(this.plane);

    // Camera-facing wisps, rooted at the ground even at steep camera pitches.
    // One emissive pass for the outer flame, gold mantle and white-hot heart.
    this.flames = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: { uTime: g.uTime, uFogNear: g.uFogNear, uFogFar: g.uFogFar },
        vertexShader: /* glsl */ `
          uniform float uTime, uFogNear, uFogFar;
          out vec2 vP;
          out vec2 vWave;
          out float vFade;
          void main() {
            vec4 root = instanceMatrix[3];
            vec4 mv = modelViewMatrix * root;
            float phase = uTime * 9.0 + dot(root.xz, vec2(13.7, 5.2));
            vWave = sin(vec2(phase, phase * 1.73));
            vP = position.xy;
            vP.x *= fract(root.x * 3.77 + root.z * 5.13) < 0.5 ? -1.0 : 1.0;
            vFade = 1.0 - smoothstep(uFogNear, uFogFar, -mv.z);
            mv.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          in vec2 vP;
          in vec2 vWave;
          in float vFade;
          layout(location = 0) out vec4 outColor;
          void main() {
            float y = vP.y;
            float bend = y * (0.16 * vWave.x + (y - 0.5) * vWave.y * 0.42);
            float x = vP.x - bend;
            // Round the roots into the coals and split the tips in the updraft.
            float curl = (y - 0.25) * (y - 0.62) * vWave.y;
            float foot = 1.8 * max(0.0, 0.25 - y);
            float body = length(vec2((x + 0.045 - curl) * (2.25 + 3.5*y*y), y - 0.29 - foot)) + 0.38*y;
            float tip = length(vec2((x - 0.17 + 0.095*vWave.x) * (3.3 + 2.8*y), y - 0.21 - foot)) + 0.61*y;
            float field = min(body, tip + 0.17 - 0.14*vWave.y);
            float a = (1.0 - smoothstep(0.58, 0.91, field)) * smoothstep(0.0, 0.2, y);
            vec3 col = mix(vec3(1.1, .048, .006), vec3(1.65, .42, .012), 1.0 - smoothstep(.48,.63,field));
            col = mix(col, vec3(2.0, 1.32, .24), 1.0 - smoothstep(.23,.38,field + .16*y));
            outColor = vec4(col, a * vFade);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      }),
      MAX_FLAME_CELLS * FLAMES_PER,
    );
    this.flames.frustumCulled = false;
    this.flames.count = 0;
    this.flames.renderOrder = 1;
    this.group.add(this.flames);

    // Steam: flattened translucent puffs; colour-only blend so the cloud never glows.
    this.puffMat = new THREE.MeshBasicMaterial({
      color: '#f4f4f4',
      transparent: true,
      opacity: chemLook.steamOpacity,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), this.puffMat, MAX_PUFF_CELLS * PUFFS_PER);
    this.puffs.frustumCulled = false;
    this.puffs.count = 0;
    this.puffs.renderOrder = 1;
    this.group.add(this.puffs);

    scene.add(this.group);
  }

  /** Mirror the grid; cheap when nothing changed (one version compare). */
  update(grid: ChemGrid, dt: number): void {
    this.time += dt;
    if (grid !== this.grid || grid.version !== this.version) {
      this.grid = grid;
      this.version = grid.version;
      this.retarget(grid);
      this.settled = false;
    }
    if (!this.settled) this.ease(dt);
    this.plane.visible = this.any;
    this.drawFlames();
    this.drawPuffs();
  }

  private retarget(grid: ChemGrid): void {
    const t = this.target;
    const base = grid.base;
    const perm = grid.perm;
    for (let i = 0, k = 0; i < CELLS; i++, k += 4) {
      const b = base[i];
      // Pond ice is already drawn by the arena; only created ice gets the sheen.
      t[k] = b === ICE && perm[i] !== PERM_ICE ? 255 : 0;
      t[k + 1] = b === WET ? 255 : 0;
      t[k + 2] = b === BURN ? 255 : 0;
      t[k + 3] = grid.shock[i] ? 255 : 0;
      this.steamTarget[i] = grid.steam[i] ? 255 : 0;
    }
  }

  private ease(dt: number): void {
    const up = Math.max(1, Math.round((255 * dt) / chemLook.fadeIn));
    const down = Math.max(1, Math.round((255 * dt) / chemLook.fadeOut));
    const d = this.data;
    const t = this.target;
    let moving = false;
    let any = false;
    let changed = false;
    for (let k = 0; k < CELLS * 4; k++) {
      const cur = d[k];
      const want = t[k];
      if (cur !== want) {
        d[k] = cur < want ? Math.min(want, cur + up) : Math.max(want, cur - down);
        changed = true;
        if (d[k] !== want) moving = true;
      }
      if (d[k]) any = true;
    }
    let fn = 0;
    let pn = 0;
    const st = this.steam;
    const sw = this.steamTarget;
    for (let i = 0; i < CELLS; i++) {
      const cur = st[i];
      const want = sw[i];
      if (cur !== want) {
        st[i] = cur < want ? Math.min(want, cur + up) : Math.max(want, cur - down);
        if (st[i] !== want) moving = true;
      }
      if (st[i] > 8 && pn < MAX_PUFF_CELLS) this.puffCells[pn++] = i;
      if (d[i * 4 + 2] > 8 && fn < MAX_FLAME_CELLS) this.flameCells[fn++] = i;
    }
    this.flameN = fn;
    this.puffN = pn;
    this.any = any;
    this.settled = !moving;
    if (changed) this.tex.needsUpdate = true;
  }

  private drawFlames(): void {
    const mesh = this.flames;
    if (this.flameN === 0) {
      if (mesh.count !== 0) mesh.count = 0;
      return;
    }
    const grid = this.grid!;
    let n = 0;
    for (let f = 0; f < this.flameN; f++) {
      const i = this.flameCells[f];
      const k = this.data[i * 4 + 2] / 255;
      const cx = grid.cellX(i);
      const cz = grid.cellZ(i);
      for (let j = 0; j < FLAMES_PER; j++) {
        const h = Math.imul(i * FLAMES_PER + j + 1, 0x9e3779b1) >>> 0;
        const ox = ((h & 0xff) / 255 - 0.5) * 1.3;
        const oz = (((h >>> 8) & 0xff) / 255 - 0.5) * 1.3;
        const ph = ((h >>> 16) & 0xff) * 0.07;
        const flick = 0.92 + Math.sin(this.time * 15 + ph * 9) * 0.16;
        const sc = chemLook.flameSize * k * (0.8 + ((h >>> 24) / 255) * 0.5) * (j === 0 ? 1 : 0.72);
        this.m4.makeScale(sc * 1.22, sc * 1.55 * flick, 1).setPosition(cx + ox, 0.04, cz + oz);
        mesh.setMatrixAt(n++, this.m4);
      }
    }
    mesh.count = n;
    commit(mesh.instanceMatrix, n);
  }

  private drawPuffs(): void {
    const mesh = this.puffs;
    if (this.puffN === 0) {
      if (mesh.count !== 0) mesh.count = 0;
      return;
    }
    // Steam takes the scene light, so a night cloud is not a white lamp.
    const g = retroGlobals;
    const sun = Math.max(g.uSunDir.value.y, 0);
    const sky = g.uSkyColor.value;
    const sc = g.uSunColor.value;
    this.puffMat.color.setRGB(
      Math.min(1, 0.5 + 0.5 * (sky.r + sc.r * sun)),
      Math.min(1, 0.5 + 0.5 * (sky.g + sc.g * sun)),
      Math.min(1, 0.5 + 0.5 * (sky.b + sc.b * sun)),
    );
    this.puffMat.opacity = chemLook.steamOpacity;
    const grid = this.grid!;
    let n = 0;
    for (let f = 0; f < this.puffN; f++) {
      const i = this.puffCells[f];
      const k = this.steam[i] / 255;
      const cx = grid.cellX(i);
      const cz = grid.cellZ(i);
      for (let j = 0; j < PUFFS_PER; j++) {
        const h = Math.imul(i * PUFFS_PER + j + 7, 0x85ebca6b) >>> 0;
        const ph = ((h >>> 16) & 0xff) * 0.0246;
        const ox = ((h & 0xff) / 255 - 0.5) * 1.5 + Math.sin(this.time * 0.7 + ph) * 0.25;
        const oz = (((h >>> 8) & 0xff) / 255 - 0.5) * 1.5 + Math.cos(this.time * 0.6 + ph) * 0.25;
        const r = chemLook.steamRadius * (0.75 + ((h >>> 24) / 255) * 0.5) * (0.35 + k * 0.65) * (1 + Math.sin(this.time * 1.3 + ph) * 0.06);
        this.q.setFromAxisAngle(this.up, ph + this.time * 0.2);
        this.m4.compose(this.v.set(cx + ox, 0.55 + j * 0.35 + (1 - k) * 0.6, cz + oz), this.q, this.s.set(r, r * 0.5, r));
        mesh.setMatrixAt(n, this.m4);
        n++;
      }
    }
    mesh.count = n;
    commit(mesh.instanceMatrix, n);
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.plane.geometry.dispose();
    this.mat.dispose();
    this.tex.dispose();
    this.flames.dispose();
    this.flames.geometry.dispose();
    (this.flames.material as THREE.Material).dispose();
    this.puffs.dispose();
    this.puffs.geometry.dispose();
    this.puffMat.dispose();
  }
}

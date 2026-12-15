import * as THREE from 'three';
import { retroGlobals, createRetroMaterial, plainRigMaterial, type RetroMaterial } from './retroMaterial';
import { outlineState, outlineTuning, outlineUniforms } from './outlines';
import { renderQuality } from './quality';
import { makeTexture } from './textures';
import type { Player } from '../game/player';

/** Player.render hides the entire rig on alternate invulnerability beats.
 * Substitute a cyan pulse in combat, before cinematic and mech overrides. */
export function showBlinkingHero(player: Player, calm: boolean): void {
  const rig = player.rig;
  if (rig.root.visible || player.dead || player.invuln <= 0) return;
  rig.root.visible = true;
  if (!calm) for (const m of rig.materials) m.uniforms.uFlash.value.set(0.24, 0.84, 1, 0.24);
}

/**
 * Hero readability overlay (readability lane), one per hero rig:
 *
 *  - Outline: every solid rig part merged into ONE inverted-hull mesh. A part
 *    index per vertex picks that part's world matrix from a uniform array that
 *    is refreshed right before the draw, so the merged hull follows the
 *    procedural animation. 1 draw call instead of one hull per part (~26).
 *  - X-ray: the same merged geometry drawn twice more with the depth test
 *    inverted (GreaterDepth) right before the hero itself, so it only shows
 *    where something (enemies, cover) stands in front of the hero: a dark rim
 *    pushed out 2 pixels, then the body with faceted highlights in the
 *    player colour. Works for every hero on every machine (pure presentation).
 *  - Ground ring: an unlit pixel-art ring in the player colour with a dark
 *    border and a notch toward the aim, readable on every biome and at night.
 *
 * Draw order (opaque pass): scene (0) -> ring (48) -> x-ray rim (49) -> x-ray
 * fill (50) -> hero parts (51) -> outline hull (52). The x-ray must run after everything that can hide
 * the hero and before the hero writes its own depth.
 */
export const heroMarkerTuning = {
  /** Show the hero through enemies and cover. */
  xray: true,
  /** X-ray fill push and its dark rim push (internal pixels at 270p, like outlines). */
  xrayPx: 0,
  xrayRimPx: 1.95,
  /** X-ray rim colour (drawn only where the hero is hidden). */
  xrayRim: '#0b1025',
  /** How far (m, toward the camera) something must stand in front before the x-ray shows (no flicker on the ground). */
  xrayBias: 0.16,
  /** Bright silhouette tone: player colour mixed toward white. */
  xrayLight: 0.46,
  /** Dark silhouette tone: player colour scaled down. */
  xrayDark: 0.40,
  ring: true,
  /** Ground ring radius (m). */
  ringRadius: 1.31,
  /** 0..1 how much the ring ignores light (1 = always full colour, also at night). */
  ringUnlit: 1,
  /** Solo hero marker colour (co-op uses each player's colour). */
  soloColor: '#73eff7',
};

/** Max rig parts in one merged mesh (mat4 uniforms: 4 vectors each, WebGL2 guarantees 256). */
export const MAX_RIG_PARTS = 48; // Ronin and Tinker carry their mechanic plus wardrobe (44 parts)

const vert = /* glsl */ `
#define MAX_PARTS ${MAX_RIG_PARTS}
uniform mat4 uParts[MAX_PARTS];
uniform vec2 uSnapRes;
uniform float uSnapPx;
uniform float uFogNear;
uniform float uFogFar;
uniform float uPx;
uniform float uBias;
uniform vec3 uOutlineColor;
uniform vec3 uNightColor;
uniform float uNight;
uniform float uNightMix;
in float partIndex;
out vec3 vCol;
out float vFog;
#ifdef HERO_XRAY
  out float vLight;
#endif

void main() {
  mat4 m = uParts[int(partIndex + 0.5)];
  vec3 n0 = mat3(m) * normal;
  float nl = length(n0);
  if (nl < 1e-6) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } // hidden part
  vec4 wp = m * vec4(position, 1.0);
  vec3 n = n0 / nl;
  #ifdef HERO_XRAY
    // Back faces show through cover. Turn their normals toward the key
    // so each occluded limb reads as a solid form, even with no lighting.
    vec3 vn = mat3(viewMatrix) * (-n);
    vLight = 0.30 + 0.42 * dot(vn, vec3(-0.36, 0.72, 0.58)) + 0.19 * (1.0 - abs(vn.z));
  #endif
  vec4 mv = viewMatrix * wp;
  vFog = smoothstep(uFogNear, uFogFar, -mv.z);
  vCol = mix(uOutlineColor, uNightColor, uNight * uNightMix);
  mv.z += uBias;
  vec4 clip = projectionMatrix * mv;
  if (uSnapPx > 0.0 && clip.w > 0.0) {
    vec2 grid = uSnapRes * 0.5 / uSnapPx;
    clip.xy = round(clip.xy / clip.w * grid) / grid * clip.w;
  }
  vec2 cn = (projectionMatrix * viewMatrix * vec4(n, 0.0)).xy;
  float l = length(cn);
  if (l > 1e-5) clip.xy += cn / l * uPx * 2.0 / uSnapRes * clip.w;
  gl_Position = clip;
}
`;

const hullFrag = /* glsl */ `
uniform vec3 uFogColor;
in vec3 vCol;
in float vFog;
layout(location = 0) out vec4 outColor;
void main() {
  outColor = vec4(mix(vCol, uFogColor, vFog), 1.0);
}
`;

const xrayFrag = /* glsl */ `
in float vLight;
uniform vec3 uLight;
uniform vec3 uDark;
in vec3 vCol;
in float vFog;
layout(location = 0) out vec4 outColor;
void main() {
  float ramp = 0.19 + 0.39 * smoothstep(0.28, 0.47, vLight)
    + 0.42 * smoothstep(0.68, 0.8, vLight);
  outColor = vec4(mix(uDark, uLight, ramp), 0.25);
}
`;

const ringTexture = (() => {
  let tex: THREE.Texture | null = null;
  return () =>
    (tex ??= makeTexture(32, (ctx, s) => {
      const img = ctx.createImageData(s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const dx = (x + 0.5 - s / 2) * 32 / s;
          const dy = (y + 0.5 - s / 2) * 32 / s;
          const d = Math.hypot(dx, dy);
          // Notch toward the aim: the hero faces +Z, which is the bottom of the canvas.
          const notch = dy > 9.6 && Math.abs(dx) < (16 - dy) * 0.92;
          // Continuous dark keyline, then the coloured inset and aim chevron.
          let v = -1; // -1 = empty
          if ((d >= 10.65 && d < 12.55) || (notch && Math.abs(dx) < 15.5 - dy)) v = 255;
          else if ((d >= 9.6 && d < 13.5) || notch) v = 22;
          const o = (y * s + x) * 4;
          img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.max(0, v);
          img.data[o + 3] = v < 0 ? 0 : 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    }));
})();

/** Is this object and every ancestor up to the rig root visible? */
function shown(o: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (!p.visible) return false;
  return true;
}

function solid(m: THREE.Mesh): boolean {
  const mat = m.material as THREE.ShaderMaterial;
  if (Array.isArray(mat) || mat.transparent || !m.geometry.attributes.normal) return false;
  return !(mat.uniforms?.uMap?.value && (mat.uniforms?.uAlphaTest?.value ?? 0) > 0); // skip alpha-tested face decals
}

/** Merge parts (each in its own local space) into one geometry with a per-vertex part index. */
export function mergeRigParts(parts: { geometry: THREE.BufferGeometry; index: number }[], withUv = false): THREE.BufferGeometry {
  let nv = 0;
  let ni = 0;
  for (const p of parts) {
    nv += p.geometry.attributes.position.count;
    ni += p.geometry.index ? p.geometry.index.count : p.geometry.attributes.position.count;
  }
  const pos = new Float32Array(nv * 3);
  const nrm = new Float32Array(nv * 3);
  const uv = withUv ? new Float32Array(nv * 2) : null;
  const part = new Float32Array(nv);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0;
  let i = 0;
  for (const p of parts) {
    const g = p.geometry;
    const P = g.attributes.position;
    const N = g.attributes.normal;
    const U = uv ? g.attributes.uv : undefined;
    for (let k = 0; k < P.count; k++) {
      pos[(v + k) * 3] = P.getX(k);
      pos[(v + k) * 3 + 1] = P.getY(k);
      pos[(v + k) * 3 + 2] = P.getZ(k);
      nrm[(v + k) * 3] = N.getX(k);
      nrm[(v + k) * 3 + 1] = N.getY(k);
      nrm[(v + k) * 3 + 2] = N.getZ(k);
      if (uv && U) {
        uv[(v + k) * 2] = U.getX(k);
        uv[(v + k) * 2 + 1] = U.getY(k);
      }
      part[v + k] = p.index;
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) idx[i++] = v + g.index.getX(k);
    else for (let k = 0; k < P.count; k++) idx[i++] = v + k;
    v += P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('partIndex', new THREE.BufferAttribute(part, 1));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const WHITE = new THREE.Color(1, 1, 1);

// The older local safety marker is a nested pair of flat rings. It is
// still needed without a rig (e.g. a replacement vehicle), but it must
// respect the boots and should never paint a second ring over our marker.
export function alignSafetyRing(root: THREE.Object3D, heroes: THREE.Object3D[]): void {
  if (root.children.length !== 1 || !(root instanceof THREE.Mesh) ||
      !(root.geometry instanceof THREE.RingGeometry)) return;
  const border = root.children[0];
  if (!(border instanceof THREE.Mesh) || !(border.geometry instanceof THREE.RingGeometry)) return;
  if (root.renderOrder !== 90 || border.renderOrder !== 89) return;
  root.material.depthTest = border.material.depthTest = true;
  for (const hero of heroes) {
    if (!hero.userData.localMarker) continue;
    const overlay = shadowRigs.get(hero);
    root.material.visible = border.material.visible = !overlay?.ring.visible;
    return;
  }
}

const gaugeFragment = /* glsl */ `
  in vec2 vUvP;
  uniform vec3 uColor;
  uniform sampler2D uMap;
  uniform vec4 uGauge;
  layout(location=0) out vec4 outColor;
  void main() {
    gl_FragDepth = gl_FragCoord.z;
    if (uGauge.y < 1.) {
      vec4 ring = texture(uMap,vUvP);
      if (ring.a<.5) discard;
      outColor=vec4(uColor*ring.rgb,.16);
      return;
    }
    vec2 p = vec2(vUvP.x-.5,.5-vUvP.y)*2.;
    float d = length(p);
    float a = mod(atan(p.x,p.y+.00001)+uGauge.w+3.14159,6.28318)-3.14159;
    float arrow = abs(p.x) - (.99-p.y)*.74;
    bool tip = p.y>.73 && arrow<.0;
    if (!tip && abs(d-.74)>.122) discard;
    vec3 c=vec3(.038,.04,.108);
    if (abs(d-.74)<.078) {
      float u=(.055-a)/2.05;
      if (u>0. && u<1.) {
        float slot=u*uGauge.y;
        if (abs(fract(slot)-.5)<.43) c=slot<uGauge.x ? vec3(.23,1.,.98) : vec3(.19,.23,.34);
      } else if(a>.12 && a<2.17 && uGauge.z>0.) {
        c=(a-.12)/2.05 < uGauge.z ? (uGauge.z>=2. ? vec3(1.,.39,.1) : vec3(1.,.82,.21)) : vec3(.22,.16,.21);
      } else c=uColor*.93;
    }
    // Show a narrow sliver of the front gauge through a contacting
    // enemy. The body of the ring and the boots still use scene depth.
    if (abs(a)<1.32 && abs(d-.74)<.029) gl_FragDepth = 0.;
    if (tip && arrow<-.045) c=vec3(1.);
    outColor=vec4(c,.21);
  }`;

export const shadowRigs = new WeakMap<THREE.Object3D, RigOverlay>();

export class RigOverlay {
  private parts: THREE.Mesh[] = [];
  private modelRevision = -1;
  // All overlay passes upload the same packed matrices directly to WebGL.
  private mats = new Float32Array(MAX_RIG_PARTS * 16);
  private hull: THREE.Mesh | null = null;
  private xray: THREE.Mesh | null = null;
  private xrayRim: THREE.Mesh | null = null;
  readonly ring: THREE.Mesh;
  private baseRingShader: string;
  private gauge = new THREE.Vector4();
  telemetry(stock: number, max: number, charge: number) {
    this.gauge.set(stock, max, charge, this.root.rotation.y);
  }
  private ringMat: RetroMaterial;
  private hullMat: THREE.ShaderMaterial;
  private xrayMat: THREE.ShaderMaterial;
  private xrayRimMat: THREE.ShaderMaterial;
  private depthMat: THREE.MeshDepthMaterial | null = null;
  private plateBatches: {
    mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
    source: RetroMaterial;
    parts: THREE.Mesh[];
    shapes: THREE.BufferGeometry[];
  }[] | null = null;
  private meshCount = 0;
  private syncedFrame = -1;
  private frame = 0;
  private color = new THREE.Color();
  /** Draw the outline hull and x-ray (off for teammates off screen: eightp lane, src/render/lod.ts). */
  detail = true;

  constructor(private root: THREE.Object3D) {
    const shared = {
      uParts: { value: this.mats },
      uSnapRes: retroGlobals.uSnapRes,
      uSnapPx: retroGlobals.uSnapPx,
      uFogNear: retroGlobals.uFogNear,
      uFogFar: retroGlobals.uFogFar,
      uFogColor: retroGlobals.uFogColor,
      uNight: retroGlobals.uNight,
      uOutlineColor: outlineUniforms.uOutlineColor,
      uNightColor: outlineUniforms.uNightOutlineColor,
      uNightMix: outlineUniforms.uNightOutline,
    };
    this.hullMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: vert,
      fragmentShader: hullFrag,
      side: THREE.BackSide,
      uniforms: { ...shared, uPx: { value: 1 }, uBias: { value: 0 } },
    });
    this.xrayMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: vert,
      fragmentShader: xrayFrag,
      defines: { HERO_XRAY: 1 },
      side: THREE.BackSide,
      depthWrite: false,
      depthFunc: THREE.GreaterDepth,
      uniforms: { ...shared, uPx: { value: 1 }, uBias: { value: 0.25 }, uLight: { value: new THREE.Color() }, uDark: { value: new THREE.Color() } },
    });
    this.xrayRimMat = this.xrayMat.clone();
    this.xrayRimMat.uniforms = { ...shared, uPx: { value: 2 }, uBias: this.xrayMat.uniforms.uBias, uLight: { value: new THREE.Color() }, uDark: { value: new THREE.Color() } };
    this.ringMat = createRetroMaterial({ map: ringTexture(), alphaTest: 0.5, unlit: heroMarkerTuning.ringUnlit });
    this.ringMat.uniforms.uGauge = { value: this.gauge };
    this.baseRingShader = this.ringMat.fragmentShader;
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), this.ringMat);
    // Opaque cutout after scenery and crowds. Leave their depth intact
    // for both GreaterDepth passes and let the boots cover the rear arc.
    this.ringMat.depthTest = this.ringMat.depthWrite = false;
    this.ring.renderOrder = 48;
    this.ring.name = 'heroRing';
    this.ring.position.y = 0.03;
    this.ring.userData.rigOverlay = true;
    this.ring.raycast = () => {};
    root.add(this.ring);
    this.build();
    shadowRigs.set(root, this);
  }

  /** (Re)build the merged meshes from the rig's current parts. */
  private build(): void {
    this.clearPlateBatches();
    this.modelRevision = this.root.userData.modelRevision ?? 0;
    this.parts = [];
    let count = 0;
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.rigOverlay) return;
      count++;
      if (solid(m) && this.parts.length < MAX_RIG_PARTS) {
        this.parts.push(m);
        m.castShadow = true;
        // Includes mechanic gear mounted after the shell was built.
        (m.material as THREE.Material).userData.v3 ??= { rim: 0.45, outline: true, roughness: 0.47 };
      }
      m.renderOrder = 51; // after the x-ray
    });
    this.meshCount = count;
    for (const m of [this.hull, this.xray, this.xrayRim]) {
      if (!m) continue;
      m.removeFromParent();
      m.geometry.dispose();
    }
    const all = this.parts.map((m, index) => ({ geometry: m.geometry, index }));
    const big = all.filter(({ geometry: g }) => {
      if (!g.boundingSphere) g.computeBoundingSphere();
      return (g.boundingSphere?.radius ?? 1) >= outlineTuning.minPartRadius; // tiny bits only add noise
    });
    const sync = () => this.sync();
    const make = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number, name: string) => {
      const m = new THREE.Mesh(geo, mat);
      m.name = name;
      m.frustumCulled = false; // vertices are placed in world space by the shader
      m.renderOrder = order;
      m.userData.rigOverlay = true;
      m.raycast = () => {};
      m.onBeforeRender = sync;
      this.root.add(m);
      return m;
    };
    const xgeo = mergeRigParts(all);
    this.xrayRim = make(xgeo, this.xrayRimMat, 49, 'heroXrayRim');
    this.xray = make(xgeo, this.xrayMat, 50, 'heroXray');
    this.xray.onBeforeShadow = sync;
    this.hull = make(mergeRigParts(big), this.hullMat, 52, 'heroOutline');
  }

  /** Copy every part's world matrix into the uniform array (once per frame, right before the first draw). */
  private sync(): void {
    if (this.syncedFrame === this.frame) return;
    this.syncedFrame = this.frame;
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      this.mats.set((shown(p, this.root) ? p.matrixWorld : ZERO).elements, i * 16);
    }
  }

  /** Per rendered frame, before the scene renders. */
  update(color: THREE.ColorRepresentation, ringVisible: boolean): void {
    this.frame++;
    if (this.modelRevision !== (this.root.userData.modelRevision ?? 0)) this.build();
    // A rig that grows or loses parts (new hero bodies, gear) gets re-merged.
    if ((this.frame & 31) === 0) {
      let n = 0;
      this.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && !o.userData.rigOverlay) n++;
      });
      if (n !== this.meshCount) this.build();
    }
    const T = heroMarkerTuning;
    const c = this.color.set(color);
    const u = this.xrayMat.uniforms;
    u.uLight.value.copy(c).lerp(WHITE, T.xrayLight);
    u.uDark.value.copy(c).multiplyScalar(T.xrayDark);
    u.uBias.value = T.xrayBias;
    const k = Math.max(1, retroGlobals.uSnapRes.value.y / 270); // pixels scale with the internal resolution, like outlines
    u.uPx.value = k * T.xrayPx;
    const r = this.xrayRimMat.uniforms;
    r.uPx.value = k * T.xrayRimPx;
    r.uLight.value.set(T.xrayRim);
    r.uDark.value.set(T.xrayRim);
    this.xrayMat.visible = this.xrayRimMat.visible = T.xray && this.detail;
    this.hullMat.uniforms.uPx.value = outlineUniforms.uOutlinePx.value * 1.32;
    this.hullMat.visible = outlineState.on && this.detail;
    this.ringMat.uniforms.uColor.value.copy(c);
    this.ringMat.uniforms.uUnlit.value = T.ringUnlit;
    const shader = renderQuality.worldEffects ? gaugeFragment : this.baseRingShader;
    if (this.ringMat.fragmentShader !== shader) {
      this.ringMat.fragmentShader = shader;
      this.ringMat.needsUpdate = true;
    }
    this.gauge.y = 0;
    this.ringMat.depthTest = this.parts.length > 0;
    this.ring.position.y = renderQuality.worldEffects ? .085 : .03;
    this.ring.visible = T.ring && ringVisible;
    this.ring.scale.setScalar(T.ringRadius); // the ring is a child of the rig root, so its notch turns with the aim
  }

  private clearPlateBatches(): void {
    if (!this.plateBatches) return;
    for (const { mesh } of this.plateBatches) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.plateBatches = null;
  }

  /** LOW WebGL draws solid plates of one paint together, using the overlay's existing joint matrices. */
  batchPlates(): void {
    if (!this.plateBatches) {
      this.plateBatches = [];
      const paints = new Map<RetroMaterial, THREE.Mesh[]>();
      for (const part of this.parts) {
        if (Array.isArray(part.material) || !plainRigMaterial(part.material) ||
            part.morphTargetInfluences || (part as THREE.SkinnedMesh).isSkinnedMesh ||
            (part as THREE.InstancedMesh).isInstancedMesh || part.geometry.drawRange.start ||
            part.geometry.drawRange.count !== Infinity) continue;
        const group = paints.get(part.material);
        if (group) group.push(part);
        else paints.set(part.material, [part]);
      }
      for (const [source, parts] of paints) {
        if (parts.length < 2) continue;
        const tex = (source.uniforms.uMap?.value as THREE.Texture | null) ?? null;
        const geometry = mergeRigParts(parts.map(p => ({ geometry: p.geometry, index: this.parts.indexOf(p) })), !!tex);
        const mat = createRetroMaterial({ map: tex });
        mat.userData.v3 = source.userData.v3;
        mat.uniforms = { ...source.uniforms, uParts: { value: this.mats } };
        mat.defines.RETRO_RIG_PARTS = MAX_RIG_PARTS;
        mat.onBeforeCompile = source.onBeforeCompile;
        const mesh = new THREE.Mesh(geometry, mat);
        mesh.name = 'heroPlates';
        mesh.userData.rigOverlay = true;
        mesh.frustumCulled = false;
        mesh.renderOrder = 51;
        mesh.raycast = () => {};
        mesh.onBeforeRender = () => this.sync();
        mesh.visible = false;
        this.root.add(mesh);
        this.plateBatches.push({ mesh, source, parts, shapes: parts.map(p => p.geometry) });
      }
    }
    for (const batch of this.plateBatches) {
      const { mesh, source, parts } = batch;
      if (!source.visible || !this.platesMatch(parts, batch.shapes, source)) continue;
      // Layers suppress the base draw without hiding a joint's children or its x-ray matrix.
      for (const part of parts) part.layers.mask = 0;
      mesh.visible = true;
    }
  }

  private platesMatch(parts: THREE.Mesh[], shapes: THREE.BufferGeometry[], source: RetroMaterial): boolean {
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (part.material !== source || part.geometry !== shapes[i] || part.layers.mask !== 1 ||
          part.renderOrder !== 51 || part.geometry.drawRange.start || part.geometry.drawRange.count !== Infinity) return false;
      for (let p: THREE.Object3D | null = part; p && p !== this.root; p = p.parent) {
        if (!p.matrixAutoUpdate || p.scale.x * p.scale.y * p.scale.z < 0) return false;
      }
    }
    return true;
  }

  restorePlates(): void {
    if (!this.plateBatches) return;
    for (const { mesh, parts } of this.plateBatches) if (mesh.visible) {
      for (const part of parts) part.layers.mask = 1;
      mesh.visible = false;
    }
  }

  /**
   * Depth ignores armour colours. When every solid part uses the ordinary
   * back-face depth pass, the x-ray geometry can cast the exact same pose in
   * one draw. Face decals and geometry outside the merged rig cast separately.
   */
  batchShadow(): boolean {
    const proxy = this.xray;
    if (!proxy?.visible || !this.xrayMat.visible || this.parts.length < 2) return false;
    for (const p of this.parts) {
      const mat = p.material as THREE.Material;
      if (!p.castShadow || !mat.visible || mat.side !== THREE.FrontSide || mat.shadowSide !== null ||
          p.customDepthMaterial || p.morphTargetInfluences || (p as THREE.SkinnedMesh).isSkinnedMesh ||
          (p as THREE.InstancedMesh).isInstancedMesh || p.layers.mask !== proxy.layers.mask ||
          p.geometry.drawRange.start !== 0 || p.geometry.drawRange.count !== Infinity) return false;
      // Three reverses the front face for mirrored objects. The merged draw
      // shares the root winding, so leave independently mirrored parts alone.
      for (let a: THREE.Object3D | null = p; a && a !== this.root; a = a.parent) {
        if (!a.matrixAutoUpdate || a.scale.x * a.scale.y * a.scale.z < 0) return false;
      }
    }
    if (!this.depthMat) {
      this.depthMat = new THREE.MeshDepthMaterial();
      this.depthMat.onBeforeCompile = shader => {
        shader.uniforms.uParts = { value: this.mats };
        shader.vertexShader = `attribute float partIndex;
uniform mat4 uParts[${MAX_RIG_PARTS}];
` + shader.vertexShader.replace(
          '#include <project_vertex>',
          'vec4 mvPosition = viewMatrix * (uParts[int(partIndex + 0.5)] * vec4(transformed, 1.0)); gl_Position = projectionMatrix * mvPosition;',
        );
      };
    }
    proxy.customDepthMaterial = this.depthMat;
    this.xrayMat.shadowSide = THREE.BackSide;
    for (const p of this.parts) p.castShadow = false;
    proxy.castShadow = true;
    return true;
  }

  restoreShadow(): void {
    if (this.xray) this.xray.castShadow = false;
    for (const p of this.parts) p.castShadow = true;
  }

  dispose(): void {
    this.clearPlateBatches();
    shadowRigs.delete(this.root);
    this.depthMat?.dispose();
    for (const m of [this.hull, this.xray, this.xrayRim, this.ring]) {
      if (!m) continue;
      m.removeFromParent();
      m.geometry.dispose();
    }
    this.hullMat.dispose();
    this.xrayMat.dispose();
    this.xrayRimMat.dispose();
    this.ringMat.dispose();
  }
}

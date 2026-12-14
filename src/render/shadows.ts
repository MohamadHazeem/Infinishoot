import * as THREE from 'three';

/** Tight, player-centred map on HIGH. The lower rungs use the contact decals. */
export const shadowTuning = { mapSize: 512, span: 34, distance: 45, strength: 0.91, bias: 0.00055, normalBias: 0.026, hz: 60, propBatches: 18 };
// Three allocates its depth attachment during the first shadow pass, after
// prepareShadows but before uploading the colour uniforms. Resolve it then.
// The WebGPU bridge supplies its own already-rendered texture by assignment.
let webGLSun: THREE.DirectionalLightShadow | null = null;
let suppliedMap: THREE.Texture | null = null;
export const shadowUniforms = {
  uGfxShadowMap: {
    get value(): THREE.Texture | null { return webGLSun?.map?.depthTexture ?? suppliedMap; },
    set value(map: THREE.Texture | null) { webGLSun = null; suppliedMap = map; },
  },
  uGfxShadowMatrix: { value: new THREE.Matrix4() },
  uGfxShadow: { value: new THREE.Vector4(0, shadowTuning.bias, 1 / shadowTuning.mapSize, shadowTuning.normalBias) },
};
export const shadowFragment = /* glsl */ `
uniform sampler2D uGfxShadowMap;
uniform mat4 uGfxShadowMatrix;
uniform vec4 uGfxShadow;
float gfxSunShadow(vec3 world, vec3 normal) {
  if (uGfxShadow.x <= 0.0) return 1.0;
  vec4 p = uGfxShadowMatrix * vec4(world + normal * uGfxShadow.w, 1.0);
  vec3 q = p.xyz / p.w;
  if (q.z <= 0.0 || q.z >= 1.0 || any(lessThan(q.xy, vec2(0.0))) || any(greaterThan(q.xy, vec2(1.0)))) return 1.0;
  float depth = q.z - uGfxShadow.y;
  // A continuous tent over the nine nearest depth comparisons. Reconstruct
  // the subtexel weights manually on both WebGL and WebGPU depth sources.
  float pitch = uGfxShadow.z;
  vec2 at = q.xy / pitch;
  vec2 center = floor(at) + 0.5;
  vec2 phase = at - center;
  float lit = 0.0;
  for (int iy = 0; iy < 3; iy++) {
    for (int ix = 0; ix < 3; ix++) {
      vec2 dir = vec2(float(ix), float(iy)) - 1.0;
      vec2 weight = 1.5 - abs(dir - phase);
      lit += weight.x * weight.y * step(depth, texture(uGfxShadowMap, (center + dir) * pitch).r);
    }
  }
  vec2 total = 2.5 - abs(phase);
  lit /= total.x * total.y;
  float edge = smoothstep(0.0, 0.07, min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y)));
  return 1.0 - (1.0 - lit) * uGfxShadow.x * edge;
}
`;

export function shadowsEnabled(requested: boolean, qualityLevel: number): boolean { return requested && qualityLevel === 4; }
export function snapShadowCenter(value: number): number {
  const texel = shadowTuning.span / shadowTuning.mapSize;
  return Math.round(value / texel) * texel;
}

const states = new WeakMap<THREE.Scene, DynamicShadows>();
export class DynamicShadows {
  readonly light = new THREE.DirectionalLight(0xffffff, 0);
  enabled = false;
  private last = -Infinity;
  private right = new THREE.Vector3();
  private up = new THREE.Vector3();
  constructor(readonly scene: THREE.Scene) {
    const t = shadowTuning, l = this.light;
    l.name = 'gfx3-sun';
    l.castShadow = true;
    l.shadow.mapSize.set(t.mapSize, t.mapSize);
    l.shadow.camera.left = l.shadow.camera.bottom = -t.span / 2;
    l.shadow.camera.right = l.shadow.camera.top = t.span / 2;
    l.shadow.camera.near = 1; l.shadow.camera.far = 100;
    l.shadow.camera.updateProjectionMatrix();
    l.shadow.autoUpdate = false;
    l.visible = false;
    scene.add(l, l.target);
    states.set(scene, this);
  }
  update(enabled: boolean, x: number, z: number, sun: THREE.Vector3): void {
    this.enabled = this.light.visible = enabled;
    if (!enabled) { this.last = -Infinity; return; }
    // Snap in light space. Snapping XZ directly still lets the projected
    // texel grid crawl when the sun isn't aligned with either world axis.
    const now = performance.now();
    if (now - this.last + 0.75 < 1000 / shadowTuning.hz) return;
    this.last = now;
    const target = this.light.target.position.set(x, 0, z);
    const right = this.right.set(sun.z, 0, -sun.x).normalize();
    const up = this.up.crossVectors(sun, right).normalize();
    const a = target.dot(right), b = target.dot(up);
    target.addScaledVector(right, snapShadowCenter(a) - a).addScaledVector(up, snapShadowCenter(b) - b);
    this.light.position.copy(sun).multiplyScalar(shadowTuning.distance).add(this.light.target.position);
    this.light.shadow.needsUpdate = true;
  }
  dispose(): void {
    if (webGLSun === this.light.shadow) webGLSun = null;
    this.light.shadow.dispose();
    this.light.removeFromParent(); this.light.target.removeFromParent();
    states.delete(this.scene);
  }
}

/** Renderer bridge: disabled presets spend no shadow draw calls. */
export function prepareShadows(renderer: THREE.WebGLRenderer, scene: THREE.Scene): boolean {
  const s = states.get(scene);
  renderer.shadowMap.enabled = !!s?.enabled;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  shadowUniforms.uGfxShadow.value.x = 0;
  shadowUniforms.uGfxShadowMap.value = null;
  if (!s?.enabled) return false;
  const shadow = s.light.shadow;
  webGLSun = shadow;
  shadowUniforms.uGfxShadowMatrix.value = shadow.matrix;
  shadowUniforms.uGfxShadow.value.set(shadowTuning.strength, shadowTuning.bias, 1 / shadowTuning.mapSize, shadowTuning.normalBias);
  return shadow.needsUpdate;
}

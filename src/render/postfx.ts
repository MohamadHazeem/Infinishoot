import * as THREE from 'three';
import { GFX_POST_GLSL } from './graphicsPost';

/**
 * Post-processing state shared between the look system (which fills it from
 * the game every frame) and the renderer (which draws it):
 *  - shockwaves: expanding screen-space distortion rings (explosions, boss slams)
 *  - heat: shimmer spots above lava
 *  - grade: per-area colour grading (lift / gamma / gain / saturation), eased
 *  - night: 0..1, darkens the screen edges a little on night stages
 */
export const MAX_WAVES = 6;
export const MAX_HEAT = 8; // lava (look pass) plus fire shots (systems/sky.ts)

export const postfxTuning = {
  /** Shockwave ring thickness as a fraction of its radius, and peak push in internal pixels. */
  waveWidth: 0.35,
  wavePx: 5,
  /** Heat shimmer amplitude in internal pixels. */
  heatPx: 0.9,
  /** Bloom: brightness threshold, soft knee and strength multiplier (times the GLOW setting). */
  bloomThreshold: 0.42,
  bloomKnee: 0.2,
  bloomStrength: 1.35,
  /** Night vignette strength. */
  nightVignette: 0.24,
  /** How fast the grade eases to a new area (per second). */
  gradeSpeed: 1.5,
};

export interface Grade {
  lift: [number, number, number];
  gamma: [number, number, number];
  gain: [number, number, number];
  saturation: number;
}

export const NEUTRAL_GRADE: Grade = { lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1], saturation: 1 };

export const postfx = {
  /** Screen-space waves: (u, v, radius in screen heights, strength 0..1). */
  waves: new Float32Array(MAX_WAVES * 4),
  waveCount: 0,
  /** Heat spots: (u, v, radius in screen heights, strength 0..1). */
  heat: new Float32Array(MAX_HEAT * 4),
  heatCount: 0,
  /** Live grade (eased toward `target`). */
  lift: new THREE.Vector3(0, 0, 0),
  gamma: new THREE.Vector3(1, 1, 1),
  gain: new THREE.Vector3(1, 1, 1),
  saturation: 1,
  target: { ...NEUTRAL_GRADE } as Grade,
  night: 0,
  /** Distortion allowed (quality + the SHOCKWAVES setting). */
  distortion: true,
};

export function setGradeTarget(g: Grade): void {
  postfx.target = g;
}

/** Ease the live grade toward the target; `snap` jumps straight there. */
export function easeGrade(dt: number, snap = false): void {
  const t = postfx.target;
  const k = snap ? 1 : 1 - Math.exp(-postfxTuning.gradeSpeed * dt);
  postfx.lift.x += (t.lift[0] - postfx.lift.x) * k;
  postfx.lift.y += (t.lift[1] - postfx.lift.y) * k;
  postfx.lift.z += (t.lift[2] - postfx.lift.z) * k;
  postfx.gamma.x += (t.gamma[0] - postfx.gamma.x) * k;
  postfx.gamma.y += (t.gamma[1] - postfx.gamma.y) * k;
  postfx.gamma.z += (t.gamma[2] - postfx.gamma.z) * k;
  postfx.gain.x += (t.gain[0] - postfx.gain.x) * k;
  postfx.gain.y += (t.gain[1] - postfx.gain.y) * k;
  postfx.gain.z += (t.gain[2] - postfx.gain.z) * k;
  postfx.saturation += (t.saturation - postfx.saturation) * k;
}

/** Blend two grades (for night over the area grade). Writes into `out`. */
export function mixGrade(a: Grade, b: Grade, k: number, out: Grade): Grade {
  for (let i = 0; i < 3; i++) {
    out.lift[i] = a.lift[i] + (b.lift[i] - a.lift[i]) * k;
    out.gamma[i] = a.gamma[i] + (b.gamma[i] - a.gamma[i]) * k;
    out.gain[i] = a.gain[i] + (b.gain[i] - a.gain[i]) * k;
  }
  out.saturation = a.saturation + (b.saturation - a.saturation) * k;
  return out;
}

/** Apply a grade to one colour channel value (same maths as the shader; for tests). */
export function gradeChannel(c: number, lift: number, gamma: number, gain: number): number {
  const v = Math.max(0, gain * (c + lift * (1 - c)));
  return Math.pow(v, 1 / gamma);
}

// ------------------------------------------------------------------ shaders

export const fullscreenVert = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Shared by the WebGL extraction pass and WebGPU's inline light filter.
// Opposed depth samples cancel the slope of a plane. The finite range rejects
// silhouettes far in front of the receiver.
const screenLight = /* glsl */ `
uniform float uThreshold;
uniform float uKnee;
uniform float uRadius;
float viewZ(vec2 p) {
  float d = texture(tDepth, p).r;
  return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x));
}
float occlusion(vec2 uv, float z, vec2 delta) {
  float a = z - viewZ(uv + delta);
  float b = z - viewZ(uv - delta);
  float gap = max(abs(a), abs(b));
  return smoothstep(0.022, 0.17, a + b) * (1.0 - smoothstep(0.85, 1.8, gap));
}
float obscuranceAt(vec2 uv) {
  float z = viewZ(uv);
  vec2 r = uTexel * clamp(uRadius / z, 3.0, 24.0);
  float a = occlusion(uv, z, r * vec2(0.45,0.0)) + occlusion(uv, z, r * vec2(0.0,0.45));
  a += occlusion(uv, z, r * vec2(0.71,0.71)) + occlusion(uv, z, r * vec2(0.71,-0.71));
  return a * 0.25;
}
vec3 pick(vec2 uv, vec2 o) {
  // Alpha is the glow mask (src/render/retroMaterial.ts): only self-lit pixels bloom,
  // so bright sand and snow stay crisp while bullets, lava, flashes and eyes glow.
  vec4 t = texture(tScene, uv + o * uTexel);
  vec3 c = t.rgb * clamp(t.a, 0.0, 1.0);
  float b = max(c.r, max(c.g, c.b));
  float soft = clamp(b - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  soft = soft * soft / (4.0 * uKnee + 1e-4);
  float w = max(soft, b - uThreshold) / max(b, 1e-4);
  // A stack of additive impact stars can be many stops brighter than
  // a single hit. Roll off the spill while preserving the hot core.
  return c * (w / (1. + .36 * max(0., b - 1.)));
}
`;

/** Half-resolution radiant energy in RGB and obscurance in alpha. */
export const brightFrag = /* glsl */ `
uniform sampler2D tScene;
uniform vec2 uTexel;
uniform sampler2D tDepth;
uniform vec2 uNearFar;
uniform float uAO;
in vec2 vUv;
layout(location = 0) out vec4 outColor;
${screenLight}
void main() {
  vec3 c = pick(vUv, vec2(-0.5, -0.5)) + pick(vUv, vec2(0.5, -0.5))
         + pick(vUv, vec2(-0.5, 0.5)) + pick(vUv, vec2(0.5, 0.5));
  float obscurance = 0.0;
  if (uAO > 0.0) obscurance = obscuranceAt(vUv);
  outColor = vec4(c * 0.25, obscurance);
}
`;

/** 9-tap Gaussian along one axis using 5 linear fetches. */
export const blurFrag = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uDir; // texel step along the blur axis
in vec2 vUv;
layout(location = 0) out vec4 outColor;
void main() {
  vec4 c = texture(tSrc, vUv) * 0.227027;
  c += (texture(tSrc, vUv + uDir * 1.384615) + texture(tSrc, vUv - uDir * 1.384615)) * 0.316216;
  c += (texture(tSrc, vUv + uDir * 3.230769) + texture(tSrc, vUv - uDir * 3.230769)) * 0.070270;
  outColor = c;
}
`;

/** Final composite: distortion, glow/bloom, grading, saturation, colour depth + dither, CRT. */
export const compositeFrag = /* glsl */ `
#define MAX_WAVES ${MAX_WAVES}
#define MAX_HEAT ${MAX_HEAT}
uniform sampler2D tScene;
#ifndef V3_INLINE_LIGHT
uniform sampler2D tBloom;
#endif
uniform float uBits;
uniform float uAO;
uniform float uFocus;
uniform vec2 uBackdrop;
uniform float uAA;
uniform float uExposure;
uniform float uDither;
uniform float uSaturation;
uniform float uGlow;
uniform int uGlowMode; // 0 off, 1 cheap taps, 2 bloom
uniform float uCrt;
uniform vec2 uTexel;
uniform float uAspect;
uniform float uTime;
uniform vec4 uWaves[MAX_WAVES];
uniform int uWaveCount;
uniform vec4 uHeat[MAX_HEAT];
uniform int uHeatCount;
uniform float uWaveWidth;
uniform float uWavePx;
uniform float uHeatPx;
uniform vec3 uLift;
uniform vec3 uGamma;
uniform vec3 uGain;
uniform float uNight;
in vec2 vUv;
layout(location = 0) out vec4 outColor;
${GFX_POST_GLSL}

#ifdef V3_INLINE_LIGHT
${screenLight}
// WebGPU on tile GPUs pays heavily for reopening attachments. Gather the
// emissive signal on two rotated squares and a wider cross in the resolve.
vec4 gatherLight(vec2 uv) {
  float r = max(1.0, 1.0 / (uTexel.y * 620.0));
  vec3 glow = pick(uv, vec2(0.0)) * 0.12;
  vec2 a = r * vec2(1.5, 1.5);
  vec2 b = vec2(a.x, -a.y);
  glow += (pick(uv,a) + pick(uv,-a) + pick(uv,b) + pick(uv,-b)) * 0.10;
  a = r * vec2(3.5, 0.5);
  b = vec2(a.y, -a.x);
  glow += (pick(uv,a) + pick(uv,-a) + pick(uv,b) + pick(uv,-b)) * 0.08;
  a = r * vec2(3.5, 4.5);
  b = vec2(a.y, -a.x);
  glow += (pick(uv,a) + pick(uv,-a) + pick(uv,b) + pick(uv,-b)) * 0.04;
  float ao = 0.0;
  if (uAO > 0.0) ao = obscuranceAt(uv);
  return vec4(glow, ao);
}
#endif

// ACES fitted RRT + ODT. Matrices are expressed as rows for the TSL backend.
vec3 filmic(vec3 rgb) {
  vec3 x = max(rgb, vec3(0.0)) * uExposure;
  vec3 v = vec3(dot(x, vec3(0.59719,0.35458,0.04823)),
                dot(x, vec3(0.07600,0.90834,0.01566)),
                dot(x, vec3(0.02840,0.13383,0.83777)));
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.432951) + 0.238081;
  vec3 t = a / b;
  vec3 color = vec3(dot(t, vec3(1.60475,-0.53108,-0.07367)),
                    dot(t, vec3(-0.10208,1.10813,-0.00605)),
                    dot(t, vec3(-0.00327,-0.07276,1.07602)));
  color = clamp(color, 0.0, 1.0);
  return mix(12.92 * color, 1.055 * pow(color, vec3(0.416667)) - 0.055, step(vec3(0.0031308), color));
}

// Directional FXAA in perceptual luminance. Early out on flat colours and
// retain the centre on isolated high-contrast details (eyes, narrow ink).
float lum(vec3 c) { return sqrt(max(0.0, dot(c, vec3(0.299,0.587,0.114)))); }
vec3 antialias(vec2 uv, vec3 center) {
  float nw = lum(texture(tScene, uv + uTexel * vec2(-1.0,1.0)).rgb);
  float ne = lum(texture(tScene, uv + uTexel).rgb);
  float sw = lum(texture(tScene, uv - uTexel).rgb);
  float se = lum(texture(tScene, uv + uTexel * vec2(1.0,-1.0)).rgb);
  float mid = lum(center);
  float lo = min(mid, min(min(nw, ne), min(sw, se)));
  float hi = max(mid, max(max(nw, ne), max(sw, se)));
  if (hi - lo < max(0.045, hi * 0.105)) return center;
  vec2 axis = vec2(sw + se - nw - ne, nw + sw - ne - se);
  float damp = max(0.0078, (nw + ne + sw + se) * 0.03125);
  vec2 dir = uTexel * clamp(axis / (min(abs(axis.x),abs(axis.y)) + damp), -5.0, 5.0);
  vec3 inner = (texture(tScene,uv - dir * 0.16667).rgb + texture(tScene,uv + dir * 0.16667).rgb) * 0.5;
  vec3 edge = inner * 0.5 + (texture(tScene,uv - dir * 0.5).rgb + texture(tScene,uv + dir * 0.5).rgb) * 0.25;
  float l = lum(edge);
  if (l < lo || l > hi) return inner;
  return mix(center, edge, 0.83);
}

float bayer4(vec2 p) {
  ivec2 i = ivec2(mod(p, 4.0));
  const float m[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
  return m[i.x + i.y * 4] / 16.0 - 0.46875;
}

vec3 bright(vec2 uv, vec2 o) {
  vec3 c = texture(tScene, uv + o * uTexel).rgb;
  return max(c - 0.62, 0.0);
}

void main() {
  vec2 uv = vUv;
  // Shockwaves: a ring that pushes pixels outward as it expands.
  vec2 off = vec2(0.0);
  for (int i = 0; i < MAX_WAVES; i++) {
    if (i >= uWaveCount) break;
    vec4 w = uWaves[i];
    vec2 d = (uv - w.xy) * vec2(uAspect, 1.0);
    float dist = length(d);
    float band = w.z * uWaveWidth + 0.004;
    float x = (dist - w.z) / band;
    if (abs(x) < 1.0 && dist > 1e-4) {
      float k = (1.0 - x * x);
      off -= d / dist * k * k * w.w;
    }
  }
  off *= uWavePx * uTexel.y;
  // Heat shimmer: wobbly sideways offsets rising over hot spots.
  for (int i = 0; i < MAX_HEAT; i++) {
    if (i >= uHeatCount) break;
    vec4 h = uHeat[i];
    vec2 d = (uv - h.xy) * vec2(uAspect, 1.0);
    float f = 1.0 - smoothstep(0.0, h.z, length(d));
    if (f <= 0.0) continue;
    float s = sin(uv.y / uTexel.y * 0.55 - uTime * 7.0 + h.x * 40.0) + 0.5 * sin(uv.y / uTexel.y * 1.3 + uTime * 11.0);
    off.x += s * f * h.w * uHeatPx * uTexel.x;
    off.y += cos(uv.x / uTexel.x * 0.4 + uTime * 5.0) * f * h.w * uHeatPx * 0.5 * uTexel.y;
  }
  uv += off;

  vec4 src = texture(tScene, uv);
  vec3 col = src.rgb;
  if (uAA > 0.0) col = antialias(uv, col);
  // The horizon is transparent and leaves the floor depth intact. Reject
  // nearer silhouettes against it. The central 72% never enters this
  // filter, nor do emissives or surfaces carrying the ink marker.
  if (uFocus > 0.0 && (uv.y > min(.84, uBackdrop.x) || uv.y < .12) && abs(src.a) < .04) {
    float edge = smoothstep(min(.84, uBackdrop.x), 1., uv.y) + .69 * (1. - smoothstep(0., .12, uv.y));
    float floorZ = 1. - (2. * uv.y - 1.) * uBackdrop.y;
    float coc = 1. - smoothstep(.001, .012, uFocus * gfxInvDepth(uv) - floorZ);
    float k = edge * coc;
    vec2 d = vec2(1.0 / uAspect, 1.0) * (0.00055 + k * 0.00155);
    vec2 e = vec2(d.x, -d.y);
    vec3 blur = texture(tScene, uv + d).rgb + texture(tScene, uv - d).rgb
              + texture(tScene, uv + e).rgb + texture(tScene, uv - e).rgb;
    col = mix(col, blur * 0.25, k * 0.65);
  }
  if (uGlowMode == 2 || uAO > 0.0) {
    #ifdef V3_INLINE_LIGHT
      vec4 light = gatherLight(uv);
    #else
      vec4 light = texture(tBloom, uv);
    #endif
    col *= 1.0 - uAO * light.a * (1.0 - clamp(src.a, 0.0, 1.0));
    col += light.rgb * uGlow;
  } else if (uGlowMode == 1) {
    // Cheap glow: bright neighbours at three radii bleed into this pixel.
    vec3 g = bright(uv, vec2(2.0, 0.0)) + bright(uv, vec2(-2.0, 0.0)) + bright(uv, vec2(0.0, 2.0)) + bright(uv, vec2(0.0, -2.0));
    g += 0.6 * (bright(uv, vec2(3.0, 3.0)) + bright(uv, vec2(-3.0, 3.0)) + bright(uv, vec2(3.0, -3.0)) + bright(uv, vec2(-3.0, -3.0)));
    g += 0.4 * (bright(uv, vec2(5.0, 0.0)) + bright(uv, vec2(-5.0, 0.0)) + bright(uv, vec2(0.0, 5.0)) + bright(uv, vec2(0.0, -5.0)));
    col += g * uGlow * 0.45;
  }
  col = filmic(col);
  // Grade: lift / gamma / gain per area.
  col = max(uGain * (col + uLift * (1.0 - col)), 0.0);
  col = pow(col, 1.0 / uGamma);
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = clamp(mix(vec3(luma), col, uSaturation), 0.0, 1.0);
  vec2 corner = vUv - 0.5;
  col *= 1.0 - (0.12 + uNight * 0.58) * smoothstep(0.04, 0.57, dot(corner,corner));
  col = gfxPost(col, uv, uTexel, uAspect, src.a); // graphics lane: ink, speed lines, impact frames, light shafts
  if (uBits < 8.0 || uDither > 0.0) {
    float levels = exp2(uBits) - 1.0;
    col += bayer4(gl_FragCoord.xy) * uDither / levels;
    col = floor(col * levels + 0.5) / levels;
  }
  if (uCrt > 0.0) {
    // Every other line a little darker, plus a soft vignette.
    col *= 1.0 - uCrt * 0.22 * step(1.0, mod(gl_FragCoord.y, 2.0));
    vec2 d = vUv - 0.5;
    col *= 1.0 - uCrt * 0.5 * pow(dot(d, d) * 2.2, 1.6);
  }
  outColor = vec4(col, 1.0);
}
`;

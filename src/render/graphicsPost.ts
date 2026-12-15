import * as THREE from 'three';

/**
 * Graphics-lane additions to the final composite (src/render/postfx.ts calls
 * `gfxPost()` after grading, before the colour-depth reduction):
 *  - Ink edges on marked surfaces by default, everywhere with ANIME LOOK.
 *    1/depth is linear across any flat surface on screen, so its Laplacian is
 *    ~0 on floors and walls and large at silhouettes and creases.
 *  - Speed lines (ANIME LOOK): manga motion lines along the local hero's dash.
 *  - Impact frames (ANIME LOOK): 1-2 frames of stark black and white on big
 *    crits and heavy hits (never with REDUCE FLASHING).
 *  - Day shafts through the projected skyline, plus scattering from two
 *    bright lights, so beams cut through the volumetric fog.
 * The game feeds local lights and comfort settings. Horizon supplies the
 * solar disc and follow lens at draw time.
 */
export const MAX_SHAFTS = 2;

export const gfxPostUniforms = {
  tDepth: { value: null as THREE.Texture | null },
  /** Camera near, far. */
  uNearFar: { value: new THREE.Vector2(0.5, 120) },
  /** Ink: strength 0..1, width (internal px), threshold, distance fade. */
  uInk: { value: new THREE.Vector4(0, 1, 0.06, 0) },
  uInkColor: { value: new THREE.Color('#1a1c2c') },
  /** Speed lines: strength 0..1, direction on screen (x, y), seed. */
  uSpeed: { value: new THREE.Vector4(0, 1, 0, 0) },
  /** Speed lines keep clear of this screen point (the hero): u, v, clear radius (screen heights). */
  uSpeedCenter: { value: new THREE.Vector3(0.5, 0.5, 0.18) },
  /** Impact frame: amount 0..1, inverted 0/1, threshold. */
  uImpact: { value: new THREE.Vector3(0, 0, 0.42) },
  /** Light shafts: (u, v, strength, length) per light. */
  uShafts: { value: new Float32Array(MAX_SHAFTS * 4) },
  uShaftCount: { value: 0 },
  /** Projected disc UV, follow distance and floor slope. */
  uDisc: { value: new THREE.Vector4() },
  /** Display-space light colour and amplitude, zero when the horizon is absent. */
  uSunbeam: { value: new THREE.Vector4(0, 0, 0, 0) },
};

export const GFX_POST_GLSL = /* glsl */ `
#define MAX_SHAFTS ${MAX_SHAFTS}
uniform sampler2D tDepth;
uniform vec2 uNearFar;
uniform vec4 uInk;
uniform vec3 uInkColor;
uniform vec4 uSpeed;
uniform vec3 uSpeedCenter;
uniform vec3 uImpact;
uniform vec4 uShafts[MAX_SHAFTS];
uniform int uShaftCount;
uniform vec4 uDisc;
uniform vec4 uSunbeam;

float gfxInvDepth(vec2 uv) {
  float d = texture(tDepth, uv).r;
  float z = d * 2.0 - 1.0;
  float n = uNearFar.x;
  float f = uNearFar.y;
  // 1 / linear view depth (affine across planes on screen).
  return (f + n - z * (f - n)) / (2.0 * n * f);
}

float gfxHash(vec2 p) { return fract(sin(dot(p, vec2(41.31, 289.17))) * 15731.743); }

vec3 gfxPost(vec3 col, vec2 uv, vec2 texel, float aspect, float mask) {
  // Project the same disc as the horizon. Compare each depth to the
  // receding floor at that tap, so a mast cuts a real shadow into the fan
  // but the sloping deck itself never occludes the light.
  if (uSunbeam.w > 0. && uv.y > .55 && abs(mask) < .16) {
    vec2 delta = uDisc.xy - uv;
    vec2 ray = delta * vec2(aspect, 1.);
    float dist2 = dot(ray, ray);
    if (dist2 < .38 && delta.y > 0.) {
      // Bounded direction cosine avoids the comb of subpixel rays that
      // x/y would produce at the horizon and next to the solar disc.
      float fan = ray.x * inversesqrt(dist2 + .0016);
      float beam = .44 + .29 * sin(15. * fan + 1.) + .12 * sin(34. * fan) + .16 * sin(5. * fan);
      float trans = 1.;
      if (uDisc.z > 0.) {
        // Static interleaved offsets turn distinct depth steps into soft edges.
        float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        for (int j = 0; j < 6; j++) {
          vec2 q = uv + delta * ((float(j) + jitter * .55) / 6.);
          float lift = uDisc.z * gfxInvDepth(q) - (1. - (2. * q.y - 1.) * uDisc.w);
          trans *= 1. - .55 * smoothstep(.029,.075,lift);
        }
      }
      float fall = smoothstep(.55,.80,uv.y) * (1. - smoothstep(.018,.38,dist2));
      float air = mix(.52, max(0.,beam), smoothstep(.0,.025,dist2))
                * smoothstep(.0,.075,delta.y) * (1. - smoothstep(.76,.98,abs(fan)));
      col += (1. - col) * uSunbeam.rgb * (air * trans * fall * uSunbeam.w);
    }
  }
  // Light shafts: march toward each light, gathering bright pixels (occluders leave dark streaks).
  for (int i = 0; i < MAX_SHAFTS; i++) {
    if (i >= uShaftCount) break;
    vec4 s = uShafts[i];
    vec2 dir = (s.xy - uv);
    float dist = length(dir * vec2(aspect, 1.0));
    if (dist > s.w) continue;
    // Only radiating surfaces can scatter light. Sampling bare luminance
    // here turns a lantern over pale snow into a second full-screen light.
    vec2 stepv = dir / 8.0;
    vec2 p = uv;
    float acc = 0.0;
    float w = 1.0;
    for (int k = 0; k < 8; k++) {
      p += stepv;
      vec4 c = texture(tScene, p);
      acc += clamp(max(c.r, max(c.g, c.b)) - 0.74, 0.0, 1.0) * clamp(c.a, 0.0, 1.0) * w;
      w *= 0.88;
    }
    float fall = 1.0 - smoothstep(0.0, s.w, dist);
    col += min(texture(tScene, s.xy).rgb, vec3(1.0)) * acc * fall * s.z * 0.041;
  }
  // Only fetch neighbours on eligible pixels. The original anime mode
  // uses the whole buffer, including the low-resolution retro target.
  if (uInk.x > 0.0 && (uInk.x >= 1. || mask < -.04)) {
    vec2 o = texel * uInk.y;
    float c = gfxInvDepth(uv);
    float l = gfxInvDepth(uv - vec2(o.x, 0.0));
    float r = gfxInvDepth(uv + vec2(o.x, 0.0));
    float d = gfxInvDepth(uv - vec2(0.0, o.y));
    float u = gfxInvDepth(uv + vec2(0.0, o.y));
    // Negative = this pixel is nearer than its neighbours: only the near side of a silhouette
    // draws, so lines don't double up. Thin things (rain streaks, motes: farther on both sides
    // along an axis) are left alone so weather doesn't turn into ink scratches.
    float lap = (l + r + d + u - 4.0 * c) / max(c, 1e-5);
    float tol = c * uInk.z * 0.5;
    float thin = max(step(l, c - tol) * step(r, c - tol), step(d, c - tol) * step(u, c - tol));
    float edge = smoothstep(uInk.z, uInk.z * 2.0, -lap) * (1.0 - thin);
    float far = 1.0 - smoothstep(.68, 1.0, (1.0 / c) * uInk.w);
    col = mix(col, uInkColor, min(1.0, edge) * uInk.x * far);
  }
  // Speed lines: streaks along the dash, clear around the hero, re-rolled every few frames.
  if (uSpeed.x > 0.0) {
    vec2 sp = vec2(uv.x * aspect, uv.y);
    vec2 dir = normalize(uSpeed.yz);
    vec2 perp = vec2(-dir.y, dir.x);
    float across = dot(sp, perp) * 140.0;
    float along = dot(sp, dir);
    float id = floor(across);
    float on = step(0.9, gfxHash(vec2(id, uSpeed.w)));
    float seg = step(0.45, gfxHash(vec2(id, floor(along * 5.0 + gfxHash(vec2(id, 3.0)) * 5.0 + uSpeed.w))));
    vec2 dc = (uv - uSpeedCenter.xy) * vec2(aspect, 1.0);
    float clear = smoothstep(uSpeedCenter.z, uSpeedCenter.z * 2.2, length(dc));
    col = mix(col, vec3(0.96), on * seg * clear * uSpeed.x * 0.75);
  }
  // Impact frame: stark two-tone (inverted on alternate frames).
  if (uImpact.x > 0.0) {
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    float bw = step(uImpact.z, lum);
    if (uImpact.y > 0.5) bw = 1.0 - bw;
    vec3 tone = mix(uInkColor, vec3(0.96, 0.96, 0.94), bw);
    col = mix(col, tone, uImpact.x);
  }
  return col;
}
`;

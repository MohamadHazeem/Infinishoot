import * as THREE from 'three';
import { clusterShader, clusterUniforms, firstLight } from './lightCluster';
import { renderQuality } from './quality';
import { shadowUniforms, shadowFragment } from './shadows';
import { lightUniforms, MAX_LIGHTS } from './lights';

/**
 * Shared linear-light material. Authored colours stay sRGB, including instance
 * and vertex paint. Only the final composite applies the display transform.
 * Optional PS1 vertex snapping and affine UVs reuse the same light model.
 *
 * Global look settings live in `retroGlobals`; every retro material shares
 * those uniform objects, so changing a value updates the whole scene.
 */
export const retroGlobals = {
  uRetro: { value: false },
  uSnapRes: { value: new THREE.Vector2(480, 270) },
  uSnapPx: { value: 0 }, // snap grid size in internal pixels, 0 = off
  uAffine: { value: 0 }, // 0 = perspective correct, 1 = full affine
  uSunDir: { value: new THREE.Vector3(0.45, 0.8, 0.4).normalize() },
  uSunColor: { value: new THREE.Color(0.72, 0.66, 0.52) },
  uSkyColor: { value: new THREE.Color(0.5, 0.56, 0.78) },
  uGroundColor: { value: new THREE.Color(0.36, 0.3, 0.4) },
  uShadowTint: { value: new THREE.Color(.35, .58, 1.12) },
  // One value shared across every submission, including AUTO quality changes.
  uComic: { get value(): number { return retroGlobals.uRetro.value ? 0 : Math.max(0, renderQuality.level - 2); } },
  uToonSteps: { value: 2 }, // 0 = smooth Gouraud
  /** Half-width of the soft edge between cel bands (0.11 default; ANIME LOOK makes it hard). */
  uCelSoft: { value: 0.11 },
  uFogColor: { value: new THREE.Color('#9fd8ff') },
  uFogNear: { value: 28 },
  uFogFar: { value: 70 },
  /** Combat sandstorm: centre x/z, clear radius, outer radius (0 = off). */
  uWeatherSight: { value: new THREE.Vector4() },
  uWeatherHeroes: { value: Array.from({ length: 8 }, () => new THREE.Vector2()) },
  uWeatherHeroCount: { value: 0 },
  uTime: { value: 0 },
  /** 0..1 night: enemy eyes (white vertex colours on instance-flash meshes) glow, faint self-glow dims. */
  uNight: { value: 0 },
  uMagma: { value: 0 },
  uEyeColor: { value: new THREE.Color('#fff2a8') },
  /** Night readability (instance-flash meshes: enemies, barrels): moonlit rim strength, rim colour, and a floor on how dark lit colours get. */
  uNightRim: { value: 0.68 },
  uNightRimColor: { value: new THREE.Color('#94b0c2') },
  uNightLift: { value: 0.44 },
  /** Drifting cloud shadows (src/render/sky.ts): tileable noise map, (offset x, offset z, scale, strength), (cut, softness, height). */
  uCloudMap: { value: null as THREE.Texture | null },
  uCloud: { value: new THREE.Vector4(0, 0, 0.012, 0) },
  uCloudCut: { value: new THREE.Vector3(0.5, 0.25, 30) },
  /** Shared beat pulse for scenery that moves with the music: x = pulse 0..1, y = strength (src/render/beatPulse.ts). */
  uBeat: { value: new THREE.Vector2() },
  ...lightUniforms,
  ...clusterUniforms,
  ...shadowUniforms,
};

const vertexShader = /* glsl */ `
uniform vec2 uSnapRes;
uniform float uSnapPx;
#ifdef RETRO_RIG_PARTS
in float partIndex;
uniform mat4 uParts[RETRO_RIG_PARTS];
#endif
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uTime;
uniform vec2 uUvScroll;
uniform vec4 uV3Options;
in float ao;
in float wind;
out float vOcclusion;
#ifdef RETRO_SOFT_DECAL
  out float vPool;
#endif

out vec3 vColor;
out vec3 vAmbient;
out float vFog;
out vec2 vUvP;
out vec3 vUvW; // uv * w, w  -> dividing per-fragment yields affine (screen-linear) UVs
out vec3 vWorld;
out vec3 vNormal;
#ifdef RETRO_INSTANCE_FLASH
  in vec4 instanceFlash; // per-instance hit flash (rgb, amount)
  out vec4 vFlash;
#endif

void main() {
  #ifdef RETRO_INSTANCE_FLASH
    vFlash = instanceFlash;
  #endif
  #ifdef RETRO_RIG_PARTS
    mat4 m = uParts[int(partIndex + 0.5)];
  #else
    mat4 m = modelMatrix;
  #endif
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif

  #ifdef RETRO_SOFT_DECAL
    // Only the lamp and beam batches are instanced. USE_INSTANCING
    // is provided by Three in the vertex stage on WebGL.
    #ifdef USE_INSTANCING
      vPool = 1.;
    #else
      vPool = 0.;
    #endif
  #endif
  vec4 wp = m * vec4(position, 1.0);
  // Phase follows the world, so adjacent plants bend in the same gust.
  if (uV3Options.x != 0.0) {
    float phase = dot(wp.xz, vec2(0.55, 0.31)) + uTime * 2.3;
    float gust = sin(phase) + 0.36 * sin(phase * 2.4 - uTime);
    wp.xz += vec2(0.19, 0.085) * gust * wind * uV3Options.x;
  }
  // Deepen baked contact at the foot of prop kits and in the joins.
  vOcclusion = mix(1.0, clamp(ao * ao, 0.0, 1.0), uV3Options.z);
  // Inverse transpose for scaled (including instanced) rigid meshes.
  vec3 scale2 = vec3(dot(m[0].xyz,m[0].xyz), dot(m[1].xyz,m[1].xyz), dot(m[2].xyz,m[2].xyz));
  vec3 n = normalize(mat3(m) * (normal / max(scale2, vec3(0.00001))));
  vWorld = wp.xyz;
  vNormal = n;

  vAmbient = mix(uGroundColor, uSkyColor, n.y * 0.5 + 0.5);

  vColor = vec3(1.0);
  #ifdef USE_COLOR
    vColor = color.rgb;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vColor *= instanceColor;
  #endif

  vec2 tuv = uv + uUvScroll * uTime;
  vUvP = tuv;

  vec4 mv = viewMatrix * wp;
  // Normal weather uses a long aerial falloff. Preserve the event's close fog bank.
  float endFog = uFogFar - 23.0 * smoothstep(33.0,70.0,uFogFar);
  vFog = smoothstep(uFogNear, endFog, -mv.z);

  vec4 clip = projectionMatrix * mv;
  if (uSnapPx > 0.0 && clip.w > 0.0) {
    vec2 grid = uSnapRes * 0.5 / uSnapPx;
    clip.xy = round(clip.xy / clip.w * grid) / grid * clip.w;
  }
  vUvW = vec3(tuv * clip.w, clip.w);
  gl_Position = clip;
}
`;

const fragmentShader = /* glsl */ `
${shadowFragment}
${clusterShader}
uniform vec3 uColor;
uniform vec4 uV3Surface;
uniform vec4 uV3Options;
uniform vec3 uV3Emission;
uniform vec4 uActorRim;
uniform float uMagma;
uniform bool uV3Active;
in float vOcclusion;

// Cubic sRGB EOTF approximation, with a linear toe for dark armour.
vec3 linearPaint(vec3 rgb) {
  return max(rgb / 12.92, rgb * (rgb * (rgb * 0.305306 + 0.682171) + 0.012523));
}
uniform float uAffine;
uniform float uAlphaTest;
#ifdef RETRO_SOFT_DECAL
  uniform bool uSoftDecal;
  in float vPool;
#endif
uniform vec4 uFlash;
uniform float uUnlit;
uniform vec3 uSunColor;
uniform vec3 uShadowTint;
uniform float uComic;
uniform vec2 uSnapRes;
uniform float uToonSteps;
uniform float uCelSoft;
uniform vec3 uFogColor;
uniform vec4 uWeatherSight;
uniform vec2 uWeatherHeroes[8];
uniform int uWeatherHeroCount;
uniform vec4 uLightPos[MAX_LIGHTS];
uniform vec4 uLightCol[MAX_LIGHTS];
uniform int uLightCount;
uniform float uLightMax;
uniform float uNight;
uniform vec3 uEyeColor;
uniform float uNightRim;
uniform vec3 uNightRimColor;
uniform float uNightLift;
uniform sampler2D uCloudMap;
uniform vec4 uCloud;
uniform vec3 uCloudCut;
uniform vec3 uSunDir;
#ifdef RETRO_MAP
  uniform sampler2D uMap;
  uniform float uSkinDay;
#endif

in vec3 vColor;
in vec3 vAmbient;
in float vFog;
in vec2 vUvP;
in vec3 vUvW;
in vec3 vWorld;
in vec3 vNormal;
#ifdef RETRO_INSTANCE_FLASH
  in vec4 vFlash;
#endif
layout(location = 0) out vec4 outColor;

void main() {
  vec4 base = vec4(uColor * vColor, 1.0);
  #ifdef RETRO_MAP
    // Legacy floors bake a nearly white checker into the vertex paint.
    // Keep coloured accents, let continuous world-space lighting set value.
    #ifdef USE_COLOR
      if (!uV3Active && abs(vWorld.y) < 0.005 && vNormal.y > 0.999) {
        float neutral = smoothstep(0.84, 0.90, min(vColor.r,min(vColor.g,vColor.b)));
        vec3 ink = mix(vColor,vec3(0.975),neutral * 0.94);
        float brush = texture(uCloudMap,vWorld.xz * 0.054).r;
        base.rgb = uColor * ink * mix(vec3(0.78,0.89,1.06),vec3(1.2,1.10,0.90),brush);
      }
    #endif
    // Night Raid lamps and beams.
    // Sample the authored centre ink and reconstruct the penumbra at
    // screen resolution instead of magnifying the checker at its edge.
    #ifdef RETRO_SOFT_DECAL
      if (uSoftDecal && vPool > .5) {
        float r = length(2. * vUvP - 1.);
        float core = 1. - smoothstep(.05,.92,r);
        float lip = 1. - smoothstep(.01,.06,abs(r - .92));
        base *= texture(uMap, vec2(.5));
        base.rgb *= mix(vec3(.38,.89,1.58),vec3(1.,1.,1.),core);
        base.a *= .72 * core + .32 * lip + .23 * (1. - smoothstep(.73,1.,r));
      } else
    #endif
    base *= texture(uMap, mix(vUvP, vUvW.xy / vUvW.z, uAffine));
    if (base.a < uAlphaTest) discard;
  #endif

  base.rgb = linearPaint(base.rgb);
  vec3 nrm = normalize(vNormal);
  vec3 eyeDir = normalize(cameraPosition - vWorld);
  // Two transitions give shadow, half-light and sun. Keep continuous
  // normals for lacquer and skip quantization on painted ground.
  float steps = uV3Options.y < 0.0 ? uToonSteps : min(uV3Options.y, 2.0);
  float d = max(0.0, dot(nrm, uSunDir));
  float diffuse = d;
  if (steps > 0.5) {
    float s = d * steps;
    float band = (floor(s) + smoothstep(0.5 - uCelSoft, 0.5 + uCelSoft, fract(s))) / steps;
    d = mix(d, band, uCelSoft < 0.08 ? 1.0 : 0.86);
  }
  float sun = 1.0;
  if (uCloud.w > 0.0 && uUnlit < 0.99) {
    // Cloud shadows: the sun's light through a drifting noise layer projected from uCloudCut.z metres up.
    vec2 cp = vWorld.xz + (uCloudCut.z - vWorld.y) * uSunDir.xz / max(uSunDir.y, 0.25);
    float cn = texture(uCloudMap, cp * uCloud.z + uCloud.xy).r;
    // Dapple the penumbra with finer detail carried by the same wind.
    float lace = texture(uCloudMap, (cp * uCloud.z + uCloud.xy) * 3.18).r;
    float cover = mix(cn, lace, 0.37);
    sun *= 1.0 - min(0.86, uCloud.w * 1.28) * smoothstep(uCloudCut.x - 0.10, uCloudCut.x + uCloudCut.y * 0.6, cover);
  }
  if (uUnlit < 0.99) sun *= gfxSunShadow(vWorld, nrm);
  // Warm key, cool skylight, a small wrapped bounce and a broad lacquer highlight.
  float rough = uV3Surface.x;
  float metal = uV3Surface.y;
  vec3 key = uSunColor * vec3(1.87, 1.62, 1.34) * sun;
  vec3 ambient = vAmbient * vec3(0.36, 0.55, 0.90);
  vec3 lit = base.rgb * (ambient + key * d) * (1.0 - 0.46 * metal);
  float ndh = max(dot(nrm, normalize(uSunDir + eyeDir)), 0.0);
  float gloss = 1.0 - rough;
  float spec = pow(ndh, 14.0 + gloss * gloss * 165.0) * smoothstep(0.0, 0.23, d);
  vec3 f0 = mix(vec3(0.028), base.rgb, metal);
  lit += key * f0 * (0.55 + gloss * 5.2) * spec;
  float facing = max(0.0, dot(nrm, eyeDir));
  // A narrow reflected sky edge on the shadow side, a sun-coloured
  // shoulder on the other. Avoid stacking a uniform halo over dark paint.
  float rim = 1.0 - smoothstep(0.09, 0.43, facing);
  vec3 back = mix(vec3(1.0,0.66,0.31),vec3(0.28,0.72,1.0),uNight);
  lit += rim * uV3Surface.z * (back * (0.11 + 0.96 * d) + f0 * metal);
  // Explicit ink is also available to ordinary props without a hull draw.
  lit *= 1.0 - max(0., uV3Options.w) * 0.82 * (1.0 - smoothstep(0.07,0.19,facing));
  // The sign distinguishes silhouette-only props from outlined armour.
  bool inked = false;
  if (uComic > 0. && uUnlit < .5) {
    inked = abs(uV3Options.w) > .5;
    float shade = 1. - smoothstep(.08, .48, sun * diffuse);
    // Pigment survives on dark paint where multiplying albedo alone
    // would give a black silhouette. Leave the direct light untouched.
    float value = dot(base.rgb, vec3(.30,.59,.11));
    lit += shade * (vAmbient * base.rgb * (uShadowTint - vec3(.36,.55,.90))
                  + uShadowTint * (.008 + .064 * value));
    if (inked) {
      // The underside catches a bounce from the lava. Keep the centre
      // of each shell in its team paint and the upper edge cool.
      if (uMagma > 0.) {
        float bounce = (1. - smoothstep(-.62,.12,nrm.y)) * (1. - .74 * facing);
        lit += vec3(.47,.092,.014) * bounce;
      }
      if (uActorRim.w > 0.) {
        // Preserve saturated paint between the cool edge and the warm
        // specular, particularly on the small lime shells in Magma.
        lit += base.rgb * (.035 + .055 * shade);
        float edgeLight = smoothstep(.49,.75,1. - facing) * shade;
        lit += vec3(.045,.27,.61) * edgeLight * (.27 + .63 * max(0.,nrm.y));
      }
      // A softbox reflected as a short oval on the sunward shoulder.
      // The existing broad lobe still describes brushed metal and cloth.
      float coat = 1. - smoothstep(.48, .82, rough);
      float ellipse = ndh - .16 * abs(dot(nrm, cross(eyeDir, uSunDir)));
      float glint = smoothstep(.928, .976, ellipse) * coat * smoothstep(.06, .32, diffuse);
      lit += (vec3(.22,.23,.24) + .24 * key) * glint * sun;
      if (uComic > 1.) {
        // One diamond lattice fixed to the internal pixel grid. Only the
        // penumbra of the first cel transition gets printed dots.
        float band = 1. - smoothstep(.017,.108,abs(diffuse * sun - .25));
        vec2 cell = fract(vec2(gl_FragCoord.x + gl_FragCoord.y, gl_FragCoord.x - gl_FragCoord.y)
                         / max(5., floor(uSnapRes.y / 135. + .5))) - .5;
        float dots = 1. - smoothstep(.012,.099,dot(cell,cell));
        lit *= 1. - .28 * dots * band;
      }
    }
  }
  lit *= vOcclusion;
  // Dynamic point lights: smooth falloff, half-wrapped Lambert, banded with the cel steps.
  if ((uLightCount > 0 || uCluster.w > 0.0) && uUnlit < 0.99) {
    vec3 dyn = vec3(0.0);
    vec4 ids = vec4(0.0);
    if (uCluster.w > 0.0) ids = clusterIds(vWorld.xz);
    for (int i = 0; i < MAX_LIGHTS; i++) {
      vec4 lp;
      vec3 rgb;
      if (uCluster.w > 0.0) {
        if (i >= 4) break;
        int id = int(ids[i]);
        if (id == 0) break;
        int offset = ${firstLight} + (id - 1) * 2;
        lp = clusterTexel(offset);
        rgb = clusterTexel(offset + 1).rgb * uCluster.w;
      } else {
        if (i >= uLightCount) break;
        lp = uLightPos[i];
        rgb = uLightCol[i].rgb;
      }
      vec3 dv = lp.xyz - vWorld;
      float dd = dot(dv, dv);
      float r2 = lp.w * lp.w;
      if (dd >= r2) continue;
      float a = 1.0 - dd / r2;
      a *= a;
      float ndl = dot(nrm, dv) * inversesqrt(max(dd, 1e-4));
      a *= 0.19 + 0.81 * max(ndl, 0.0);
      a *= 0.55 + 0.45 * vOcclusion;
      dyn += rgb * a;
    }
    // Many overlapping lights saturate instead of blowing out to white (keeps the hue).
    float peak = max(dyn.r, max(dyn.g, dyn.b));
    dyn *= min(1.0, uLightMax / max(peak, 1e-4));
    // Mostly albedo-tinted, plus a little straight light so dark ground (ash, obsidian) still shows the pool.
    #ifdef RETRO_INSTANCE_FLASH
      // Keep the albedo of small enemies legible in a bright lantern pool.
      // In particular their wings still need contrast against snow on LOW.
      lit += dyn * (base.rgb * 0.74 + 0.022);
    #else
      lit += dyn * (base.rgb * 1.06 + 0.075);
    #endif
  }
  // At night faint self-glow (water, ice, belts) dims; real glow (>= 0.5: lava, bullets, sparks) stays.
  float unlit = uUnlit < 0.5 ? uUnlit * (1.0 - 0.75 * uNight) : uUnlit;
  #ifdef RETRO_MAP
    // Faces keep a half-strength bounce at night. In sunlight reveal
    // more of the curved cheek and leave the decal ink alone.
    if (uSkinDay > 0.) unlit = mix(uSkinDay, uUnlit, uNight);
  #endif
  vec3 col = mix(lit, base.rgb * (1.0 + 1.05 * smoothstep(0.45,1.0,unlit)), unlit);
  col += uV3Emission;
  float ember = 0.0;
  #ifdef RETRO_MAP
    #ifdef USE_COLOR
      // The original volcanic rock atlas paints orange fissures into dark ash.
      if (!uV3Active && uMagma > 0.0 && abs(vWorld.y) < 0.005) {
        ember = smoothstep(0.12,0.48,base.r - base.b);
        col += vec3(3.6,0.62,0.05) * ember;
      }
    #endif
  #endif
  #ifdef RETRO_INSTANCE_FLASH
    // Keep veteran paint visible at night without flattening the day bands.
    if (uNight > 0.0 && uUnlit < 0.5) {
      col += base.rgb * (uNightLift * uNight);
      col += uNightRimColor * (rim * uNightRim * uNight * 0.45);
    }
  #endif
  if (uActorRim.w > 0.0 && uUnlit < 0.5) {
    float grazing = smoothstep(0.52, 0.76, 1.0 - facing);
    col += uActorRim.w * (base.rgb * 0.09 + uActorRim.rgb * grazing * (0.18 + 0.88 * d));
  }
  col = mix(col, uFlash.rgb, uFlash.a);
  #ifdef RETRO_INSTANCE_FLASH
    col = mix(col, vFlash.rgb, vFlash.a);
  #endif
  vec3 fog = linearPaint(uFogColor);
  if (uComic > 0. && vFog > 0.) {
    // Use azimuth because the follow lens always looks down. A forward
    // lobe over a cool bank, retaining the authored night colour.
    float sunward = max(0., dot(-eyeDir.xz, uSunDir.xz));
    float lobe = smoothstep(.04, .53, sunward);
    vec3 mist = mix(fog * vec3(.72,.92,1.12), vec3(1.24,.77,.43), .81 * lobe);
    fog = mix(fog, mist, 1. - uNight);
  }
  col = mix(col, fog, vFog);
  #ifdef RETRO_INSTANCE_FLASH
    // Night: white eyes glow through the dark (and most of the fog).
    if (uNight > 0.0) {
      float eye = step(2.9, vColor.r + vColor.g + vColor.b);
      col = mix(col, uEyeColor, eye * uNight * (1.0 - 0.4 * vFog) * (1.0 - vFlash.a * 0.5));
    }
  #endif
  // Unlit projectiles and danger zones remain readable beyond the sight bubble.
  if (uWeatherSight.w > 0.0 && uUnlit < 0.5) {
    float wd = distance(vWorld.xz, uWeatherSight.xy);
    for (int wi = 0; wi < 8; wi++) {
      if (wi >= uWeatherHeroCount) break;
      wd = min(wd, distance(vWorld.xz, uWeatherHeroes[wi]));
    }
    float wk = smoothstep(uWeatherSight.z, uWeatherSight.w, wd);
    #ifdef RETRO_INSTANCE_FLASH
      col = mix(col, vec3(0.24, 0.20, 0.25), smoothstep(uWeatherSight.z - 0.5, uWeatherSight.z + 1.0, wd));
    #endif
    col = mix(col, vec3(0.86, 0.68, 0.40), wk);
  }
  #ifdef RETRO_EMISSIVE_ALPHA
    // Opaque materials write a glow mask into alpha for the bloom pass: self-lit
    // things (bullets, lava, sparks), hit flashes and night eyes glow; lit surfaces don't.
    float glow = max(uV3Surface.w, max(uFlash.a, clamp((uUnlit - 0.45) * 1.8, 0.0, 1.0)));
    glow = max(glow, ember);
    #ifdef RETRO_INSTANCE_FLASH
      glow = max(glow, vFlash.a * 0.6);
      glow = max(glow, step(2.9, vColor.r + vColor.g + vColor.b) * uNight);
    #endif
    outColor = vec4(col, glow * (1.0 - vFog));
    // Negative HDR alpha marks only non-radiant surfaces for the resolve.
    // Bloom clamps to zero, hit flashes, glowing eyes and energy win.
    if (inked && uComic > 1. && outColor.a < .05) outColor.a = -.25;
  #else
    #ifdef RETRO_MAP
      // Soft decals were painted for display-space alpha. Compensate their
      // translucent edge energy when compositing over a linear dark floor.
      // Fully opaque sprites and explicit v3 radiance keep their full output.
      if (!uV3Active && uUnlit > 0.95 && abs(nrm.y) > 0.98) {
        col *= 0.12 + 0.88 * base.a * base.a;
      }
    #endif
    outColor = vec4(col, base.a);
  #endif
}
`;

export interface RetroMaterialOptions {
  color?: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  vertexColors?: boolean;
  alphaTest?: number;
  /** 0 = fully lit, 1 = ignores lighting (glowing things). */
  unlit?: number;
  side?: THREE.Side;
  transparent?: boolean;
  /** UV scroll speed in UV units per second (water, conveyors). */
  uvScroll?: [number, number];
  /** Read a per-instance `instanceFlash` vec4 attribute (InstancedMesh only). */
  instanceFlash?: boolean;
}

export type RetroMaterial = THREE.ShaderMaterial & {
  uniforms: { uFlash: { value: THREE.Vector4 }; uColor: { value: THREE.Color } };
};

export interface V3Hints {
  roughness?: number;
  metal?: number;
  emissive?: string;
  emissiveIntensity?: number;
  rim?: number;
  outline?: boolean;
  ao?: boolean;
  wind?: number;
  toon?: number;
}

// Only adapt legacy nearest-filtered canvas maps. Other lanes' authored
// samplers, data textures and render targets retain their filter policy.
const filtered = new WeakSet<THREE.Texture>();
export function filterPaint(map: THREE.Texture, retro: boolean): void {
  if (!(map as THREE.CanvasTexture).isCanvasTexture) return;
  if (retro ? !filtered.has(map) : filtered.has(map)) return;
  if (retro) {
    filtered.delete(map);
    map.minFilter = map.magFilter = THREE.NearestFilter;
    map.generateMipmaps = false;
  } else {
    if (map.minFilter !== THREE.NearestFilter || map.magFilter !== THREE.NearestFilter || map.generateMipmaps) return;
    filtered.add(map);
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
  }
  map.needsUpdate = true;
}

const limit = (v: number | undefined, fallback: number, max = 1) =>
  Number.isFinite(v) ? Math.max(0, Math.min(max, v!)) : fallback;

/** Read hints at submission time. Lanes attach them after factory creation and
 * can animate intensity or change skins without invalidating a shader program. */
export function syncV3Hints(this: THREE.ShaderMaterial): void {
  const h = this.userData.v3 as V3Hints | undefined;
  const u = this.uniforms;
  if (u.uMap?.value) filterPaint(u.uMap.value, retroGlobals.uRetro.value);
  if (!h && !u.uV3Active.value) return;
  u.uV3Active.value = !!h;
  const emission = u.uV3Emission.value as THREE.Color;
  const intensity = h?.emissive ? limit(h.emissiveIntensity, 1, 16) : 0;
  // Cache the decoded colour independently of intensity for pulsing lights.
  const stored = u.uV3Paint;
  if (intensity && h?.emissive) {
    if (stored.value !== h.emissive) {
      stored.value = h.emissive;
      u.uV3Linear.value.set(h.emissive);
      if (!THREE.ColorManagement.enabled) u.uV3Linear.value.convertSRGBToLinear();
    }
    emission.copy(u.uV3Linear.value).multiplyScalar(intensity);
  } else emission.setRGB(0, 0, 0);
  u.uV3Surface.value.set(limit(h?.roughness, 0.57), limit(h?.metal, 0), limit(h?.rim, 0.14, 3), Math.min(1, intensity));
  // Height-route batching can attach AO even to the island mesh. Never
  // print over the land/water pigment sampler or the grass contact field.
  const solid = h?.ao && !h.wind && h.outline !== false && !u.uPaint && !u.uBodies;
  u.uV3Options.value.set(limit(h?.wind, 0, 8), limit(h?.toon, -1, 16), h?.ao ? 1 : 0, h?.outline ? 1 : solid ? -1 : 0);
}

export function createRetroMaterial(opts: RetroMaterialOptions = {}): RetroMaterial {
  // WorldEventView shares this 32px cutout format between the Night Raid
  // light pools, beams and a shadow. The small warning masks stay pixel exact.
  const disc = opts.map instanceof THREE.CanvasTexture ? opts.map.image as HTMLCanvasElement : null;
  const soft = opts.transparent && opts.unlit === 1 && opts.alphaTest === .05 && disc?.width === 32 && disc.height === 32;
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader,
    fragmentShader,
    vertexColors: opts.vertexColors ?? false,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    defines: {
      MAX_LIGHTS,
      ...(opts.transparent ? {} : { RETRO_EMISSIVE_ALPHA: '' }),
      ...(opts.map ? { RETRO_MAP: '' } : {}),
      ...(soft ? { RETRO_SOFT_DECAL: '' } : {}),
      ...(opts.instanceFlash ? { RETRO_INSTANCE_FLASH: '' } : {}),
    },
    uniforms: {
      ...retroGlobals,
      uV3Active: { value: false },
      uV3Paint: { value: '' },
      uV3Linear: { value: new THREE.Color() },
      uActorRim: { value: new THREE.Vector4(0, 0, 0, 0) },
      uV3Surface: { value: new THREE.Vector4(0.57, 0, 0.14, 0) },
      uV3Options: { value: new THREE.Vector4(0, -1, 0, 0) },
      uV3Emission: { value: new THREE.Color(0, 0, 0) },
      uColor: { value: new THREE.Color(opts.color ?? 0xffffff) },
      uMap: { value: opts.map ?? null },
      uSkinDay: { value: 0 },
      uAlphaTest: { value: opts.alphaTest ?? 0 },
      uFlash: { value: new THREE.Vector4(1, 1, 1, 0) },
      uUnlit: { value: opts.unlit ?? 0 },
      uUvScroll: { value: new THREE.Vector2(...(opts.uvScroll ?? [0, 0])) },
    },
  });
  Object.assign(mat.defaultAttributeValues, { ao: [1], wind: [0] });
  if (soft) {
    mat.uniforms.uSoftDecal = {
      get value() { return renderQuality.level >= 2 && !retroGlobals.uRetro.value; },
    };
  }
  mat.onBeforeRender = syncV3Hints;
  return mat as RetroMaterial;
}

/** Only opaque non-scrolling plates (plain or painted with a static map) share a pose draw.
 * v3 surface hints are fine: the batch copies them and shares the source's uniforms.
 * Wind sway is not, because it needs a per-vertex attribute the merged batch drops. */
export function plainRigMaterial(m: THREE.Material): m is RetroMaterial {
  const s = m as RetroMaterial;
  const hasMap = !!s.uniforms?.uMap?.value;
  const expectedDefines = hasMap ? 3 : 2;
  const scroll = s.uniforms?.uUvScroll?.value;
  const hints = s.userData.v3 as V3Hints | undefined;
  return !hints?.wind && s.vertexShader === vertexShader && s.fragmentShader === fragmentShader &&
    !s.transparent && !s.vertexColors && s.side === THREE.FrontSide &&
    (!hasMap || (s.defines.RETRO_MAP !== undefined && (s.uniforms.uAlphaTest?.value ?? 0) === 0 && (!scroll || (scroll.x === 0 && scroll.y === 0)))) &&
    s.defines.RETRO_EMISSIVE_ALPHA !== undefined && Object.keys(s.defines).length === expectedDefines;
}

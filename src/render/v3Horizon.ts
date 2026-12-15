import * as THREE from 'three';
import { currentBiome, daylight } from './biomeLook';
import { retroGlobals } from './retroMaterial';
import { gfxPostUniforms } from './graphicsPost';
import { renderQuality } from './quality';

/** The narrow gameplay lens never intersects the astronomical horizon. Project
 * the distant sky onto the receding floor, like a curved diorama backdrop.
 * It follows the grass tips, then turns upright at the distant shore.
 * Actors, props and shots occlude it, and later transparent warnings still
 * see the original depth. Neither the aim ray nor world coordinates bend. */
export const horizonTuning = {
  shaftPower: .31,
  fraction: 0.098, haze: 0.175, elevation: 0.085,
  // At the default lens 10.1% leaves 90.1% of the reference footprint.
  deckFraction: 0.101, deckHaze: 0.175,
  lowFraction: 0.08, lowHaze: 0.12,
};

/** Attenuate in rain, suppress for reduced motion and flashes. */
export const sunVisibility = { amount: 0 };

const vertex = /* glsl */ `
uniform vec4 uLens;
uniform vec3 uShore;
uniform vec4 uWeather;
out vec2 vScreen;
void main() {
  float y = 1.0 - (1.0 - position.y) * uLens.w;
  float lift = .52 * smoothstep(.65,.83,y);
  // Keep the bases of distant basalt walls. In grass biomes maintain
  // the full lift so stray blades cannot break the skyline.
  if (uWeather.y == -2.) lift *= 1. - smoothstep(.81,.88,y);
  float z = (uLens.x - lift) / max(0.001, uLens.y - y * uLens.z);
  // Intersect the ray with a vertical plane as well as the receding floor.
  // A prop behind the shore stays behind it all the way up to its roof.
  z = min(z, uShore.x / (uShore.y + y * uShore.z));
  vec4 clip = projectionMatrix * vec4(0.0, 0.0, -z, 1.0);
  vScreen = vec2(position.x, y) * 0.5 + 0.5;
  gl_Position = vec4(position.x, y, clip.z / clip.w, 1.0);
}
`;

const fragment = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uDistant;
uniform vec4 uVista;
uniform vec4 uDisc;
uniform vec4 uWeather; // dusk, skyline (-2 magma, -1 alpine, 1 neon, 2 sky), mist width, coast offset
uniform sampler2D uCloudMap;
uniform float uTime;
uniform float uNight;
uniform bool uDetail;
in vec2 vScreen;
layout(location = 0) out vec4 outColor;

float cloud(vec2 p) { return texture(uCloudMap, p).r; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(37.7,113.1))) * 4753.52); }

void main() {
  float x = (vScreen.x - 0.5) * uVista.x;
  float y = (vScreen.y - 1.0 + uVista.y) + 0.025 * x * x;
  bool fortress = uWeather.y > 1.5;
  bool city = uWeather.y == 1.;
  // Make room under the distant shore for the drop into the clouds.
  if (uDetail) y -= fortress ? .028 : .019;
  float t = uTime * 0.004;
  float drift = uVista.z * 0.002;
  float bank = cloud(vec2(x * 0.82 + drift + t, 0.31 + y * 3.2 + uVista.w * 0.003));
  vec3 col = mix(uHorizon, uZenith, smoothstep(-0.012, 0.056, y));
  float wisps = cloud(vec2(x * 0.46 + t, y * 4.7));
  float clouds = smoothstep(0.60, 0.78, bank + 0.29 * (wisps - 0.5));
  // Break the cloud bank into a shaded belly and a sunlit upper edge.
  col = mix(col, uHorizon * (.81 + .68 * wisps), clouds * .83);

  // Art-directed solar disc, with a soft aureole in the haze. The second
  // light is cool and falls on the opposite flank during night stages.
  float sunX = (uDisc.x - .5) * uVista.x;
  vec2 ray = vec2(x - sunX, vScreen.y - uDisc.y);
  float rad = length(ray);
  vec3 sun = mix(vec3(1.0,0.76,0.42), vec3(0.43,0.78,1.0), uNight);
  if (uDetail) {
    // Warm cloud edges and a larger disc with a coloured inner rim.
    float fiery = float(uWeather.y == -2.);
    float glow = 1. - smoothstep(.0,.24,rad);
    float radius = .021 + .007 * fiery + .003 * uWeather.x;
    vec3 halo = mix(sun,vec3(1.,.28,.045),fiery);
    float lip = 1. - smoothstep(.0,.10,abs(bank - .61));
    col += halo * glow * glow * (.78 + .76 * lip);
    col += halo * 2.5 * (1. - smoothstep(radius - .001,radius + .002,rad));
    col += sun * 3.6 * (1. - smoothstep(radius - .005,radius,rad));
  } else {
    col += sun * (exp(-rad * 14.0) * 0.82 + 5.0 * (1.0 - smoothstep(0.018,0.020,rad)));
  }
  if (uDetail && uNight > 0.0) {
    vec2 star = vec2(x + drift, y) * 116.0;
    float spark = max(0.0, 1.0 - 7.0 * length(fract(star) - 0.5));
    col += vec3(spark * step(0.93,hash(floor(star))) * uNight);
  }

  // Two parallax ranges, with vertical towers and window lights in Neon.
  float u = x + drift * 2.4 + uWeather.w;
  float shoreU = u + drift * 1.7;
  float hills = cloud(vec2(shoreU * 0.53 + 0.23, 0.7));
  float ridge = (cloud(vec2(u * 0.76, 0.16)) - 0.40) * 0.084 + 0.011;
  float coast = (hills - 0.50) * 0.107;
  float slope = fract(u * 7.2) * 2.0 - 1.0;
  float peaks = 1.0 - abs(slope);
  ridge += 0.019 * peaks;
  if (uDetail) {
    ridge += (cloud(vec2(u * 3.1,0.8)) - 0.65) * 0.032;
    coast += (cloud(vec2(shoreU * 2.5,0.23)) - 0.45) * 0.037;
  }
  // Open up the valley against the disc. Snow catches the light near
  // the jagged upper faces of the alpine range.
  float alpine = float(uWeather.y == -1.);
  ridge += alpine * (peaks - 0.32) * 0.052;
  if (uWeather.y == -2.) {
    // Staggered calderas with glowing vents on the broken summits.
    float cone = abs(fract(shoreU * 3.7) - .5);
    coast = .045 - max(.11,cone) * .112 + (hills - .5) * .04;
    col += vec3(1.6,.24,.03) * (1. - smoothstep(.06,.21,cone)) * (1. - smoothstep(0.,.028,abs(y-coast)));
  }
  float valley = smoothstep(0.015,0.21,abs(x - sunX));
  ridge = mix(0.004, ridge, valley);
  coast = mix(-0.008, coast, valley);
  float building = floor(shoreU * 68.0);
  if (city) {
    ridge = 0.015 + 0.035 * hash(vec2(floor(u * 104.0),3.0));
    coast = 0.002 + 0.057 * hash(vec2(building,7.0));
    ridge *= mix(0.48,1.0,valley);
    coast *= mix(0.42,1.0,valley);
  }
  if (fortress) {
    // Broken islands at two distances; haze lifts the more distant range.
    ridge = .63 * ridge + .007;
    coast = .52 * coast + .004;
  }
  float edge = 0.0013;
  float a = smoothstep(y - edge, y + edge, ridge);
  float b = smoothstep(y - edge, y + edge, coast);
  float snow = alpine * smoothstep(0.012,0.032,y + 0.026 * (wisps - 0.54));
  // Cut a light-facing plane into the distant hills and the alpine snow line.
  // Taper to zero at both ends of each triangle so the sawtooth wrap
  // can't leave a vertical stripe on the face of a distant hill.
  float flank = slope * peaks * clamp((sunX - x) * 6., -1., 1.);
  float plane = smoothstep(-.14,.14, flank + .36 * (wisps - .5));
  vec3 face = mix(uHorizon,uDistant,0.84 - 0.28 * plane);
  face = mix(face,mix(vec3(.09,.21,.49),vec3(1.,.81,.62),plane),snow);
  if (fortress) face = mix(face, uHorizon, .43);
  col = mix(col, face, a);
  vec3 land = uDistant * (0.68 + 0.54 * hills + 0.19 * peaks);
  land += 0.05 * sun * smoothstep(coast - 0.008,coast,y);
  if (city) {
    if (uDetail) {
      // Recess one face of the tower, then pick out a few roof lights.
      float panel = fract(shoreU * 68.);
      float cap = smoothstep(coast - .003,coast,y) * step(.64, hash(vec2(building,4.)));
      land = land * (.57 + .55 * step(.31,panel)) + vec3(.52,.044,.25) * cap;
    }
    vec2 cells = vec2(shoreU * 340.0, y * 165.0);
    float lamp = step(0.76, hash(floor(cells))) * step(0.42,fract(cells.x)) * step(0.54,fract(cells.y));
    land += mix(vec3(1.1,0.07,0.44),vec3(0.03,0.88,1.1),hash(vec2(building,2.0))) * lamp;
  }
  if (uWeather.y == -2.) {
    // Opposing faces of the cone catch light from the caldera.
    float lip = smoothstep(coast - .023,coast,y);
    land = mix(land * .43,vec3(1.6,.18,.018),lip * lip * (.52 + .48 * bank));
  }
  col = mix(col, land, b);
  float sea = 1.0 - smoothstep(-0.003,0.002,y);
  float ripples = cloud(vec2(u * 1.3, y * 18.0 - t));
  float path = (1. - smoothstep(.01,.22,abs(x - sunX))) * smoothstep(.47,.63,ripples);
  float glitter = smoothstep(0.62,0.71,cloud(vec2(u * 2.9, y * 23.0 + t)));
  vec3 water = mix(uDistant, uHorizon, 0.08 + 0.27 * ripples) + sun * (path + 0.22 * glitter);
  if (fortress) {
    // Stacks of sunlit cumulus float below the rampart. Use the existing
    // cloud samples for both the near cloud lip and its blue underside.
    float billow = .67 * bank + .33 * wisps;
    float deckCloud = y + .009 - (billow - .48) * .061 - .012 * peaks;
    float crest = 1. - smoothstep(.001,.004,deckCloud);
    vec3 puff = mix(uDistant, uHorizon, .17 + .35 * bank);
    puff += sun * (.71 - .68 * smoothstep(.0,.009,-deckCloud));
    water = mix(uDistant * .47, puff, crest);
    sea = max(sea,crest);
  } else if (city && uDetail) {
    // Reflections below the elevated roofs fade to a deep violet gulf.
    float below = smoothstep(.0,.024,-y);
    float reflectLight = smoothstep(.35,.8,ripples) * (.14 + .48 * glitter);
    water = mix(uDistant + uHorizon * reflectLight, uZenith * .29, below);
  }
  if (uWeather.y == -2.) {
    float stream = smoothstep(.45,.64, ripples + .15 * path);
    water = mix(vec3(.34,.037,.075),vec3(1.63,.29,.032), stream);
    water += vec3(1.,.61,.17) * (1.55 * path + .42 * glitter);
  }
  col = mix(col, water, sea);
  if (fortress) {
    // Hanging rock spurs topped by turf and tiny ivory watchtowers.
    float island = shoreU * 3.4 + .36;
    float dx = fract(island) - .5;
    float h = hash(vec2(floor(island), 9.));
    dx = (dx + (h - .5) * .14) * (1.21 - .53 * h);
    float alt = y - .016 - h * .014;
    float drop = .023 * (1. - abs(dx) * 5.) + .014 * (bank - .52) - .006 * abs(fract(dx * 13.) - .5);
    float crown = .004 - .027 * abs(dx) + .006 * (wisps - .5);
    float cliff = smoothstep(-edge,edge,min(alt + drop,crown - alt));
    vec3 rock = mix(uDistant * .25, uDistant, smoothstep(-.06,.02,dx));
    col = mix(col, mix(rock,vec3(.37,.79,.56),smoothstep(-.005,-.002,alt)),cliff);
    float spire = min(.029 - abs(dx), min(.017 - alt - abs(dx) * .24, alt));
    spire = max(spire,min(.022 - abs(dx - .044),min(.01 - alt,alt)));
    col = mix(col,alt > .010 ? vec3(.8,.13,.07) : mix(uDistant,vec3(1.,.91,.63),step(0.,dx)), smoothstep(-edge,edge,spire));
  }
  // A broken low cloud bank softens the transition into the playable island.
  float mist = smoothstep(0.0,0.05, -y + 0.038 * (bank - 0.52));
  col = mix(col, uHorizon, mist * 0.31);
  float depth = vScreen.y - (1. - uVista.y);
  float veil = smoothstep(-uWeather.z,.004,depth);
  float coverage = mix(veil * (.32 + .30 * bank),1.,smoothstep(-.002,.014,depth + .026 * (bank - .58)));
  if (fortress || (city && uDetail)) {
    // A staggered far lip with a soft veil over the last course of plates.
    // Backdrop depth still lets actors, kit silhouettes and shots through.
    float notch = clamp(abs(fract(shoreU * 4.) - .5) * .25 - .082, 0., .007);
    // The notch can expose more ground, never cover more of it.
    float cut = depth - notch;
    float ledge = 1. - smoothstep(.001,.003,abs(cut - .001));
    vec3 glint = fortress ? vec3(.84,.62,.31) : vec3(.05,.51,.76);
    col = mix(mix(uDistant * .32,glint,ledge),col,smoothstep(.005,.008,cut));
    coverage = max(smoothstep(0.,.002,cut),veil * (.24 + .28 * bank));
  }
  outColor = vec4(col, coverage);
}
`;

// sRGB at rest, decoded once as uniforms. Day, dusk and night share phase
// with the directional light and grade, including forced time-of-day links.
const palettes: Record<string, readonly [number, number, number]> = {
  meadow: [0x1063df, 0xacebff, 0x176a88],
  'meadow:autumn': [0x315cbd, 0xffde98, 0xa4514a],
  'meadow:haunted': [0x371f69, 0xad6987, 0x4c2f6c],
  'dunes:night': [0x28236c, 0xb882a9, 0x653c78],
  'peaks:aurora': [0x234199, 0x77f4df, 0x376799],
  'magma:ashen': [0x33173d, 0xd37862, 0x5e344b],
  dunes: [0x60acfc, 0xffdfac, 0xbb7865],
  peaks: [0x123dc4, 0xe8fbff, 0x4261b5],
  magma: [0x72245b, 0xff9c52, 0x732245],
  neon: [0x5813ac, 0xf0529c, 0x191b57],
  sky: [0x0940c9, 0xa4e9ff, 0x2875c1],
  factory: [0x7756cf, 0xffe29e, 0x7851a0],
  candy: [0x8f58da, 0xffcee0, 0xc56fb3],
  ruins: [0x0c919e, 0xa6ffff, 0x246382],
};

export class Horizon {
  private readonly u = {
    uLens: { value: new THREE.Vector4() },
    uShore: { value: new THREE.Vector3() },
    uDisc: gfxPostUniforms.uDisc,
    uVista: { value: new THREE.Vector4() },
    uWeather: { value: new THREE.Vector4() },
    uZenith: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uDistant: { value: new THREE.Color() },
    uTime: retroGlobals.uTime,
    uNight: retroGlobals.uNight,
    uDetail: { value: true },
    uCloudMap: retroGlobals.uCloudMap,
  };
  private readonly tint = new THREE.Color();
  private readonly mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2, 1, 8),
    new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      glslVersion: THREE.GLSL3,
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    }),
  );

  constructor() {
    this.mesh.name = 'Distant islands';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -9;
    this.mesh.raycast = () => {};
  }

  update(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const pitch = camera.userData.followPitch;
    const t = horizonTuning;
    // Cinematic, photo and non-follow cameras have their own composition.
    this.mesh.visible =
      !!pitch &&
      renderQuality.level > 0 &&
      camera.position.y > 2 &&
      Math.abs(camera.rotation.x + pitch) < 0.001 &&
      Math.abs(camera.rotation.y) < 0.001 &&
      camera.fov < 75 &&
      !!retroGlobals.uCloudMap.value;
    const beam = gfxPostUniforms.uSunbeam.value;
    beam.w = 0;
    if (!this.mesh.visible) return;
    if (this.mesh.parent !== scene) scene.add(this.mesh);
    const u = this.u;
    u.uDetail.value = renderQuality.level >= 2;
    const biome = currentBiome()?.id ?? 'meadow';
    const paint = palettes[scene.userData.skyBiome] ?? palettes[biome] ?? palettes.meadow;
    const night = u.uNight.value;
    const dusk = daylight.dusk;
    const neon = biome === 'neon';
    const deck = u.uDetail.value && (neon || biome === 'sky');
    const fraction = !u.uDetail.value ? t.lowFraction : deck ? t.deckFraction : t.fraction;
    const haze = !u.uDetail.value ? t.lowHaze : deck ? t.deckHaze : t.haze;
    // Compute once in the backdrop's curved coordinates. The real sky is
    // above the narrow lens and projecting its world vector would miss.
    const sx = THREE.MathUtils.lerp(biome === 'magma' && u.uDetail.value ? .454 : .305, -.295, night);
    const sy = 1 - fraction + (u.uDetail.value ? biome === 'sky' ? .028 : .019 : 0)
      + THREE.MathUtils.lerp(.032 - .009 * dusk, .036, night) - .025 * sx * sx;
    const high = renderQuality.level === 4;
    const distance = camera.userData.followDistance ?? 0;
    u.uDisc.value.set(.5 + sx / camera.aspect, sy, high ? distance : 0,
      1 / (Math.tan(pitch) * camera.projectionMatrix.elements[5]));
    if (distance > 0 && retroGlobals.uComic.value > 0 && sunVisibility.amount > 0) {
      const peak = biome === 'peaks' && !currentBiome()?.variant;
      const strength = t.shaftPower * sunVisibility.amount * (high ? 1 : .42)
        * (peak ? .74 : 1 - night);
      if (peak) beam.set(.78, .94, 1., strength);
      else if (biome === 'magma') beam.set(1., .46, .16, strength);
      else beam.set(1., .83 - .21 * dusk, .48 - .22 * dusk, strength);
    }
    const tint = this.tint;
    const n = neon ? night * 0.38 : currentBiome()?.variant ? night * 0.60 : night;
    u.uZenith.value
      .setHex(paint[0])
      .lerp(tint.setHex(0x89378a), dusk)
      .lerp(tint.setHex(0x10124e), n)
      .convertSRGBToLinear();
    u.uHorizon.value
      .setHex(paint[1])
      .lerp(tint.setHex(0xff9761), dusk)
      .lerp(tint.setHex(biome === 'peaks' ? 0x61aecf : 0x5650ad), n)
      .convertSRGBToLinear();
    u.uDistant.value
      .setHex(paint[2])
      .lerp(tint.setHex(0x753453), dusk)
      .lerp(tint.setHex(0x192352), n)
      .convertSRGBToLinear();
    u.uLens.value.set(
      camera.position.y - t.elevation,
      Math.sin(pitch),
      Math.cos(pitch) / camera.projectionMatrix.elements[5],
      haze,
    );
    // At full sky coverage, fix world Z to the ground intersection.
    // A unit of view depth travels cos(pitch) + y * sin(pitch) / focal
    // horizontally. Recompute for zoom, aspect and the current biome.
    const shoreY = 1 - 2 * (fraction - .014);
    const lens = u.uLens.value;
    const cos = Math.cos(pitch);
    const slope = lens.y / camera.projectionMatrix.elements[5];
    const depth = lens.x / Math.max(.001, lens.y - shoreY * lens.z);
    // The basalt wall has projecting tapered feet and rims. Leave one
    // wall thickness in the mist so the plane clears the entire profile.
    const inset = biome === 'magma' ? 1.3 : 0;
    u.uShore.value.set(depth * (cos + shoreY * slope) - inset, cos, slope);
    u.uVista.value.set(camera.aspect, fraction, camera.position.x, camera.position.z);
    const offset =
      biome === 'peaks' ? 0.37 : biome === 'magma' ? 0.75 : biome === 'sky' ? -0.49 : 0;
    u.uWeather.value.set(dusk, neon ? 1 : biome === 'peaks' ? -1 : biome === 'magma' && u.uDetail.value ? -2 : deck ? 2 : 0, haze - fraction, offset);
  }
}

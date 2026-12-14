import * as THREE from 'three';
import type { BiomeDef } from '../data/biomes';
import { createRetroMaterial } from './retroMaterial';
import { paintSurface, snowLightLimit } from './terrainPaint';

export const oceanLevel = -3.6;

// For a pond the UV is a unit disc. At sea it is the exact distance from
// the waterline, interpolated over strips following each notch in the cliff.
const currents = /* glsl */ `
  vec2 p = vWorld.xz;
  float t = uPaintTime;
  vec4 swell = texture(uPaint, p * vec2(.052, .089) + t * vec2(.011, -.014));
  // LOW reuses the swell for surface detail. The coastline, colour ramp
  // and hazard boundary are identical when AUTO changes rung.
  vec4 ripple = swell;
  if (uDetail > .5) ripple = texture(uPaint, p * vec2(.092, .22) - t * vec2(.018, -.021) + .048 * swell.rg);
  float wave = .6 * swell.r + .4 * ripple.r;
  float breakLine = sin(3.4 * shore + 5. * wave + t * 1.9);
`;

const ocean = /* glsl */ `
  float depth = smoothstep(.2, 9., shore + 4. * (wave - .5));
  vec3 shoal = mix(uReef, uDeep, depth);
  float lace = 1. - smoothstep(.08, .16, ripple.b);
  float wash = 1. - smoothstep(.16, .49, shore + .16 * breakLine - .32 * swell.g);
  float curl = smoothstep(.85, .98, breakLine) * (1. - smoothstep(.75, 2.95, shore));
  float foam = clamp(wash + .56 * curl + .56 * lace * (1. - smoothstep(.6, 1.55, shore)), 0., 1.);
  float sun = smoothstep(.64, .77, wave) * smoothstep(.38, .73, ripple.g);
  pigment = mix(shoal * (.75 + .28 * swell.r + .18 * ripple.a), vec3(.86, 1., .98), foam);
  pigment += vec3(.06, .19, .22) * lace * (1. - depth) + sun * vec3(.41, .48, .51);
`;
const lava = /* glsl */ `
  vec4 crust = swell;
  if (uDetail > .5) crust = texture(uPaint, p * .12 + .062 * ripple.rg + vec2(.0, .008) * t);
  float fire = 1. - smoothstep(.03, .65, crust.b * (.44 + .98 * wave));
  float coal = smoothstep(.46, .62, wave) * smoothstep(.31, .57, crust.b);
  vec3 molten = mix(vec3(.83,.09,.035), vec3(1.,.77,.11), fire);
  pigment = mix(molten, vec3(.22,.085,.16), coal * .96);
  pigment += vec3(.18,.34,.23) * smoothstep(.91, .99, fire);
  float rim = smoothstep(.0, .35, shore + (swell.g - .5) * .28);
  pigment = mix(vec3(.48,.09,.09), pigment, rim);
  emission = vec3(.93,.34,.028) * fire * rim;
`;

const pond = /* glsl */ `
  float deep = smoothstep(.05, 1.72, shore + .51 * (swell.r - .5));
  float froth = 1. - smoothstep(.01, .19, shore + .26 * (swell.g - .5));
  float glint = smoothstep(.59, .84, wave) * smoothstep(.36, .68, ripple.g);
  float caustic = 1. - smoothstep(.015, .12, ripple.b);
  pigment = mix(uReef, uDeep, deep * .78) * (.81 + .37 * swell.r);
  pigment += vec3(.16,.35,.24) * caustic * (.16 + .84 * ripple.r);
  pigment += vec3(.46,.57,.47) * (glint + .32 * smoothstep(.91,.99,breakLine) * ripple.g);
  pigment = mix(pigment, vec3(.85,1.,.92), froth * .88);
`;

const ice = /* glsl */ `
  vec4 floe = texture(uPaint, p * .056 + .006 * swell.rg);
  float frost = 1. - smoothstep(.05, .38, shore - .19 * ripple.r);
  float crack = (1. - smoothstep(.02, .071, floe.b)) * (.46 + .54 * swell.r);
  pigment = mix(vec3(.19,.60,.83), vec3(.42,.81,.9), floe.a * .54 + wave * .46);
  pigment = mix(pigment, vec3(.76,.91,.97), min(1., frost + crack));
  float shine = smoothstep(.88, .99, sin(p.x * 2.8 + p.y * 1.7 + t * .84 + swell.r));
  pigment += .08 * shine;
  if (uDetail > .5) {
    vec3 facet = normalize(vec3((floe.r - .5) * .4,1.,(swell.g - .5) * .22));
    vec3 halfDir = normalize(normalize(cameraPosition - vWorld) + uSunDir);
    pigment += vec3(.4,.35,.27) * pow(max(dot(facet, halfDir),0.),96.) * smoothstep(.2,.7,ripple.g);
  }
`;
const puddle = /* glsl */ `
  vec3 light = mix(vec3(.10,.73,.95),vec3(.86,.17,.67), smoothstep(.4,.57,swell.r));
  float glimmer = smoothstep(.41, .81, wave);
  emission = light * (.09 + .52 * glimmer * ripple.g);
  pigment = vec3(.13,.17,.33) + light * .08 * breakLine;
`;
const clouds = /* glsl */ `
  float cloud = smoothstep(.3,.56,swell.r + .14 * ripple.r);
  pigment = mix(vec3(.38,.68,.92), vec3(.95,.96,1.), cloud * (.74 + .26 * ripple.r));
`;

const oceanColors: Record<string, [string, string]> = {
  meadow: ['#39dad0', '#1959a0'],
  dunes: ['#52efc9', '#12709d'],
  ruins: ['#4cdac0', '#124773'],
  candy: ['#ffccae', '#b0539a'],
};

export function waterMaterial(kind: string, sea?: BiomeDef) {
  const hot = kind === 'lava';
  const mat = createRetroMaterial({ unlit: hot ? 1 : kind === 'clouds' ? 0.78 : 0.32 });
  mat.name = 'Terrain pool';
  if (kind === 'ice') mat.uniforms.uLightMax = snowLightLimit;
  mat.userData.v3 = hot
    ? { roughness: 0.58, emissive: '#ff5912', emissiveIntensity: 0.85, outline: false }
    : { roughness: kind === 'ice' ? 0.15 : 0.27, outline: false };
  const colors = oceanColors[sea?.id ?? 'meadow'] ?? oceanColors.meadow;
  mat.uniforms.uReef = { value: new THREE.Color(colors[0]) };
  mat.uniforms.uDeep = { value: new THREE.Color(colors[1]) };
  mat.vertexShader = mat.vertexShader.replace(
    'void main() {',
    `
    out vec2 vCoast;
    void main() {
      vCoast = uv;
  `,
  );
  if (sea && kind !== 'ice') {
    mat.vertexShader = mat.vertexShader.replace(
      'vWorld = wp.xyz;',
      `
      wp.y += .085 * sin(wp.x * .78 + uTime * 1.46) * cos(wp.z * .91 - uTime * 1.15);
      vWorld = wp.xyz;
    `,
    );
  }
  paintSurface(
    mat,
    `
    in vec2 vCoast;
    uniform vec3 uReef;
    uniform vec3 uDeep;
  `,
    `
    float shore = ${sea ? 'vCoast.x' : '(1. - length(vCoast * 2. - 1.)) * 2.65'};
    ${currents}
    ${hot ? lava : kind === 'ice' ? ice : kind === 'puddle' ? puddle : kind === 'clouds' ? clouds : sea ? ocean : pond}
  `,
    hot || kind === 'puddle',
  );
  return mat;
}

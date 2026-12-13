import * as THREE from 'three';
import { renderQuality } from './quality';
import { Rng } from '../core/rng';
import { biomeKey, type BiomeDef } from '../data/biomes';
import { createRetroMaterial, retroGlobals, type RetroMaterial } from './retroMaterial';

// Cool and warm planes of the native ground and of the worn route through it.
// The last two colours are the local rock and the light catching its edge.
const swatches: Record<string, string[]> = {
  meadow: ['#187358', '#a6d260', '#a56343', '#edbd78', '#91725c', '#ffe0aa'],
  'meadow:autumn': ['#965552', '#e9a535', '#925136', '#eebb78', '#9a5040', '#ffdd84'],
  'meadow:haunted': ['#302750', '#786397', '#613651', '#c37356', '#43365b', '#b4c577'],
  dunes: ['#ce7847', '#ffda88', '#ab5640', '#e5975f', '#ad5135', '#ffefc6'],
  'dunes:night': ['#635690', '#bea4cc', '#614778', '#d59097', '#69528d', '#edcdb7'],
  peaks: ['#6d92c5', '#d5f0fa', '#3d74a8', '#78bed5', '#546493', '#d4fbff'],
  'peaks:aurora': ['#619ea9', '#c8f3ed', '#586ba9', '#85afd9', '#426086', '#9effee'],
  magma: ['#272943', '#795164', '#302a42', '#56425a', '#36283c', '#a75a4b'],
  'magma:ashen': ['#393447', '#8d8592', '#453d55', '#716079', '#322e45', '#d9a078'],
  neon: ['#132446', '#4b6695', '#25214c', '#51458e', '#312852', '#5dfaff'],
  sky: ['#517aa0', '#b2cbd9', '#356686', '#639db2', '#385375', '#ffce73'],
  factory: ['#365679', '#6295ab', '#8e4139', '#de7653', '#253c65', '#ffcd55'],
  candy: ['#db618e', '#ffb5bc', '#9f514d', '#ec996c', '#b7607e', '#fff2b2'],
  ruins: ['#185873', '#59ae9b', '#58857c', '#b2b890', '#245671', '#aedfba'],
};

export const terrainColors = (b: BiomeDef) =>
  swatches[biomeKey(b)] ?? swatches[b.id] ?? swatches.meadow;
export const hardFloor = (id: string) => id === 'neon' || id === 'sky' || id === 'factory';

let noise: THREE.DataTexture | undefined;

/** One shared, periodic paint source. RG = soft and coarse brush noise, B = distance
 * to a fractured stone edge, A = pigment per stone. Combine at unrelated scales
 * in world space so there is no repeating tile at gameplay zoom. */
export function terrainNoise(): THREE.DataTexture {
  if (noise) return noise;
  const n = 256;
  const bytes = new Uint8Array(n * n * 4);
  const rng = new Rng(0x413137);
  const grid = Float32Array.from({ length: 64 * 64 }, () => rng.next());
  const sample = (x: number, z: number, m: number) => grid[((z & m) << 6) + (x & m)];
  const layer = (x: number, z: number, cells: number) => {
    x *= cells / n;
    z *= cells / n;
    const i = Math.floor(x),
      j = Math.floor(z),
      mask = cells - 1;
    x -= i;
    z -= j;
    x *= x * (3 - 2 * x);
    z *= z * (3 - 2 * z);
    return (
      (sample(i, j, mask) * (1 - x) + sample(i + 1, j, mask) * x) * (1 - z) +
      (sample(i, j + 1, mask) * (1 - x) + sample(i + 1, j + 1, mask) * x) * z
    );
  };
  for (let z = 0, k = 0; z < n; z++)
    for (let x = 0; x < n; x++, k += 4) {
      const grain = layer(x, z, 64);
      bytes[k] = 255 * (layer(x, z, 8) * 0.66 + layer(x, z, 16) * 0.24 + grain * 0.1);
      bytes[k + 1] = 255 * (layer(x, z, 32) * 0.62 + grain * 0.28 + rng.next() * 0.1);
      const u = x / 32,
        v = z / 32;
      let first = 10,
        next = 10,
        tint = 0;
      for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++)
        for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
          const h = (j & 7) * 8 + (i & 7);
          const a = u - i - 0.08 - 0.84 * grid[h + 128];
          const b = v - j - 0.08 - 0.84 * grid[h + 256];
          const d = a * a + b * b;
          if (d < first) {
            next = first;
            first = d;
            tint = grid[h + 512];
          } else if (d < next) next = d;
        }
      bytes[k + 2] = 255 * Math.min(1, 1.65 * (Math.sqrt(next) - Math.sqrt(first)));
      bytes[k + 3] = 255 * tint;
    }
  noise = new THREE.DataTexture(bytes, n, n);
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.needsUpdate = true;
  return noise;
}

// Shared by land and water, including AUTO transitions during a stage.
const detail = {
  get value() { return renderQuality.level >= 2 ? 1 : 0; },
};

// Keep the shared material's sun, light clusters, shadow receiver, fog and weather.
// Only substitute the authored pigment at the input, and hot seams in the bloom mask.
export function paintSurface(
  mat: RetroMaterial,
  declarations: string,
  paint: string,
  glow = false,
): void {
  mat.uniforms.uDetail = detail;
  mat.uniforms.uPaint = { value: terrainNoise() };
  mat.uniforms.uPaintTime = retroGlobals.uTime;
  const main = mat.fragmentShader.indexOf('void main()');
  const body = mat.fragmentShader.slice(main).replace(/\buColor\b/g, 'pigment');
  mat.fragmentShader =
    mat.fragmentShader.slice(0, main) +
    `
    uniform float uDetail;
    uniform sampler2D uPaint;
    uniform float uPaintTime;
    ${declarations}
    void main() {
      vec3 pigment = uColor;
      vec3 emission = vec3(0.);
      // Own scope: the shared material body declares its own locals (sun, lace, ...).
      { ${paint} }
      ${body.slice(body.indexOf('{') + 1, body.lastIndexOf('}'))}
      ${
        glow
          ? `
        float heat = max(emission.r, max(emission.g, emission.b));
        float visibleHeat = 1. - vFog;
        outColor = vec4(outColor.rgb + emission * visibleHeat, max(outColor.a, heat * visibleHeat));
      `
          : ''
      }
    }`;
}

const organic = /* glsl */ `
  // Brush each side of the verge separately. A broken strip of exposed roots
  // under the green lip makes a road look trodden into the soil.
  float broken = broad.g * .34 + stone.r * .33 + fine.g * .22 + fine.a * .11 - .5;
  float track = vLand.x + broken * 1.26;
  float worn = smoothstep(.34, .75, track);
  float lip = smoothstep(.34, .52, track) * (1. - smoothstep(.52, .71, track));
  float planes = .42 * smoothstep(.32, .48, broad.r) + .29 * smoothstep(.48, .61, broad.r)
    + .29 * smoothstep(.46, .58, stone.g);
  float tone = clamp(planes * .57 + .28 * vLand.y + .15 * fine.a + broken * .35, 0., 1.);
  vec3 turf = mix(uCool, uWarm, tone);
  vec3 dust = mix(uRut, uSand, .15 + .43 * tone + .25 * stone.r + .17 * fine.r);
  float fleck = smoothstep(.69, .77, fine.g);
  float chip = smoothstep(.46, .58, fine.b) * smoothstep(.74, .88, fine.a);
  pigment = mix(turf, dust, worn);
  float stroke = smoothstep(.62,.73,bristle.g) - smoothstep(.63,.78,1. - bristle.g);
  pigment *= 1. - lip * .24 + fleck * .075 - chip * .10 + stroke * (.052 + lip * .06);
  pigment += uSand * .05 * smoothstep(.71, .75, track) * (1. - smoothstep(.77, .88, track));
`;

const strata: Record<string, string> = {
  meadow: `
    // Occasional worn flagstones, partly buried along the path. Keep the
    // centres quiet so the smallest enemies and drops hold their silhouettes.
    float laid = smoothstep(.25, .38, stone.b) * smoothstep(.63, .72, stone.a);
    float ledge = smoothstep(.15, .28, stone.b) * smoothstep(.63, .72, stone.a);
    float exposure = worn * smoothstep(.35,.74, broad.g + .24 * fine.g);
    pigment *= 1. - (ledge - laid) * .22 * exposure;
    vec3 slab = mix(uRock, uEdge, .39 + .28 * fine.r);
    // A light bevel catches on one broken edge of each slab.
    float bevel = (ledge - laid) * smoothstep(.37,.60,stone.g + .14 * bristle.g);
    pigment = mix(pigment, slab, laid * exposure * .82);
    pigment += uEdge * exposure * bevel * .19;
    float grit = smoothstep(.80,.92,bristle.a) * smoothstep(.42,.66,bristle.b);
    pigment += grit * mix(vec3(-.08,-.07,-.05),vec3(.12,.10,.07),fine.g);
    pigment += vec3(.058,.053,.034) * (1. - smoothstep(.055,.16,abs(track - .31))) * fleck;
  `,
  dunes: `
    float ridge = fract(p.y * .9 + .4 * p.x + 1.4 * broad.r + .35 * stone.r);
    pigment *= 1. + (1. - worn * .7) * (.1 * smoothstep(.07, .62, ridge) - .1 * smoothstep(.62, .88, ridge) - .04);
  `,
  peaks: `
    float drift = smoothstep(.39, .56, texture(uPaint, p * vec2(.045, .16) + .018 * stone.r).r);
    float fault = (1. - smoothstep(.015, .08, stone.b)) * smoothstep(.37, .64, broad.g);
    pigment = mix(pigment, uWarm, drift * .44 * (1. - worn));
    pigment *= 1. - .12 * (1. - drift) * smoothstep(.48,.73,stone.r);
    pigment += vec3(.055,.075,.09) * (1. - smoothstep(.02,.11,abs(drift - .62)));
    pigment += vec3(.07, .15, .19) * (fault * worn + fleck * .28);
    emission = vec3(.27, .54, .74) * (fault * worn * .32 + fleck * .07);
  `,
  magma: `
    float activeHeat = smoothstep(.40, .77, broad.r * .66 + fine.r * .22 + fine.a * .12);
    float hot = activeHeat * (.88 + .12 * sin(uPaintTime * 1.45 + p.y + 4. * stone.r));
    float fissure = 1. - smoothstep(.012, .075, stone.b);
    // A chipped, cooled lip between the basalt crown and molten core.
    float shelf = smoothstep(.085,.17,stone.b) * (1. - smoothstep(.17,.27,stone.b));
    pigment += vec3(.22,.15,.19) * shelf * (.38 + .62 * fine.g);
    float rim = 1. - smoothstep(.04, .45, stone.b);
    pigment *= (.72 + stone.a * .44) * (1. - rim * .41);
    emission = vec3(1.17, .143, .008) * hot * (rim * .35 + fissure * 1.18)
      + vec3(.73, .69, .095) * fissure * hot * hot;
  `,
  candy: `
    float swirl = sin(p.x * 2.3 + p.y * 2.8 + broad.r * 5.);
    pigment = mix(pigment, vec3(1., .91, .81), .24 * smoothstep(.4, .56, swirl) * (1. - worn) + lip * .34);
  `,
  ruins: `
    float caustic = texture(uPaint, .067 * p + .024 * fine.r + vec2(.005, -.007) * uPaintTime).b;
    pigment += vec3(.04, .16, .15) * (1. - smoothstep(.01, .15, caustic)) * (.25 + broad.r);
    pigment *= .85 + stone.a * .28;
  `,
};

// Clipped corners, raised lips and fasteners on staggered metal plates.
// Use continuous world coordinates for the reflected light across the seams.
const deck = /* glsl */ `
  vec2 deck = vWorld.xz;
  float radius = length(deck);
  float row = floor((deck.y + 1.4) / 2.8);
  float shift = fract(row * .382) * 5.4;
  vec2 local = (fract((deck + vec2(shift, 1.4)) / vec2(5.4, 2.8)) - .5) * vec2(5.4, 2.8);
  vec2 q = abs(local);
  vec2 gap = vec2(2.7, 1.4) - q;
  float edge = min(min(gap.x, gap.y), (gap.x + gap.y - .36) * .707);
  float bolt = length(gap - vec2(.32, .32));
  float lane = smoothstep(.32, .68, vLand.x);
  float sheen = smoothstep(.22, .82, broad.r + (fine.a - .5) * .16);
  vec3 panel = mix(mix(uCool, uWarm, .28 + .48 * sheen), mix(uRut, uSand, .45 + .42 * sheen), lane);
  // Brushed enamel catches a thin highlight across the grain. Expose
  // short scratches near the worked edges using the same four samples.
  float wear = (1. - smoothstep(.0,.12,bristle.b)) * smoothstep(.53,.78,fine.g);
  pigment = panel * (.91 + .07 * stone.r + .09 * bristle.g + .13 * wear);
  pigment *= .65 + .35 * smoothstep(.025, .08, edge) + .125 * (1. - smoothstep(.01, .05, abs(edge - .11)));
  // Accumulated dirt below the bevel, burnished leading edges and inset
  // fasteners. All use the same three paint layers as the plate faces.
  float patina = (.53 + .52 * fine.g + .28 * stone.a) * (1. - smoothstep(.06,.54,edge));
  float facingLip = gap.x < gap.y ? sign(local.x) : -sign(local.y);
  pigment *= 1. - .27 * patina + .18 * facingLip * (1. - smoothstep(.02,.068,abs(edge - .118)));
  pigment *= 1. - .46 * (1. - smoothstep(.07,.105,bolt)) - .22 * (1. - smoothstep(.08,.22,bolt));
  pigment += uEdge * .23 * (1. - smoothstep(.022,.065,bolt)) * (.5 + fine.r);
  float groove = (1. - smoothstep(.025, .06, abs(gap.y - .21))) * smoothstep(.45, .6, gap.x);
  float dash = smoothstep(.64, .69, fract(q.x * 3.4 + q.y * 1.6)) * (1. - smoothstep(.94, 1., fract(q.x * 3.4 + q.y * 1.6)));
  float port = (1. - smoothstep(.08, .13, abs(gap.y - .29))) * step(.72, gap.x) * step(gap.x, 1.83);
  float dial = 1. - smoothstep(4.66, 4.74, radius);
  pigment = mix(pigment, mix(uRut, uSand, .35 + .46 * broad.r), dial * .84);
  float outline = 1. - smoothstep(.025, .075, abs(radius - 4.52));
  float rim = 1. - smoothstep(.04, .12, abs(radius - 4.78));
  vec2 fold = abs(deck);
  vec2 axis = vec2(max(fold.x, fold.y), min(fold.x, fold.y));
  float marks = smoothstep(3.89, 4.02, axis.x) * (1. - smoothstep(4.35, 4.44, axis.x)) * (1. - smoothstep(.09, .16, axis.y));
`;

const inlay: Record<string, string> = {
  sky: `
    // Brass compass with four split enamel points and four smaller intercardinal points.
    float spear = axis.y * 4.4 + axis.x;
    float diamond = (axis.x - axis.y) * 3.1 + .707 * (axis.x + axis.y);
    float star = min(spear - 4.27, diamond - 3.37);
    float ring = abs(radius - 3.5);
    pigment = mix(pigment, uEdge, (1. - smoothstep(.05, .15, ring)) * .83);
    pigment = mix(pigment, uRock, 1. - smoothstep(.12, .27, star));
    float split = step(0., deck.x * deck.y * (fold.x - fold.y));
    pigment = mix(pigment, mix(vec3(.92,.65,.32),vec3(1.,.92,.73), split), 1. - smoothstep(-.12,.02,star));
    pigment = mix(pigment, uRock, 1. - smoothstep(.91, 1., radius));
    pigment = mix(pigment, uEdge, max(outline, max(marks, dash * port * (1. - dial))) * .84);
    // Recess the enamel and seat the raised brass bezel in a broad shadow.
    float tick = abs(fract((axis.y / max(axis.x,.01)) * 9. + .5) - .5);
    float scaleMark = (1. - smoothstep(.055,.13,tick)) * (1. - smoothstep(.045,.075,abs(radius - 4.25)));
    pigment = mix(pigment, uEdge, scaleMark * .78);
    float seat = 1. - smoothstep(.06,.5,abs(radius - 4.95));
    float patched = .62 + .5 * fine.g + .2 * stone.a;
    pigment *= 1. - .42 * rim - .21 * seat * patched - .22 * groove * (1. - dial);
    pigment += uEdge * (.06 + .10 * fine.g) * (1. - smoothstep(.012,.07,abs(radius - 4.63)));
  `,
  factory: `
    vec2 cog = abs(vec2(axis.x * .866 + axis.y * .5, axis.y * .866 - axis.x * .5));
    float tooth = min(axis.y, cog.y);
    float cogR = mix(3.18, 3.93, 1. - smoothstep(.36, .49, tooth));
    float gear = smoothstep(2.28, 2.36, radius) * (1. - smoothstep(cogR, cogR + .09, radius));
    pigment = mix(pigment, uEdge, max(gear, max(outline, port * dash * (1. - dial))) * .88);
    pigment *= 1. - .33 * rim;
  `,
  neon: `
    float rain = texture(uPaint, p * vec2(.19,.053)).r;
    float wet = smoothstep(.36,.62,stone.r * .5 + rain * .5);
    vec3 tube = mix(vec3(.10,.80,1.), vec3(.92,.14,.58), smoothstep(.3,.66,broad.r));
    float channel = groove * (.25 + .75 * dash) + port * .32 + .6 * (1. - smoothstep(.02,.07,bolt));
    // Broken, shallow pools of reflected tube light. The old tall streaks
    // crossed several panels and read as a screen-space veil.
    float streak = smoothstep(.53, .81, rain) * (.034 + .065 * bristle.g)
      * smoothstep(.34,.59,stone.g) * (1. - smoothstep(.25,1.2,gap.y));
    float light = .012 + wet * streak + channel * .69 * (1. - dial) + .5 * outline + .4 * marks;
    emission = tube * light;
    float bevel = (1. - smoothstep(.012,.05,abs(edge - .115))) * (1. - dial);
    emission += vec3(.07,.20,.32) * (.18 + .6 * wet) * bevel;
    // Rain picks out the far-facing lip. Break up the reflected bar so it
    // cannot read as a continuous warning line or overlap the landing pad.
    float reflection = smoothstep(.53,.69,bristle.g + .16 * fine.r) * wet;
    emission += tube * reflection * (1. - dial) * (1. - smoothstep(.22,.86,gap.y)) * .068;
    // Let the wet pad catch the cool skyline behind the crowd. The four
    // inset cyan lamps reflect along the diagonals, clear of the exits.
    float silver = .55 + .36 * rain + .32 * bristle.g - .055 * deck.y;
    emission += vec3(.012,.038,.071) * dial * silver * uNight;
    float lamp = (1. - smoothstep(.18,.97,axis.x - axis.y)) * (1. - smoothstep(.13,1.35,abs(radius - 4.49)));
    emission += vec3(.014,.175,.21) * lamp * (.34 + .66 * bristle.g);
    pigment *= .9 + .2 * sheen;
  `,
};

// POTATO / LOW share one filtered sample. Keep path contrast and the
// defining emissive cues without a second program when AUTO moves a rung.
const simple = /* glsl */ `
  float tone = clamp(.25 * vLand.y + .75 * broad.r, 0., 1.);
  pigment = mix(mix(uCool,uWarm,tone), mix(uRut,uSand,tone),
    smoothstep(.28, .72, vLand.x + (broad.g - .5) * .46));
`;

export function terrainMaterial(b: BiomeDef, seed: number): RetroMaterial {
  const metal = hardFloor(b.id);
  const mat = createRetroMaterial({ vertexColors: true, unlit: b.id === 'neon' ? 0.14 : 0.045 });
  // Snow is already near white. Keep stacked projectile lights from
  // erasing its brushwork, without dimming the projectiles themselves.
  if (b.id === 'peaks') mat.uniforms.uLightMax = { value: 0.36 };
  if (b.id === 'dunes' || b.id === 'candy' || b.id === 'sky') mat.uniforms.uLightMax = { value: 0.79 };
  const palette = terrainColors(b);
  const names = ['uCool', 'uWarm', 'uRut', 'uSand', 'uRock', 'uEdge'];
  names.forEach((n, i) => {
    mat.uniforms[n] = { value: new THREE.Color(palette[i]) };
  });
  mat.uniforms.uOffset = { value: new THREE.Vector2((seed & 255) / 13, ((seed >>> 8) & 255) / 17) };
  mat.userData.v3 = { toon: 0, roughness: metal ? 0.36 : 0.88, metal: metal ? 0.54 : 0, outline: false };
  mat.vertexShader = mat.vertexShader.replace(
    'void main() {',
    `
    in vec2 land;
    out vec2 vLand;
    void main() {
      vLand = land;
  `,
  );
  paintSurface(
    mat,
    `
    in vec2 vLand;
    uniform vec2 uOffset;
    ${names.map((n) => 'uniform vec3 ' + n + ';').join('\n')}
  `,
    `
    vec2 p = vWorld.xz + uOffset;
    if (uDetail < .5) {
      vec4 broad = texture(uPaint, p * .078);
      ${simple}
      ${b.id === 'magma' ? 'emission = vec3(1.,.23,.025) * (1. - smoothstep(.02,.16,broad.b)) * broad.r;' : ''}
      ${
        metal
          ? `float seam = abs(fract(vWorld.z / 2.8 + .5) - .5);
        pigment *= .76 + .24 * smoothstep(.01,.05,seam);
        ${b.id === 'neon' ? 'emission = uEdge * (1. - smoothstep(.01,.04,seam)) * .32;' : ''}`
          : ''
      }
    } else {
      vec4 broad = texture(uPaint, p * .027);
      // The warp fetch doubles as sharp, diagonally combed surface grain.
      // Mips attenuate the strokes as the ground recedes.
      vec4 bristle = texture(uPaint, vec2(.27 * p.x + .08 * p.y, .59 * p.y - .12 * p.x));
      vec2 warp = (broad.rg - .5) * .048 + .006 * bristle.rg;
      vec4 stone = texture(uPaint, p * .079 + warp);
      vec4 fine = texture(uPaint, p * vec2(.19,.36) + stone.rg * .05);
      ${metal ? deck + inlay[b.id] : organic + (strata[b.id] ?? '')}
    }
  `,
    b.id === 'neon' || b.id === 'magma' || b.id === 'peaks',
  );
  return mat;
}

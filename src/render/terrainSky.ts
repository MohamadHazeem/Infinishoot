import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { BiomeDef } from '../data/biomes';
import { createRetroMaterial, retroGlobals } from './retroMaterial';
import { commit } from './instancing';
import { terrainColors } from './terrainPaint';

/** Distant relief stays in world space for parallax. Always outside the fence,
 * and low on the near (+Z) side so that the player can never go behind it. */
export function archipelago(group: THREE.Group, biome: BiomeDef, half: number, seed: number): void {
  if (biome.kind || biome.id === 'factory') return;
  const rng = new Rng(seed ^ 0x363647);
  const geom = new THREE.DodecahedronGeometry(1);
  const mat = createRetroMaterial({ unlit: 0.25 });
  const palette = terrainColors(biome);
  const mesh = new THREE.InstancedMesh(geom, mat, 300);
  const m = new THREE.Matrix4(),
    c = new THREE.Color(),
    scale = new THREE.Vector3();
  let k = 0;
  const rock = (x: number, z: number, y: number, w: number, h: number, color: string) => {
    m.makeRotationY(rng.next() * 3.1)
      .scale(scale.set(w, h, w * 0.84))
      .setPosition(x, y, z);
    mesh.setMatrixAt(k, m);
    mesh.setColorAt(k++, c.set(color).multiplyScalar(rng.range(0.79, 1.05)));
  };
  for (let i = 0; i < 32; i++) {
    const a = ((i + rng.range(-0.35, 0.35)) * Math.PI) / 16;
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const dist = (half + rng.range(15, 32)) / Math.max(Math.abs(dx), Math.abs(dz));
    const x = dx * dist,
      z = dz * dist;
    const r = rng.range(2, 6);
    const mountain = biome.id === 'peaks' || biome.id === 'magma';
    const h = z > half ? 1.6 : r * (mountain ? 2.1 : 1.16);
    rock(x, z, -4, r, h, palette[4]);
    rock(x, z, h * 0.7 - 4, r * 0.74, h * 0.36, palette[1]);
    for (const side of [-1, 1]) {
      rock(x + r * 0.76 * side, z, -4.1, r * 0.58, h * 0.58, palette[4]);
      rock(x + r * 0.76 * side, z, h * 0.43 - 4.1, r * 0.44, h * 0.18, palette[0]);
    }
    if (h > 3 && biome.tufts) {
      rock(x, z, h - 3.65, 0.36, 1.42, biome.trunk);
      rock(x, z, h - 2.4, 1.45, 1.58, palette[0]);
      rock(x + 0.48, z, h - 1.85, 1.1, 1.15, palette[1]);
    }
  }
  mesh.name = 'Offshore islets';
  mesh.count = k;
  commit(mesh.instanceMatrix, k);
  commit(mesh.instanceColor!, k);
  group.add(mesh);
}

/** The dome follows only camera translation. The silhouette at the horizon is
 * a second, much more distant layer than the rocky islets in the ocean. */
export function skyDome(shared: Record<string, THREE.IUniform>): THREE.Mesh {
  const mat = createRetroMaterial({ side: THREE.BackSide, unlit: 1 });
  Object.assign(mat.uniforms, shared, {
    uCloudMap: retroGlobals.uCloudMap,
    uCloud: retroGlobals.uCloud,
  });
  mat.depthWrite = false;
  mat.vertexShader = /* glsl */ `
    out vec3 vRay;
    void main() {
      vRay = position;
      vec4 clip = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.);
      gl_Position = vec4(clip.xy, clip.w * .999999, clip.w);
    }
  `;
  mat.fragmentShader = /* glsl */ `
    in vec3 vRay;
    uniform vec3 uZenith;
    uniform vec3 uHorizon;
    uniform vec3 uSunCol;
    uniform vec3 uSunVis;
    uniform vec3 uMoonDir;
    uniform vec3 uCloudCol;
    uniform float uStars;
    uniform float uMoon;
    uniform float uSkyTime;
    uniform vec4 uCloud;
    uniform sampler2D uCloudMap;
    layout(location = 0) out vec4 outColor;
    void main() {
      vec3 ray = normalize(vRay);
      float h = max(0., ray.y);
      vec3 sky = mix(uHorizon, uZenith, smoothstep(0., .82, pow(h, .64)));
      float sun = max(0., dot(ray, uSunVis));
      float moon = max(0., dot(ray, uMoonDir));
      sky += uSunCol * (.55 * pow(sun, 36.) + .41 * pow(sun, 235.) + smoothstep(.9984, .9988, sun));
      sky += vec3(.91,.93,1.) * uMoon * (.44 * pow(moon, 105.) + smoothstep(.9986, .9989, moon));
      vec2 st = ray.xz / (h + .72) * 195.;
      float id = fract(sin(dot(floor(st), vec2(27.85, 76.01))) * 4132.);
      float twinkle = .74 + .26 * sin(uSkyTime * 1.3 + id * 124.);
      sky += vec3(.8,.9,1.) * uStars * step(.975,id) * twinkle * smoothstep(.01,.08,h)
        * (1. - smoothstep(.07,.18,length(fract(st) - .5)));
      vec2 uvSky = ray.xz / max(.13, h + .14) * .32 + uCloud.xy * .43;
      float bank = texture(uCloudMap, uvSky).r;
      float puff = texture(uCloudMap, uvSky * 2.63 - uCloud.xy * .7).r;
      float shape = .74 * bank + .26 * puff;
      float cumulus = smoothstep(.47,.51,shape) * smoothstep(.01,.18,h);
      vec3 white = mix(uCloudCol, mix(uHorizon, uZenith, .52), .32 * smoothstep(.51,.66,shape));
      sky = mix(sky, white, .94 * cumulus);
      float peaks = texture(uCloudMap, ray.xz * 1.5).r;
      float crag = texture(uCloudMap, ray.xz * 4.1).r;
      float coast = peaks * .16 + crag * .053 - .063;
      sky = mix(sky, mix(uZenith, uHorizon, .36), (1. - smoothstep(coast, coast + .005, ray.y)) * smoothstep(-.04,.038,ray.y));
      outColor = vec4(sky, 0.);
    }
  `;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat);
  mesh.name = 'Sky dome';
  mesh.frustumCulled = false;
  mesh.renderOrder = 50;
  return mesh;
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../core/rng';
import type { BiomeDef } from '../data/biomes';
import type { Game } from '../game/game';
import { pathCover, relief, type TerrainGrid } from '../world/terrain';
import { beatPulse } from './beatPulse';
import { blastRings, blastShader } from './blastRings';
import { scarField } from './groundScars';
import { paint } from './geometry';
import { commit } from './instancing';
import { renderQuality } from './quality';
import { createRetroMaterial } from './retroMaterial';
import type { SurfacePatch } from './surfaces';
import { hardFloor, terrainColors } from './terrainPaint';

export const grassTuning = {
  samplesPerMetre2: 5,
  blocks: 9,
  wind: 0.105,
  minEnemyRadius: 0.78,
  reach: 1.15,
  /** Radians a flower leans per unit of blast push (blades use blastTuning.push). */
  flowerBlast: 1.7,
  /** Blade-tip hop on the music beat, in metres per unit of beat strength. */
  beatHop: 1,
  /** Flower nod on the beat, in radians per unit of beat strength. */
  beatNod: 2.4,
  /** Blades on a scorch or crater: how charred (0..1) and how far they shrink to stubble. */
  scarBurn: 1,
  scarShrink: 0.62,
  /** Ember glow in blade tips over fresh blast heat (0..1). */
  scarEmber: 0.85,
};

/** Meadow foreground flowers. The stem and petals use the same world-space
 * spring as the tall grass. An instance tint varies white petals by colony. */
export function wildflowers(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (part: THREE.BufferGeometry, shade: string) => {
    paint(part, shade);
    parts.push(part.index ? part.toNonIndexed() : part);
  };
  add(new THREE.CylinderGeometry(0.018, 0.025, 0.42, 4, 1, true).translate(0, 0.18, 0), '#529841');
  for (const sign of [-1, 1]) {
    add(
      new THREE.OctahedronGeometry(0.14)
        .scale(1.1, 0.25, 0.48)
        .rotateZ(sign * 0.55)
        .translate(0.1 * sign, 0.13, 0),
      '#96e35d',
    );
  }
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    add(
      new THREE.OctahedronGeometry(0.095)
        .scale(1.1, 0.37, 0.76)
        .rotateZ(0.33)
        .translate(0.088, 0.409, 0)
        .rotateY(a),
      '#fffce6',
    );
  }
  add(new THREE.OctahedronGeometry(0.081).scale(1, 0.7, 1).translate(0, 0.438, 0), '#ffb62d');
  return mergeGeometries(parts)!;
}

/** A folded fan of four tapered blades. Colour darkens into the thatch. */
function clump(): THREE.BufferGeometry {
  const pos: number[] = [],
    rgb: number[] = [],
    ix: number[] = [],
    normals: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4,
      x = Math.sin(a),
      z = Math.cos(a);
    const h = [0.37, 0.31, 0.46, 0.24][i],
      bend = [0.21, 0.34, 0.15, 0.31][i];
    const add = (r: number, y: number, w: number, light: number) => {
      pos.push(r * x + w * z, y, r * z - w * x);
      rgb.push(light, light, light);
      normals.push(x * 0.32, 0.94, z * 0.32);
    };
    const j = pos.length / 3;
    const width = i % 2 ? 0.078 : 0.05;
    add(0.04, -0.055, -width, 0.39);
    add(0.04, -0.055, width, 0.39);
    // The short secondary leaves fit a single triangle at play distance.
    if (i % 2) {
      add(bend, h, 0.012, 1.22);
      ix.push(j, j + 1, j + 2);
      continue;
    }
    add(0.06 + bend * 0.21, h * 0.62, -0.046, 0.87);
    add(0.06 + bend * 0.21, h * 0.62, 0.046, 0.87);
    add(bend, h, 0.012, 1.22);
    ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2, j + 2, j + 3, j + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  g.setIndex(ix);
  return g;
}

type Block = { mesh: THREE.InstancedMesh; full: number };
const contacts = 12; // up to eight heroes, then nearby heavy enemies

export class GrassField {
  private blocks: Block[] = [];
  private hasBlades = false;
  private density = -1;
  private bodies = { value: Array.from({ length: contacts }, () => new THREE.Vector4()) };
  private count = { value: 0 };
  private wind = { value: 0 };
  private beatHop = { value: 0 };
  private scar = { value: new THREE.Vector3() };
  private lean = { x: 0, z: 0 };
  private clearing = { value: new THREE.Vector4(0, 0, 0, -1) };
  private emblem = { value: 0 };

  constructor(
    group: THREE.Group,
    biome: BiomeDef,
    grid: TerrainGrid,
    blocked: (x: number, z: number) => boolean,
    ponds: SurfacePatch[],
  ) {
    const rng = new Rng(grid.seed ^ 0x3a4b1);
    const palette = terrainColors(biome).map((c) => new THREE.Color(c));
    const cover = !!biome.tufts || biome.id === 'dunes';
    if (hardFloor(biome.id)) return;
    const geom = clump();
    const mat = createRetroMaterial({ vertexColors: true, side: THREE.DoubleSide, unlit: 0.21 });
    mat.userData.v3 = { roughness: 0.82, outline: false };
    Object.assign(mat.uniforms, { uBodies: this.bodies, uBodyCount: this.count, uSway: this.wind, uBeatHop: this.beatHop, uGrassScar: this.scar }, blastRings.uniforms, scarField);
    // Instance buffers never move. Apply wind and radial displacement only
    // to the tips, in world space after the random yaw.
    mat.vertexShader = mat.vertexShader
      .replace(
        'void main() {',
        `
      uniform vec4 uBodies[${contacts}];
      uniform int uBodyCount;
      uniform float uSway;
      uniform vec2 uBeat;
      uniform float uBeatHop;
      uniform sampler2D uScarField;
      uniform float uScarExtent;
      uniform vec3 uGrassScar;
      float gBurn = 0.;
      float gEmber = 0.;
      ${blastShader}
      void main() {
    `,
      )
      .replace(
        'vWorld = wp.xyz;',
        `
      vec2 root = instanceMatrix[3].xz;
      float weight = max(position.y, 0.) * 2.35;
      float wave = sin(dot(root, vec2(.72,.46)) + uTime * 2.7);
      vec2 push = vec2(.75, .36) * uSway * (wave + .54 + .25 * sin(root.y * 3.1 + uTime * 4.1));
      float bend = 0.;
      for (int k = 0; k < ${contacts}; k++) {
        if (k >= uBodyCount) break;
        vec4 body = uBodies[k];
        vec2 away = root - body.xy;
        float d2 = dot(away, away);
        float force = max(0., 1. - d2 * body.z);
        if (force > bend) {
          push = away * (force * inversesqrt(max(d2, .04)) * .34);
          bend = force;
        }
      }
      // Blast rings lean the blades outward and press them down as the
      // front passes; the tail lets them spring back once.
      push += blastPush(root);
      wp.x += push.x * weight;
      wp.z += push.y * weight;
      float press = min(.86, bend * .78 + gBlastPress * uBlastShape.w);
      // The field hops a touch on the beat; pressed blades stay down.
      float hop = uBeat.x * uBeat.y * uBeatHop;
      wp.y += max(0., wp.y) * (hop * (1. - press) - press);
      // Where a blast landed the blades are singed to stubble, and the
      // fresh heat of the scar map smoulders in their tips.
      if (uScarExtent > 0. && weight > 0.) {
        vec4 scar = textureLod(uScarField, root / (uScarExtent * 2.) + .5, 0.);
        gBurn = max(smoothstep(.12, .75, scar.r), smoothstep(.08, .45, scar.a)) * uGrassScar.x;
        gEmber = smoothstep(.03, .42, scar.g) * min(1., weight) * uGrassScar.y;
        wp.y -= max(0., wp.y) * gBurn * uGrassScar.z;
      }
      vWorld = wp.xyz;
    `,
      )
      // Pressed blades turn their pale side up: the ring reads as light, too.
      .replace(
        'vColor *= instanceColor;',
        'vColor *= instanceColor;\n      vColor *= 1. + gBlastPress * uBlastSheen * min(1., weight);\n      vColor = mix(vColor, vec3(.15, .1, .08), gBurn * .82);\n      vColor = mix(vColor, vec3(4.6, 1.45, .32), gEmber);',
      );
    const shade = new THREE.Color(),
      m = new THREE.Matrix4(),
      size = new THREE.Vector3();
    const flatten = (material: THREE.ShaderMaterial) => {
      // Boss floors grow through the field and subside again. Flatten both
      // blades and chips below the carpet before it reaches their roots.
      material.uniforms.uClearing = this.clearing;
      material.uniforms.uEmblem = this.emblem;
      material.vertexShader = material.vertexShader
        .replace('void main() {', 'uniform vec4 uClearing;\nuniform float uEmblem;\nvoid main() {')
        .replace(
          'vWorld = wp.xyz;',
          `
          if (uClearing.w > 0.) {
            float d = length(instanceMatrix[3].xz - uClearing.xy);
            float outside = min(d - uEmblem, max(uClearing.z - d, d - uClearing.w));
            wp.y = mix(min(wp.y, -.06), wp.y, smoothstep(0., .42, outside));
          }
          vWorld = wp.xyz;
        `,
        );
    };
    flatten(mat);
    const add = (mesh: THREE.InstancedMesh, full: number, name: string) => {
      mesh.name = name;
      mesh.count = full;
      mesh.receiveShadow = true;
      commit(mesh.instanceMatrix, full);
      if (mesh.instanceColor) commit(mesh.instanceColor, full);
      mesh.computeBoundingSphere();
      mesh.boundingSphere!.radius += 0.8;
      this.blocks.push({ mesh, full });
      group.add(mesh);
    };
    const dry = biome.id === 'dunes';
    const left = grid.half - 1;
    const span = (2 * left) / grassTuning.blocks;
    const cap = Math.ceil(span * span * grassTuning.samplesPerMetre2 * (dry ? 0.1 : 1));
    const clear = (x: number, z: number) => {
      if (grid.heights?.site(x, z) || blocked(x, z)) return false;
      for (const p of ponds) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + 0.28) ** 2) return false;
      return true;
    };
    if (cover)
      for (let iz = 0; iz < grassTuning.blocks; iz++)
        for (let ix = 0; ix < grassTuning.blocks; ix++) {
          const mesh = new THREE.InstancedMesh(geom, mat, cap);
          let count = 0;
          for (let i = 0; i < cap; i++) {
            const x = (ix + rng.next()) * span - left,
              z = (iz + rng.next()) * span - left;
            const path = pathCover(grid, x, z);
            const h = relief(grid.seed, x, z);
            if (path > 0.6 || rng.next() > 0.18 + h || !clear(x, z)) continue;
            const s = (0.58 + h * 0.67) * rng.range(0.61, 1.3) * (1 - path * 0.55);
            m.makeRotationY(rng.next() * 6.28)
              .scale(size.setScalar(s))
              .setPosition(x, -0.012, z);
            shade
              .copy(palette[0])
              .lerp(palette[1], Math.min(1, 0.25 + h * 0.6 + rng.range(-0.22, 0.38)));
            if (dry) shade.lerp(palette[5], 0.5);
            mesh.setMatrixAt(count, m);
            mesh.setColorAt(count++, shade);
          }
          if (count) add(mesh, count, 'Wind grass');
        }

    this.hasBlades = this.blocks.length > 0;

    // Small groups of wind-polished stones or sugar sprinkles, with one
    // broad pale facet and a dark base to anchor each chip to the surface.
    const candy = biome.id === 'candy';
    const pebble = new THREE.OctahedronGeometry(1, 0);
    const p = pebble.getAttribute('position'),
      rgb = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) rgb.fill(0.71 + p.getY(i) * 0.35, i * 3, i * 3 + 3);
    pebble.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    const chips = new THREE.InstancedMesh(
      pebble,
      createRetroMaterial({ vertexColors: true, unlit: 0.24 }),
      3600,
    );
    flatten(chips.material);
    const sugar = ['#fff3af', '#a2f5e7', '#f77293', '#ae72dd'];
    let k = 0;
    for (let i = 0; i < 1200; i++) {
      const cx = rng.range(-left, left),
        cz = rng.range(-left, left);
      if (Math.abs(pathCover(grid, cx, cz) - 0.5) > 0.44 && rng.chance(0.44)) continue;
      for (let j = 0; j < 3; j++) {
        const x = cx + j * rng.range(-0.42, 0.42),
          z = cz + j * rng.range(-0.42, 0.42);
        if (!clear(x, z)) continue;
        const s = rng.range(0.08, 0.23) / (1 + j * 0.63);
        size.set(s * (candy ? 1.55 : 1.14), candy ? 0.047 : s * 0.48, candy ? 0.054 : s * 0.77);
        m.makeRotationY(rng.next() * 3.14)
          .scale(size)
          .setPosition(x, -0.012, z);
        shade.copy(palette[4]).lerp(palette[5], rng.range(0.15, 0.82));
        if (candy) shade.set(rng.pick(sugar));
        chips.setMatrixAt(k, m);
        chips.setColorAt(k++, shade);
      }
    }
    if (k) add(chips, k, 'Shingle');
    this.setDensity(renderQuality.ambience);
  }

  private setDensity(density: number): void {
    if (density === this.density) return;
    this.density = density;
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      b.mesh.count = Math.floor(b.full * density);
      b.mesh.visible = b.mesh.count > 0;
    }
  }

  setClearing(x: number, z: number, inner: number, outer: number, emblem = 0): void {
    this.clearing.value.set(x, z, inner, outer);
    this.emblem.value = emblem;
  }

  covered(x: number, z: number): boolean {
    const c = this.clearing.value;
    if (c.w <= 0) return false;
    const d2 = (x - c.x) ** 2 + (z - c.y) ** 2;
    return (c.z <= 0 || d2 > c.z * c.z || d2 < this.emblem.value ** 2) && d2 < c.w * c.w;
  }

  /** Reuse the blade contacts for the much sparser flowers with spring recovery. */
  flowerBend(x: number, z: number, out: THREE.Vector3): void {
    out.set(0, 0, 0);
    let best = 0;
    for (let i = 0; i < this.count.value; i++) {
      const b = this.bodies.value[i];
      const dx = x - b.x,
        dz = z - b.y;
      const d2 = dx * dx + dz * dz;
      const force = 1 - d2 * b.z;
      if (force <= best) continue;
      best = force;
      const push = force / Math.sqrt(Math.max(0.0064, d2));
      out.set(dx * push, 0, dz * push);
    }
    // Blast rings push flowers like the blades around them (same field).
    const lean = this.lean;
    lean.x = lean.z = 0;
    blastRings.pushAt(x, z, lean);
    const k = grassTuning.flowerBlast;
    out.x += lean.x * k;
    out.z += lean.z * k;
    // A small nod on the beat, each colony in its own direction.
    const nod = beatPulse.kick * grassTuning.beatNod;
    if (nod > 0) {
      const a = x * 1.9 + z * 2.7;
      out.x += Math.cos(a) * nod;
      out.z += Math.sin(a) * nod;
    }
  }

  update(g: Game): void {
    this.setDensity(renderQuality.ambience);
    this.count.value = 0;
    if (!this.density || !this.hasBlades) return;
    this.wind.value = grassTuning.wind;
    this.beatHop.value = grassTuning.beatHop;
    this.scar.value.set(grassTuning.scarBurn, grassTuning.scarEmber, grassTuning.scarShrink);
    const bodies = this.bodies.value;
    let n = 0;
    for (const h of g.heroes) {
      if (h.left || h.player.dead || h.floorY > 0.5 || n >= contacts) continue;
      bodies[n++].set(h.player.x, h.player.z, 1 / grassTuning.reach ** 2, 0);
    }
    for (const e of g.enemies.list) {
      if (n === contacts) break;
      if (!e.active || e.def.hidden || e.floorY > 0.5 || e.radius < grassTuning.minEnemyRadius)
        continue;
      if (Math.abs(e.x - g.playerPos.x) > 24 || Math.abs(e.z - g.playerPos.z) > 20) continue;
      bodies[n++].set(e.x, e.z, 1 / (e.radius + 0.67) ** 2, 0);
    }
    this.count.value = n;
  }
}

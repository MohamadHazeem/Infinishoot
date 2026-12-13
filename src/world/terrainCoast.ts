import * as THREE from 'three';
import type { BiomeDef } from '../data/biomes';
import { Rng } from '../core/rng';
import { createRetroMaterial } from '../render/retroMaterial';
import { hardFloor, terrainColors } from '../render/terrainPaint';
import { oceanLevel, waterMaterial } from '../render/terrainWater';
import { archipelago } from '../render/terrainSky';
import { biomeTex } from '../render/biomeTextures';

/** Walk the four sides in one continuous loop. The shelf starts outside
 * the collision fence. Shared rings keep corners sealed down to the sea. */
export function buildCoast(
  group: THREE.Group,
  seed: number,
  half: number,
  biome: BiomeDef,
  chasms: boolean,
): void {
  const rng = new Rng(seed ^ 0x9a2e0);
  const metal = hardFloor(biome.id);
  const y = biome.sea.y ?? oceanLevel;
  const palette = terrainColors(biome).map((c) => new THREE.Color(c));
  const cliff: number[] = [],
    color: number[] = [],
    faces: number[] = [];
  const sea: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  const steps = 2 * half;
  const bands = [-0.65, 0, 0.55, 1.25, 2.2, 3.4, 5, 7, 10, 15, 25, 46, 90, 166];
  const rock = new THREE.Color();
  for (let i = 0; i < 4 * steps; i++) {
    const side = Math.floor(i / steps),
      along = (i % steps) / half - 1;
    const x = [along, 1, -along, -1][side],
      z = [-1, along, 1, -along][side];
    const ledge = metal
      ? 1.2
      : 1.5 + 0.45 * Math.sin(0.35 * i) + 0.32 * Math.sin(i * 0.12) + rng.range(-0.15, 0.25);
    const foot = metal ? 1.2 : ledge + rng.range(0.25, 0.82);
    const tip = metal ? 0 : rng.range(-0.24, 0.12);
    const shade = rng.range(0.79, 1.04);
    const point = (offset: number, height: number, c: THREE.Color, factor: number) => {
      cliff.push(x * (half + offset), height, z * (half + offset));
      color.push(c.r * factor, c.g * factor, c.b * factor);
    };
    point(0, 0, palette[0], 0.75);
    point(ledge * 0.8, tip, palette[1], 0.95);
    point(ledge, tip - 0.23, palette[1], 0.78);
    point(ledge * 0.91, tip - 0.54, palette[4], shade * 0.68);
    point(ledge * 0.96, tip - 1, rock.copy(palette[4]).lerp(palette[5], 0.44), shade);
    point(foot - 0.26, y * 0.72, rock.copy(palette[4]).lerp(palette[5], 0.18), shade);
    point(foot, y, palette[4], 0.54);
    point(foot, y - 0.48, palette[4], 0.47);
    const next = (i + 1) % (steps * 4);
    for (let j = 0; j < 7; j++) {
      const a = i * 8 + j,
        b = next * 8 + j;
      faces.push(a, b, a + 1, b, b + 1, a + 1);
    }
    for (let j = 0; j < bands.length; j++) {
      const d = bands[j],
        r = half + foot + d;
      sea.push(r * x, y, r * z);
      uv.push(d, i);
      if (j === 0) continue;
      const a = i * bands.length + j,
        b = next * bands.length + j;
      ix.push(a - 1, b - 1, a, b - 1, b, a);
    }
  }
  if (!chasms) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(cliff, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setIndex(faces);
    const faceted = g.toNonIndexed();
    faceted.computeVertexNormals();
    const rockFace = new THREE.Mesh(
      faceted,
      createRetroMaterial({ vertexColors: true, unlit: 0.2 }),
    );
    rockFace.name = 'Island cliff';
    rockFace.receiveShadow = true;
    group.add(rockFace);
    g.dispose();
  }

  // The fortress floats over a lower cloud layer visible through the chasms.
  const tex = biome.sea.tex;
  const city = tex === 'cityLights',
    factory = tex === 'ballPit';
  const g =
    chasms || city || factory
      ? new THREE.PlaneGeometry(430, 430, 24, 24).rotateX(-Math.PI / 2).translate(0, y, 0)
      : new THREE.BufferGeometry();
  if (!g.hasAttribute('position')) {
    g.setAttribute('position', new THREE.Float32BufferAttribute(sea, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
  } else {
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 54, uv.getY(i) * 54);
  }
  const sheet = new THREE.Mesh(
    g,
    city || factory
      ? createRetroMaterial({
          map: biomeTex(tex),
          unlit: biome.sea.unlit,
          uvScroll: biome.sea.scroll,
        })
      : waterMaterial(tex, biome),
  );
  sheet.name = 'Island sea';
  sheet.receiveShadow = true;
  group.add(sheet);
  archipelago(group, biome, half, seed);
}

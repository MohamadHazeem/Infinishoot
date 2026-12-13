import * as THREE from 'three';
import type { BiomeDef } from '../data/biomes';
import { terrainMaterial, hardFloor } from '../render/terrainPaint';
import type { HeightField } from './height';
import type { GrassField } from '../render/terrainGrass';

export interface TerrainGrid {
  grass?: GrassField;
  half: number;
  tile: number;
  paths: Uint8Array;
  gaps: Uint8Array | null;
  heights?: HeightField;
  seed: number;
}

/** Filter the actual tile centres, including the plaza and bridges. Placement
 * and shading use the same coverage. Only the pigment gets a ragged fringe. */
export function pathCover(grid: TerrainGrid, x: number, z: number): number {
  const n = (grid.half * 2) / grid.tile;
  const u = Math.max(0, Math.min(n - 1, (x + grid.half) / grid.tile - 0.5));
  const v = Math.max(0, Math.min(n - 1, (z + grid.half) / grid.tile - 0.5));
  const i = Math.floor(u),
    j = Math.floor(v);
  const right = Math.min(i + 1, n - 1),
    bottom = Math.min(j + 1, n - 1);
  const fx = u - i,
    fz = v - j,
    a = grid.paths;
  return (
    (1 - fz) * (a[j * n + i] * (1 - fx) + a[j * n + right] * fx) +
    fz * (a[bottom * n + i] * (1 - fx) + a[bottom * n + right] * fx)
  );
}

export function relief(seed: number, x: number, z: number): number {
  const angle = (seed & 1023) * 0.037;
  return (
    0.5 +
    0.22 * Math.sin(0.64 * x - 0.43 * z + angle) +
    0.18 * Math.sin(0.36 * x + 0.58 * z + 0.7 * angle) +
    0.1 * Math.cos(1.5 * x + z)
  );
}

export function buildGround(grid: TerrainGrid, biome: BiomeDef): THREE.Mesh {
  const { half, tile, gaps, seed } = grid;
  const width = half * 2,
    n = width / tile,
    stride = width + 1;
  const count = stride * stride;
  const pos = new Float32Array(count * 3);
  const land = new Float32Array(count * 2);
  const color = new Float32Array(count * 3);
  const ix: number[] = [];
  const metal = hardFloor(biome.id);
  for (let i = 0; i < count; i++) {
    const u = i % stride,
      v = Math.floor(i / stride);
    const x = u - half,
      z = v - half;
    const path = pathCover(grid, x, z);
    const h = relief(seed, x, z);
    const edge = Math.max(Math.abs(x), Math.abs(z));
    const route = grid.heights?.site(x, z);
    // Shadows, scars, rings and warnings all start at Y >= .01. Keep the
    // playable surface between -5 cm and +6 mm and leave raised routes intact.
    const lift = (h - 0.89) * 0.055 * (1 - path * 0.74);
    pos[i * 3] = x;
    pos[i * 3 + 1] = metal || route || edge === half ? 0 : lift;
    pos[i * 3 + 2] = z;
    land[i * 2] = path;
    land[i * 2 + 1] = h;
    const slope = relief(seed, x - 0.42, z - 0.4) - relief(seed, x + 0.42, z + 0.4);
    const value = (metal ? 1 : 1 + slope * 0.24) * (1 - (0.16 * Math.max(0, edge - half + 2)) / 2);
    color.fill(value, i * 3, i * 3 + 3);
    if (u === width || v === width || gaps?.[Math.floor(v / tile) * n + Math.floor(u / tile)] === 1)
      continue;
    const j = i + stride;
    ix.push(i, j, i + 1, i + 1, j, j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('land', new THREE.BufferAttribute(land, 2));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, terrainMaterial(biome, seed));
  ground.receiveShadow = true;
  ground.name = 'Island ground';
  return ground;
}

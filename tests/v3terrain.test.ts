import './jsdomEnv';
import * as THREE from 'three';
import { createHash } from 'node:crypto';
import { ok } from './check';
import { allBiomeKeys, biomeByKey } from '../src/data/biomes';
import { createFieldArena, GAP_VOID } from '../src/world/fieldArena';
import { buildGround, pathCover, type TerrainGrid } from '../src/world/terrain';
import { terrainColors, terrainNoise } from '../src/render/terrainPaint';
import { GrassField } from '../src/render/terrainGrass';
import { oceanLevel } from '../src/render/terrainWater';
import { setRenderQuality } from '../src/render/quality';
import { disposeObject } from '../src/render/dispose';
import type { Game } from '../src/game/game';

// Recorded from the original tile builder. Include the downstream reserved
// spots and route sites so even a single extra tint roll is observable.
const baseline: Record<string, string> = {
  meadow: 'ed7abb0b9f38410c',
  'meadow:haunted': '6311e995352bceb1',
  'meadow:autumn': '718a07f4499cea67',
  dunes: '5ae1f2a90f2303bb',
  'dunes:night': 'eaa0b88de371c653',
  peaks: 'b0614759ea2edc21',
  'peaks:aurora': '763d02b75c43d0c8',
  magma: '16d924eb0886dcc9',
  'magma:ashen': '9009c5f8962f1835',
  factory: '0ad99520ccce0dfd',
  neon: '13a1c90ceba13022',
  sky: '069de258e621c835',
  candy: '0199b7c3ab7c6e5c',
  ruins: '8fd0182b7a388503',
};
for (const id of Object.keys(baseline)) {
  const a = createFieldArena(42, biomeByKey(id), { conveyors: 3 });
  const signature = JSON.stringify([
    a.colliders,
    a.hazards,
    a.conveyors,
    a.pads,
    a.turrets,
    a.props,
    a.spots,
    a.barrels,
    a.chests,
    a.heights?.sites,
    a.deco,
  ]);
  ok(
    createHash('sha256').update(signature).digest('hex').slice(0, 16) === baseline[id],
    id + ' preserves the original seeded layout',
  );
  const ground = a.group.getObjectByName('Island ground') as THREE.Mesh;
  const painted = ground.material as THREE.ShaderMaterial;
  ok(
    painted.vertexShader.includes('vLand = land;') &&
      painted.fragmentShader.includes('vec3 pigment = uColor;') &&
      /\bpigment\b/.test(painted.fragmentShader.slice(painted.fragmentShader.indexOf('vec4 base'))),
    id + ' supplies the painted pigment to the shared lighting shader',
  );
  const p = ground.geometry.getAttribute('position');
  let lo = 1,
    hi = -1;
  for (let i = 0; i < p.count; i++) {
    lo = Math.min(lo, p.getY(i));
    hi = Math.max(hi, p.getY(i));
  }
  ok(
    ground.receiveShadow && lo >= -0.05 && hi < 0.01 && (id !== 'meadow' || hi - lo > 0.04),
    id + ' ground stays below warnings and close to feet',
  );
  if (id === 'meadow') {
    const sea = a.group.getObjectByName('Island sea') as THREE.Mesh;
    const cliff = a.group.getObjectByName('Island cliff') as THREE.Mesh;
    cliff.geometry.computeBoundingBox();
    ok(
      sea.receiveShadow && cliff.geometry.boundingBox!.min.y < oceanLevel,
      'cliff ends below the sea',
    );
    const normal = sea.geometry.getAttribute('normal');
    let up = true;
    for (let i = 0; i < normal.count; i++) if (normal.getY(i) < 0.99) up = false;
    ok(up, 'coast strips are wound upwards, including corners');
  }
  if (id === 'sky') {
    const ix = ground.geometry.index!;
    let overVoid = false;
    for (let i = 0; i < ix.count; i += 3) {
      const u = ix.getX(i),
        v = ix.getX(i + 1),
        w = ix.getX(i + 2);
      const x = (p.getX(u) + p.getX(v) + p.getX(w)) / 3;
      const z = (p.getZ(u) + p.getZ(v) + p.getZ(w)) / 3;
      if (a.deco!.gaps.some((g) => x > g.minX && x < g.maxX && z > g.minZ && z < g.maxZ))
        overVoid = true;
    }
    const voids = a.terrain!.gaps!.filter((g) => g === GAP_VOID).length;
    ok(
      !overVoid && ix.count === (55 * 55 - voids) * 24,
      'every solid cell including bridges is covered, every chasm is open',
    );
  }
  disposeObject(a.group);
}

const keys = allBiomeKeys();
ok(
  new Set(keys.map((k) => terrainColors(biomeByKey(k)).join())).size === keys.length,
  'each biome and remix owns a distinct ground palette',
);
ok(terrainNoise() === terrainNoise(), 'paint atlas shared across stages');
const grid: TerrainGrid = {
  half: 2,
  tile: 2,
  paths: Uint8Array.of(1, 0, 0, 1),
  gaps: null,
  seed: 42,
};
ok(
  pathCover(grid, -1, -1) === 1 &&
    pathCover(grid, 1, -1) === 0 &&
    pathCover(grid, 0, -1) === 0.5 &&
    pathCover(grid, 0, 0) === 0.5,
  'path centres survive and each border is blended',
);
ok(pathCover(grid, -2, -2) === 1 && pathCover(grid, 2, -2) === 0, 'no edge wrapping at the cliff');
const mesh = buildGround(grid, biomeByKey('meadow'));
ok(
  mesh.geometry.getAttribute('position').count === 25 && mesh.geometry.index!.count === 96,
  'one welded vertex per metre and two triangles per square metre',
);
const field: TerrainGrid = {
  half: 55,
  tile: 2,
  paths: new Uint8Array(55 * 55),
  gaps: null,
  seed: 42,
};
field.paths.fill(1, 26 * 55, 29 * 55);
const testField = () => {
  const group = new THREE.Group();
  const grass = new GrassField(group, biomeByKey('meadow'), field, (x, z) => x < -45 && z > 40, [
    { kind: 'water', x: 10, z: -9, r: 5 },
  ]);
  const blades = group.children.filter((o) => o.name === 'Wind grass') as THREE.InstancedMesh[];
  const hash = createHash('sha256');
  let valid = true;
  for (const block of blades) {
    const m = new THREE.Matrix4();
    hash.update(block.instanceMatrix.array);
    for (let j = 0; j < block.count; j++) {
      block.getMatrixAt(j, m);
      const x = m.elements[12],
        z = m.elements[14];
      if (Math.abs(z) < 2 || (x < -45 && z > 40) || (x - 10) ** 2 + (z + 9) ** 2 < 25)
        valid = false;
    }
  }
  const game = {
    heroes: [{ player: { x: 4, z: 1 } }],
    playerPos: { x: 4, z: 1 },
    enemies: {
      list: [
        { active: true, def: {}, x: 2, z: 1, radius: 1.2 },
        { active: true, def: {}, x: 2, z: 1, radius: 0.25 },
      ],
    },
  } as unknown as Game;
  const count = (level: number) => {
    setRenderQuality(level, false);
    grass.update(game);
    return blades.reduce((n, b) => n + 4 * b.count, 0);
  };
  const high = count(4),
    low = count(1),
    potato = count(0);
  ok(
    high >= 50000 && low > 0 && low <= high * 0.21 && !potato && count(4) === high,
    'density changes without regenerating plants',
  );
  const uniforms = (blades[0].material as THREE.ShaderMaterial).uniforms;
  const vertex = (blades[0].material as THREE.ShaderMaterial).vertexShader;
  ok(
    vertex.includes('wp.x += push.x') && vertex.includes('d - uEmblem'),
    'wind, body contact and floor clearing are wired into the shared vertex shader',
  );
  const push = new THREE.Vector3();
  grass.flowerBend(1.5, 1, push);
  ok(push.x < -0.5 && push.z === 0, 'a large enemy also pushes flowers away from its centre');
  grass.flowerBend(4, 1.25, push);
  ok(push.z > 0.5 && push.x === 0, 'the closest hero parts the petals');
  grass.setClearing(10, -4, 8, 12);
  ok(
    grass.covered(19, -4) && !grass.covered(10, -4) && !grass.covered(23, -4),
    'the boss carpet presses down only the occupied ring',
  );
  grass.setClearing(10, -4, 8, 12, 3);
  ok(
    grass.covered(12, -4) && !grass.covered(15, -4) && grass.covered(19, -4),
    'the crown stays clear and the grass grows between the crown and the ring',
  );
  grass.setClearing(0, 0, 0, -1);
  ok(!grass.covered(19, -4), 'the clearing disappears with the carpet');
  ok(
    valid && uniforms.uBodyCount.value === 2,
    'grass avoids walls, paths and water and responds to heroes and heavy enemies',
  );
  disposeObject(group);
  return hash.digest('hex');
};
ok(testField() === testField(), 'co-op peers see identical rooted grass');

import './jsdomEnv';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { ok } from './check';
import { BIOMES } from '../src/data/biomes';
import { createFieldArena } from '../src/world/fieldArena';
import { hideMergedRanges, type MergedRange } from '../src/render/mergeStatic';
import { Palette } from '../src/world/propsModel';
import { landmark, vault } from '../src/world/propsLandmarks';
import { plaza } from '../src/world/propsPlaza';
import type { Game } from '../src/game/game';
import { Interactives } from '../src/game/interactives';
import { crateGeometry, dressProps, sealedStart } from '../src/world/propsView';
import { buildDressing } from '../src/world/bossDressing';
import { chestParts } from '../src/game/chests';
import { Barrels } from '../src/game/barrels';

// Pre-art fingerprints from the unmodified generator. Include identity membership
// in coverRanges: co-op addresses broken cover by that filtered collider order.
const baseline: Record<string, string> = {
  meadow: '9ecd2c4193d74ec1',
  dunes: 'bc0c4128190d359c',
  peaks: '10df6cba18e2e042',
  magma: '0a455d7aad1b2e01',
  factory: '527108ac42b45425',
  neon: '91e4e1d514a3d0c5',
  sky: '05863867daeece05',
  candy: 'c0a19e8a6d4f6516',
  ruins: '7ff4134dae3549b1',
};
function valid(g: THREE.BufferGeometry) {
  const { position, color, normal, ao, wind } = g.attributes;
  return (
    [position, normal, color, ao, wind].every(
      (a) => a && a.count === position.count && a.array.every(Number.isFinite),
    ) &&
    [ao, wind].every((a) => a.array.every((v) => v >= 0 && v <= 1)) &&
    ao.array.some((v) => v < 0.95)
  );
}
const silhouettes = new Set<string>(),
  doors = new Set<string>();
for (const b of BIOMES) {
  const id = b.id,
    stage = ({ peaks: 3, magma: 4, dunes: 2 } as Record<string, number>)[id] ?? 1;
  const a = createFieldArena((42 ^ Math.imul(stage, 0x9e3779b1)) >>> 0, b, {
    conveyors: stage > 1 ? 3 : 0,
  });
  const {
    colliders,
    barrels,
    chests,
    props,
    hazards,
    pads,
    turrets,
    spots,
    conveyors,
    heights,
    deco,
  } = a;
  const map = a.group.userData.coverRanges as Map<unknown, MergedRange[]>;
  const palette = new Palette();
  const { plants } = plaza(a, id, palette, []);
  const sig = JSON.stringify([
    colliders,
    barrels,
    chests,
    props,
    hazards,
    pads,
    turrets,
    spots,
    conveyors,
    heights!.sites,
    deco,
    colliders.map((c) => map.has(c)),
  ]);
  ok(
    createHash('sha256').update(sig).digest('hex').slice(0, 16) === baseline[id],
    id + ' keeps all layout rolls and cover keys',
  );
  const door = vault(id).group(palette);
  a.group.add(door);
  let calls = 0,
    attributes = true,
    moving = 0,
    glowing = 0;
  a.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    calls++;
    const m = o.material;
    if (!m.userData.propKit || m.transparent) return;
    attributes &&= valid(o.geometry) && o.receiveShadow && o.castShadow;
    if (m.userData.v3.wind && o.geometry.attributes.wind.array.some((w: number) => w > 0)) moving++;
    if (m.userData.v3.emissive) glowing++;
  });
  ok(
    attributes && glowing > 0 && (id !== 'meadow' || moving > 0),
    id + ' retains colour, occlusion, wind, light and shadow flags after batching',
  );
  ok(
    calls <= 250 && plants.length <= 4,
    id + ' static world incl. plaza and vault = ' + calls + ' batches',
  );
  const fingerprint = (model: typeof door) => {
    const hash = createHash('sha256');
    model.traverse((o) => {
      if (o instanceof THREE.Mesh) hash.update(o.geometry.attributes.position.array);
    });
    return hash.digest('hex');
  };
  silhouettes.add(fingerprint(landmark(id).group(palette)));
  doors.add(fingerprint(door));
  const first = map.values().next().value!;
  hideMergedRanges(first);
  ok(
    first.every(({ mesh, start, count }) => {
      const pos = mesh.geometry.attributes.position;
      return pos.getY(start) === -50 && pos.getY(start + count - 1) === -50;
    }),
    id + ' removes every layer of a smashed model',
  );
}
ok(
  silhouettes.size === BIOMES.length && doors.size === BIOMES.length,
  'every biome has distinct landmark and vault geometry',
);
const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 12);
batch.setMatrixAt(4, new THREE.Matrix4().makeScale(4.7, 0.16, 3.5).setPosition(6, 0.08, -2.5));
ok(
  sealedStart(batch, 6, -2.5) === 4 && sealedStart(batch, 2, 1) === -1,
  'vault replacement leaves the terrain glyphs in the batch',
);
batch.count = 4;
ok(sealedStart(batch, 6, -2.5) === -1, 'ignores stale entries outside the live range');
const chest = chestParts(),
  scene = new THREE.Scene();
new Barrels(scene);
ok(
  [
    chest.baseWood,
    chest.baseTrim,
    chest.lidWood,
    chest.lidTrim,
    crateGeometry(),
    (scene.children[0] as THREE.Mesh).geometry,
  ].every(valid),
  'hinged loot, drums and crates have complete attributes',
);
for (const id of [
  'king',
  'rex',
  'queen',
  'omega',
  'glitch',
  'gale',
  'boxer',
  'cake',
  'kraken',
  'titan',
]) {
  const d = buildDressing(id, 0, 0, () => false, 42)!;
  let count = 0,
    casts = true;
  d.props.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      count++;
      casts &&= o.castShadow && o.receiveShadow;
    }
  });
  ok(count > 0 && count < 16 && casts, id + ' dressing merges and casts');
}

// A drop-in may render before the host sends the site coordinates. It should
// converge to the same plaza, even after a piece of cover has been destroyed.
function arrival(late: boolean) {
  const arena = createFieldArena(
    477,
    BIOMES.find((b) => b.id === 'meadow')!,
  );
  const toys = new Interactives(new THREE.Scene());
  const flash = toys['crates'].geometry.attributes.instanceFlash;
  const field = { xy: [-10, -4, 30, 33, 44, 41, 9, -4] };
  const room = { x: 9, z: -4, phase: 'sealed' };
  let ready = !late;
  const g = {
    arena,
    toys,
    heroes: [],
    biomeRules: { snapshot: () => (ready ? field : undefined), room },
  } as unknown as Game;
  const group = arena.group;
  const firstNew = group.children.length;
  if (late) {
    dressProps(g);
    const box = arena.group.userData.coverRanges.keys().next().value;
    arena.colliders.splice(arena.colliders.indexOf(box), 1);
    ready = true;
  }
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 18);
  tiles.name = 'Island terrain and vault';
  tiles.setMatrixAt(3, new THREE.Matrix4().makeScale(4.7, 0.16, 3.5).setPosition(9, 0.08, -4));
  group.add(tiles);
  dressProps(g);
  const door = group.children.find((o) => o.position.x === 9 && o.position.z === -4);
  const count = group.children.length;
  dressProps(g);
  ok(
    tiles.count === 3 && door?.visible && group.children.length === count,
    'sealed vault attaches once and preserves glyph prefix',
  );
  ok(
    toys['crates'].geometry.attributes.instanceFlash === flash,
    'crate hit-flash upload buffer stays live',
  );
  tiles.count = 13; // IslandField redrew its open room.
  room.phase = 'open';
  dressProps(g);
  ok(
    !door?.visible && tiles.count === 13,
    'the open room takes over without losing interaction cues',
  );
  const hash = createHash('sha256');
  for (const o of group.children.slice(firstNew)) {
    if (o === tiles) continue;
    hash.update(JSON.stringify(o.position));
    o.traverse((child) => {
      if (child instanceof THREE.Mesh) hash.update(child.geometry.attributes.position.array);
    });
  }
  return hash.digest('hex');
}
ok(
  arrival(true) === arrival(false),
  'late layout and host draw identical planting and vault geometry',
);

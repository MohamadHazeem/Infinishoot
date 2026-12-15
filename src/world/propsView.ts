import * as THREE from 'three';
import type { Game } from '../game/game';
import type { Arena } from './fieldArena';
import { PILLAR_H } from '../game/interactives';
import { bakeContact } from '../render/geometry';
import { createRetroMaterial } from '../render/retroMaterial';
import { Model, Palette, PI } from './propsModel';
import { themes, sides } from './propsKits';
import { renderQuality } from '../render/quality';
import { forgeSettings, furnaceVault, landmark, vault } from './propsLandmarks';
import { dressingOf } from './worldRender';
import { mergeStatic } from '../render/mergeStatic';
import { plaza } from './propsPlaza';
import { beatPulse } from '../render/beatPulse';

export function crateGeometry() {
  const m = new Model();
  m.part('box', '#8d4431', 0, 0.6, 0, 1.09, 1.1, 1.08);
  for (const s of sides) {
    for (const i of [-1, 0, 1])
      m.part('box', i ? '#c66a35' : '#db8343', i * 0.31, 0.6, s * 0.54, 0.294, 1, 0.04);
    for (const j of sides) {
      m.part('box', '#efaa58', j * 0.49, 0.6, s * 0.525, 0.19, 1.16, 0.15);
      m.part('box', '#f0ab51', 0, 0.6 + j * 0.49, s * 0.52, 1.16, 0.19, 0.16);
      m.part('box', '#bf6a39', s * 0.515, 0.6 + j * 0.49, 0, 0.16, 0.18, 1.08);
      if (s === 1) m.part('bar', '#f9b85c', 0, 1.156, 0, 1.22, 0.076, 0.154, 0, 0, j * 0.77);
      for (const k of sides)
        m.part(
          'drum',
          '#524056',
          j * 0.47,
          0.6 + k * 0.46,
          s * 0.603,
          0.055,
          0.024,
          0.055,
          0,
          PI / 2,
        );
    }
    m.part('bar', '#f1a34d', 0, 0.6, s * 0.579, 1.19, 0.17, 0.064, s * 0.77);
    m.part('bar', '#da904c', s * 0.559, 0.6, 0, 0.071, 0.18, 1.19, 0, s * 0.74);
  }
  return m.geometry().translate(0, -0.6, 0);
}

function toppleGeometry() {
  const m = new Model();
  m.part('box', '#bba5ce', 0, 0.23, 0, 1.43, 0.46, 1.43);
  for (let j = 0; j < 4; j++) {
    m.part('taper', '#fff7f2', 0, 0.9 + j, 0, 0.6, 1, 0.6);
    m.part('drum', j % 2 ? '#bf6898' : '#d5997c', 0, 0.45 + j, 0, 0.635, 0.16, 0.635);
    m.part('drum', '#fff0ad', 0, 0.55 + j, 0, 0.64, 0.07, 0.64);
  }
  m.part('box', '#ffe4a4', 0, PILLAR_H - 0.2, 0, 1.49, 0.4, 1.49);
  m.part('drum', '#88579b', 0, PILLAR_H, 0, 0.49, 0.07, 0.49);
  m.part('gem', '#ffce73', 0, PILLAR_H + 0.06, 0, 0.42, 0.18, 0.42);
  return m.geometry();
}

function reskin(mesh: THREE.InstancedMesh, geo: THREE.BufferGeometry) {
  const original = mesh.geometry;
  const mat = createRetroMaterial({
    vertexColors: true,
    instanceFlash: !!original.attributes.instanceFlash,
    unlit: 0.14,
  });
  mat.userData.v3 = { ao: true, roughness: 0.61 };
  if (original.attributes.instanceFlash)
    geo.setAttribute('instanceFlash', original.attributes.instanceFlash);
  if (Array.isArray(mesh.material)) {
    // A renderer may already have installed the second (outline) draw.
    geo.groups = original.groups;
    mesh.material[0].dispose();
    mesh.material[0] = mat;
  } else {
    mesh.material.dispose();
    mesh.material = mat;
  }
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.geometry = geo;
  original.dispose();
}

function crusher() {
  const m = new Model();
  m.part('drum', '#922f42', 0, 0.21, 0, 0.91, 0.42, 0.91);
  m.part('drum', '#ffbc32', 0, 0.48, 0, 0.97, 0.26, 0.97);
  m.part('taper', '#ef3f35', 0, 0.82, 0, 0.94, 0.53, 0.94);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    m.part(
      'bar',
      '#3e3666',
      0.925 * Math.sin(a),
      0.5,
      0.925 * Math.cos(a),
      0.21,
      0.22,
      0.097,
      0.43,
      0,
      a,
    );
    m.part('drum', '#ffcc46', 0.55 * Math.sin(a), 1.1, 0.55 * Math.cos(a), 0.071, 0.11, 0.071);
  }
  m.part('drum', '#393e68', 0, 1.26, 0, 0.39, 0.47, 0.39);
  m.part('drum', '#c2e1f4', 0, 2.12, 0, 0.185, 2.04, 0.185);
  m.part('stone', '#ffb235', 0, 3.35, 0, 0.31, 0.49, 0.31);
  return m;
}

interface Dressing {
  square: ReturnType<typeof plaza>;
  hasSites: boolean;
  door?: THREE.Group;
  forge?: THREE.Group;
  furnace?: { floor: THREE.Group; lid: THREE.Group; batch: THREE.InstancedMesh; start: number; count: number };
  palette: Palette;
}
const dressed = new WeakMap<Arena, Dressing>();
const styled = new WeakSet<Game>();

/** The mill and the bed beside it share a draw. Mark only the rotor in
 * the body's otherwise unused wind stream when the plaza is assembled.
 * propsPlaza puts the landmark first, and propsLandmarks ends its body
 * with four sails (spar, cloth, stripe), a drum and a finial. */
export function rigMill(plants: THREE.Group[], body: THREE.ShaderMaterial): number {
  const cluster = plants.find((o) => o.position.x > 0 && o.position.z < 0);
  const mesh = cluster?.children.find((o) => o instanceof THREE.Mesh && o.material === body) as THREE.Mesh | undefined;
  const mill = cluster?.children[0];
  if (!mesh || !mill || mill.type !== 'Group') return 0;
  const template = landmark('meadow').geometry();
  const rotor = new Model();
  for (let i = 0; i < 4; i++) {
    rotor.part('bar', '#fff', 0, 0, 0, 1, 1, 1);
    rotor.part('box', '#fff', 0, 0, 0, 1, 1, 1);
    rotor.part('bar', '#fff', 0, 0, 0, 1, 1, 1);
  }
  rotor.part('drum', '#fff', 0, 0, 0, 1, 1, 1);
  rotor.part('leaf', '#fff', 0, 0, 0, 1, 1, 1);
  const end = template.attributes.position.count;
  const start = end - rotor.geometry().attributes.position.count;
  const { position, wind } = mesh.geometry.attributes;
  if (!wind || start < 0 || end > position.count) return 0;
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (let i = start; i < end; i++) {
    p.fromBufferAttribute(template.attributes.position, i);
    if (p.z < 1.08 || p.applyMatrix4(mill.matrix).distanceToSquared(q.fromBufferAttribute(position, i)) > 1e-6) return 0;
  }
  for (let i = start; i < end; i++) wind.setX(i, 1);
  if (!body.uniforms.uMillHub) {
    body.uniforms.uMillHub = { value: new THREE.Vector3(0, 2.91, 1.15).applyMatrix4(mill.matrix) };
    body.uniforms.uMillAxis = { value: new THREE.Vector3(0, 0, 1).transformDirection(mill.matrix) };
    // Small-angle rotation with a second-order radial correction.
    body.vertexShader = body.vertexShader
      .replace('void main() {', 'uniform vec2 uBeat; uniform vec3 uMillHub, uMillAxis;\nvoid main() {')
      .replace('vec4 wp = m * vec4(position, 1.0);', `
        vec3 millPos = position;
        if (wind > .5) {
          float a = uBeat.x * uBeat.y * 2.4;
          vec3 tangent = cross(uMillAxis, position - uMillHub);
          millPos += a * (tangent + .5 * a * cross(uMillAxis, tangent));
        }
        vec4 wp = m * vec4(millPos, 1.0);`);
    body.needsUpdate = true;
  }
  return end - start;
}

function prepare(g: Game, id: string, sites: readonly number[]): Dressing {
  const a = g.arena;
  const palette = new Palette(themes[id][3]);
  const pads = a.hazards.filter((h) => h.kind === 'crusher');
  // The moving press joins the arena during worldFx. Reuse its clock and live matrices.
  for (const o of a.group.children) {
    if (!(o instanceof THREE.Mesh)) continue;
    if (
      pads.length &&
      o instanceof THREE.InstancedMesh &&
      o.instanceMatrix.count === pads.length &&
      o.geometry.attributes.color
    ) {
      const r = pads[0].r;
      reskin(o, crusher().geometry().scale(r, 1, r));
    }
    // Height routes keep their index buffer, which opens grates over the hero.
    if (
      a.heights &&
      o.geometry.index &&
      o.geometry.attributes.color &&
      !(o instanceof THREE.InstancedMesh) &&
      !o.geometry.attributes.uv
    ) {
      const color = o.geometry.attributes.color;
      const [base, mid, trim] = themes[id];
      const tint = new THREE.Color();
      for (let i = 0; i < color.count; i++) {
        if (color.getX(i) > 0.92 || color.getY(i) > 0.89) continue;
        tint.set(color.getY(i) < 0.45 ? base : color.getY(i) < 0.69 ? mid : trim);
        color.setXYZ(i, tint.r, tint.g, tint.b);
      }
      color.needsUpdate = true;
      bakeContact(o.geometry);
      o.castShadow = o.receiveShadow = true;
      (o.material as THREE.Material).userData.v3 = { ao: true };
    }
  }
  // The animated panels stay owned by BiomeFx. Only batch the projector and hood.
  if (a.deco?.holos.length) {
    const frames = new THREE.Group();
    for (const h of a.deco.holos) {
      const m = new Model();
      m.shade(5, 1.9);
      m.part('box', '#392873', 0, h.y + h.h / 2 + 0.19, 0, h.w + 0.35, 0.33, 0.61);
      for (const i of sides) {
        m.part('box', '#4f438a', i * 1.4, 0.48, 0, 0.46, 0.89, 0.45);
        m.part('bar', h.color, i * 1.4, 0.75, 0.24, 0.33, 0.12, 0.06, 0, 0, 0, 'light');
        m.part('bar', h.color, i * 1.73, h.y, 0, 0.067, h.h, 0.084, 0, -0.18, 0, 'light');
      }
      frames.add(m.group(palette, h.x, h.z, 1, h.rot));
    }
    mergeStatic(frames);
    a.group.add(frames);
  }
  const square = plaza(a, id, palette, sites);
  if (id === 'meadow') rigMill(square.plants, palette.body);
  return { square, palette, hasSites: sites.length > 0 };
}

/** The sealed chamber follows the terrain glyphs in IslandField's named batch.
 * Find the plinth by centre and dimensions, leaving the inlays in place.
 * IslandField restores the full live count when it draws an open room. */
export function sealedStart(batch: THREE.InstancedMesh, x: number, z: number) {
  const m = batch.instanceMatrix.array;
  for (let i = 0; i < batch.count; i++) {
    const j = i * 16;
    if (
      Math.abs(m[j] - 4.7) < 0.001 &&
      Math.abs(m[j + 10] - 3.5) < 0.001 &&
      m[j + 12] === x &&
      m[j + 14] === z
    )
      return i;
  }
  return -1;
}

export function dressProps(g: Game) {
  if (!styled.has(g)) {
    // Interactives owns the lifetimes and uploads. Touch only the two visual pools.
    reskin(g.toys['crates'], crateGeometry());
    reskin(g.toys['pillars'], toppleGeometry());
    styled.add(g);
  }
  const a = g.arena,
    id = a.group.userData.propBiome;
  if (!id) return;
  const wire = g.biomeRules.snapshot(g);
  let state = dressed.get(a);
  if (!state) {
    state = prepare(g, id, wire?.xy ?? []);
    dressed.set(a, state);
  }
  if (!state.hasSites && wire?.xy.length) {
    // A client can render once before the layout packet arrives.
    const { plants, inlays, ground } = state.square;
    for (const part of [...plants, inlays, ground]) {
      part.removeFromParent();
      part.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
    }
    state.square = plaza(a, id, state.palette, wire.xy);
    if (id === 'meadow') rigMill(state.square.plants, state.palette.body);
    state.hasSites = true;
  }
  state.square.inlays.visible = !dressingOf(g);
  if (id === 'magma' && wire?.xy.length) {
    const detailed = renderQuality.level >= 2;
    if (detailed && !state.forge) {
      state.forge = forgeSettings(wire.xy).group(state.palette);
      a.group.add(state.forge);
    }
    if (state.forge) state.forge.visible = detailed;
  }
  const room = wire && g.biomeRules.room;
  if (room?.phase === 'sealed' && !state.door) {
    const batch = a.group.getObjectByName('Island terrain and vault');
    if (batch instanceof THREE.InstancedMesh) {
      const start = sealedStart(batch, room.x, room.z);
      if (start >= 0) {
        batch.count = start;
        batch.castShadow = batch.receiveShadow = true;
        state.door = vault(id).group(state.palette, room.x, room.z);
        a.group.add(state.door);
      }
    }
  }
  // IslandField rewrites the batch on phase changes. Keep every terrain
  // glyph before the chamber, including the site's interactive colour.
  if (id === 'magma' && room?.kind === 'vault' && room.phase !== 'sealed') {
    const detailed = renderQuality.level >= 2;
    if (!state.furnace && detailed) {
      const batch = a.group.getObjectByName('Island terrain and vault');
      if (batch instanceof THREE.InstancedMesh) {
        const start = sealedStart(batch, room.x, room.z);
        if (start >= 0) {
          const kit = furnaceVault();
          const floor = kit.floor.group(state.palette, room.x, room.z);
          const lid = kit.lid.group(state.palette, room.x, room.z - .47);
          lid.position.y = .85;
          a.group.add(floor, lid);
          state.furnace = { floor, lid, batch, start, count: batch.count };
        }
      }
    }
    if (state.furnace) {
      const { floor, lid, batch, count, start } = state.furnace;
      floor.visible = lid.visible = detailed;
      batch.count = detailed ? start : count;
      const angle = room.phase === 'claimed' ? -1.42 : 0;
      if (lid.rotation.x !== angle) lid.rotation.x = angle;
    }
  } else if (state.furnace) {
    state.furnace.lid.visible = state.furnace.floor.visible = false;
  }
  if (state.door) state.door.visible = room?.phase === 'sealed';
  // Plaza plants stretch up a touch on the music beat (src/render/beatPulse.ts, at most 6%).
  const groove = 1 + beatPulse.kick;
  for (const cluster of state.square.plants) {
    let k = 1;
    for (const h of g.heroes) {
      if (h.left || h.player.dead) continue;
      const dx = h.player.x - cluster.position.x,
        dz = h.player.z - cluster.position.z + 0.64;
      k = Math.min(k, Math.max(0.04, (dx * dx + dz * dz - 3) / 9));
    }
    cluster.scale.y = k * groove;
  }
}

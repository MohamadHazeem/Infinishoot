import * as THREE from 'three';
import { Model, Palette, PI } from './propsModel';
import { banner, sides } from './propsKits';
import { bakeContact } from '../render/geometry';
import { Rng } from '../core/rng';
import { createRetroMaterial } from '../render/retroMaterial';
import { mergeStatic } from '../render/mergeStatic';

/**
 * Boss arenas: when a boss lands, the ground around it is dressed for that
 * boss, then cleaned up after the fight. Purely cosmetic and built locally on
 * every machine from the boss id and where it was first seen, so co-op needs
 * no messages. Nothing here is solid: the dressing never blocks an escape.
 *   king   a royal arena: carpet ring with a gold border, short banner posts
 *   rex    cracked ground, scattered bones and a rib cage
 *   queen  honeycomb floor with honey puddles and wax lumps
 *   omega  a tech platform: concentric glowing rings, grid lines and pylons
 *   glitch a light-up dance floor ringed by speaker stacks (bosses3 lane)
 *   boxer  a toy boxing ring with posts, ropes and scattered blocks
 *   gale   a wooden landing deck with mooring posts and an anchor
 */
export const bossDressingTuning = {
  /** Radius of the dressed area (m). */
  radius: 11,
  /** Seconds to rise when the boss lands, and to sink after it dies. */
  rise: 1.2,
  sink: 1.6,
  /** Seconds without a boss before the dressing goes. */
  linger: 1.5,
};

export interface Dressing {
  id: string;
  /** Flat floor pieces: grow out from the centre. */
  floor: THREE.Group;
  /** Upright pieces: rise out of the ground. */
  props: THREE.Group;
  /** Optional pieces that turn slowly (Omega's rings). */
  spin: THREE.Object3D | null;
}

type Blocked = (x: number, z: number, r: number) => boolean;

function flat(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, z: number, y: number, rot = 0): THREE.Mesh {
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = rot;
  return m;
}

function put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

/** Build the dressing for a boss (`id` is its enemy def id) centred on (cx, cz). Returns null for unknown bosses. */
export function buildDressing(id: string, cx: number, cz: number, blocked: Blocked, seed = 1): Dressing | null {
  const R = bossDressingTuning.radius;
  const rng = new Rng(((Math.round(cx * 10) * 73856093) ^ (Math.round(cz * 10) * 19349663) ^ seed) >>> 0);
  const floor = new THREE.Group();
  const props = new THREE.Group();
  let spin: THREE.Object3D | null = null;
  /** World spot (cx + x, cz + z) clear of walls? */
  const clear = (x: number, z: number, r: number) => !blocked(cx + x, cz + z, r);

  if (id === 'king') {
    const carpet = createRetroMaterial({ color: '#b13e53', unlit: 0.15 });
    const gold = createRetroMaterial({ color: '#ffcd75', unlit: 0.2 });
    const velvet = createRetroMaterial({ color: '#642046', unlit: 0.23 });
    const royal = new Palette('#ffc858');
    floor.add(flat(new THREE.RingGeometry(R - 2.18, R + 0.56, 80), velvet, 0, 0, 0.043));
    floor.add(flat(new THREE.RingGeometry(R - 1.6, R, 80), carpet, 0, 0, 0.045));
    floor.add(flat(new THREE.RingGeometry(R, R + 0.18, 80), gold, 0, 0, 0.046));
    floor.add(flat(new THREE.RingGeometry(R - 1.78, R - 1.6, 80), gold, 0, 0, 0.046));
    // Crown emblem in the middle: a gold ring with five points.
    floor.add(flat(new THREE.RingGeometry(1.6, 2.1, 24), gold, 0, 0, 0.047));
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      floor.add(flat(new THREE.CircleGeometry(0.55, 3), gold, Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0.047, -a));
    }
    // Embroidered double lozenges and a fine gilt chain just inside the runner.
    for (let i = 0; i < 60; i++) {
      const a = (i * PI) / 30,
        x = Math.cos(a),
        z = Math.sin(a);
      const rad = R - 0.8,
        big = i % 3 === 0;
      floor.add(
        flat(
          new THREE.PlaneGeometry(big ? 0.74 : 0.27, big ? 0.74 : 0.27),
          big ? gold : velvet,
          x * rad,
          z * rad,
          0.053,
          PI / 4 - a,
        ),
      );
      if (big) floor.add(flat(new THREE.PlaneGeometry(0.38, 0.38), velvet, x * rad, z * rad, 0.057, PI / 4 - a));
      floor.add(flat(new THREE.PlaneGeometry(0.094, 0.48), gold, x * (R - 1.98), z * (R - 1.98), 0.055, -a));
    }
    for (let k = 0; k < 12; k++) {
      const a = (k * PI) / 6;
      const x = Math.cos(a) * (R + 0.77),
        z = Math.sin(a) * (R + 0.77);
      if (!clear(x, z, 0.82)) continue;
      const m = new Model();
      m.shade(2.34, 1.83);
      m.part('box', '#49234a', 0, 0.18, 0, 1.12, 0.36, 1.08);
      m.part('taper', '#f9d695', 0, 0.69, 0, 0.41, 0.86, 0.41);
      m.part('box', '#ef893d', 0, 1.08, 0, 1, 0.2, 0.91);
      m.part('drum', '#612956', 0, 1.82, 0, 0.1, 1.66, 0.1);
      banner(m, 0, 2.62, 0.19, k % 2 ? '#9d133b' : '#722667');
      for (const i of sides) m.part('gem', '#ffbe43', i * 0.31, 2.74, 0, 0.17, 0.25, 0.17, -i * 0.41);
      m.part('gem', '#ffe067', 0, 2.84, 0, 0.24, 0.34, 0.24, 0, 0, 0, 'light');
      props.add(m.group(royal, x, z, 1, -0.32 * Math.cos(a)));
    }
  } else if (id === 'rex') {
    const crack = createRetroMaterial({ color: '#333c57' });
    const crackHot = createRetroMaterial({ color: '#ef7d57', unlit: 0.8 });
    const bone = createRetroMaterial({ color: '#f4ead8' });
    // Cracks radiating out from the landing spot, glowing a little at the core.
    for (let k = 0; k < 9; k++) {
      let a = (k / 9) * Math.PI * 2 + rng.range(-0.2, 0.2);
      let x = 0;
      let z = 0;
      for (let s = 0; s < 5; s++) {
        const len = rng.range(1.4, 2.6);
        const nx = x + Math.cos(a) * len;
        const nz = z + Math.sin(a) * len;
        const w = 0.32 - s * 0.05;
        const g = new THREE.PlaneGeometry(w, len);
        floor.add(flat(g, s < 2 ? crackHot : crack, (x + nx) / 2, (z + nz) / 2, 0.045 + s * 0.0005, -a + Math.PI / 2));
        x = nx;
        z = nz;
        a += rng.range(-0.5, 0.5);
      }
    }
    // Bones: a shaft with knobbly ends, scattered.
    for (let k = 0; k < 14; k++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(3, R + 1);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (!clear(x, z, 0.6)) continue;
      const L = rng.range(0.8, 1.5);
      const b = new THREE.Group();
      b.position.set(x, 0.13, z);
      b.rotation.y = rng.range(0, Math.PI);
      b.add(put(new THREE.CylinderGeometry(0.09, 0.09, L, 6), bone, 0, 0, 0, 0, 0, Math.PI / 2));
      for (const sgn of [-1, 1]) b.add(put(new THREE.SphereGeometry(0.16, 6, 4), bone, (sgn * L) / 2, 0, 0));
      props.add(b);
    }
    // A big rib cage half buried at the edge.
    for (let tries = 0; tries < 6; tries++) {
      const a = rng.range(0, Math.PI * 2);
      const x = Math.cos(a) * (R - 1);
      const z = Math.sin(a) * (R - 1);
      if (!clear(x, z, 2.2)) continue;
      for (let k = 0; k < 4; k++) {
        const rib = new THREE.TorusGeometry(1.2 - k * 0.12, 0.1, 4, 10, Math.PI);
        props.add(put(rib, bone, x + Math.cos(a + Math.PI / 2) * (k - 1.5) * 0.55, 0, z + Math.sin(a + Math.PI / 2) * (k - 1.5) * 0.55, 0, -a + Math.PI / 2, 0));
      }
      props.add(put(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 6), bone, x, 0.1, z, Math.PI / 2, -a));
      break;
    }
  } else if (id === 'queen') {
    const wax = createRetroMaterial({ color: '#ffcd75', unlit: 0.1 });
    const waxDark = createRetroMaterial({ color: '#e0a040', unlit: 0.1 });
    const honey = createRetroMaterial({ color: '#ffb627', unlit: 0.45, uvScroll: [0, 0] });
    // Honeycomb: hexagon rings on a hex grid, thinning out toward the edge.
    const s = 1.25;
    for (let q = -9; q <= 9; q++)
      for (let r = -9; r <= 9; r++) {
        const x = s * 1.5 * q;
        const z = s * Math.sqrt(3) * (r + q / 2);
        const d = Math.hypot(x, z);
        if (d > R || rng.next() < (d / R) * 0.55) continue;
        floor.add(flat(new THREE.RingGeometry(s * 0.72, s * 0.98, 6), (q + r) % 3 ? wax : waxDark, x, z, 0.045, Math.PI / 6));
        if (rng.chance(0.18)) floor.add(flat(new THREE.CircleGeometry(s * 0.7, 6), honey, x, z, 0.044, Math.PI / 6));
      }
    // Wax lumps round the edge.
    for (let k = 0; k < 8; k++) {
      const a = rng.range(0, Math.PI * 2);
      const x = Math.cos(a) * rng.range(R - 2, R + 1.5);
      const z = Math.sin(a) * rng.range(R - 2, R + 1.5);
      if (!clear(x, z, 0.9)) continue;
      const lump = new THREE.SphereGeometry(rng.range(0.5, 0.9), 6, 4, 0, Math.PI * 2, 0, Math.PI / 2);
      lump.scale(1, 0.8, 1);
      props.add(put(lump, rng.chance(0.5) ? wax : waxDark, x, 0, z));
    }
  } else if (id === 'omega') {
    const plate = createRetroMaterial({ color: '#333c57' });
    const line = createRetroMaterial({ color: '#41a6f6', unlit: 0.85 });
    const glow = createRetroMaterial({ color: '#73eff7', unlit: 1 });
    const steel = createRetroMaterial({ color: '#566c86' });
    floor.add(flat(new THREE.CircleGeometry(R - 0.5, 8), plate, 0, 0, 0.042, Math.PI / 8));
    floor.add(flat(new THREE.RingGeometry(R - 0.5, R, 8), line, 0, 0, 0.044, Math.PI / 8));
    // Grid lines across the octagon.
    for (let k = -3; k <= 3; k++) {
      const L = 2 * Math.sqrt(Math.max(0, (R - 1) ** 2 - (k * 3) ** 2));
      floor.add(flat(new THREE.PlaneGeometry(0.08, L), line, k * 3, 0, 0.043));
      floor.add(flat(new THREE.PlaneGeometry(L, 0.08), line, 0, k * 3, 0.043));
    }
    // Concentric rings that turn (own mesh, not merged).
    const rings = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const r = 2.5 + k * 2.6;
      const arc = new THREE.RingGeometry(r, r + 0.3, 32, 1, 0, Math.PI * (1.2 + k * 0.2));
      arc.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(arc, glow);
      m.position.y = 0.05 + k * 0.001;
      m.rotation.y = k * 2;
      rings.add(m);
    }
    spin = rings;
    // Four emitter pylons at the corners.
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const x = Math.cos(a) * (R + 0.8);
      const z = Math.sin(a) * (R + 0.8);
      if (!clear(x, z, 0.9)) continue;
      props.add(put(new THREE.CylinderGeometry(0.45, 0.7, 2.2, 6), steel, x, 1.1, z));
      props.add(put(new THREE.OctahedronGeometry(0.45, 0), glow, x, 2.7, z));
    }
  } else if (id === 'glitch') {
    // Glitch DJ: a light-up dance floor and speaker stacks round the edge.
    const tiles = [createRetroMaterial({ color: '#ff3df0', unlit: 0.7 }), createRetroMaterial({ color: '#73eff7', unlit: 0.7 }), createRetroMaterial({ color: '#a7f070', unlit: 0.6 }), createRetroMaterial({ color: '#333c57', unlit: 0.1 })];
    const box = createRetroMaterial({ color: '#29366f' });
    const cone = createRetroMaterial({ color: '#1a1c2c' });
    const rim = createRetroMaterial({ color: '#73eff7', unlit: 0.8 });
    const t = 2;
    for (let i = -5; i <= 5; i++)
      for (let j = -5; j <= 5; j++) {
        const x = i * t;
        const z = j * t;
        if (Math.hypot(x, z) > R - 0.5) continue;
        const k = (i + j) & 1 ? 3 : rng.int(0, 2);
        floor.add(flat(new THREE.PlaneGeometry(t * 0.92, t * 0.92), tiles[k], x, z, 0.045));
      }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      const x = Math.cos(a) * (R + 0.8);
      const z = Math.sin(a) * (R + 0.8);
      if (!clear(x, z, 1)) continue;
      props.add(put(new THREE.BoxGeometry(1.3, 2.2, 1.1), box, x, 1.1, z, 0, -a + Math.PI / 2));
      for (const y of [0.6, 1.6]) {
        props.add(put(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 10), cone, x - Math.cos(a) * 0.56, y, z - Math.sin(a) * 0.56, Math.PI / 2, 0, 0).rotateY(-a + Math.PI / 2));
        props.add(put(new THREE.TorusGeometry(0.38, 0.05, 4, 10), rim, x - Math.cos(a) * 0.57, y, z - Math.sin(a) * 0.57, 0, -a + Math.PI / 2, 0));
      }
    }
  } else if (id === 'boxer') {
    // Boxer Jack: a toy boxing ring, corner posts and ropes, scattered toy blocks.
    const canvas = createRetroMaterial({ color: '#f4f4f4', unlit: 0.1 });
    const apron = createRetroMaterial({ color: '#3b5dc9', unlit: 0.1 });
    const post = createRetroMaterial({ color: '#ff3d5a' });
    const rope = createRetroMaterial({ color: '#ffcd75', unlit: 0.3 });
    const blocks = ['#ff3d5a', '#41a6f6', '#ffcd75', '#38b764'].map((c) => createRetroMaterial({ color: c }));
    const S = R - 2;
    floor.add(flat(new THREE.PlaneGeometry(S * 2 + 1.2, S * 2 + 1.2), apron, 0, 0, 0.042));
    floor.add(flat(new THREE.PlaneGeometry(S * 2, S * 2), canvas, 0, 0, 0.044));
    floor.add(flat(new THREE.RingGeometry(2.2, 2.6, 24), apron, 0, 0, 0.046));
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      if (!clear(sx * S, sz * S, 0.4)) continue;
      props.add(put(new THREE.CylinderGeometry(0.18, 0.18, 1.6, 6), post, sx * S, 0.8, sz * S));
    }
    // Ropes along each side (low enough to read as a ring, never solid).
    for (let side = 0; side < 4; side++) {
      const horiz = side % 2 === 0;
      const off = (side < 2 ? -1 : 1) * S;
      for (const y of [0.7, 1.2]) props.add(put(new THREE.CylinderGeometry(0.04, 0.04, S * 2, 4), rope, horiz ? 0 : off, y, horiz ? off : 0, horiz ? 0 : Math.PI / 2, 0, horiz ? Math.PI / 2 : 0));
    }
    for (let k = 0; k < 7; k++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(R - 0.5, R + 2);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (!clear(x, z, 0.6)) continue;
      const sz = rng.range(0.5, 0.8);
      props.add(put(new THREE.BoxGeometry(sz, sz, sz), blocks[k % 4], x, sz / 2, z, 0, rng.range(0, 3), 0));
    }
  } else if (id === 'gale') {
    // Admiral Gale: a wooden landing deck with mooring posts and a big anchor.
    const plank = createRetroMaterial({ color: '#8f563b' });
    const plank2 = createRetroMaterial({ color: '#7a4a35' });
    const iron = createRetroMaterial({ color: '#566c86' });
    const brass = createRetroMaterial({ color: '#ffcd75', unlit: 0.2 });
    for (let k = -8; k <= 8; k++) {
      const z = k * 1.25;
      const L = 2 * Math.sqrt(Math.max(0, R * R - z * z)) - 1;
      if (L < 2) continue;
      floor.add(flat(new THREE.PlaneGeometry(L, 0.95), k & 1 ? plank : plank2, rng.range(-0.3, 0.3), z, 0.045));
    }
    floor.add(flat(new THREE.RingGeometry(3, 3.4, 16), brass, 0, 0, 0.047));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const x = Math.cos(a) * (R + 0.4);
      const z = Math.sin(a) * (R + 0.4);
      if (!clear(x, z, 0.5)) continue;
      props.add(put(new THREE.CylinderGeometry(0.28, 0.34, 1.1, 8), iron, x, 0.55, z));
      props.add(put(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 8), brass, x, 1.12, z));
    }
    // An anchor lying on the deck.
    const ax = R * 0.55;
    if (clear(ax, -2, 1)) {
      props.add(put(new THREE.BoxGeometry(0.3, 0.2, 3), iron, ax, 0.1, -2));
      props.add(put(new THREE.TorusGeometry(0.9, 0.14, 4, 12, Math.PI), iron, ax, 0.12, -3.3, -Math.PI / 2, 0, 0));
      props.add(put(new THREE.TorusGeometry(0.3, 0.08, 4, 8), brass, ax, 0.1, -0.35, -Math.PI / 2, 0, 0));
    }
  } else if (id === 'cake' || id === 'kraken' || id === 'titan') {
    const cake = id === 'cake',
      titan = id === 'titan';
    const trim = titan ? '#ffbc58' : cake ? '#fff4bf' : '#52e6d8';
    const enamel = titan ? '#536385' : cake ? '#f66192' : '#365694';
    const mat = createRetroMaterial({ color: trim, unlit: 0.4 });
    const palette = new Palette(trim);
    for (let k = 0; k < 16; k++) {
      const a = (k * PI) / 8;
      floor.add(flat(new THREE.RingGeometry(R - 0.42, R, 6, 1, 0, 0.31), mat, 0, 0, 0.049, a));
      const x = Math.sin(a) * R,
        z = Math.cos(a) * R;
      if (!clear(x, z, 0.74)) continue;
      const m = new Model();
      if (cake) {
        m.part('taper', enamel, 0, 0.46, 0, 0.68, 0.93, 0.68, PI);
        m.part('puff', trim, 0, 0.99, 0, 0.76, 0.52, 0.76);
        m.part('stone', '#ed3e45', 0, 1.58, 0, 0.24, 0.27, 0.24);
      } else if (titan) {
        m.part('box', enamel, 0, 0.82, 0, 1.17, 1.66, 1.17);
        m.part('box', trim, 0, 1.64, 0, 1.21, 0.25, 1.21);
        m.part('gem', trim, 0, 2.17, 0, 0.32, 0.54, 0.32, 0, 0, 0, 'light');
      } else {
        m.part('arc', enamel, 0, 0.36, 0, 0.83, 1.15, 1.9);
        for (let j = -1; j <= 1; j++)
          m.part('leaf', trim, j * 0.55, 1.49 - 0.29 * Math.abs(j), 0.26, 0.14, 0.13, 0.13, 0, 0, 0, 'light');
      }
      props.add(m.group(palette, x, z, 1, a));
    }
  } else return null;

  props.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    if (!o.geometry.getAttribute('ao')) {
      bakeContact(o.geometry);
      o.material.userData.v3 = { ao: true };
    }
  });
  if (spin)
    spin.traverse((o) => {
      o.receiveShadow = true;
    });
  mergeStatic(floor);
  mergeStatic(props);
  if (spin) floor.add(spin);
  for (const g of [floor, props]) g.traverse((o) => ((o as THREE.Mesh).frustumCulled = false));
  return { id, floor, props, spin };
}

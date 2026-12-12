/**
 * Models for the biome bosses (bosses3 lane), built like every enemy model
 * (merged, vertex-coloured, instanced): Glitch DJ behind its floating deck,
 * Boxer Jack's box, spring and clown head, Admiral Gale's little airship.
 * Authored around the def's radius so the mini-bosses scale. The moving extras
 * (Jack's punching gloves, the DJ's equalizer ring) are drawn by
 * src/game/bosses3Field.ts.
 */
import * as THREE from 'three';
import { bevelPlate } from './heroModelParts';
import type { EnemyDef } from '../data/enemies';

type Part = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => void;

const DARK = '#2b2f4a';
const INK = '#1a1c2c';
const WHITE = '#f4f4f4';
const PINK = '#ff507d';

export function buildBosses3Model(def: EnemyDef, add: Part): void {
  const r = def.radius;
  const B = def.bodyColor;
  const A = def.accentColor;
  const { put, plate, orb, band, rivet, gem, spike } = workshop(def, add);
  if (def.id === 'maestro') {
    // A fan of ostrich plumes, laced drum skin and brass epaulettes.
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.32;
      put(new THREE.SphereGeometry(1, 9, 7).scale(0.145, 0.435, 0.142).rotateZ(a),
        i % 2 ? A : SNOW, -Math.sin(a) * 0.57, 3.246 - 0.055 * Math.abs(i), -0.083);
    }
    for (const s of sides) {
      band(GILT, s * 0.82, 1.418, 0.146, 0.239, 0.046);
      orb(B, s * 0.827, 1.375, 0.146, 0.231, 0.223, 0.278);
      plate(INK, s * 0.254, 2.178, 0.579, 0.24, 0.056, 0.068, s * 0.263);
      rivet('#ffffff', s * 0.217 - 0.023, 2.051, 0.59, 0.034);
    }
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI / 7;
      put(new THREE.CylinderGeometry(0.03, 0.031, 0.959, 6).rotateZ(i % 2 ? 0.385 : -0.385).rotateY(a),
        SNOW, Math.sin(a) * 0.812, 0.932, Math.cos(a) * 0.812);
    }
    gem(A, 0, 2.708, 0.616, 0.249, 0.278, 0.12);
    // Clockwork parade conductor: a snare-drum body, tall shako, white gloves and raised baton.
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(r * 0.5, r * 0.33, r * 0.75), INK, side * r * 0.42, r * 0.19, r * 0.14);
      add(new THREE.SphereGeometry(r * 0.26, 8, 5), WHITE, side * r * 0.94, r * (side > 0 ? 1.65 : 1.1), r * 0.34);
    }
    add(new THREE.CylinderGeometry(r * 0.8, r * 0.72, r, 12), B, 0, r * 0.94, 0);
    for (const y of [0.46, 1.42]) add(new THREE.CylinderGeometry(r * 0.84, r * 0.84, r * 0.14, 12), A, 0, r * y, 0);
    for (const x of [-0.4, 0, 0.4]) add(new THREE.BoxGeometry(r * 0.09, r * 0.73, r * 0.12), A, r * x, r * 0.95, r * (0.78 - Math.abs(x) * 0.3));
    add(new THREE.SphereGeometry(r * 0.60, 12, 8), '#ffcd75', 0, r * 1.99, 0);
    for (const x of [-0.22, 0.22]) add(new THREE.BoxGeometry(r * 0.13, r * 0.21, r * 0.09), INK, r * x, r * 2, r * 0.54);
    add(new THREE.BoxGeometry(r * 0.27, r * 0.06, r * 0.07), INK, 0, r * 1.79, r * 0.53);
    add(new THREE.CylinderGeometry(r * 0.66, r * 0.54, r * 0.62, 10), '#b13e53', 0, r * 2.66, 0);
    add(new THREE.CylinderGeometry(r * 0.68, r * 0.68, r * 0.10, 10), A, 0, r * 2.39, r * 0.10);
    add(new THREE.OctahedronGeometry(r * 0.33).scale(0.65, 1.8, 0.7), WHITE, r * 0.2, r * 3.32, 0);
    add(new THREE.CylinderGeometry(r * 0.03, r * 0.065, r * 1.45, 5).rotateZ(-0.45), WHITE, r * 1.20, r * 2.31, r * 0.36);
    add(new THREE.OctahedronGeometry(r * 0.13), A, r * 1.52, r * 2.96, r * 0.36);
    return;
  }
  switch (def.model) {
    case 'dj': {
      // Vinyl platters, a stepped mixing console and bright VU meters.
      plate(INK, 0, 0.771, 0.449, 2.478, 0.178, 1.293, 0, 1.038);
      for (const s of sides) {
        band(MINT, s * 0.62, 1.165, 0.45, 0.344, 0.02);
        band(s > 0 ? PINK : A, s * 0.62, 1.166, 0.45, 0.41, 0.024);
        rivet(WHITE, s * 0.62, 1.204, 0.45, 0.047);
        for (let j = 0; j < 3; j++)
          plate(j === 2 ? PINK : A, s * 0.091, 1.114, 0.28 + j * 0.179, 0.109, 0.07, 0.108);
        put(new THREE.CylinderGeometry(0.361, 0.362, 0.204, 16).rotateZ(Math.PI / 2), INK, s * 0.529, 2.45, -0.3);
        put(new THREE.TorusGeometry(0.174, 0.037, 6, 16).rotateY(Math.PI / 2), A, s * 0.69, 2.45, -0.3);
        plate(INK, s * 0.782, 1.841, -0.727, 0.51, 1.222, 0.456, -s * 0.131);
        for (let k = 0; k < 2; k++) {
          const x = s * (0.742 + k * 0.069);
          band(k ? A : PINK, x, 1.612 + k * 0.458, -0.51, 0.187, 0.03, 0);
          rivet(DARK, x, 1.612 + k * 0.458, -0.482, 0.119);
        }
      }
      for (let i = -6; i <= 6; i++) {
        const h = 0.11 + (i * i % 5) * 0.06;
        plate(i % 2 ? MINT : PINK, i * 0.147, 0.815 + h / 2, 1.098, 0.103, h, 0.084);
      }
      // Floating deck: a slab with two turntables, a neon strip and hover jets.
      add(new THREE.BoxGeometry(r * 2.4, r * 0.32, r * 1.1), DARK, 0, r * 0.95, r * 0.45);
      add(new THREE.BoxGeometry(r * 2.42, r * 0.1, r * 0.08), A, 0, r * 0.95, r * 1.02);
      add(new THREE.BoxGeometry(r * 2.42, r * 0.06, r * 0.08), PINK, 0, r * 0.82, r * 1.02);
      for (const sx of [-1, 1]) {
        add(new THREE.CylinderGeometry(r * 0.42, r * 0.42, r * 0.06, 14), INK, sx * r * 0.62, r * 1.14, r * 0.45);
        add(new THREE.CylinderGeometry(r * 0.13, r * 0.13, r * 0.08, 8), sx < 0 ? PINK : A, sx * r * 0.62, r * 1.16, r * 0.45);
        add(new THREE.ConeGeometry(r * 0.22, r * 0.45, 6).rotateX(Math.PI), A, sx * r * 0.8, r * 0.6, r * 0.45);
        // Arms reaching to the decks.
        add(new THREE.BoxGeometry(r * 0.22, r * 0.22, r * 0.75).rotateX(0.5), B, sx * r * 0.62, r * 1.45, r * 0.1);
        add(new THREE.SphereGeometry(r * 0.16, 6, 5), WHITE, sx * r * 0.62, r * 1.27, r * 0.38);
      }
      // Robot DJ: torso, a speaker grille, square head with a glitching visor, big headphones.
      add(new THREE.BoxGeometry(r * 1.1, r * 0.9, r * 0.75), B, 0, r * 1.55, -r * 0.3);
      add(new THREE.CylinderGeometry(r * 0.24, r * 0.24, r * 0.06, 10).rotateX(Math.PI / 2), INK, 0, r * 1.55, r * 0.09);
      add(new THREE.CylinderGeometry(r * 0.1, r * 0.1, r * 0.08, 8).rotateX(Math.PI / 2), A, 0, r * 1.55, r * 0.1);
      add(bevelPlate(r, 0.804*r, 0.974*r, 0.8*r, 0.8*r), B, 0, r * 2.45, -r * 0.3);
      add(new THREE.BoxGeometry(r * 0.82, r * 0.34, r * 0.06), INK, 0, r * 2.5, r * 0.1);
      add(new THREE.BoxGeometry(r * 0.22, r * 0.12, r * 0.07), A, -r * 0.2, r * 2.53, r * 0.12);
      add(new THREE.BoxGeometry(r * 0.22, r * 0.12, r * 0.07), PINK, r * 0.2, r * 2.49, r * 0.12);
      add(new THREE.BoxGeometry(r * 0.5, r * 0.05, r * 0.07), A, 0, r * 2.2, r * 0.1);
      for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(r * 0.3, r * 0.3, r * 0.22, 12).rotateZ(Math.PI / 2), PINK, sx * r * 0.56, r * 2.45, -r * 0.3);
      add(new THREE.TorusGeometry(r * 0.56, r * 0.07, 4, 12, Math.PI), DARK, 0, r * 2.5, -r * 0.3);
      add(new THREE.CylinderGeometry(0.04, 0.04, r * 0.4, 4), DARK, r * 0.25, r * 3.0, -r * 0.3);
      add(new THREE.SphereGeometry(r * 0.09, 6, 4), A, r * 0.25, r * 3.22, -r * 0.3);
      break;
    }
    case 'jack': {
      // Harlequin enamel lozenges, a brass crank boss and a ruffed collar.
      for (const s of sides) {
        for (let i = 0; i < 4; i++) {
          gem(i % 2 ? '#a62854' : SNOW, s * 0.657, 0.311 + i * 0.36, 0.849, 0.144, 0.179, 0.074);
          rivet('#fff1bf', s * 0.849, 0.213 + i * 0.433, 0.916, 0.073);
        }
        orb('#cc2f60', s * 0.536, 2.921, -0.113, 0.29, 0.362, 0.323);
        plate(INK, s * 0.208, 3.158, 0.492, 0.25, 0.069, 0.117, s * 0.25);
        plate('#ac1c48', s * 0.24, 2.6, 0.486, 0.179, 0.082, 0.143, s * 0.441);
      }
      band(INK, 0, 0.857, 0.871, 0.446, 0.069, 0);
      band(GILT, 0, 0.857, 0.91, 0.421, 0.049, 0);
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        orb(i % 2 ? SNOW : '#fb3b5b', Math.cos(a) * 0.552, 2.34, Math.sin(a) * 0.552, 0.175, 0.143, 0.174);
      }
      band(SNOW, 0, 3.621, 0, 0.246, 0.055);
      // The box: a toy crate with gold trim and a star on the front, lid flung open behind.
      const s = r * 1.7;
      add(new THREE.BoxGeometry(s, s, s), B, 0, s / 2, 0);
      for (const y of [0.04, s - 0.04]) add(new THREE.BoxGeometry(s + 0.06, r * 0.12, s + 0.06), A, 0, y, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(r * 0.12, s, r * 0.12), A, (sx * s) / 2, s / 2, (sz * s) / 2);
      add(new THREE.OctahedronGeometry(r * 0.38, 0).scale(1, 1, 0.3), PINK, 0, s * 0.52, s / 2 + 0.02);
      add(new THREE.BoxGeometry(s, r * 0.1, s).rotateX(-1.1), B, 0, s + r * 0.6, -s / 2 - r * 0.32);
      // The crank on its right side.
      add(new THREE.CylinderGeometry(r * 0.08, r * 0.08, r * 0.4, 6).rotateZ(Math.PI / 2), WHITE, s / 2 + r * 0.2, s * 0.55, 0);
      add(new THREE.BoxGeometry(r * 0.08, r * 0.5, r * 0.08), WHITE, s / 2 + r * 0.4, s * 0.55 + r * 0.2, 0);
      add(new THREE.SphereGeometry(r * 0.1, 6, 4), '#ff3d5a', s / 2 + r * 0.4, s * 0.55 + r * 0.45, 0);
      // The spring.
      for (let k = 0; k < 4; k++) add(new THREE.TorusGeometry(r * 0.3, r * 0.06, 4, 10).rotateX(Math.PI / 2), '#94b0c2', 0, s + r * (0.12 + k * 0.17), 0);
      // Clown head: white face, red nose, painted eyes and grin, a frilled collar and a striped hat.
      const hy = s + r * 1.15;
      add(new THREE.CylinderGeometry(r * 0.62, r * 0.5, r * 0.18, 12), A, 0, hy - r * 0.55, 0);
      add(new THREE.SphereGeometry(r * 0.62, 12, 10), WHITE, 0, hy, 0);
      add(new THREE.SphereGeometry(r * 0.15, 8, 6), '#ff3d5a', 0, hy - r * 0.02, r * 0.62);
      for (const sx of [-1, 1]) {
        add(new THREE.BoxGeometry(r * 0.12, r * 0.22, r * 0.05), INK, sx * r * 0.22, hy + r * 0.18, r * 0.55);
        add(new THREE.SphereGeometry(r * 0.12, 6, 4), '#ff7eb6', sx * r * 0.38, hy - r * 0.12, r * 0.45);
      }
      add(new THREE.BoxGeometry(r * 0.5, r * 0.08, r * 0.05), '#b13e53', 0, hy - r * 0.3, r * 0.56);
      add(new THREE.ConeGeometry(r * 0.38, r * 0.75, 8), PINK, 0, hy + r * 0.85, 0);
      add(new THREE.CylinderGeometry(r * 0.3, r * 0.34, r * 0.1, 8), A, 0, hy + r * 0.6, 0);
      add(new THREE.SphereGeometry(r * 0.12, 6, 4), A, 0, hy + r * 1.25, 0);
      break;
    }
    case 'airship': {
      // Twin side nacelles, brass rails and a crest readable over the balloon.
      for (const s of sides) {
        plate('#5c2756', s * 0.5, 1.125, 0.116, 0.092, 0.18, 1.807);
        for (const z of [-0.45, 0.25])
          put(new THREE.CylinderGeometry(0.15, 0.14, 0.11, 10).rotateZ(Math.PI / 2), A, s * 0.814, 0.901, z);
        orb('#35519a', s * 0.74, 1.448, -0.479, 0.23, 0.247, 0.728);
        band(A, s * 0.74, 1.448, -0.132, 0.218, 0.042, 0);
        band(GILT, s * 0.74, 1.448, -1.101, 0.153, 0.041, 0);
        for (let j = 0; j < 3; j++) rivet(MINT, s * 0.541, 0.852, 0.591 - j * 0.534, 0.083);
        plate(A, s * 0.262, 2.49, -1.069, 0.092, 0.61, 0.479, -s * 0.412, 0.49, -0.361);
        rivet(INK, s * 0.099, 1.84, 0.979, 0.037);
      }
      band(A, 0, 2.104, 0.556, 0.239, 0.048, 0);
      gem(MINT, 0, 2.104, 0.638, 0.152, 0.246, 0.089);
      spike(GILT, 0, 2.578, -1.383, 0.152, 0.635, 0, -0.341);
      // Balloon with gold bands and tail fins (set back so the deck reads from above),
      // a wooden hull with cannons, the admiral at the bow.
      const by = r * 2.15;
      const bz = -r * 0.45;
      add(new THREE.SphereGeometry(r, 14, 10).scale(0.62, 0.5, 1.1), B, 0, by, bz);
      for (const z of [-0.5, 0, 0.5]) {
        const k = r * 0.63 * Math.sqrt(1 - (z / 1.1) ** 2);
        add(new THREE.CylinderGeometry(k, k, r * 0.1, 14).rotateX(Math.PI / 2).scale(1, 0.81, 1), A, 0, by, bz + z * r);
      }
      add(new THREE.BoxGeometry(0.06, r * 0.5, r * 0.45), A, 0, by + r * 0.35, bz - r * 1.05);
      add(new THREE.BoxGeometry(r * 0.8, 0.06, r * 0.45), A, 0, by, bz - r * 1.05);
      const hy = r * 0.85;
      add(bevelPlate(0.79*r, 1.52*r, 1.09*r, 1.87*r, 0.42*r), '#b86f50', 0, hy, r * 0.1);
      add(new THREE.BoxGeometry(r * 1.04, r * 0.08, r * 1.84), '#5d275d', 0, hy + r * 0.22, r * 0.1);
      add(new THREE.ConeGeometry(r * 0.5, r * 0.7, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(1, 0.6, 1), '#b86f50', 0, hy, r * 1.35);
      for (const sx of [-1, 1]) {
        for (const z of [-0.45, 0.25]) add(new THREE.CylinderGeometry(r * 0.12, r * 0.14, r * 0.45, 8).rotateZ(Math.PI / 2), DARK, sx * r * 0.62, hy + r * 0.05, z * r);
        for (const z of [-0.8, 0]) add(new THREE.CylinderGeometry(0.03, 0.03, by - hy - r * 0.3, 4), '#566c86', sx * r * 0.36, (by + hy) / 2, bz + z * r * 0.5 + r * 0.2);
      }
      // Propeller.
      add(new THREE.BoxGeometry(r * 0.9, r * 0.1, 0.05), WHITE, 0, hy, -r * 0.85);
      add(new THREE.BoxGeometry(r * 0.1, r * 0.9, 0.05), WHITE, 0, hy, -r * 0.85);
      // The admiral at the bow: navy coat with gold epaulettes, a face, a bicorne hat.
      const ay = hy + r * 0.2;
      const az = r * 0.75;
      add(new THREE.BoxGeometry(r * 0.46, r * 0.5, r * 0.34), '#29366f', 0, ay + r * 0.27, az);
      for (const sx of [-1, 1]) add(new THREE.BoxGeometry(r * 0.16, r * 0.07, r * 0.22), '#ffcd75', sx * r * 0.24, ay + r * 0.5, az);
      add(new THREE.SphereGeometry(r * 0.26, 8, 6), '#ffd7b0', 0, ay + r * 0.72, az);
      add(new THREE.BoxGeometry(r * 0.3, r * 0.08, r * 0.1), WHITE, 0, ay + r * 0.62, az + r * 0.22);
      add(new THREE.BoxGeometry(r * 0.7, r * 0.2, r * 0.2), INK, 0, ay + r * 0.98, az);
      add(new THREE.BoxGeometry(r * 0.72, r * 0.05, r * 0.22), '#ffcd75', 0, ay + r * 0.9, az);
      add(new THREE.SphereGeometry(r * 0.07, 6, 4), '#b13e53', 0, ay + r * 1.0, az + r * 0.11);
      break;
    }
  }
}

/**
 * Work in units of collision radius. All pieces, including enamel glints,
 * recesses and phase inlays, feed the existing one-draw part collector.
 */
function workshop(def: EnemyDef, add: Part) {
  const r = def.radius;
  const put = (g: THREE.BufferGeometry, c: string, x: number, y: number, z: number) =>
    add(g.scale(r, r, r), c, x * r, y * r, z * r);
  const orb = (c: string, x: number, y: number, z: number, w: number, h = w, d = w, pitch = 0) =>
    put(new THREE.SphereGeometry(1, 14, 9).scale(w, h, d).rotateX(pitch), c, x, y, z);
  const plate = (c: string, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0, taper = 0.89, sweep = 0) =>
    put(bevelPlate(w, d, w * taper, d * taper, h, sweep).rotateZ(tilt), c, x, y, z);
  const band = (c: string, x: number, y: number, z: number, radius: number, width: number, pitch = Math.PI / 2) =>
    put(new THREE.TorusGeometry(radius, width, 6, 24).rotateX(pitch), c, x, y, z);
  const gem = (c: string, x: number, y: number, z: number, w: number, h = w, d = w) =>
    put(new THREE.OctahedronGeometry(w).scale(1, h / w, d / w), c, x, y, z);
  const rivet = (c: string, x: number, y: number, z: number, radius: number) =>
    put(new THREE.SphereGeometry(radius, 7, 5), c, x, y, z);
  const spike = (c: string, x: number, y: number, z: number, w: number, h: number, roll: number, pitch = 0) =>
    put(new THREE.ConeGeometry(w, h, 7).rotateX(pitch).rotateZ(roll), c, x, y, z);
  const eye = (x: number, y: number, z: number, size: number, iris: string) => {
    orb(INK, x, y, z, size * 1.16, size * 1.15, size * 0.64, -0.31);
    orb('#ffffff', x, y + size * 0.09, z + size * 0.113, size, size, size * 0.712, -0.31);
    orb(iris, x, y + size * 0.351, z + size * 0.673, size * 0.634, size * 0.68, size * 0.34, -0.38);
    orb(INK, x, y + size * 0.392, z + size * 0.842, size * 0.386, size * 0.493, size * 0.2, -0.38);
    rivet('#ffffff', x - size * 0.221, y + size * 0.692, z + size * 0.93, size * 0.172);
    rivet('#a3fff2', x + size * 0.266, y + size * 0.16, z + size * 1.025, size * 0.078);
  };
  const crown = (y: number, z: number, size: number, velvet: string) => {
    // A real hollow rim with a pleated, inset velvet lining visible from overhead.
    const gold = '#ffb233', light = '#ffdf79';
    orb(velvet, 0, y + size * 0.101, z, size * 0.969, size * 0.454, size * 0.969);
    put(new THREE.CylinderGeometry(size, size * 0.9, size * 0.46, 24, 1, true), gold, 0, y + size * 0.23, z);
    for (const h of [0.01, 0.434]) band(light, 0, y + size * h, z, size * (h < 0.2 ? 0.915 : 0.976), size * 0.061);
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4;
      const x = Math.sin(a) * size, dz = Math.cos(a) * size;
      const tall = j % 2 === 0;
      const h = tall ? 0.875 : 0.578;
      put(bevelPlate(size * 0.831, size * 0.186, size * 0.07, size * 0.095, size * h, size * 0.238)
        .rotateY(a), tall ? '#ffc248' : gold, x * 0.915, y + size * (0.378 + h / 2), z + dz * 0.915);
      gem(tall ? '#ec345c' : '#39cce0', x * 1.065, y + size * 0.462, z + dz * 1.065, size * 0.155, size * 0.226, size * 0.155);
      rivet('#fff1b4', x * 1.151, y + size * (0.375 + h), z + dz * 1.151, size * 0.089);
      gem(light, x * 0.616, y + size * 0.414, z + dz * 0.616, size * 0.12, size * 0.148);
    }
    gem('#ffdc64', 0, y + size * 0.582, z, size * 0.282, size * 0.36);
  };
  return { put, orb, plate, band, gem, rivet, spike, eye, crown };
}

const MINT = '#73eff7';
const GILT = '#ffbc43';
const SNOW = '#eef3f8';
const sides = [-1, 1];

/** Base campaign, miniatures, rematches, Golden King and the secret mirror duel. */
export function buildRoyalBoss(def: EnemyDef, add: Part): boolean {
  const type = def.model;
  if (type !== 'king' && type !== 'queen' && type !== 'omega' && type !== 'rex' && def.id !== 'shadow_hero') return false;
  const B = def.bodyColor, A = def.accentColor === '#ff3df0' ? '#f34789' : def.accentColor;
  const { put, orb, plate, band, gem, rivet, spike, eye, crown } = workshop(def, add);
  switch (type) {
    case 'king': {
      // A drum major in an ermine mantle. Boots and hands extend beyond the bell
      // so the hop's airborne gap survives an elevated camera.
      const cape = def.id === 'golden_king' ? '#352263' : '#972055';
      orb(cape, 0, 0.947, -0.365, 1.068, 0.879, 0.96);
      put(new THREE.SphereGeometry(1, 28, 18).scale(1.029, 0.964, 1.012), B, 0, 1.117, 0);
      band('#f5923d', 0, 0.697, 0, 0.944, 0.109);
      band(A, 0, 0.768, 0, 0.982, 0.085);
      // Keep the existing socket, smile and HP fissures in front of the belt.
      eye(0, 1.368, 0.895, 0.426, '#4b50ae');
      for (const side of sides) {
        plate(INK, side * 0.209, 1.775, 1.028, 0.472, 0.107, 0.137, side * 0.32);
        orb('#eb3b63', side * 0.591, 1.156, 0.813, 0.154, 0.082, 0.073);
        plate(DARK, side * 0.493, 0.17, 0.128, 0.689, 0.332, 0.953, -side * 0.091);
        plate(cape, side * 0.495, 0.294, 0.276, 0.668, 0.258, 0.842);
        plate(A, side * 0.506, 0.227, 0.681, 0.49, 0.153, 0.128);
        orb(cape, side * 1.074, 1.072, -0.083, 0.335, 0.545, 0.476);
        band(A, side * 1.185, 1.099, 0.239, 0.288, 0.062, 0);
        orb(SNOW, side * 1.23, 1.106, 0.422, 0.294, 0.305, 0.295);
        orb('#ffdfad', side * 1.056, 1.211, 0.557, 0.133);
        plate(GILT, side * 1.26, 1.353, 0.489, 0.225, 0.105, 0.22);
        gem('#d93860', side * 1.26, 1.416, 0.489, 0.099);
      }
      for (let j = -7; j <= 7; j++) {
        const a = j * 0.284, x = Math.sin(a), z = -Math.cos(a);
        const y = 1.606 + z * 0.115;
        orb('#fff2cf', x * 0.912, y, z * 0.912, 0.19, 0.172, 0.19);
        if (j % 2) rivet('#56245b', x * 0.948, y + 0.145, z * 0.948, 0.059);
      }
      crown(1.903, -0.083, 0.716, cape);
      break;
    }
    case 'rex': {
      // Squat ceratopsian with an armoured fan, paired exhausts and an ivory beak.
      orb(B, 0, 0.915, -0.222, 0.96, 0.825, 1.19);
      plate(DARK, 0, 0.61, -0.1, 1.66, 0.43, 1.73);
      plate(B, 0, 1.219, 1.06, 1.468, 0.832, 1.147, 0, 0.843, -0.16);
      plate(SNOW, 0, 0.726, 1.267, 1.259, 0.253, 1.045);
      spike(SNOW, 0, 1.617, 1.781, 0.287, 1.471, 0, 0.919);
      spike(A, 0, 1.802, 1.388, 0.227, 0.79, 0, 0.573);
      for (let i = 0; i < 5; i++) {
        const y = 1.716 - 0.054 * i, z = 0.582 - i * 0.391;
        plate('#208998', 0, y - 0.244, z, 1.51 - i * 0.153, 0.398, 0.548, 0, 0.823, -0.18);
        spike(A, 0, y + 0.146, z, 0.208, 0.661 - i * 0.053, 0, -0.417);
      }
      spike(B, 0, 0.886, -1.672, 0.461, 1.686, 0, -1.494);
      for (const s of sides) {
        for (let k = 0; k < 3; k++) {
          const a = s * (0.261 + 0.475 * k);
          const x = Math.sin(a), y = Math.cos(a);
          plate(B, x * 0.859, 1.155 + y * 0.827, 0.674, 0.435, 0.741, 0.243, -a, 1.171, -0.262);
          spike(A, x * 1.257, 1.155 + y * 1.248, 0.438, 0.237, 0.499, -a, -0.31);
          rivet('#ffe590', x * 1.077, 1.155 + y * 0.991, 0.648, 0.09);
        }
        eye(s * 0.517, 1.435, 1.53, 0.194, '#ef6a31');
        plate(INK, s * 0.516, 1.617, 1.649, 0.444, 0.092, 0.163, s * 0.395);
        for (const k of [-1, 1]) {
          const z = k * 0.649 - 0.16;
          plate(DARK, s * 0.757, 0.256, z, 0.632, 0.508, 0.785);
          plate(B, s * 0.838, 0.655, z, 0.712, 0.558, 0.907, -s * 0.156);
          put(new THREE.CylinderGeometry(0.272, 0.278, 0.15, 12).rotateZ(Math.PI / 2), INK, s * 1.151, 0.682, z);
          gem(A, s * 1.243, 0.682, z, 0.159, 0.219, 0.219);
          for (let j = -1; j <= 1; j++) spike(SNOW, s * 0.742 + j * 0.172, 0.157, z + 0.434, 0.118, 0.371, 0, 1.872);
        }
      }
      break;
    }
    case 'queen': {
      // Four iridescent wings with a rib and teardrop marking on each lobe.
      orb(B, 0, 1.302, 0.325, 0.844, 0.853, 0.79);
      orb(B, 0, 1.197, -0.849, 0.841, 0.809, 1.167);
      for (const z of [-0.53, -1.045, -1.532]) {
        const radius = 0.868 * Math.sqrt(1 - ((z + 0.849) / 1.172) ** 2);
        put(new THREE.CylinderGeometry(radius * 1.037, radius, 0.183, 20, 1, true).rotateX(Math.PI / 2), DARK, 0, 1.197, z);
      }
      spike(INK, 0, 1.196, -2.176, 0.314, 0.866, 0, -Math.PI / 2);
      for (const s of sides) {
        for (const rear of [false, true]) {
          const w = rear ? 0.864 : 1.171, x = rear ? 1.142 : 1.447;
          const y = rear ? 1.594 : 1.937, z = rear ? -1.026 : -0.204;
          const wing = (scale: number) => new THREE.SphereGeometry(1, 16, 7)
            .scale(w * scale, 0.086, 0.448 * scale).rotateZ(s * (rear ? 0.16 : 0.328)).rotateY(s * (rear ? 0.503 : -0.237));
          put(wing(1), '#41a6dc', s * x, y, z);
          put(wing(0.906), '#c8fbf6', s * x, y + 0.036, z);
          gem(A, s * (x + 0.423), y + (rear ? 0.18 : 0.272), z + (rear ? -0.239 : 0.119), 0.247, 0.095, 0.144);
        }
        eye(s * 0.356, 1.5, 0.951, 0.295, '#762978');
        plate(INK, s * 0.39, 1.782, 1.02, 0.512, 0.073, 0.098, s * 0.24);
        for (let i = 0; i < 3; i++) {
          plate(DARK, s * (0.576 + i * 0.092), 0.71, 0.29 - i * 0.447, 0.151, 0.694, 0.151, s * 0.452);
          rivet(A, s * (0.719 + i * 0.092), 0.432, 0.29 - i * 0.447, 0.136);
        }
      }
      crown(2.036, 0.252, 0.447, '#772966');
      break;
    }
    case 'omega': {
      // Floating sovereign. A broken sun halo sits behind the crested helm.
      band(INK, 0, 1.859, -0.548, 1.027, 0.126, 0);
      band(A, 0, 1.859, -0.499, 1.044, 0.086, 0);
      for (let i = -4; i <= 4; i++) {
        const a = i * Math.PI / 8;
        gem(i % 2 ? MINT : '#ff6b54', Math.sin(a) * 1.133, 1.859 + Math.cos(a) * 1.133, -0.488, 0.12, 0.204);
      }
      plate(B, 0, 1.318, -0.043, 1.271, 1.067, 1.017, 0, 1.296);
      plate(INK, 0, 1.352, 0.498, 0.714, 0.684, 0.243);
      put(new THREE.CylinderGeometry(0.72, 0.235, 0.755, 12), DARK, 0, 0.559, 0);
      for (let i = 0; i < 3; i++) band(i === 1 ? MINT : A, 0, 0.25 + i * 0.164, 0, 0.273 + i * 0.093, 0.055);
      gem(MINT, 0, 0.302, 0, 0.194, 0.278);
      plate(DARK, 0, 2.086, -0.071, 0.707, 0.6, 0.781, 0, 1.189);
      plate(B, 0, 2.356, -0.066, 0.982, 0.342, 0.872);
      gem('#ff4770', 0, 2.422, 0.345, 0.177, 0.22, 0.078);
      for (const s of sides) {
        plate(A, s * 0.417, 2.468, 0.137, 0.162, 0.775, 0.26, -s * 0.761, 0.36, -0.15);
        plate(INK, s * 0.937, 1.668, 0, 0.896, 0.528, 1.05, -0.26 * s);
        plate(B, s * 0.995, 1.876, 0, 0.982, 0.418, 1.131, -0.26 * s);
        plate(A, s * 1.035, 2.035, 0, 1.012, 0.16, 1.157, -0.26 * s);
        spike(A, s * 1.274, 2.269, 0, 0.194, 0.787, -s * 0.469);
        gem(MINT, s * 0.986, 1.85, 0.557, 0.208, 0.209, 0.091);
        plate(DARK, s * 1.362, 1.431, 0.208, 0.374, 0.795, 0.415, s * 0.48);
        plate(B, s * 1.397, 0.98, 0.37, 0.772, 0.71, 0.788, 0, 0.93, -0.087);
        band(A, s * 1.394, 1.259, 0.289, 0.381, 0.057);
        for (let k = -1; k <= 1; k++)
          plate(INK, s * (1.402 + k * 0.187), 0.906, 0.75, 0.15, 0.426, 0.119);
      }
      break;
    }
    default: { // Shadow Hero, the dark counterpart to the scout
      orb(B, 0, 1.975, 0, 0.897, 0.902, 0.798);
      orb(INK, 0, 1.877, 0.412, 0.792, 0.505, 0.501);
      plate(B, 0, 0.98, 0, 0.788, 0.911, 0.681, 0, 1.39);
      band('#a941ac', 0, 1.32, 0, 0.544, 0.156);
      for (const s of sides) {
        plate(A, s * 0.276, 1.947, 0.873, 0.385, 0.104, 0.112, s * 0.333);
        plate(A, s * 0.722, 2.471, -0.164, 0.284, 1.094, 0.392, -s * 0.461, 0.12, -0.456);
        plate(DARK, s * 0.357, 0.387, 0, 0.482, 0.781, 0.589);
        orb(B, s * 0.783, 1.127, 0.182, 0.34, 0.351, 0.4);
        orb(INK, s * 0.889, 0.877, 0.492, 0.293);
        band(A, s * 0.889, 0.877, 0.718, 0.215, 0.049, 0);
      }
      gem(A, 0, 2.432, 0.727, 0.211, 0.372, 0.125);
    }
  }
  return true;
}

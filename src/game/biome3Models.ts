import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bevelPlate } from './heroModelParts';
import { paint } from '../render/geometry';
import * as THREE from 'three';
import type { EnemyDef } from '../data/enemies';
import { modelDetail, type ModelPart } from '../render/biomeSkins';

export function biome3Model(d: EnemyDef, add: ModelPart): boolean {
  const r = d.radius,
    B = d.bodyColor,
    A = d.accentColor;
  if (!['cake', 'kraken', 'gummy', 'jellyfish'].includes(d.model)) return false;
  const eye = (x: number, y: number, z: number) => {
    add(new THREE.SphereGeometry(r * 0.211, 10, 6).scale(1, 1.14, 1), '#231d44', x * r, y * r, (z - 0.032) * r);
    add(new THREE.SphereGeometry(r * 0.194, 9, 6), '#ffffff', x * r, y * r, z * r);
    add(new THREE.SphereGeometry(r * 0.11, 7, 5), '#231d44', x * r, (y + 0.056) * r, (z + 0.137) * r);
    add(new THREE.OctahedronGeometry(r * 0.046), '#ffffff', (x - 0.032) * r, (y + 0.118) * r, (z + 0.225) * r);
  };
  if (d.model === 'cake') {
    // Negative thresholds hide tiers as HP crosses phase gates; base always stays.
    for (let k = 0; k < 3; k++) {
      const rad = r * (1.1 - k * 0.27),
        y = r * (0.4 + k * 0.65);
      const threshold = k > 0 ? -(d.miniboss ? 0.5 : k === 2 ? 0.66 : 0.33) : 0;
      const part = (g: THREE.BufferGeometry, c: string, x: number, h: number, z: number) =>
        add(modelDetail(g, threshold), c, x, h, z);
      // Different fillings, berry pearls and wafer fingers belong to their
      // tier. Everything above a broken cake layer disappears together.
      for (let j = 0; j < 12; j++) {
        const a = j * Math.PI / 6;
        const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
        part(new THREE.SphereGeometry(0.127*r, 8, 5).scale(0.94, 1.29, 0.94), j % 2 ? '#e73553' : '#753365',
          x * 0.891, y + r * 0.437, z * 0.891);
        if (j % 2) part(new THREE.OctahedronGeometry(0.108*r).scale(1.5, 0.42, 0.69).rotateY(-a),
          '#96d04c', x * 0.902, y + r * 0.589, z * 0.902);
        part(new THREE.SphereGeometry(0.147*r, 7, 5).scale(1, j % 2 ? 1.89 : 1.064, 1),
          '#fff0d3', x, y + r * 0.222, z);
      }
      for (const dy of [-0.203, -0.127]) part(new THREE.CylinderGeometry(rad * 1.015, rad * 1.015, r * 0.076, 24, 1, true),
        dy < -0.2 ? '#97354c' : '#ffe7b3', 0, y + r * dy, 0);
      part(new THREE.CylinderGeometry(rad, rad, r * 0.64, 24), k === 1 ? A : B, 0, y, 0);
      part(new THREE.CylinderGeometry(rad * 1.04, rad, r * 0.14, 24), '#fff1df', 0, y + r * 0.3, 0);
      for (const side of [-1, 1]) {
        const x = rad * 0.493 * side;
        part(new THREE.CylinderGeometry(0.076*r, 0.076*r, 0.734*r, 8).rotateZ(-side * 0.253), '#9c4e39',
          x, y + r * 0.678, -rad * 0.69);
        for (let p = 0; p < 3; p++) part(new THREE.CylinderGeometry(0.081*r, 0.081*r, 0.094*r, 8).rotateZ(-side * 0.253),
          '#ffedc7', x + side * (p - 1) * 0.051*r, y + (0.717 + (p-1)*0.211)*r, -rad * 0.69);
      }
      part(
        new THREE.CylinderGeometry(r * 0.08, r * 0.08, r * 0.42, 8),
        '#73eff7',
        0,
        y + r * 0.56,
        0,
      );
      part(new THREE.OctahedronGeometry(r * 0.13), '#ffcd75', 0, y + r * 0.86, 0);
    }
    for (const s of [-1, 1]) {
      eye(s * 0.352, 0.408, 1.16);
      add(bevelPlate(r * 0.386, r * 0.125, r * 0.356, r * 0.105, r * 0.083).rotateZ(s * 0.332),
        '#502447', s * r * 0.348, r * 0.604, r * 1.29);
    }
    add(new THREE.BoxGeometry(r * 0.35, r * 0.12, r * 0.1), '#5d275d', 0, r * 0.22, r * 1.1);
  } else if (d.model === 'gummy') {
    add(new THREE.SphereGeometry(r, 9, 7).scale(0.8, 1.05, 0.65), B, 0, r, 0);
    add(new THREE.SphereGeometry(r * 0.68, 8, 6), B, 0, r * 2, 0);
    for (const side of [-1, 1]) {
      add(new THREE.SphereGeometry(r * 0.3, 6, 5), B, side * r * 0.5, r * 2.5, 0);
      add(new THREE.SphereGeometry(r * 0.34, 6, 5), B, side * r * 0.75, r * 1.15, r * 0.1);
      add(new THREE.SphereGeometry(r * 0.35, 6, 5), B, side * r * 0.43, r * 0.3, r * 0.2);
      eye(side * 0.24, 2.12, 0.55);
    }
    add(new THREE.SphereGeometry(r * 0.18, 6, 5), A, 0, r * 1.88, r * 0.67);
  } else {
    const king = d.model === 'kraken';
    if (king) {
      // A scalloped mantle, swept curling arms with sucker rows, and
      // double tentacle locks framing the face.
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI / 4;
        const path = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.527, 0.793, 0),
          new THREE.Vector3(0.953, 0.361, 0.165),
          new THREE.Vector3(1.347, 0.193, 0.117),
          new THREE.Vector3(1.583, 0.366, -0.138),
          new THREE.Vector3(1.521, j % 2 ? 0.993 : 0.682, -0.269),
        ]);
        const tube = new THREE.TubeGeometry(path, 13, 0.219, 7);
        const pos = tube.getAttribute('position');
        const p = new THREE.Vector3();
        for (let i = 0; i <= 13; i++) {
          path.getPointAt(i / 13, p);
          const k = 1.25 - 1.18 * (i / 13) ** 1.6;
          for (let v = i * 8; v < (i + 1) * 8; v++)
            pos.setXYZ(v, p.x + k * (pos.getX(v) - p.x), p.y + k * (pos.getY(v) - p.y), p.z + k * (pos.getZ(v) - p.z));
        }
        tube.computeVertexNormals();
        add(tube.rotateY(a).scale(r,r,r), j % 2 ? B : '#823170', 0, 0, 0);
        for (let k = 1; k <= 4; k++) {
          path.getPointAt(0.22 + k * 0.137, p);
          p.z += 0.24 - 0.031 * k;
          p.applyAxisAngle(new THREE.Vector3(0, 1, 0), a).multiplyScalar(r);
          add(new THREE.SphereGeometry(r * (0.113 - 0.012 * k), 7, 4), A, p.x, p.y, p.z);
        }
        add(new THREE.OctahedronGeometry(r * 0.176).scale(0.855, 1.518, 0.855), '#ffbc43',
          Math.cos(a) * r * 0.818, r * 1.07, Math.sin(a) * r * 0.818);
      }
      for (const s of [-1, 1]) {
        add(bevelPlate(0.51*r, 0.171*r, 0.326*r, 0.103*r, 0.116*r).rotateZ(s * 0.362),
          '#302051', s * 0.348*r, 1.682*r, 0.904*r);
        add(new THREE.SphereGeometry(r * 0.354, 10, 6).scale(1.03, 0.275, 0.864).rotateZ(s * 0.256),
          B, s * r * 0.893, r * 1.753, -r * 0.046);
      }
      add(new THREE.TorusGeometry(r * 0.143, r * 0.065, 6, 14), '#ff9563', 0, 1.19*r, 0.933*r);
      add(new THREE.CircleGeometry(0.143*r, 14), '#40214c', 0, 1.19*r, 0.94*r);
    }
    add(new THREE.SphereGeometry(r * 0.88, king ? 22 : 10, king ? 13 : 7).scale(1, king ? 1.2 : 0.6, 1), B, 0, r * 1.35, 0);
    add(new THREE.TorusGeometry(r * 0.84, r * 0.1, 5, 12).rotateX(Math.PI / 2), A, 0, r * 1.05, 0);
    if (!king) for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4;
      add(new THREE.CylinderGeometry(r * 0.05, r * 0.09, r * 0.9, 5), j % 2 ? A : B,
        Math.cos(a) * r * 0.75, r * 0.45, Math.sin(a) * r * 0.75);
    }
    eye(-0.3, 1.45, 0.78);
    eye(0.3, 1.45, 0.78);
    if (king) {
      add(new THREE.TorusGeometry(0.534*r, 0.079*r, 6, 24).rotateX(Math.PI/2), '#f88d3e', 0, 2.503*r, 0);
      add(new THREE.OctahedronGeometry(0.332*r).scale(1,1.5,1), A, 0, 2.658*r, 0);
      add(new THREE.CylinderGeometry(r * 0.55, r * 0.5, r * 0.2, 8), '#ffcd75', 0, r * 2.4, 0);
      for (let j = -1; j <= 1; j++)
        add(new THREE.ConeGeometry(r * 0.17, r * 0.55, 4), '#ffcd75', j * r * 0.36, r * 2.7, 0);
    }
  }
  return true;
}

/** A hooked, tapered tentacle with pale suckers, merged once for the hazard pool. */
export function biome3TentacleGeometry(): THREE.BufferGeometry {
  const body = new THREE.ConeGeometry(0.65, 4, 8, 6).translate(0, 2, 0);
  const pos = body.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) + pos.getY(i) ** 2 * 0.09);
  body.computeVertexNormals();
  const parts = [paint(body.toNonIndexed(), '#b13e83')];
  body.dispose();
  for (let i = 0; i < 5; i++) {
    const y = 0.45 + i * 0.6;
    const sucker = new THREE.SphereGeometry(0.12 - i * 0.012, 6, 4)
      .scale(1, 1, 0.4)
      .translate(y * y * 0.09, y, 0.65 * (1 - y / 4));
    parts.push(paint(sucker.toNonIndexed(), '#73eff7'));
    sucker.dispose();
  }
  const geo = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geo;
}

import * as THREE from 'three';
import { Model, PI } from '../world/propsModel';
import { commit } from '../render/instancing';
import { createRetroMaterial } from '../render/retroMaterial';

const MAX = 24;
export const CHEST_OPEN_RANGE = 1.4;

export interface WorldChest {
  x: number;
  z: number;
  /** Seconds since it was opened (-1 = still closed). */
  openT: number;
  facing: number;
}

/** Domed casket, reinforced ribs and a jewel clasp. Lid vertices pivot at the back lip. */
export function chestParts() {
  const wood = new Model(),
    lid = new Model(),
    fittings = new Model(),
    clasp = new Model();
  const trim = '#ffc637',
    dark = '#592638',
    edge = '#fff397';
  wood.part('box', dark, 0, 0.25, 0, 1.04, 0.5, 0.68);
  wood.part('box', '#341832', 0, 0.488, 0, 0.94, 0.035, 0.59);
  for (const s of [-1, 1]) {
    for (const y of [0.2, 0.36]) wood.part('bar', '#c55133', 0, y, 0.339 * s, 0.97, 0.133, 0.032);
    fittings.part('box', trim, 0, s > 0 ? 0.48 : 0.08, 0, 1.12, 0.097, 0.75);
    fittings.part('bar', trim, s * 0.36, 0.26, 0, 0.133, 0.52, 0.76);
    fittings.part('gem', edge, s * 0.36, 0.26, 0.39, 0.052, 0.061, 0.036);
    // Gold bands over a five-plank curved lid.
    for (let j = -2; j <= 2; j++) {
      const a = (j * PI) / 5;
      clasp.part(
        'bar',
        trim,
        s * 0.36,
        0.356 * Math.cos(a),
        0.34 + 0.356 * Math.sin(a),
        0.131,
        0.069,
        0.245,
        0,
        a,
      );
    }
  }
  for (let j = -2; j <= 2; j++) {
    const a = (j * PI) / 5;
    lid.part(
      'bar',
      j % 2 ? '#cd4927' : '#e96a36',
      0,
      0.169 * Math.cos(a),
      0.34 + 0.169 * Math.sin(a),
      1.05,
      0.334,
      0.211,
      0,
      a,
    );
  }
  clasp.part('box', trim, 0, 0.036, 0.706, 0.316, 0.321, 0.095, PI / 4);
  clasp.part('gem', '#42ecda', 0, 0.044, 0.785, 0.127, 0.141, 0.089);
  clasp.part('gem', edge, 0, 0.354, 0.34, 0.176, 0.08, 0.155);
  const woodMat = createRetroMaterial({ vertexColors: true, unlit: 0.17 });
  woodMat.userData.v3 = { ao: true, roughness: 0.72 };
  const trimMat = createRetroMaterial({ vertexColors: true, unlit: 0.38 });
  trimMat.userData.v3 = { ao: true, metal: 0.72, roughness: 0.23, emissive: '#e79321', emissiveIntensity: 0.13 };
  return {
    baseWood: wood.geometry(),
    lidWood: lid.geometry(),
    baseTrim: fittings.geometry(),
    lidTrim: clasp.geometry(),
    woodMat,
    trimMat,
  };
}

/**
 * Treasure chests placed around each stage. Walk into one to pop it open:
 * it gives an item on the spot (no menu), then stays open as a marker.
 */
export class Chests {
  list: WorldChest[] = [];
  // Planks and gilded trim, as separate instanced meshes sharing matrices.
  private baseWood: THREE.InstancedMesh;
  private baseTrim: THREE.InstancedMesh;
  private lidWood: THREE.InstancedMesh;
  private lidTrim: THREE.InstancedMesh;
  private m4 = new THREE.Matrix4();
  private hinge = new THREE.Matrix4();
  private lidM = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);
  private up = new THREE.Vector3(0, 1, 0);

  constructor(scene: THREE.Scene) {
    const g = chestParts();
    this.baseWood = new THREE.InstancedMesh(g.baseWood, g.woodMat, MAX);
    this.baseTrim = new THREE.InstancedMesh(g.baseTrim, g.trimMat, MAX);
    this.lidWood = new THREE.InstancedMesh(g.lidWood, g.woodMat, MAX);
    this.lidTrim = new THREE.InstancedMesh(g.lidTrim, g.trimMat, MAX);
    for (const m of [this.baseWood, this.baseTrim, this.lidWood, this.lidTrim]) {
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
  }

  /** Stages start with no chests; they appear over time (Game spawns them, clients mirror). */
  clear(): void {
    this.list = [];
  }

  add(x: number, z: number, facing: number): void {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push({ x, z, openT: -1, facing });
  }

  /** Index of the closest closed chest within range of (x, z), or -1. */
  touching(x: number, z: number, r = CHEST_OPEN_RANGE): number {
    let best = -1;
    let bd = r * r;
    this.list.forEach((c, i) => {
      if (c.openT >= 0) return;
      const d = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }

  open(i: number): WorldChest | null {
    const c = this.list[i];
    if (!c || c.openT >= 0) return null;
    c.openT = 0;
    return c;
  }

  get closedCount(): number {
    return this.list.filter((c) => c.openT < 0).length;
  }

  render(dt: number, time: number): void {
    let n = 0;
    for (const c of this.list) {
      if (c.openT >= 0) c.openT += dt;
      // Closed chests bob a little to catch the eye; the lid snaps open with a bounce.
      const bob = c.openT < 0 ? Math.abs(Math.sin(time * 3 + c.x)) * 0.06 : 0;
      const k = c.openT < 0 ? 0 : Math.min(1, c.openT / 0.18);
      const swing = k * 1.9 - (k >= 1 ? Math.sin(Math.min(1, (c.openT - 0.18) / 0.3) * Math.PI) * 0.25 : 0);
      this.q.setFromAxisAngle(this.up, c.facing);
      this.m4.compose(this.v.set(c.x, bob, c.z), this.q, this.s);
      this.baseWood.setMatrixAt(n, this.m4);
      this.baseTrim.setMatrixAt(n, this.m4);
      // Lid: hinge at the back top edge, rotate about X.
      this.hinge.makeRotationX(-swing).setPosition(0, 0.5, -0.34);
      this.lidM.multiplyMatrices(this.m4, this.hinge);
      this.lidWood.setMatrixAt(n, this.lidM);
      this.lidTrim.setMatrixAt(n, this.lidM);
      n++;
    }
    for (const m of [this.baseWood, this.baseTrim, this.lidWood, this.lidTrim]) {
      m.count = n;
      commit(m.instanceMatrix, n);
    }
  }
}

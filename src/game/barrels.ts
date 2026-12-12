import * as THREE from 'three';
import { Model, PI } from '../world/propsModel';
import { commit } from '../render/instancing';
import { createRetroMaterial } from '../render/retroMaterial';
import type { Arena } from '../world/fieldArena';

const MAX = 160;
export const BARREL_RADIUS = 0.5;

export const barrelTuning = {
  hp: 24, // about three Buster shots
  radius: 4.2,
  damage: 70, // grows with the stage
  chainDelay: 0.14, // seconds before a barrel caught in a blast goes off
};

export interface Barrel {
  x: number;
  z: number;
  box: Arena['barrels'][number]['box'];
  hp: number;
  alive: boolean;
  /** Counting down to an explosion (-1 = not lit). */
  fuse: number;
  flash: number;
  /** Hero index credited with the kill. */
  by: number;
}

/** Red explosive barrels: shoot one and it blows up, setting off its neighbours. */
export class Barrels {
  list: Barrel[] = [];
  /** Chain reaction: barrels that went off close together in time, and where the last one was. */
  chain = 0;
  chainT = 0;
  lastX = 0;
  lastZ = 0;
  private mesh: THREE.InstancedMesh;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();
  private white = new THREE.Color('#ffffff');

  constructor(scene: THREE.Scene) {
    const m = new Model();
    m.part('drum', '#f3373d', 0, 0.55, 0, 0.433, 1.06, 0.433);
    for (const side of [-1, 1]) {
      m.part('drum', '#4e2940', 0, 0.55 + side * 0.46, 0, 0.46, 0.13, 0.46);
      m.part('drum', '#ffb832', 0, 0.55 + side * 0.331, 0, 0.465, 0.134, 0.465);
      m.part('bar', '#73253c', 0, 0.55, 0.426 * side, 0.303, 0.303, 0.053, PI / 4);
      m.part('gem', '#ffdf60', 0, 0.55, 0.457 * side, 0.139, 0.179, 0.065);
    }
    m.part('drum', '#b22837', 0, 1.06, 0, 0.388, 0.085, 0.388);
    m.part('drum', '#332237', 0.14, 1.13, 0.08, 0.155, 0.11, 0.155);
    m.part('drum', '#ffcf44', 0.14, 1.2, 0.08, 0.08, 0.05, 0.08);
    const geo = m.geometry().translate(0, -0.55, 0);
    const material = createRetroMaterial({ vertexColors: true, instanceFlash: true, unlit: 0.16 });
    material.userData.v3 = { ao: true, roughness: 0.38, metal: 0.45 };
    this.mesh = new THREE.InstancedMesh(geo, material, MAX);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.geometry.setAttribute('instanceFlash', new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4));
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  load(arena: Arena): void {
    this.list = arena.barrels.slice(0, MAX).map((b) => ({ x: b.x, z: b.z, box: b.box, hp: barrelTuning.hp, alive: true, fuse: -1, flash: 0, by: 0 }));
  }

  /** First live barrel overlapping a circle, or -1. */
  hitTest(x: number, z: number, r: number): number {
    const rr = (r + BARREL_RADIUS) ** 2;
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i];
      if (b.alive && (b.x - x) ** 2 + (b.z - z) ** 2 < rr) return i;
    }
    return -1;
  }

  /** Damage a barrel; lights its fuse when it runs out of life. */
  hit(i: number, dmg: number, by: number): void {
    const b = this.list[i];
    if (!b || !b.alive) return;
    b.hp -= dmg;
    b.flash = 1;
    if (b.hp <= 0 && b.fuse < 0) {
      b.fuse = 0.05;
      b.by = by;
    }
  }

  /** Damage every live barrel whose centre passes `inside`. */
  hitWhere(dmg: number, by: number, inside: (x: number, z: number) => boolean): void {
    for (let i = 0; i < this.list.length; i++) if (this.list[i].alive && inside(this.list[i].x, this.list[i].z)) this.hit(i, dmg, by);
  }

  /** Light every barrel inside a blast. */
  igniteNear(x: number, z: number, r: number, by: number): void {
    for (const b of this.list) {
      if (!b.alive || b.fuse >= 0 || (b.x - x) ** 2 + (b.z - z) ** 2 > (r + BARREL_RADIUS) ** 2) continue;
      b.fuse = barrelTuning.chainDelay;
      b.by = by;
      b.flash = 1;
    }
  }

  /** Count fuses down; calls `explode` for each barrel that goes off. */
  update(dt: number, explode: (i: number, b: Barrel) => void): void {
    if ((this.chainT -= dt) <= 0) this.chain = 0;
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i];
      if (!b.alive) continue;
      b.flash = Math.max(0, b.flash - dt * 6);
      if (b.fuse < 0) continue;
      b.fuse -= dt;
      if (b.fuse <= 0) {
        b.alive = false;
        this.chain = this.chainT > 0 ? this.chain + 1 : 1;
        this.chainT = barrelTuning.chainDelay + 0.35;
        this.lastX = b.x;
        this.lastZ = b.z;
        explode(i, b);
      }
    }
  }

  /** Client: the host says barrel i blew up. */
  remove(i: number): Barrel | null {
    const b = this.list[i];
    if (!b || !b.alive) return null;
    b.alive = false;
    return b;
  }

  render(time: number): void {
    const flash = this.mesh.geometry.getAttribute('instanceFlash') as THREE.InstancedBufferAttribute;
    let n = 0;
    for (const b of this.list) {
      if (!b.alive) continue;
      // Lit barrels swell and wobble just before they pop.
      const lit = b.fuse >= 0;
      const sc = lit ? 1.12 + Math.sin(time * 60) * 0.06 : 1 + b.flash * 0.08;
      this.q.set(0, 0, 0, 1);
      this.m4.compose(this.v.set(b.x, 0.55, b.z), this.q, this.s.set(sc, sc * (lit ? 1.05 : 1), sc));
      this.mesh.setMatrixAt(n, this.m4);
      const f = lit ? 0.8 : b.flash;
      this.c.copy(this.white);
      flash.setXYZW(n, this.c.r, this.c.g, this.c.b, f);
      n++;
    }
    this.mesh.count = n;
    commit(this.mesh.instanceMatrix, n);
    commit(flash, n);
  }
}

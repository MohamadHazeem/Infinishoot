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

// ---------------------------------------------------------------- jackpot reveal (lane v3r6-fever)

/**
 * Chest tiers for the reveal: an item's rarity, or `evo` for an evolution (the
 * cinematics lane already gives evolutions their beam, so `evo` skips the pillar).
 */
export type RevealTier = 'common' | 'uncommon' | 'rare' | 'legendary' | 'evo';
export const REVEAL_TIERS: readonly RevealTier[] = ['common', 'uncommon', 'rare', 'legendary', 'evo'];

/**
 * The jackpot reveal (research idea #14): when a chest opens, a light pillar
 * in its rarity colour shoots up, a toy capsule pops out of it and splits, the
 * finds roll out and hop over to the hero who opened it, coins spray, and
 * legendary / evolution reveals add a turning sunburst (the rising chord and
 * fanfare are `evo:jackpot.<tier>`, src/audio/evoLayers.ts). It is drawn in the
 * world and never stops the fight, so there is nothing to wait for or skip.
 */
export const revealTuning = {
  /** Seconds per tier (common .. evo). */
  len: [1.4, 1.6, 1.8, 2.2, 2.0],
  /** Items rolling out per tier. */
  orbs: [1, 2, 3, 5, 0],
  coins: [3, 5, 7, 10, 6],
  /** Pillar width per tier (0 = none). */
  pillar: [0.45, 0.6, 0.8, 1.15, 0],
  /** When the capsule pops (s) and how high it rises (m). */
  popAt: 0.42,
  rise: 2.4,
};

const SLOTS = 3;
const ORBS = 5;
const COINS = 10;

interface RevealSlot {
  t: number;
  len: number;
  tier: number;
  x: number;
  z: number;
  /** Index of the hero who opened it (the finds hop to them; -1 = none). */
  hero: number;
  pillar: THREE.Mesh;
  pillarMat: THREE.MeshBasicMaterial;
  burst: THREE.Mesh;
  burstMat: THREE.MeshBasicMaterial;
  /** Orb and coin flight: position and velocity (presentation only). */
  ox: Float32Array;
  oy: Float32Array;
  oz: Float32Array;
  ovx: Float32Array;
  ovy: Float32Array;
  ovz: Float32Array;
  cx: Float32Array;
  cy: Float32Array;
  cz: Float32Array;
  cvx: Float32Array;
  cvy: Float32Array;
  cvz: Float32Array;
  color: THREE.Color;
  color2: THREE.Color;
  launched: boolean;
}

function sunburstGeometry(rays: number): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    const w = Math.PI / rays / 2.2;
    pos.push(0, 0, 0, Math.cos(a - w), Math.sin(a - w), 0, Math.cos(a + w), Math.sin(a + w), 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

function glow(color: string, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
}

export class ChestReveals {
  private slots: RevealSlot[] = [];
  private capTop: THREE.InstancedMesh;
  private capBottom: THREE.InstancedMesh;
  private orbs: THREE.InstancedMesh;
  private coins: THREE.InstancedMesh;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();
  private next = 0;
  private time = 0;

  constructor(scene: THREE.Scene) {
    const top = new THREE.SphereGeometry(0.42, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const bottom = new THREE.SphereGeometry(0.42, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    this.capTop = new THREE.InstancedMesh(top, createRetroMaterial({ color: '#ffffff' }), SLOTS);
    this.capBottom = new THREE.InstancedMesh(bottom, createRetroMaterial({ color: '#f4f4f4' }), SLOTS);
    this.capTop.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SLOTS * 3), 3);
    this.orbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 0), createRetroMaterial({ color: '#ffffff', unlit: 0.5 }), SLOTS * ORBS);
    this.orbs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SLOTS * ORBS * 3), 3);
    this.coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 8), createRetroMaterial({ color: '#ffc637', unlit: 0.35 }), SLOTS * COINS);
    for (const m of [this.capTop, this.capBottom, this.orbs, this.coins]) {
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
    const pillarGeo = new THREE.CylinderGeometry(1, 1.15, 30, 14, 1, true);
    pillarGeo.translate(0, 15, 0);
    const burstGeo = sunburstGeometry(14);
    for (let i = 0; i < SLOTS; i++) {
      const pillarMat = glow('#ffffff', 0);
      // A tinted glass column, not additive light: additive went white on sand and snow and the rarity hue was lost.
      pillarMat.blending = THREE.NormalBlending;
      const burstMat = glow('#ffd23f', 0);
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      const burst = new THREE.Mesh(burstGeo, burstMat);
      for (const m of [pillar, burst]) {
        m.visible = false;
        m.frustumCulled = false;
        m.renderOrder = 6;
        scene.add(m);
      }
      const f = () => new Float32Array(ORBS);
      const k = () => new Float32Array(COINS);
      this.slots.push({ t: 99, len: 0, tier: 0, x: 0, z: 0, hero: -1, pillar, pillarMat, burst, burstMat, ox: f(), oy: f(), oz: f(), ovx: f(), ovy: f(), ovz: f(), cx: k(), cy: k(), cz: k(), cvx: k(), cvy: k(), cvz: k(), color: new THREE.Color(), color2: new THREE.Color(), launched: false });
    }
  }

  /** Start a reveal at (x, z) (every machine; the oldest running one gives up its slot). */
  start(x: number, z: number, tier: RevealTier, color: string, color2: string, hero: number): void {
    const s = this.slots[this.next];
    this.next = (this.next + 1) % SLOTS;
    const ti = Math.max(0, REVEAL_TIERS.indexOf(tier));
    s.t = 0;
    s.tier = ti;
    s.len = revealTuning.len[ti];
    s.x = x;
    s.z = z;
    s.hero = hero;
    s.color.set(color);
    s.color2.set(color2);
    s.launched = false;
    s.pillarMat.color.copy(s.color).lerp(this.c.set('#ffffff'), 0.1); // keep the rarity hue: additive light whitens on bright ground anyway
    s.burstMat.color.copy(s.color).lerp(this.c.set('#fff6d5'), 0.3);
  }

  get active(): boolean {
    return this.slots.some((s) => s.t < s.len);
  }

  /** `heroAt(i)`: where hero i stands now (the finds hop to them). */
  render(dt: number, camQ: THREE.Quaternion, heroAt: (i: number) => { x: number; z: number } | null): void {
    this.time += dt;
    const T = revealTuning;
    let nc = 0;
    let no = 0;
    let nk = 0;
    const capCol = this.capTop.instanceColor!;
    const orbCol = this.orbs.instanceColor!;
    for (const s of this.slots) {
      if (s.t >= s.len) {
        s.pillar.visible = s.burst.visible = false;
        continue;
      }
      s.t += dt;
      const t = s.t;
      const k = t / s.len;
      const tier = s.tier;
      // Pillar: shoots up, holds, fades over the last 40%.
      const pw = T.pillar[tier];
      s.pillar.visible = pw > 0;
      if (pw > 0) {
        const grow = Math.min(1, t / 0.12);
        const fade = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
        const flare = t > T.popAt ? Math.max(0, 1 - (t - T.popAt) * 5) : 0;
        s.pillar.position.set(s.x, 0, s.z);
        s.pillar.scale.set(pw * (1 + flare * 0.5), grow, pw * (1 + flare * 0.5));
        s.pillarMat.opacity = (0.22 + 0.06 * tier) * fade + flare * 0.2;
      }
      // Capsule: rises out of the chest spinning, then splits at popAt.
      const cy = 0.7 + T.rise * Math.min(1, t / T.popAt) ** 0.6;
      if (t < T.popAt + 0.45) {
        const pre = t < T.popAt;
        const wob = pre ? 1 + Math.sin(t * 40) * 0.06 * (t / T.popAt) : 1;
        const after = pre ? 0 : t - T.popAt;
        const shrink = pre ? Math.min(1, t / 0.1) : Math.max(0, 1 - after / 0.45);
        this.e.set(after * 6, t * 9, after * 4);
        this.q.setFromEuler(this.e);
        this.m4.compose(this.v.set(s.x, cy + after * 3.5 - after * after * 4, s.z), this.q, this.s.set(wob * shrink, shrink / wob, wob * shrink));
        this.capTop.setMatrixAt(nc, this.m4);
        capCol.setXYZ(nc, s.color.r, s.color.g, s.color.b);
        this.e.set(-after * 5, t * 9, 0);
        this.q.setFromEuler(this.e);
        this.m4.compose(this.v.set(s.x, cy - after * 2.5, s.z), this.q, this.s.set(wob * shrink, shrink / wob, wob * shrink));
        this.capBottom.setMatrixAt(nc, this.m4);
        nc++;
      }
      // The pop: finds and coins launch from the capsule.
      if (!s.launched && t >= T.popAt) {
        s.launched = true;
        const n = T.orbs[tier];
        for (let i = 0; i < n; i++) {
          const a = (i / Math.max(1, n)) * Math.PI * 2 + Math.random() * 0.6;
          s.ox[i] = s.x;
          s.oy[i] = cy;
          s.oz[i] = s.z;
          s.ovx[i] = Math.cos(a) * (2 + Math.random());
          s.ovz[i] = Math.sin(a) * (2 + Math.random());
          s.ovy[i] = 5 + Math.random() * 2;
        }
        for (let i = 0; i < T.coins[tier]; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 2.5 + Math.random() * 3;
          s.cx[i] = s.x;
          s.cy[i] = cy;
          s.cz[i] = s.z;
          s.cvx[i] = Math.cos(a) * sp;
          s.cvz[i] = Math.sin(a) * sp;
          s.cvy[i] = 4 + Math.random() * 4;
        }
      }
      if (s.launched) {
        const after = t - T.popAt;
        const to = s.hero >= 0 ? heroAt(s.hero) : null;
        const homing = after > 0.75 && to;
        for (let i = 0; i < T.orbs[tier]; i++) {
          if (homing) {
            // Hop over to the hero who opened it and vanish into them.
            const kk = Math.min(1, dt * 7);
            s.ox[i] += (to.x - s.ox[i]) * kk;
            s.oz[i] += (to.z - s.oz[i]) * kk;
            s.oy[i] += (1.2 - s.oy[i]) * kk;
          } else {
            s.ovy[i] -= 18 * dt;
            s.ox[i] += s.ovx[i] * dt;
            s.oy[i] += s.ovy[i] * dt;
            s.oz[i] += s.ovz[i] * dt;
            if (s.oy[i] < 0.2) {
              s.oy[i] = 0.2;
              s.ovy[i] = Math.abs(s.ovy[i]) * 0.45;
              s.ovx[i] *= 0.7;
              s.ovz[i] *= 0.7;
            }
          }
          const near = homing ? Math.hypot(to.x - s.ox[i], to.z - s.oz[i]) : 9;
          const sz = Math.min(1, after * 6) * Math.min(1, near / 0.8) * (1 + 0.15 * Math.sin(this.time * 14 + i));
          if (sz <= 0.02) continue;
          this.e.set(this.time * 4 + i, this.time * 5, 0);
          this.q.setFromEuler(this.e);
          this.m4.compose(this.v.set(s.ox[i], s.oy[i], s.oz[i]), this.q, this.s.setScalar(sz * (tier >= 3 ? 1.3 : 1)));
          this.orbs.setMatrixAt(no, this.m4);
          this.c.copy(i % 2 ? s.color2 : s.color);
          orbCol.setXYZ(no, this.c.r, this.c.g, this.c.b);
          no++;
        }
        const coinFade = Math.max(0, Math.min(1, (s.len - t) / 0.4));
        for (let i = 0; i < T.coins[tier]; i++) {
          s.cvy[i] -= 20 * dt;
          s.cx[i] += s.cvx[i] * dt;
          s.cy[i] += s.cvy[i] * dt;
          s.cz[i] += s.cvz[i] * dt;
          if (s.cy[i] < 0.05) {
            s.cy[i] = 0.05;
            s.cvy[i] = Math.abs(s.cvy[i]) * 0.35;
            s.cvx[i] *= 0.6;
            s.cvz[i] *= 0.6;
          }
          this.e.set(this.time * 9 + i, 0, Math.PI / 2);
          this.q.setFromEuler(this.e);
          this.m4.compose(this.v.set(s.cx[i], s.cy[i], s.cz[i]), this.q, this.s.setScalar(coinFade));
          this.coins.setMatrixAt(nk, this.m4);
          nk++;
        }
      }
      // Sunburst (legendary and evolution): pops behind the capsule and turns.
      const big = tier >= 3;
      s.burst.visible = big && t > T.popAt - 0.05;
      if (s.burst.visible) {
        const after = t - T.popAt + 0.05;
        const sc = Math.min(1, after / 0.22) * (2.2 + Math.sin(this.time * 3) * 0.12) * (tier === 4 ? 1.25 : 1);
        this.e.set(0, 0, this.time * 0.8);
        s.burst.quaternion.copy(camQ).multiply(this.q.setFromEuler(this.e));
        s.burst.position.set(s.x, cy + 0.2, s.z);
        s.burst.scale.setScalar(sc);
        s.burstMat.opacity = 0.42 * Math.max(0, Math.min(1, (s.len - t) / 0.6));
      }
    }
    this.capTop.count = this.capBottom.count = nc;
    this.orbs.count = no;
    this.coins.count = nk;
    commit(this.capTop.instanceMatrix, nc);
    commit(capCol, nc);
    commit(this.capBottom.instanceMatrix, nc);
    commit(this.orbs.instanceMatrix, no);
    commit(orbCol, no);
    commit(this.coins.instanceMatrix, nk);
  }
}

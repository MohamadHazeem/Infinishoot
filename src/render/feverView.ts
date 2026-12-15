import * as THREE from 'three';
import { commit } from './instancing';
import { createRetroMaterial } from './retroMaterial';
import { renderQuality } from './quality';
import { feverTuning } from '../game/style';
import { starHeight, starLanded, type FeverStar } from '../game/fever';

/**
 * FEVER BREAK in the world (lane v3r6-fever): the fever stars (a chunky gold star
 * over a glow, with a ring on the ground where it will land), the biome's
 * confetti drifting across the field (petals, sand glitter, snow glitter,
 * embers, neon sparks...) and the gem vortex spiralling into the hero at the
 * start. Everything is drawn from synced state (stars) or locally (motes,
 * Math.random is fine here: presentation only), in four instanced draws.
 */
const MAX_STARS = 12;
const MAX_MOTES = 160;
const VORTEX = 48;

/** Confetti per biome: colours, whether it rises (embers, bubbles) and how big it is. */
const CONFETTI: Record<string, { colors: string[]; rise?: boolean; size: number }> = {
  meadow: { colors: ['#ff9ecb', '#fff1f6', '#ffd23f', '#ff7fbf'], size: 0.2 },
  dunes: { colors: ['#ffcd75', '#ffe9a8', '#ffb627', '#ffffff'], size: 0.13 },
  peaks: { colors: ['#ffffff', '#9fe8ff', '#c9b8ff', '#e8fbff'], size: 0.14 },
  magma: { colors: ['#ff7a2f', '#ffcd75', '#ff4f3d', '#ffe08a'], rise: true, size: 0.12 },
  neon: { colors: ['#ff4fd8', '#41f0ff', '#b6ff4f', '#ffffff'], size: 0.12 },
  factory: { colors: ['#ff5e7a', '#41a6f6', '#ffcd75', '#a7f070'], size: 0.18 },
  sky: { colors: ['#ffffff', '#ffe9a8', '#9fd8ff', '#ffd23f'], size: 0.19 },
  candy: { colors: ['#ff7fbf', '#7fe0ff', '#fff27f', '#a7f070'], size: 0.16 },
  ruins: { colors: ['#7ff7ff', '#3dd6c8', '#ffffff', '#ffd23f'], rise: true, size: 0.15 },
};
const VORTEX_COLORS = ['#ffd23f', '#ffffff', '#ffb627', '#9ff8ff', '#ff9ecb'].map((c) => new THREE.Color(c));
/** Parsed once: no colour parsing per mote per frame. */
const PALETTES: Record<string, THREE.Color[]> = Object.fromEntries(Object.entries(CONFETTI).map(([k, v]) => [k, v.colors.map((c) => new THREE.Color(c))]));

function starShape(outer: number, inner: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

function additive(color: string, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
}

export interface FeverFrame {
  /** 0..1 strength of the FEVER look this frame. */
  vis: number;
  /** 0..1 of the gem vortex left (1 at the start). */
  vortex: number;
  stars: readonly FeverStar[];
  heroX: number;
  heroZ: number;
  biome: string;
  /** Fewer motes (reduce flashing / motion). */
  calm: boolean;
}

export class FeverView {
  private star: THREE.InstancedMesh;
  private halo: THREE.InstancedMesh;
  private ring: THREE.InstancedMesh;
  private motes: THREE.InstancedMesh;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private q2 = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private e = new THREE.Euler();
  private flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  private c = new THREE.Color();
  // Mote state (presentation only).
  private mx = new Float32Array(MAX_MOTES);
  private my = new Float32Array(MAX_MOTES);
  private mz = new Float32Array(MAX_MOTES);
  private mv = new Float32Array(MAX_MOTES);
  private mp = new Float32Array(MAX_MOTES);
  private mcol = new Uint8Array(MAX_MOTES);
  private seeded = false;
  private biome = '';
  private time = 0;
  private haloMat: THREE.MeshBasicMaterial;
  private ringMat: THREE.MeshBasicMaterial;
  private moteMat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.ExtrudeGeometry(starShape(0.62, 0.28), { depth: 0.24, bevelEnabled: false });
    geo.translate(0, 0, -0.12);
    this.star = new THREE.InstancedMesh(geo, createRetroMaterial({ color: '#ffd23f', unlit: 0.45 }), MAX_STARS);
    this.haloMat = additive('#ffe08a', 0.32);
    this.halo = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18), this.haloMat, MAX_STARS);
    this.ringMat = additive('#ffd23f', 0.6);
    this.ring = new THREE.InstancedMesh(new THREE.RingGeometry(0.8, 1.05, 28), this.ringMat, MAX_STARS);
    this.moteMat = additive('#ffffff', 0.85);
    this.motes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.moteMat, MAX_MOTES);
    this.motes.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_MOTES * 3), 3);
    for (const m of [this.star, this.halo, this.ring, this.motes]) {
      m.frustumCulled = false;
      m.count = 0;
      m.renderOrder = m === this.star ? 0 : 5;
      scene.add(m);
    }
  }

  /** Draw one frame. `camQ`: the camera's rotation (halos and motes face it). */
  render(dt: number, f: FeverFrame, camQ: THREE.Quaternion): void {
    this.time += dt;
    this.renderStars(f, camQ);
    this.renderMotes(dt, f, camQ);
  }

  private renderStars(f: FeverFrame, camQ: THREE.Quaternion): void {
    let n = 0;
    const T = feverTuning;
    for (const st of f.stars) {
      if (n >= MAX_STARS) break;
      const y = starHeight(st.age);
      const landed = starLanded(st.age);
      // The last second blinks out.
      const left = T.starFall + T.starLife - st.age;
      const blink = left < 1.2 && Math.floor(left * 10) % 2 === 0 ? 0.55 : 1;
      const pop = landed ? Math.min(1, 0.75 + (st.age - T.starFall) * 3) : 0.9;
      const k = pop * blink;
      // Star: upright, spinning about Y, tilted toward the camera a little.
      this.e.set(-0.35, this.time * 3.1 + st.id * 1.7, 0);
      this.q.setFromEuler(this.e);
      this.m4.compose(this.v.set(st.x, y, st.z), this.q, this.s.setScalar(k));
      this.star.setMatrixAt(n, this.m4);
      // Glow behind it, facing the camera, breathing.
      const g = (landed ? 1.1 + Math.sin(this.time * 6 + st.id) * 0.15 : 0.8) * blink;
      this.m4.compose(this.v.set(st.x, y, st.z), camQ, this.s.setScalar(g));
      this.halo.setMatrixAt(n, this.m4);
      // Ground ring: closes in on the landing spot while it falls, then pulses.
      const r = landed ? 1 + Math.sin(this.time * 5 + st.id) * 0.08 : 1 + 1.6 * (1 - st.age / T.starFall);
      this.m4.compose(this.v.set(st.x, 0.06, st.z), this.flat, this.s.set(r, r, r));
      this.ring.setMatrixAt(n, this.m4);
      n++;
    }
    for (const m of [this.star, this.halo, this.ring]) {
      m.count = n;
      commit(m.instanceMatrix, n);
    }
  }

  private seed(i: number, f: FeverFrame, top: boolean): void {
    const cfg = CONFETTI[f.biome] ?? CONFETTI.meadow;
    this.mx[i] = f.heroX + (Math.random() - 0.5) * 34;
    this.mz[i] = f.heroZ + (Math.random() - 0.5) * 26;
    this.my[i] = cfg.rise ? (top ? 0.2 : Math.random() * 9) : top ? 9 + Math.random() * 3 : Math.random() * 11;
    this.mv[i] = 0.8 + Math.random() * 1.6;
    this.mp[i] = Math.random() * 100;
    this.mcol[i] = Math.floor(Math.random() * cfg.colors.length);
  }

  private renderMotes(dt: number, f: FeverFrame, camQ: THREE.Quaternion): void {
    const cfg = CONFETTI[f.biome] ?? CONFETTI.meadow;
    const pal = PALETTES[f.biome] ?? PALETTES.meadow;
    if (f.biome !== this.biome) {
      this.biome = f.biome;
      this.seeded = false;
    }
    const budget = Math.round((MAX_MOTES - VORTEX) * renderQuality.particles * (f.calm ? 0.4 : 1));
    const want = Math.round(budget * f.vis);
    if (!this.seeded && want > 0) {
      for (let i = 0; i < MAX_MOTES - VORTEX; i++) this.seed(i, f, false);
      this.seeded = true;
    }
    if (want <= 0 && f.vortex <= 0) {
      this.seeded = false;
      this.motes.count = 0;
      return;
    }
    const col = this.motes.instanceColor!;
    let n = 0;
    const sway = f.calm ? 0.2 : 1;
    for (let i = 0; i < want; i++) {
      const dir = cfg.rise ? 1 : -1;
      this.my[i] += dir * this.mv[i] * dt;
      this.mp[i] += dt;
      // Keep the cloud around the hero: wrap anything that drifts out of the box.
      if (this.my[i] < 0 || this.my[i] > 12 || Math.abs(this.mx[i] - f.heroX) > 18 || Math.abs(this.mz[i] - f.heroZ) > 14) this.seed(i, f, true);
      const p = this.mp[i];
      const x = this.mx[i] + Math.sin(p * 1.3) * 0.6 * sway;
      const z = this.mz[i] + Math.cos(p * 0.9) * 0.4 * sway;
      // Tumbling flakes: the camera-facing quad spins and squashes.
      this.e.set(0, 0, p * 2.6 * sway);
      this.q2.setFromEuler(this.e);
      this.q.copy(camQ).multiply(this.q2);
      const sq = 0.55 + 0.45 * Math.abs(Math.sin(p * 3.1 * sway + i));
      this.m4.compose(this.v.set(x, this.my[i], z), this.q, this.s.set(cfg.size, cfg.size * sq, 1));
      this.motes.setMatrixAt(n, this.m4);
      this.c.copy(pal[this.mcol[i] % pal.length]).multiplyScalar(0.55 + 0.45 * f.vis);
      col.setXYZ(n, this.c.r, this.c.g, this.c.b);
      n++;
    }
    // The gem vortex: three arms spiralling into the hero.
    if (f.vortex > 0) {
      const arms = 3;
      const per = VORTEX / arms;
      for (let a = 0; a < arms; a++) {
        for (let j = 0; j < per; j++) {
          const u = (j / per + this.time * 1.1) % 1;
          const r = 0.6 + 9 * Math.pow(1 - u, 1.4);
          const ang = (a * Math.PI * 2) / arms + u * Math.PI * 4 + this.time * 2.4;
          const y = 0.4 + u * 1.3;
          const sz = (0.12 + u * 0.16) * Math.min(1, f.vortex * 3);
          this.m4.compose(this.v.set(f.heroX + Math.cos(ang) * r, y, f.heroZ + Math.sin(ang) * r), camQ, this.s.set(sz, sz, 1));
          this.motes.setMatrixAt(n, this.m4);
          this.c.copy(VORTEX_COLORS[(j + a) % VORTEX_COLORS.length]);
          col.setXYZ(n, this.c.r, this.c.g, this.c.b);
          n++;
        }
      }
    }
    this.motes.count = n;
    commit(this.motes.instanceMatrix, n);
    commit(col, n);
  }

  dispose(): void {
    for (const m of [this.star, this.halo, this.ring, this.motes]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}

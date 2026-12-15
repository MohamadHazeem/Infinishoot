/**
 * The diorama's luminous props (neon signs, lamps, crystals, forge glows, boss
 * arena gems: every `Palette.light` part) brighten on the beat. Only the
 * emissive intensity hint of a handful of shared materials changes, which
 * `syncV3Hints` reads at submission time: no new draw call, uniform or shader.
 * Presentation only.
 */
import type { Color, Material, Object3D, ShaderMaterial } from 'three';
import { beatPulse, beatTuning } from './beatPulse';

export const beatSceneryTuning = {
  /** Extra emissive brightness of a full-strength (6%) downbeat: +45%. */
  glow: 0.45,
  /** REDUCE FLASHING halves it again. */
  reduceFlash: 0.5,
  /** Extra foliage sway of a full-strength downbeat: the trees flick with the kick drum. */
  sway: 0.35,
  /** Extra light from neon signs and street lamps (Neon City's light pools) on a full downbeat. */
  lamps: 0.5,
  /** Warm, shallow lift on the bright inlays of a boss floor. */
  inlay: 0.26,
};

interface Lit {
  userData: { v3?: { emissive?: string; emissiveIntensity?: number; wind?: number }; propKit?: boolean; beatBase?: number };
}

const lights: Lit[] = [];
const leaves: Lit[] = [];
let scanned: Object3D | null = null;
let seen = -1;
let floor: Object3D | null = null;
let props: Object3D | null = null;
const inlays: { color: Color; base: Color }[] = [];

function collectInlay(o: Object3D): void {
  const mat = (o as Object3D & { material?: ShaderMaterial }).material;
  const color = mat?.uniforms?.uColor?.value as Color | undefined;
  // Gold trim peaks at 0.70 in linear RGB. Exclude the darker carpet.
  if (!color?.isColor || Math.max(color.r, color.g, color.b) < 0.6) return;
  for (const entry of inlays) if (entry.color === color) return;
  inlays.push({ color, base: color.clone() });
}

/** worldRender adds the floor and uprights together directly to the scene.
 * Capture that pair only at attachment. Never traverse the scene in combat. */
export function followDressing(scene: Object3D, previousLast: Object3D | undefined, active: boolean): void {
  if (props && (!active || props.parent !== scene)) forgetBeatLights();
  if (!active || props) return;
  const children = scene.children;
  const last = children[children.length - 1];
  const first = children[children.length - 2];
  if (!last || last === previousLast || last.type !== 'Group' || first?.type !== 'Group') return;
  floor = first;
  props = last;
  floor.traverse(collectInlay);
  props.traverse(visit);
}

function visit(o: Object3D): void {
  const m = (o as Object3D & { material?: Material | Material[] }).material;
  if (!m) return;
  const list = Array.isArray(m) ? m : null;
  const n = list ? list.length : 1;
  for (let i = 0; i < n; i++) {
    const mat = (list ? list[i] : m) as unknown as Lit;
    const v3 = mat.userData?.v3;
    if (!mat.userData.propKit || !v3 || mat.userData.beatBase !== undefined) continue;
    if (v3.emissive) {
      mat.userData.beatBase = v3.emissiveIntensity ?? 1;
      lights.push(mat);
    } else if (v3.wind && v3.wind > 0) {
      mat.userData.beatBase = v3.wind;
      leaves.push(mat);
    }
  }
}

/** Find the luminous prop materials under `root`; cheap to call every frame (rescans only when the children change). */
export function scanBeatLights(root: Object3D): void {
  const count = root.children.length;
  if (root === scanned && count === seen) return;
  if (scanned && root !== scanned) forgetBeatLights();
  scanned = root;
  seen = count;
  root.traverse(visit);
}

/** Brighten every collected light by this frame's pulse. */
export function pulseBeatLights(reduceFlash: boolean): void {
  const pulse = (beatPulse.kick / beatTuning.max) * (reduceFlash ? beatSceneryTuning.reduceFlash : 1);
  const k = pulse * beatSceneryTuning.glow;
  for (let i = 0; i < inlays.length; i++) {
    const entry = inlays[i];
    entry.color.copy(entry.base).multiplyScalar(1 + pulse * beatSceneryTuning.inlay);
  }
  for (let i = 0; i < lights.length; i++) {
    const u = lights[i].userData;
    if (u.v3) u.v3.emissiveIntensity = (u.beatBase ?? 1) * (1 + k);
  }
  const w = (beatPulse.kick / beatTuning.max) * beatSceneryTuning.sway;
  for (let i = 0; i < leaves.length; i++) {
    const u = leaves[i].userData;
    if (u.v3) u.v3.wind = (u.beatBase ?? 0) * (1 + w);
  }
}

export function restoreBeatLights(): void {
  for (const entry of inlays) entry.color.copy(entry.base);
  for (let i = 0; i < lights.length; i++) {
    const u = lights[i].userData;
    if (u.v3) u.v3.emissiveIntensity = u.beatBase;
  }
  for (let i = 0; i < leaves.length; i++) {
    const u = leaves[i].userData;
    if (u.v3) u.v3.wind = u.beatBase;
  }
}

/** Put every light back and let go of it (stage change, teardown). */
export function forgetBeatLights(): void {
  restoreBeatLights();
  floor = props = null;
  inlays.length = 0;
  for (let i = 0; i < lights.length; i++) delete lights[i].userData.beatBase;
  for (let i = 0; i < leaves.length; i++) delete leaves[i].userData.beatBase;
  lights.length = 0;
  leaves.length = 0;
  scanned = null;
  seen = -1;
}

export const beatLightCount = (): number => lights.length;
export const beatLeafCount = (): number => leaves.length;

/** Neon City's sign and lamp lights (`arena.deco.lights`, read by the look system for light pools only). */
type DecoLight = { k: number };
let decoList: readonly DecoLight[] | null = null;
let decoBase: Float32Array = new Float32Array(0);

export function pulseDecoLights(list: readonly DecoLight[] | undefined, reduceFlash: boolean): void {
  if (list !== decoList) {
    restoreDecoLights();
    decoList = list ?? null;
    if (decoList) {
      if (decoBase.length < decoList.length) decoBase = new Float32Array(decoList.length);
      for (let i = 0; i < decoList.length; i++) decoBase[i] = decoList[i].k;
    }
  }
  if (!decoList) return;
  const k = 1 + (beatPulse.kick / beatTuning.max) * beatSceneryTuning.lamps * (reduceFlash ? beatSceneryTuning.reduceFlash : 1);
  for (let i = 0; i < decoList.length; i++) decoList[i].k = decoBase[i] * k;
}

export function restoreDecoLights(): void {
  if (decoList) for (let i = 0; i < decoList.length; i++) decoList[i].k = decoBase[i];
  decoList = null;
}

import './jsdomEnv';
import * as THREE from 'three';
import { ok } from './check';
import { BulletShape, Wake, wakeFor } from '../src/game/bulletShapes';
import { Bullets, Team } from '../src/game/bullets';
import { Fx } from '../src/game/fx';
import type { Game } from '../src/game/game';
import { Particles, type BurstOptions } from '../src/game/particles';
import { Vfx, type VfxTargets } from '../src/game/vfx';
import { FxEncoder, decodeFx } from '../src/net/fxCodec';
import { cluster, firstLight } from '../src/render/lightCluster';
import { noiseFor } from '../src/render/noiseGovernor';
import { setRenderQuality } from '../src/render/quality';
import { cells, fireFrame, fireFrames, vfxAtlas } from '../src/render/vfxAtlas';
import { renderField } from '../src/render/vfxField';
import { blastRadius, impactTuning } from '../src/render/vfxImpacts';
import { postfx } from '../src/render/postfx';

const wakes = [
  wakeFor(0, 0xfff36b, 0.32, 0.8),
  wakeFor(0, 0xffe9a8, 0.2, 0.45),
  wakeFor(0, 0x3dffb0, 0.8, 2),
  wakeFor(BulletShape.Flame, 0, 1, 2),
  wakeFor(BulletShape.Bolt, 0, 1, 2),
  wakeFor(BulletShape.Lance, 0, 1, 2),
  wakeFor(BulletShape.Star, 0, 1, 2),
];
ok(
  new Set(wakes).size === 7 && wakes[0] === Wake.Comet,
  'seven silhouettes from replicated shape, colour and dimensions alone',
);

const original = Math.random;
let draws = 0;
Math.random = () => {
  draws++;
  return 0.5;
};
const atlas = vfxAtlas();
Math.random = original;
ok(!draws && vfxAtlas() === atlas, 'atlas is shared and never consumes the simulation stream');
ok(
  fireFrame(-1) === cells - fireFrames && fireFrame(1) === cells - 1 && fireFrame(2) === cells - 1,
  'flipbook endpoints stay inside the strip',
);
const pixels = atlas.image.data as Uint8Array;
const side = atlas.image.height;
const core = (k: number) =>
  pixels[4 * ((Math.floor(side / 2) * cells + fireFrame(k)) * side + Math.floor(side / 2)) + 3];
ok(core(0) > 200 && core(1) === 0, 'fireball opens a hole as the core cools');

const burst: BurstOptions = {
  count: 8,
  smoke: 3,
  sparks: 4,
  color: '#ff7a2f',
  color2: '#fff35c',
  speed: [3, 8],
  size: [0.15, 0.3],
  life: [0.2, 0.45],
};
const boss = { ...burst, count: 50, smoke: 12, debris: 14, size: [0.25, 0.5] as [number, number] };
ok(
  !blastRadius({ ...burst, smoke: 0 }) && !blastRadius({ ...burst, speed: [1, 3] }),
  'ordinary hits and quiet smoke never ignite',
);
ok(
  blastRadius(boss) > blastRadius(burst) &&
    blastRadius({ ...burst, smoke: 500 }) === impactTuning.peakRadius,
  'boss explosions scale up within a hard bound',
);

THREE.ColorManagement.enabled = false;
setRenderQuality(4, false);
postfx.distortion = true;
const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
camera.position.set(0, 12, 12);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();
function setup() {
  const scene = new THREE.Scene(),
    fx = new Fx(scene),
    particles = new Particles(scene);
  const noise = noiseFor(scene);
  noise.begin(0, 0, 0, 1, 0, 0);
  const bus = new Vfx({
    fx,
    particles,
    juice: { noise },
    dmg: { spawn() {} },
  } as unknown as VfxTargets);
  return { scene, fx, particles, noise, bus };
}
function instances(scene: THREE.Scene, name: string) {
  const mesh = scene.getObjectByName(name) as THREE.Mesh<THREE.InstancedBufferGeometry>;
  return mesh.geometry.instanceCount;
}
const host = setup(),
  client = setup();
host.bus.recording = true;
host.bus.burst(4, 1, 1, boss);
host.bus.num(3, 2, 1, '82!', 'crit', 0);
host.bus.corpse('mirror', 3, 0, 2, 1, 0, 1, 0);
const events = host.bus.drain();
ok(events.map((e) => e[0]).join('') === 'bnc', 'accent layers emit no additional wire records');
decodeFx(new FxEncoder().encode(events), (e) => client.bus.apply(e));
for (const p of [host, client]) {
  p.fx.update(0.05);
  p.fx.render(camera);
  const pulse = p.scene.getObjectByName('impact-pulse');
  ok(!!pulse?.visible && pulse.renderOrder < 100, 'pulse runs before threats on both peers');
  ok(
    instances(p.scene, 'impact-ink') === 11 && instances(p.scene, 'impact-glow') > 10,
    'finisher, shards and crit share two live pools',
  );
  p.noise.begin(0.016, 150, 500, 1, 0, 0, true, 16);
  p.fx.render(camera);
  ok(
    !pulse!.visible && instances(p.scene, 'impact-glow') === 0,
    'switching on calm during a blast removes all flash layers',
  );
  p.fx.update(2);
  p.fx.render(camera);
  ok(!instances(p.scene, 'impact-ink'), 'expiry releases even suppressed accents');
}
const g = setup();
const swarm = setup();
swarm.noise.begin(1 / 60, 150, 500, 1, 0, 0);
swarm.bus.burst(4, 1, 1, boss);
swarm.fx.update(0.05);
swarm.fx.render(camera);
ok(
  !swarm.scene.getObjectByName('impact-pulse') && instances(swarm.scene, 'impact-ink') === 1,
  'at peak pressure the boss fireball stays and the framebuffer copy is skipped',
);
const bullets = new Bullets(g.scene);
const game = {
  ...g,
  bullets,
  arenaStage: 1,
  seed: 42,
  animTime: 0,
  ambience: { density: 1, raining: false, rain: 0 },
  playerPos: { x: 0, z: 0 },
} as unknown as Game;
for (const team of [Team.Enemy, Team.Player])
  bullets.spawn({
    x: 5,
    z: 1,
    dirX: 1,
    dirZ: 0,
    width: 0.45,
    length: 1,
    speed: 12,
    life: 1,
    radius: 0.2,
    damage: 5,
    knockback: 0,
    team,
    color: team ? '#ff3df0' : '#7df9ff',
    shape: team ? 0 : BulletShape.Bolt,
  });
bullets.integrate(0.1);
bullets.render(0.5);
cluster.begin(0, 0, 24);
cluster.transform.w = 1;
renderField(game, 0.5, false);
ok(
  cluster.count === 1 &&
    Math.abs(cluster.data[firstLight * 4] - 5.6) < 0.001 &&
    cluster.data[firstLight * 4 + 6] > cluster.data[firstLight * 4 + 4],
  'cluster matches interpolated shaped shot even after hostile slot',
);
ok(
  instances(g.scene, 'projectile-light') === 3 && bullets.damage[0] === 5 && bullets.count === 2,
  'wake, white core and glow leave bullet records alone',
);
bullets.clear();
renderField(game, 1, false);
ok(!instances(g.scene, 'projectile-light'), 'no stale tail after a stage reset');
const jet: BurstOptions = {
  count: 1,
  color: '#e8e8f0',
  color2: '#ffb36b',
  speed: [0, 0.5],
  size: [0.15, 0.25],
  life: [0.2, 0.35],
  drag: 4,
};
g.bus.recording = true;
g.bus.burst(4, 1, 2, jet);
const guest = setup();
decodeFx(new FxEncoder().encode(g.bus.drain()), (e) => guest.bus.apply(e));
for (const peer of [g, guest]) {
  cluster.begin(0, 0, 24);
  cluster.transform.w = 1;
  peer.fx.update(1 / 60);
  peer.fx.impact.light();
  peer.fx.render(camera);
  ok(
    cluster.count === 1 && instances(peer.scene, 'impact-glow') === 2,
    'missile exhaust lights the ground on each peer',
  );
  for (let i = 0; i < 80; i++) peer.fx.impact.exhaust(4, 1, 2);
  peer.fx.render(camera);
  ok(
    instances(peer.scene, 'impact-glow') === 48 && peer.noise.take('impacts', 20) === 20,
    'salvos are bounded independently of impact credits',
  );
  peer.fx.update(0.15);
  peer.fx.render(camera);
  ok(instances(peer.scene, 'impact-glow') === 0, 'exhaust dies before smoke');
}
g.noise.begin(1 / 60, 150, 500, 1, 0, 0, true, 16);
g.bus.burst(1, 1, 1, { ...burst, flourish: 'evolution' });
g.fx.render(camera);
renderField(game, 1, false);
ok(
  !g.scene.getObjectByName('impact-pulse') && !instances(g.scene, 'weather-light'),
  'calm skips screen copies and additional weather',
);

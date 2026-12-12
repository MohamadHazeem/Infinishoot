import { dom, jsdomErrors, seedRandom } from './jsdomEnv';
import assert from 'node:assert/strict';
import { MathUtils, Object3D } from 'three';
import type { ReplayFile } from '../src/dev/replay';

// Object counts vary between renderer paths and quality settings.
const ambient = Math.random;
let draws = 0;
Math.random = () => {
  draws++;
  return 0.25;
};
try {
  assert.notEqual(new Object3D().uuid, MathUtils.generateUUID());
  assert.equal(draws, 0, 'run the Three UUID postinstall patch');
} finally {
  Math.random = ambient;
}

const { Input } = await import('../src/core/input');
const { Game, cheats } = await import('../src/game/game');
const { settings, applySettings } = await import('../src/game/settings');
const { save } = await import('../src/game/save');
const { ACHIEVEMENTS } = await import('../src/data/meta');
const { installBot } = await import('../src/dev/bot');
const { installReplay, FIXTURE_DATE, replayHash } = await import('../src/game/systems/ci2');
const { setLanguage } = await import('../src/i18n');
const { music } = await import('../src/audio/music');
const { today } = await import('../src/data/modes');
const { fixture } = await import('../src/dev/fixture');
const { SpeedAttempt } = await import('../src/game/speedrun');
const { isoWeek } = await import('../src/data/weekly');

const body = document.body.innerHTML;
const initialSave = JSON.stringify(save);
const api = window as unknown as {
  botRun(seconds: number, god: boolean): { ranks: number };
  replay: {
    export(): ReplayFile;
    play(r: ReplayFile): void;
    run(): { done: boolean; hash: number };
  };
};
dom.reconfigure({ url: 'http://localhost/?seed=4242&ci2' });
window.fetch = globalThis.fetch;
Object.assign(globalThis, { Storage: window.Storage });
async function profile(slow: boolean) {
  document.body.innerHTML = body;
  Object.assign(save, JSON.parse(initialSave));
  seedRandom(slow ? 9 : 111);
  const width = slow ? 640 : 1920,
    height = slow ? 480 : 1080;
  process.env.TZ = slow ? 'Pacific/Honolulu' : 'Asia/Tokyo';
  Date.now = () => (slow ? Date.UTC(2026, 9, 31) : Date.UTC(2027, 1, 21));
  assert.equal(today(Date.UTC(2027, 0, 1)), '2027-01-01');
  let time = slow ? 120000 : 1;
  Object.defineProperty(performance, 'now', {
    configurable: true,
    writable: true,
    value: () => (time += slow ? 52 : 1),
  });
  Object.defineProperty(navigator, 'hardwareConcurrency', {
    configurable: true,
    value: slow ? 2 : 24,
  });
  Object.defineProperty(navigator, 'language', {
    configurable: true,
    value: slow ? 'ar-SA' : 'en-US',
  });
  for (const obj of [globalThis, window])
    Object.assign(obj, { innerWidth: width, innerHeight: height, devicePixelRatio: slow ? 1 : 2 });
  await setLanguage(slow ? 'ar' : 'en');
  Object.assign(settings, {
    graphics: slow ? 4 : 2,
    renderer: slow ? 'webgl' : 'webgpu',
    tips: false,
    cinematics: 'off',
    bossIntros: false,
    finishers: false,
    difficulty: 'normal',
    loadout: { primary: 'scatter', secondary: 'grenade', special: 'blizzard' },
  });
  applySettings();
  save.achievements = ACHIEVEMENTS.map((a) => a.id);
  cheats.unlockAll = true;
  const input = new Input(document.querySelector('#game')!);
  const g = new Game(
    input,
    width / height,
    document.querySelector('#hud')!,
    document.querySelector('#reticle')!,
  );
  installReplay(g);
  installBot(g, input);
  return g;
}

async function sample(slow: boolean) {
  const g = await profile(slow);
  g.startSolo();
  g.closeShop();
  const stage = [];
  for (let i = 0; i < 12; i++) {
    // A renderer may hear lots of beats or never unlock audio.
    if (!slow) music.beats++;
    const { ranks } = api.botRun(1, true);
    stage.push([g.stage, g.level, g.kills, ranks, g.score, replayHash(g)]);
  }
  assert.ok(g.kills > 0);
  assert.equal(g.cam.camera.aspect, slow ? 4 / 3 : 16 / 9);
  assert.equal(g.runDate, today(FIXTURE_DATE));
  return { stage, replay: api.replay.export() };
}
const a = await sample(false),
  b = await sample(true);
assert.deepEqual(b.stage, a.stage);
assert.equal(a.replay.header.initialRandom, b.replay.header.initialRandom);
const g = await profile(true);
api.replay.play(a.replay);
const verified = api.replay.run();
assert.ok(verified.done);
assert.equal(verified.hash, a.replay.hash);

const weekly = await profile(false);
weekly.runMode = 'weekly';
const date = Date.UTC(2027, 0, 4);
weekly.startRun({ seed: 1, difficulty: 'normal', date });
assert.equal(weekly.meta.week, isoWeek(new Date(date)));
assert.equal(api.replay.export().header.randomSeed, weekly.seed);
assert.equal(new SpeedAttempt(weekly).week, isoWeek(new Date(FIXTURE_DATE)));
weekly.runMode = 'standard';
weekly.startRun({ seed: 1, difficulty: 'normal', date: Date.UTC(2026, 9, 31) });
assert.equal(weekly.halloween.season, 'halloween');
assert.equal(api.replay.export().header.season, 'halloween');
assert.equal(weekly.rankedSeason['season'], 0);
weekly.startRun({ seed: 1, difficulty: 'normal', date });
assert.equal(weekly.halloween.season, null);
assert.equal(weekly.rankedSeason['season'], 2);
weekly.closeShop();
weekly.stream.playback = { [weekly.stepN]: 'magnet' };
weekly.stream.fight(weekly, 1 / 60);
assert.equal(weekly.pickups.vacuum, true);

// Spawning a swarm or driving a benchmark uses neither the wall timer nor ambient RNG.
function probe() {
  const fake = { update(_dt: number) {} };
  const result: number[] = [];
  const random = Math.random;
  fixture(
    fake as InstanceType<typeof Game>,
    new URLSearchParams('test&seed=42'),
    (_g, _q, timers) => {
      result.push(Math.random());
      timers.setTimeout(() => result.push(timers.now(), Math.random()), 100);
      return true;
    },
  );
  for (let i = 0; i < 6; i++) fake.update(1 / 60);
  assert.equal(Math.random, random);
  assert.equal(result.length, 3);
  return result;
}
const first = probe();
seedRandom(584);
assert.deepEqual(probe(), first);
assert.deepEqual(jsdomErrors, []);
console.log('Seeded stage, UTC rotation and cross-profile replay matched');

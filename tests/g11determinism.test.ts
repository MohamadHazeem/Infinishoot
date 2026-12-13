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

// Exercise the configured server path without making any network requests.
dom.reconfigure({ url: 'http://localhost/?test&server=https://example.invalid' });
let bossRequests = 0;
globalThis.fetch = async url => {
  if (String(url).endsWith('/bosses/weekly')) bossRequests++;
  return new Response('{}', { status: 503 });
};
const { Input } = await import('../src/core/input');
const { Game, cheats } = await import('../src/game/game');
const { settings, applySettings } = await import('../src/game/settings');
const { save } = await import('../src/game/save');
const { ACHIEVEMENTS } = await import('../src/data/meta');
const { installBot } = await import('../src/dev/bot');
const { installReplay, FIXTURE_DATE, replayHash } = await import('../src/game/systems/ci2');
const { setLanguage } = await import('../src/i18n');
const { today, dailyRotation } = await import('../src/data/modes');
const { questDay } = await import('../src/data/quests');
const { submitDaily } = await import('../src/game/highscores');
const { ENEMIES } = await import('../src/data/enemies');
const { Timeline } = await import('../src/game/timeline');
const { buildMig, restoreRun } = await import('../src/game/systems/hostmig');
const { styleTuning } = await import('../src/game/style');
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
assert.equal(a.replay.header.timezone, 'Asia/Tokyo');
assert.equal(b.replay.header.timezone, 'Pacific/Honolulu');
assert.equal(bossRequests, 0, 'launch and offline fixtures do not fetch the weekly rotation');

const weekly = await profile(false);
dom.reconfigure({ url: 'http://localhost/?ci2' });
cheats.god = cheats.unlockAll = false;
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
assert.equal(weekly.rankedSeason.snapshot(), undefined);
weekly.startRun({ seed: 1, difficulty: 'normal', date });
assert.equal(weekly.halloween.season, null);
assert.equal(weekly.rankedSeason.snapshot()?.[1], 2);
weekly.closeShop();
weekly.stream.playback = { [weekly.stepN]: 'magnet' };
weekly.stream.fight(weekly, 1 / 60);
assert.equal(weekly.pickups.vacuum, true);

// No render or audio callback. At 120 BPM a beat lasts 500 ms.
const target = weekly.enemies.spawn(ENEMIES.swarmer, 0, 0);
function beatKills(ms: number, source = 'scatter') {
  const style = weekly.hero.skill.style;
  style.reset();
  weekly.beatCombat.bpm = 120;
  weekly.beatCombat.beat = 2 + ms / 500;
  weekly.skillKill(target, source, weekly.hero);
  const count = style.notes.filter(note => note.text === 'ON BEAT').length;
  assert.equal(style.points, count * styleTuning.beatKill);
  return count;
}
assert.deepEqual([-91, -89, 0, 89, 91].map(ms => beatKills(ms)), [0, 1, 1, 1, 0]);
assert.equal(beatKills(0, 'drones'), 0);

// Exercise pool reuse, growth past 64 rows and a counter beyond the last live ordinal.
const enemies = weekly.enemies;
enemies.clear();
enemies.spawned = 2 ** 24;
const spawn = (x: number) => enemies.spawn(ENEMIES.swarmer, x, 0, { instant: true });
const crowd = Array.from({ length: 67 }, (_, i) => spawn(i));
enemies.kill(crowd[1]);
enemies.kill(crowd[66]);
const before = enemies.spawned;
const orders = () => enemies.list.filter(e => e.active && !e.def.hidden)
  .map(e => [e.x, e.ordinal]).sort((a, b) => a[0] - b[0]);
const expected = orders();
const timeline = new Timeline(1);
const frame = timeline.record(weekly);
const uid = crowd[4].uid;
enemies.kill(crowd[4]);
spawn(100);
timeline.restore(weekly, frame, 'visual');
assert.equal(enemies.list.find(e => e.active && e.uid === uid)?.ordinal, 2 ** 24 + 5);
timeline.restore(weekly, frame, 'full');
assert.deepEqual(orders(), expected);
assert.equal(spawn(101).ordinal, before + 1);
const hidden = spawn(102);
hidden.def = { ...hidden.def, hidden: true };
const snapshot = buildMig(weekly);
const migrated = orders();
spawn(103);
restoreRun(weekly, snapshot);
assert.deepEqual(orders(), migrated);
assert.equal(spawn(104).ordinal, before + 3);
restoreRun(weekly, { ...snapshot, order: undefined });
assert.equal(enemies.spawned, migrated.length, 'legacy hosts rebuild in packed order');

// A chosen practice seed must not pin the calendar or suppress a live rotation.
dom.reconfigure({ url: 'http://localhost/?seed=7' });
process.env.TZ = 'Pacific/Honolulu';
Date.now = () => Date.UTC(2026, 9, 31, 0, 1);
weekly.startRun();
assert.equal(weekly.seed, 7);
assert.equal(weekly.runDate, '2026-10-31');
assert.equal(weekly.halloween.season, 'halloween');
assert.equal(new SpeedAttempt(weekly).week, isoWeek(new Date(Date.now())));
assert.equal(bossRequests, 1);
dom.reconfigure({ url: 'http://localhost/?test&seed=7' });
weekly.startRun();
assert.equal(weekly.runDate, today(FIXTURE_DATE));
assert.equal(bossRequests, 1);

// Return to the live menu clock before checking the label.
weekly.leaveToTitle();
// UTC day changes ten hours before the local quest date in Honolulu.
const midnight = Date.UTC(2027, 0, 1);
assert.equal(questDay(new Date(midnight)), '2026-12-31');
assert.deepEqual(dailyRotation(midnight - 1), { day: '2026-12-31', showDate: true, remaining: '00:01' });
assert.deepEqual(dailyRotation(midnight), { day: '2027-01-01', showDate: false, remaining: '24:00' });
assert.equal(dailyRotation(midnight + 10 * 3600000).showDate, true);
submitDaily('2027-01-01', 123);
settings.mode = 'daily';
Date.now = () => midnight + 3600000;
const timer = window.setTimeout;
try {
  let tick: () => void;
  window.setTimeout = ((fn: () => void, ms: number) => {
    if (ms !== 60000) return timer(fn, ms);
    tick = fn;
    return 1;
  }) as typeof timer;
  weekly.screens.show('modes');
  const label = () => document.querySelector('#scr-modes .mode-note')!.textContent!;
  assert.match(label(), /NEW DAILY IN 23:00.*123/);
  assert.doesNotMatch(label(), /2027-01-01/);
  Date.now = () => midnight + 19 * 3600000;
  tick!();
  assert.match(label(), /2027-01-01 UTC.*05:00/);
  await setLanguage('ar');
  weekly.screens.show('modes');
  assert.match(label(), /يومي.*05:00/);
} finally {
  window.setTimeout = timer;
  settings.mode = 'standard';
}

dom.reconfigure({ url: 'http://localhost/?seed=4242&ci2' });
const g = await profile(true);
const player = { enabled: true, channel: 'player_channel' };
g.stream.configure(player);
const preferences = g.stream.settings;
assert.equal(a.replay.header.streamEnabled, false);
const check = g.rankedSeason.checkFairPlay.bind(g.rankedSeason);
let checked = 0;
g.rankedSeason.checkFairPlay = game => {
  checked++;
  assert.equal(game.stream.settings.enabled, false, 'simulation uses the tape flag');
  check(game);
};
api.replay.play(a.replay);
assert.equal(g.stream.settings, preferences);
const verified = api.replay.run();
assert.ok(checked > 0);
assert.ok(verified.done);
assert.equal(verified.hash, a.replay.hash);
assert.deepEqual(g.stream.settings, player);
assert.equal(g.stream.status, 'off');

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

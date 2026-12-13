import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import type { Game } from '../src/game/game';
import { dom } from './jsdomEnv';
import type { DockBox } from '../src/ui/hudLayout';
const { frameTitle, titleLook } = await import('../src/game/systems/attract');
const { titlePlayState } = await import('../src/game/titlePlay');
const { heroMarkerTuning } = await import('../src/render/rigOverlay');
const { titleArtHtml, TITLE_KEY_ART } = await import('../src/ui/keyArt');
const { Objective } = await import('../src/game/objectives');

const { resolveDock, DOCK_FREE } = await import('../src/ui/hudLayout');
const { centreBox, FitEngine } = await import('../src/ui/hudFit');
const { Hud } = await import('../src/ui/hud');
const { ObjectiveHud } = await import('../src/ui/objectiveHud');
const { LANGUAGES, setLanguage, localize } = await import('../src/i18n');

for (const h of [720, 1080]) for (const rtl of [false, true]) {
  const w = h * 16 / 9;
  const x = rtl ? w - 306 : 18;
  const box = (y: number, height: number, dir: 0 | 1 = 0): DockBox =>
    ({ x, y, w: 288, h: height, dir, off: 0 });
  const goal = box(110, 155, 1);
  const dock = [box(0, 100), box(h - 112, 112), goal];
  const fit = new FitEngine();
  const keep = centreBox(w, h);
  // A close-up covers even the open gap. Moving onto the loadout or
  // repeatedly shrinking the column would never solve this collision.
  goal.avoid = box(90, h - 194);
  for (let i = 0; i < 50; i++) {
    resolveDock(dock, dock.length, 6, h, keep);
    fit.update(dock, dock, dock.length, w, h, 6, 0.1);
    assert.equal(goal.off, 0);
    assert.equal(fit.columns[rtl ? 1 : 0].level, 0);
  }
  goal.avoid.h = h * 0.43;
  resolveDock(dock, dock.length, 6, h, keep);
  assert.ok(goal.y + goal.off >= goal.avoid.y + goal.avoid.h + 5.5);

  const toast = box(h * 0.46, 66, 1);
  toast.x = w / 2 - toast.w / 2;
  toast.free = DOCK_FREE.has('#ingame > #toast');
  resolveDock([toast], 1, 6, h, keep);
  assert.ok(toast.y + toast.off >= h * 0.65 || toast.y + toast.off + toast.h <= h * 0.35);
}

const camera = new PerspectiveCamera(30, 16 / 9, 0.1, 120);
const playerPos = new Vector3(2, 0, -4);
const demo = {
  cam: { camera }, playerPos,
  updateLook() { assert.equal(heroMarkerTuning.xray, false); },
} as unknown as Game;
const xray = heroMarkerTuning.xray;
titleLook(demo, 1 / 60);
assert.equal(heroMarkerTuning.xray, xray);
for (const dir of ['rtl', 'ltr']) {
  document.documentElement.dir = dir;
  frameTitle(demo);
  const projected = playerPos.clone().setY(0.92).project(camera);
  assert.ok(Math.abs(projected.x - (dir === 'rtl' ? -0.36 : 0.36)) < 0.001);
}
titlePlayState(demo).controlled = true;
camera.position.setScalar(1);
frameTitle(demo);
assert.deepEqual(camera.position.toArray(), [1, 1, 1], 'live input keeps the normal camera');
assert.ok(statSync('public/art/' + TITLE_KEY_ART.file).size <= 250000);
const descriptions = new Set<string>();

const root = document.getElementById('hud')!;
const hud = new Hud(root);
hud.setVisible(true);
const map = root.querySelector<HTMLCanvasElement>('#minimap')!;
const point = { x: 3, z: 8, color: '#ffffff', down: false };
const empty = { half: 50, me: point, mates: [], boss: null, elites: [], chests: [], portal: null };
for (const poi of [{ mates: [point] }, { boss: point }, { elites: [point] }, { chests: [point] }, { portal: point }]) {
  hud.setMinimap({ ...empty, ...poi });
  assert.equal(map.hidden, false);
  hud.setMinimap(empty);
  assert.equal(map.hidden, true);
}
const now = performance.now;
try {
  performance.now = () => 1000;
  hud.setMinimap(empty);
  performance.now = () => 1065;
  assert.equal(hud.minimapDue(), false, 'empty arenas keep throttling marker scans');
  performance.now = () => 1066;
  assert.equal(hud.minimapDue(), true);
  hud.setMinimap({ ...empty, boss: point });
  assert.equal(hud.minimapDue(), false);
  map.hidden = true;
  assert.ok(hud.minimapDue(), 'a hidden active map redraws immediately');
  hud.setMinimap(null);
  assert.ok(hud.minimapDue(), 'the next run can draw immediately');
} finally {
  performance.now = now;
}

const objective = new ObjectiveHud();
const target = new Objective('envkills', 1);
target.progress(5);
const goals = root.querySelector<HTMLElement>('#goals')!;
goals.setAttribute('data-hf-fold', '');
const event = document.createElement('div');
event.id = 'wevent';
event.hidden = true;
goals.append(event);
assert.equal(getComputedStyle(event).display, 'none', 'no second empty frame');
for (const lang of Object.keys(LANGUAGES) as (keyof typeof LANGUAGES)[]) {
  await setLanguage(lang);
  const description = /alt="([^"]+)"/.exec(titleArtHtml())![1];
  assert.ok(description.length > 20 && !descriptions.has(description), lang);
  descriptions.add(description);
  objective.update(target, null);
  assert.equal(goals.querySelector('#objective .t')!.textContent, localize(target.title));
  for (const selector of ['.h span:first-child', '.h span:last-child', '.t']) {
    const label = goals.querySelector<HTMLElement>('#objective ' + selector)!;
    assert.ok(label.textContent?.trim());
    assert.notEqual(getComputedStyle(label).display, 'none', lang + ' ' + selector);
  }
  assert.equal(goals.querySelectorAll('#objective .bar i.on').length, 3);
}
dom.window.close();

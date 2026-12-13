// v3-ui lane: key art registry, HUD calm state controller, menu key art DOM, and pixel-art theme rules.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import './jsdomEnv';

const { HEROES } = await import('../src/data/heroes');
const { MODES, MODE_BY_ID } = await import('../src/data/modes');
const { setLanguage, LANGUAGES, localize } = await import('../src/i18n');
const {
  allKeyArtEntries,
  artUrl,
  HERO_KEY_ART,
  heroArtHtml,
  MODE_KEY_ART,
  modeArtHtml,
  TITLE_KEY_ART,
  titleArtHtml,
} = await import('../src/ui/keyArt');
const { HudCalmController, hudV3Tuning } = await import('../src/ui/v3HudState');
const { V3_HUD_CSS, V3_MENU_CSS } = await import('../src/ui/v3Theme');
const { Hud } = await import('../src/ui/hud');
const { Screens } = await import('../src/ui/screens');
const { menuItemAvailable } = await import('../src/ui/menu');
const { save } = await import('../src/game/save');

await setLanguage('en');

// ---- 1. Key art asset integrity: WebP header, <= 250 KB budget, complete hero/mode coverage
const artDir = join(process.cwd(), 'public', 'art');
const entries = allKeyArtEntries();
assert.ok(entries.length >= 20, `expected at least 20 key art entries, got ${entries.length}`);

for (const e of entries) {
  const filePath = join(artDir, e.file);
  assert.ok(existsSync(filePath), `missing key art asset: ${e.file}`);
  const size = statSync(filePath).size;
  assert.ok(size > 1024 && size <= 250 * 1024, `${e.file} size ${size} B must be within (1 KB, 250 KB]`);
  const head = readFileSync(filePath).subarray(0, 12);
  assert.equal(head.subarray(0, 4).toString('ascii'), 'RIFF', `${e.file} has RIFF header`);
  assert.equal(head.subarray(8, 12).toString('ascii'), 'WEBP', `${e.file} has WEBP magic`);
  assert.ok(artUrl(e.file).endsWith(`/art/${e.file}`), `artUrl resolves ${e.file}`);
}

for (const hero of HEROES) {
  assert.ok(HERO_KEY_ART[hero.id], `HERO_KEY_ART covers hero "${hero.id}"`);
}
for (const mode of [...MODES, MODE_BY_ID.abyss]) {
  assert.ok(MODE_KEY_ART[mode.id], `MODE_KEY_ART covers mode "${mode.id}"`);
}

// Localized alt text in EN and AR
assert.match(titleArtHtml(), /alt="[^"]{8,}"/, 'title key art has descriptive EN alt text');
assert.match(heroArtHtml('rookie', 'Rookie'), /alt="[^"]*Rookie[^"]*"/, 'hero key art carries hero name in EN alt text');
assert.match(modeArtHtml('standard', 'Standard'), /alt="[^"]*Standard[^"]*"/, 'mode key art carries mode name in EN alt text');
assert.match(modeArtHtml('trials', 'Trials', 'v3-mode-thumb', true), /alt="" aria-hidden="true"/, 'decorative thumbnail sets empty alt');
assert.equal(TITLE_KEY_ART.file, 'title-keyart.webp');

await setLanguage('ar');
const arTitleAlt = /alt="([^"]+)"/.exec(titleArtHtml())?.[1] ?? '';
const arHeroAlt = /alt="([^"]+)"/.exec(heroArtHtml('rookie', 'Rookie'))?.[1] ?? '';
const arModeAlt = /alt="([^"]+)"/.exec(modeArtHtml('standard', 'Standard'))?.[1] ?? '';
assert.match(arTitleAlt, /[\u0600-\u06FF]/, `Arabic title art alt is localized: ${arTitleAlt}`);
assert.match(arHeroAlt, /[\u0600-\u06FF]/, `Arabic hero art alt is localized: ${arHeroAlt}`);
assert.match(arModeAlt, /[\u0600-\u06FF]/, `Arabic mode art alt is localized: ${arModeAlt}`);
await setLanguage('en');

// ---- 2. HudCalmController: deterministic idle softening and immediate wake-ups
const calm = new HudCalmController();
const baseInput = { goalsKey: 'obj:1/15', urgentGoal: false, minimapActive: false, gearKey: 'buster:1' };

let flags = calm.update(0.1, baseInput);
assert.equal(flags.minimapQuiet, true, 'empty solo minimap starts quiet');
assert.equal(flags.goalsQuiet, false, 'fresh goals start active');
assert.equal(flags.gearQuiet, false, 'fresh loadout starts active');

// Advance past gearQuietAfter and goalsQuietAfter
for (let i = 0; i < 16; i++) flags = calm.update(0.5, baseInput);
assert.equal(flags.gearQuiet, true, `gear softens after ${hudV3Tuning.gearQuietAfter}s idle`);
assert.equal(flags.goalsQuiet, true, `goals soften/collapse after ${hudV3Tuning.goalsQuietAfter}s idle`);

// Goal progress immediately wakes goals without resetting gear
flags = calm.update(0.1, { ...baseInput, goalsKey: 'obj:2/15' });
assert.equal(flags.goalsQuiet, false, 'goal progress wakes goals immediately');
assert.equal(flags.gearQuiet, true, 'unchanged gear stays calm');

// Boss / stage event keeps goals awake even across long intervals
for (let i = 0; i < 20; i++) flags = calm.update(0.5, { ...baseInput, goalsKey: 'obj:2/15', urgentGoal: true });
assert.equal(flags.goalsQuiet, false, 'urgent boss/event never collapses goals');

// Minimap POI wakes immediately and holds for minimapQuietAfter once cleared
flags = calm.update(0.1, { ...baseInput, minimapActive: true });
assert.equal(flags.minimapQuiet, false, 'active POI wakes minimap immediately');
flags = calm.update(0.5, { ...baseInput, minimapActive: false });
assert.equal(flags.minimapQuiet, false, 'minimap stays awake briefly after POI clears');
for (let i = 0; i < 6; i++) flags = calm.update(0.5, { ...baseInput, minimapActive: false });
assert.equal(flags.minimapQuiet, true, 'minimap dims again once quiet delay elapses');

// Gear change wakes loadout/mods
flags = calm.update(0.1, { ...baseInput, gearKey: 'buster:2' });
assert.equal(flags.gearQuiet, false, 'new weapon/upgrade wakes gear strips immediately');

calm.reset();
flags = calm.update(0.1, { ...baseInput, minimapActive: true });
assert.equal(flags.minimapQuiet, false, 'reset clears prior calm timers');

// ---- 3. Pixel-art compliance of V3_MENU_CSS and V3_HUD_CSS
for (const [name, source] of Object.entries({ V3_MENU_CSS, V3_HUD_CSS })) {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /border-radius|blur\(|gradient\(/, name + ' keeps crisp pixel frames');
  const declarations = css.replace(/@media[^{]+\{/g, '');
  assert.doesNotMatch(declarations, /#[0-9a-f]{3,8}\b(?![\w-])|\b(?:rgba?|hsla?|hwb|oklch|lab|color)\(/i, name + ' uses palette tokens');
  assert.doesNotMatch(declarations, /\dpx\b/, name + ' sizes design elements in grid units');
}
assert.match(V3_HUD_CSS, /--v3-type:\s*calc\(var\(--p\) \* var\(--text-scale, 1\)\)/);
assert.match(V3_MENU_CSS, /@media \(max-width: 549px\)[^{]*\{\s*#hud #scr-play \.run-layout \{ grid-template-columns: minmax\(0, 1fr\)/);
assert.match(V3_MENU_CSS, /\.card\.locked \.lock \{ position: relative; inset: auto;/);
assert.match(V3_MENU_CSS, /\.card\.rolling :is\(\.name, \.desc\) \{\s*color: var\(--ink\);\s*background: none;/);
assert.match(V3_HUD_CSS, /html\[lang=ar\] #hud #ingame > #minimap:not\(\[hidden\]\)/, 'V3_HUD_CSS mirrors minimap in Arabic RTL');
assert.match(V3_HUD_CSS, /#hud #ingame #meters \.pip > span/, 'V3_HUD_CSS gives ability labels an ink footer band');
assert.match(V3_MENU_CSS, /#hud #scr-shop \.owned-mod > \.ctrl[\s\S]*position:\s*static/, 'V3_MENU_CSS prevents .ctrl from overlapping UPGRADE');

// ---- 4. DOM integration: Title, Play Hub, Run Setup, and Hud calm attributes
const hudRoot = document.getElementById('hud')!;
hudRoot.replaceChildren();
const hud = new Hud(hudRoot);
const screens = new Screens(hudRoot, new Proxy({}, { get: () => () => {} }) as any);

// Title mounts collector key art with zero extra [data-nav] items
screens.show('title');
const titleEl = hudRoot.querySelector<HTMLElement>('#scr-title')!;
const titleArt = titleEl.querySelector<HTMLImageElement>('.v3-title-art img');
assert.ok(titleArt, 'title mounts key art plaque image');
assert.ok(titleArt!.src.includes('/art/title-keyart.webp'), 'title image points to title-keyart.webp');
assert.equal(titleEl.querySelectorAll('.v3-title-art [data-nav]').length, 0, 'key art adds zero focusable nav items');
const freshNav = [...titleEl.querySelectorAll<HTMLElement>('[data-nav]')].filter(menuItemAvailable);
assert.equal(freshNav.length, 4, 'fresh title keeps exact 4 launchers');

// Play Hub mounts hero card + active mode banner + mode thumbnails
save.lifetime.runs = 2;
screens.show('play');
const playEl = hudRoot.querySelector<HTMLElement>('#scr-play')!;
assert.ok(playEl.querySelector('.v3-run-hero .v3-hero-art'), 'Play Hub renders selected hero art');
assert.ok(playEl.querySelector('.v3-mode-showcase .v3-mode-banner'), 'Play Hub renders active mode banner');
assert.ok(playEl.querySelectorAll('.run-modes .v3-mode-thumb').length >= MODES.length, 'Play Hub renders mode row thumbnails');

// Run Setup mounts hero spotlight + unlocked roster thumbs
screens.show('modes');
const modesEl = hudRoot.querySelector<HTMLElement>('#scr-modes')!;
assert.ok(modesEl.querySelector('.v3-hero-spotlight .v3-hero-art'), 'Run Setup renders hero spotlight portrait');
assert.ok(modesEl.querySelectorAll('.hero-row .v3-hero-thumb').length >= 1, 'Run Setup renders unlocked hero thumbnails');

// Arabic language refresh updates title, play hero, and mode banner alt text
await setLanguage('ar');
screens.show('none');
screens.show('title');
assert.match(titleEl.querySelector<HTMLImageElement>('.v3-title-art img')!.alt, /[\u0600-\u06FF]/, 'title art alt updates to Arabic');
screens.show('play');
assert.match(playEl.querySelector<HTMLImageElement>('.v3-run-hero .v3-hero-art')!.alt, /[\u0600-\u06FF]/, 'play hero art alt updates to Arabic');
assert.match(playEl.querySelector<HTMLImageElement>('.v3-mode-showcase .v3-mode-banner')!.alt, /[\u0600-\u06FF]/, 'play mode banner alt updates to Arabic');
await setLanguage('en');

// A negative layer inside the fixed HUD gives the bars a zero safe inset
// at every scale. The replay layer retains its separate, intentional cover.
const { TimeHud } = await import('../src/ui/timeHud');
const time = new TimeHud(hudRoot);
time.letterbox(true, false, false);
const bars = hudRoot.querySelector<HTMLElement>('#tm-bars')!;
assert.equal(getComputedStyle(bars).zIndex, '-1');
time.letterbox(true, true, true);
assert.equal(getComputedStyle(bars).zIndex, '-1', 'a concurrent clutch revive cannot cover vitals');
time.replayAt({ speed: 1, card: false, title: '', text: '' });
time.letterbox(true, true, false);
assert.equal(getComputedStyle(bars).zIndex, '6');
time.replayAt(null);
time.letterbox(false, false, false);
assert.equal(getComputedStyle(bars).zIndex, '-1', 'exit transition stays behind the HUD');
assert.match(document.querySelector('#hud-layout-css')!.textContent!, /#ingame > #hudface,[^{]+\{\s*zoom:/);

// jsdom has no font rasterizer. Guard the actual intrinsic-sizing contract
// for every translation. Showcase checks also measure the loaded fonts.
// jsdom skips viewport queries. Exercise the same desktop rules explicitly.
const desktop = document.createElement('style');
const media = '@media (min-width: 901px) and (min-height: 501px) {';
desktop.textContent = V3_HUD_CSS.split(media)[1].split('\n}')[0];
document.head.append(desktop);
const pip = /#hud #ingame #meters \.pip \{([^}]*)\}/.exec(V3_HUD_CSS)![1];
const footer = /#hud #ingame #meters \.pip > span \{([^}]*)\}/.exec(V3_HUD_CSS)![1];
assert.match(pip, /padding: var\(--p\) var\(--p\) var\(--footer\)/);
assert.match(footer, /margin: 0 0 calc\(-1 \* var\(--footer\)\)/);
assert.match(pip, /flex: none/);
assert.match(pip, /width: max-content/);
assert.doesNotMatch(footer, /ellipsis|overflow: hidden/);
for (const lang of Object.keys(LANGUAGES) as (keyof typeof LANGUAGES)[]) {
  await setLanguage(lang);
  const label = bars.ownerDocument.querySelector<HTMLElement>('#bombpip > span')!;
  for (const key of ['DASH 3', 'PARRY 3', 'BOMB', 'STORM', 'METEOR', 'FREEZE', 'B.HOLE', 'ULT', 'GO!', 'REWIND']) {
    label.textContent = localize(key);
    assert.ok(label.textContent.trim().length, lang + ' has a label for ' + key);
    assert.equal(getComputedStyle(label).whiteSpace, 'nowrap');
  }
}
await setLanguage('en');

// Hud sets data-v3-quiet attributes cleanly on calm transitions
hud.setVisible(true);
hud.setLoadout([{ id: 'buster', icon: '•', color: '#41a6f6', level: 1, max: false, name: 'Buster', kind: 'weapon', slot: 'left' }]);
hud.setMinimap({ half: 50, me: { x: 0, z: 0, color: '#fff' }, mates: [], boss: null, elites: [], chests: [], portal: null });
const hudState = {
  hp: 100, maxHp: 100, dash01: 1, dashStock: 3, dashMax: 3, bomb01: 1, special: 'BOMB',
  score: 100, combo: 0, multiplier: 1, combo01: 0, stage: 1, level: 1, xp01: 0.2,
  timeLeft: 200, kills: 5, gold: 10, gears: 0, boss: null,
  spice: [{ text: '★ OPEN 3 CHESTS 0/3', kind: 'challenge' as const }],
  lowHp: false,
};
hud.update(hudState, 0.25);
assert.equal(hudRoot.querySelector<HTMLElement>('#minimap')!.dataset.v3Quiet, '1', 'empty solo minimap marked quiet');
for (let i = 0; i < 30; i++) hud.update(hudState, 0.25);
assert.equal(hudRoot.querySelector<HTMLElement>('#goals')!.dataset.v3Quiet, '1', 'idle goals marked quiet');
assert.equal(hudRoot.querySelector<HTMLElement>('#loadout')!.dataset.v3Quiet, '1', 'idle loadout marked quiet');
const goals = hudRoot.querySelector<HTMLElement>('#goals')!;
const goal = document.createElement('div');
goal.id = 'objective';
goal.innerHTML = '<div class="h">1/2</div><div class="t">Carry</div><div class="s">Pick up</div>';
goals.prepend(goal);
const idle = () => { for (let i = 0; i < 30; i++) hud.update(hudState, 0.25); };
idle();
assert.equal(goals.dataset.v3Quiet, '1');
const instruction = goal.querySelector<HTMLElement>('.s')!;
assert.equal(getComputedStyle(instruction).display, 'none');
for (const [el, attr] of [[goal, 'data-hf-hot'], [goals, 'data-hf-open']] as const) {
  el.setAttribute(attr, '');
  assert.notEqual(getComputedStyle(instruction).display, 'none', attr + ' overrides quiet');
  el.removeAttribute(attr);
}
instruction.textContent = 'Get clear';
hud.update(hudState, 0.25);
assert.equal(goals.dataset.v3Quiet, '0', 'instruction alone wakes a carry objective');
const mate = { name: 'A', hp01: 0.75, down: false, left: false, color: '#fff' };
hud.setTeam([mate], []);
idle();
hud.setTeam([{ ...mate, hp01: 0.25 }], []);
hud.update(hudState, 0.25);
assert.equal(goals.dataset.v3Quiet, '0', 'equal-length changes to team health wake goals');
hud.setTeam([{ ...mate, down: true }], []);
idle();
assert.equal(goals.dataset.v3Quiet, '0', 'downed teammate stays urgent');
hud.setTeam([], []);
hud.setMinimap({ half: 50, me: { x: 0, z: 0, color: '#fff' }, mates: [], boss: { x: 5, z: 5 }, elites: [], chests: [], portal: null });
hud.update({ ...hudState, boss: { name: 'King Bopper', hp01: 0.9 } }, 0.25);
assert.equal(hudRoot.querySelector<HTMLElement>('#minimap')!.dataset.v3Quiet, '0', 'boss wakes minimap');
assert.equal(hudRoot.querySelector<HTMLElement>('#goals')!.dataset.v3Quiet, '0', 'boss wakes goals');

// Keep both the biome ornaments and the body inside the advertised contact radius.
const { enemyGeometry } = await import('../src/game/enemies');
const { ENEMIES } = await import('../src/data/enemies');
for (const d of Object.values(ENEMIES)) {
  if (d.model !== 'swarmer' && d.armour !== 'swarm') continue;
  for (const biome of ['meadow', 'neon', 'sky', 'peaks', 'magma'] as const) {
    const g = enemyGeometry(d, biome);
    assert.ok(g.userData.drawRadius > 0 && g.userData.drawRadius <= 1.101 * d.radius, d.id + ' in ' + biome);
  }
}

// A paused frame must not apply a second offset to already submitted instances.
const { presentCrowd } = await import('../src/render/lod');
const { outlineInstanced } = await import('../src/render/outlines');
const THREE = await import('three');
const scene = new THREE.Scene();
const centre = new THREE.Group();
centre.userData.crowdCentre = true;
const geometry = enemyGeometry(ENEMIES.swarmer).clone();
geometry.setAttribute('instanceFlash', new THREE.InstancedBufferAttribute(new Float32Array(2), 1));
const paint = new THREE.MeshBasicMaterial();
const crowd = new THREE.InstancedMesh(geometry, paint, 2);
assert.ok(outlineInstanced(crowd) && crowd.castShadow);
const pose = new THREE.Matrix4().makeTranslation(0.6, 0, 0);
crowd.setMatrixAt(0, pose);
crowd.setMatrixAt(1, new THREE.Matrix4().makeTranslation(10, 0, 0));
scene.add(centre, crowd);
presentCrowd(scene, 4);
const pushed = crowd.instanceMatrix.array[12];
assert.ok(pushed > 0.6 && pushed < 1.5);
assert.equal(pose.elements[12], 0.6);
assert.equal(crowd.instanceMatrix.array[28], 10);
presentCrowd(scene, 1);
assert.equal(crowd.instanceMatrix.array[12], pushed);
assert.equal(crowd.castShadow, false, 'early outline registration cannot give swarmers permanent boss shadows');
assert.equal(crowd.userData.major, false);

console.log('ok v3ui: key art WebP/alt coverage, HUD calm controller, strict pixel-art CSS, and menu/HUD DOM integration');

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dom } from './jsdomEnv';
import { LANGUAGES } from '../src/i18n';
import { en } from '../src/i18n/en';
import { ar } from '../src/i18n/ar';
import { es } from '../src/i18n/es';
import { fr } from '../src/i18n/fr';
import { ptBR } from '../src/i18n/pt-BR';
import { de } from '../src/i18n/de';
import { tr } from '../src/i18n/tr';
import { ENEMIES } from '../src/data/enemies';
import { HEROES } from '../src/data/heroes';
import { PETS } from '../src/data/pets';
import { HALLOWEEN_COSMETICS } from '../src/data/seasons';
import { RARITY } from '../src/data/rarity';
import { VOICE_TEXT } from '../src/audio/voiceText';
import { ANNOUNCER_LINES } from '../src/audio/captions';
import { correctedColor, applyColorblind } from '../src/render/colorblind';

const catalogs = { en, ar, es, fr, 'pt-BR': ptBR, de, tr };
// ENEMIES includes the stage, biome, secret, raid and mini-boss definitions.
// Maestro, Mirror Echo and generated nemeses take their names directly from the catalog.
const sharedNames = new Set([
  ...HEROES.map(hero => hero.name),
  ...Object.values(ENEMIES).map(enemy => enemy.name),
  ...PETS.filter(pet => pet.id !== 'none').map(pet => pet.name),
  ...HALLOWEEN_COSMETICS.filter(item => item.id === 'bat_pet').map(item => item.name),
  en['beat.maestro'], en['echo.name'], en['tips2.burrower.title'], en['text.infinishoot_3f8d7d'],
  ...Object.entries(en).filter(([key]) => /^hunt\.(first|title)\d+$/.test(key)).map(([, name]) => name),
].flatMap(name => [name, name.toUpperCase()]));
// An enemy name can also be a counter or a callout, e.g. "10 Swarmers" or "GOLDBUG!".
function isNameLabel(value: string): boolean {
  const name = value.replace(/^\d+ /, '').replace(/!$/, '');
  return sharedNames.has(name) || sharedNames.has(name.replace(/s$/i, ''));
}
const sharedSpellings = new Set(("&gt;|&lt;|+ Overdrive ⟪0⟫|ABC / abc|Buster|DJ VOLT|English|II|INFINI|SHOOT|" +
    "INFINISHOOT v⟪0⟫|INFINISHOOT ⟪0⟫A|K.O.!|LB RB|LT RT|MOD|MODS|MODS: ⟪0⟫|Mega Buster|" +
    "OVERDRIVE|OVERDRIVE ⟪0⟫|Omega|Overdrive|PVP|PvP|Rex|SS|WASD|WEBGL|WEBGPU|XP|" +
    "turn:relay.example.com:3478 user password|⟪0⟫ BPM").split('|'));
const acronyms = new Set(['MVP', 'DPS', 'DJ', 'HUD', 'OK']); // BOSS is shared in French, German and Turkish below.
const sameSpelling: Record<Exclude<keyof typeof catalogs, 'en'>, Set<string>> = {
  'ar': new Set(("&gt;|&lt;|1UP|1UP ⟪0⟫|ABC / abc|BKSP|ENTER|ESC|English|II|INFINI|INFINISHOOT|INFINISHOOT v⟪0⟫|" +
    "INFINISHOOT ⟪0⟫A|InfiniShoot|LB RB|LT RT|SHIFT|SHOOT|SS|VIEW|WASD|turn:relay.example.com:3478 user password").split('|')),
  'es': new Set(("ARENA|ASIA|AUDIO|BOT|COMBOS|Deflector|ECLIPSE|ESC|EVO|EXTRAS|Joystick|KOS|Katana|LAVA|Lava|NO|" +
    "Nanobots|Ping|Plasma|Rampage Rex · Redline|SEPIA|Superconductor|Supernova|TOTAL|VERTICAL|" +
    "· MOD|−⟪n⟫ s").split('|')),
  'fr': new Set(("Standard|Riposte|3 missiles.|5 missiles.|ARC|ARCADE|ASCENSION|Ascension|Ascension I|Ascension II|Ascension III|BONUS|BOSS|" +
    "BRONZE|BRUTES|BUNKER|Barrage|Bastion|Blizzard|CHAMPION|CODE|CODEX|COMBOS|EUROPE|Extinction|Fusions|GLACIER|" +
    "Halo|Impact|LOGO|MODE|MODES|Marathon|NAPALM|Napalm|ORANGE|PATRON|POSE|Patience|Patron|Pause|Ping|Ricochet|" +
    "Rose|SOUVENIRS|STYLE|Sax|Supernova|Triage|VERSION|VOLUME|VSYNC|ZONE A|ZONE B|ZOOM|· MAX|· MOD|⟪0⟫ PTS").split('|')),
  'pt-BR': new Set(("ARENA|ARSENAL|BRONZE|BRRR|COMBOS|ECLIPSE|ELITE|ESC|EVO|EXTRAS|Elite|HORIZONTAL|INFERNO|Katana|LAVA|" +
    "Lava|NORMAL|Ping|Plasma|Supernova|TOTAL|VERTICAL|VOLUME|deuteranopia|protanopia|tritanopia|⟪0⟫ PTS").split('|')),
  'de': new Set(("Elite|1UP|APRIL|ARENA|ARSENAL|AUDIO|AUGUST|AUTOPILOT|Alarm|BANNER|BONUS|BOOM|BOSS|BRONZE|BRRR|BUNKER|Bastion|" +
    "Blockade|CHAT|CODEX|Comebacks|ESC|EVO|EXTRAS|Echo|Evolution|FILTER|FROST|Frost|GOLD|Gold|HARDCORE|HYDRA ENGINE OFFLINE!|" +
    "HIGHLIGHTS|INFERNO|Inflation|JACKPOT|JITTER|Jackpots|Joystick|KOS|Katana|LAVA|LOBBY|LOGO|" +
    "Lava|Marathon|Momentum|NAPALM|NOVEMBER|Nanobots|Napalm|Obsidian|Online|Orbit|Overkill|" +
    "PHASE ⟪0⟫ / ⟪1⟫|PILOT|Pause|Pilot · ⟪name⟫|Ping|Plasma|REGION: ⟪0⟫|Rose|" +
    "SEPIA|STANDARD|STATUS|Splitter|Standard|Supernova|TANK|TEAM|Team|Triage|UFO|" +
    "Ultramarathon|VERSION ⟪0⟫|VERSUS|VIDEO|VSYNC|Version ⟪version⟫|Veteran|Volt Buster|WIND|" +
    "Workshop|ZONE A|ZONE B|ZOOM|· MAX|⟪0⟫ GOLD").split('|')),
  'tr': new Set(("1UP|1UP ⟪0⟫|ARENA|BONUS|BOSS|BOT|BRRR|ESC|Katana|LOGO|METEOR|Meteor|NORMAL|Pilot · ⟪name⟫|RETRO CRT|" +
    "UFO|VSYNC").split('|')),
};
// Credit strings are inserted as HTML. Count entities, including duplicates, even when reordered.
const validEntity = (token: string) => {
  if (!/^&(?:[a-z][a-z0-9]*|#\d+|#x[0-9a-f]+);$/.test(token)) return false;
  // In an attribute, an unknown complete name is preserved literally by the HTML parser.
  const box = document.createElement('div');
  box.innerHTML = `<i title="${token}"></i>`;
  const decoded = box.firstElementChild!.getAttribute('title');
  return decoded !== token && decoded !== '\uFFFD';
};
const entities = (s: string) => (s.match(/&(?:[a-z][a-z0-9]*|#[a-z0-9]*);?/gi) ?? []).sort();
const authoredRepeats = new Set(['YUM YUM!', 'Zoom zoom, gone!', 'HA HA HA!', 'GO GO GO!', 'HEE HEE!', 'Race start! Go go go!']);
// Pronouns and articles can legitimately be adjacent in prose in these languages.
const grammaticalPairs: Record<string, Set<string>> = { de: new Set(['sie', 'die', 'das']), fr: new Set(['vous', 'nous']) };
function wordLoop(text: string, lang: string): string | undefined {
  for (const run of text.toLocaleLowerCase(lang).normalize('NFC').matchAll(/[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*(?:\s+[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*)+/gu)) {
    const words = run[0].split(/\s+/);
    for (let i = 0; i < words.length; i++) {
      for (let size = 1; i + 2 * size <= words.length; size++) {
        if (size === 1 && text.trim().split(/\s+/).length > 2 && words[i + 2] !== words[i] && grammaticalPairs[lang]?.has(words[i])) continue;
        const phrase = words.slice(i, i + size);
        if (phrase.every((word, j) => word === words[i + size + j])) return phrase.join(' ');
      }
    }
  }
}
const catalogIssues: string[] = [];
const keys = Object.keys(en).sort() as (keyof typeof en)[];
const slots = (text: string) => text.match(/⟪\w+⟫/g)?.sort() ?? [];
assert.deepEqual(Object.keys(catalogs).sort(), Object.keys(LANGUAGES).sort());
for (const lang of Object.keys(catalogs) as (keyof typeof catalogs)[]) {
  const catalog = catalogs[lang];
  // A missing key falls back to English at runtime (languages out of scope since 13 Dec 2026); stale keys still fail.
  assert.deepEqual(Object.keys(catalog).filter(k => !(k in en)), [], lang + ' has no stale keys');
  for (const key of keys) {
    const value = catalog[key];
    if (value === undefined) continue;
    const english = en[key];
    const found = entities(value);
    const issue = (why: string) => catalogIssues.push(`${lang}:${key} — ${why}: ${value}`);
    if (found.some(e => !validEntity(e)) || found.join() !== entities(english).join())
      issue('expected HTML entities ' + (entities(english).join(' ') || '(none)'));
    const repeat = wordLoop(value, lang);
    if (repeat && !authoredRepeats.has(english)) issue('repeated word or phrase "' + repeat + '"');
    if (/\btranslation(?:s)?\b|[üu]bersetzung/iu.test(value)) issue('translator note');
    if (lang !== 'en') {
      for (const fragment of ['closer hits', 'hits on burning', 'hits deal', 'shields you']) {
        if (english.toLowerCase().includes(fragment) && value.toLowerCase().includes(fragment)) issue('English gameplay phrase "' + fragment + '"');
      }
      // Compact labels on Controls share a fixed-width column with the two binding buttons.
      if (/^(?:move (?:up|down|left|right)|right click|left click|push to talk|run stats)$/i.test(english)
          && value.length > Math.max(18, english.length * 2.5)) issue('compact label exceeds its expansion budget');
    }
    assert(value.trim() && !/[▁�⁇]/.test(value), lang + ': ' + key);
    assert.deepEqual(slots(value), slots(en[key]), lang + ': ' + key);
    if (lang !== 'en' && value === en[key] && /[a-z]/i.test(value.replace(/⟪\w+⟫/g, ''))) {
      const shared = lang !== 'ar' && (isNameLabel(value) || acronyms.has(value) || sharedSpellings.has(value));
      if (!shared && !sameSpelling[lang].has(value)) issue('unchanged English');
    }
  }
  if (lang !== 'en') {
    for (const key of ['polish.fire', 'polish.charge', 'polish.pumpkinIntro', 'mx.hardRule',
      'difficulty.normal', 'beat.help', 'echo.brief', 'asc.20.rule', 'world.setup'] as const) {
      assert.notEqual(catalog[key], en[key], lang + ' needs localized copy for ' + key);
    }
  }
}

// Read the shipped manifest so adding a voice clip without its transcript fails this gate.
const pack: {voice: string[]} = JSON.parse(readFileSync('public/audio/manifest.json', 'utf8'));
const storyLines: Record<string, string> = {
  story_intro_1: en['story.intro1'], story_intro_2: en['story.intro2'],
  story_intro_3: en['story.intro3'], story_ending: en['story.endingVoice'], story_credits: en['story.thanks'],
};
const canonical = new Set(Object.values(en).map(s => s.toLowerCase()));
for (const id of pack.voice) {
  const text = id.startsWith('vo_') ? ANNOUNCER_LINES[id.slice(3)] : VOICE_TEXT[id] ?? storyLines[id];
  assert(text && canonical.has(text.toLowerCase()), id + ' needs a localizable transcript');
}

// Full-severity Machado matrices simulate the observer *after* the display correction.
const simulation = {
  protanopia: [[0.152286, 1.052583, -0.204869], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968880]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};
function simulatedLab(hex: string, mode: keyof typeof simulation): number[] {
  const srgb = hex.slice(1).match(/../g)!.map(c => parseInt(c, 16) / 255);
  const linear = correctedColor(srgb, mode).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = simulation[mode].map(row => Math.max(0, Math.min(1, row.reduce((sum, c, i) => sum + c * linear[i], 0))));
  // Linear sRGB to D65 CIELAB.
  const f = (v: number) => v > (6 / 29) ** 3 ? Math.cbrt(v) : v / (3 * (6 / 29) ** 2) + 4 / 29;
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const deltaE = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
for (const mode of ['protanopia', 'deuteranopia', 'tritanopia'] as const) {
  for (const palette of [Object.values(RARITY).map(r => r.color), ['#566c86', '#38b764', '#3b5dc9', '#ef7d57']]) {
    const lab = palette.map(hex => simulatedLab(hex, mode));
    for (let i = 0; i < lab.length; i++) for (let j = i + 1; j < lab.length; j++)
      assert(deltaE(lab[i], lab[j]) >= 35, `${mode}: ${palette[i]} and ${palette[j]} too similar`);
  }
  assert(deltaE(simulatedLab('#ffffff', mode), simulatedLab('#5d275d', mode)) >= 70, mode + ' magma telegraph');
  applyColorblind(mode);
  assert(document.documentElement.style.filter.includes(mode));
  assert(document.querySelector('#settings-color-' + mode + ' feColorMatrix'));
  for (const v of [0, 0.25, 0.75, 1]) {
    for (const channel of correctedColor([v, v, v], mode)) assert(Math.abs(channel - v) < 1e-6);
  }
}
applyColorblind('off');
assert.equal(document.documentElement.style.filter, '');
assert.equal(document.querySelectorAll('#settings-color-filters').length, 1);

const {a11yAudio, setCaptionSink} = await import('../src/audio/captions');
const {sayLine, resetVoices, voiceChannel} = await import('../src/audio/voices');
const subtitles: string[] = [];
setCaptionSink(c => subtitles.push(c.text));
a11yAudio.captions = true;
sayLine('boss_pumpking_intro', 20, 1, 1);
assert.deepEqual(subtitles, [VOICE_TEXT.boss_pumpking_intro], 'captions work before audio unlock');
resetVoices();
const { announcer, roundAnnouncement } = await import('../src/audio/announcer');
const { samples } = await import('../src/audio/samples');
const canPlay = samples.canPlay;
samples.canPlay = () => true; // Audio unlocked, recording still downloading.
assert(announcer.say('boss'));
assert.equal(subtitles.at(-1), ANNOUNCER_LINES.boss);
assert.equal(voiceChannel.current, 19, 'silent announcer claims the same priority as its recording');
sayLine('bark_rookie_level', 2, 1, 1);
assert.equal(subtitles.length, 2, 'a queued bark cannot cover the announcement');
announcer.reset();
resetVoices();
sayLine('boss_hydra_intro', 20, 1, 1);
assert.equal(subtitles.at(-1), VOICE_TEXT.boss_hydra_intro, 'unlocked bus with missing sample still captions dialogue');
assert.deepEqual([roundAnnouncement(1, false), roundAnnouncement(2, false), roundAnnouncement(3, true)]
  .map(id => ANNOUNCER_LINES[id]), ['Round one... Fight!', 'Ready... Go!', 'Final round!']);
samples.canPlay = canPlay;
resetVoices();
a11yAudio.captions = false;
sayLine('boss_pumpking_phase', 20, 1, 1);
assert.equal(subtitles.length, 3, 'captions can be turned off');
resetVoices();
setCaptionSink(null);

localStorage.setItem('infinishoot.keys.v1', JSON.stringify({fire: null, charge: [42], dash: ['KeyK', '']}));
const {ACTIONS, binds, rebind, resetBinds} = await import('../src/core/keybinds');
const {Input} = await import('../src/core/input');
const {promptText, promptHtml} = await import('../src/ui/prompts');
const input = new Input(document.querySelector('canvas')!);
assert.deepEqual(Object.keys(binds).sort(), ACTIONS.map(a => a.id).sort());
assert.deepEqual(binds.dash, ['KeyK', '']);
for (const action of ['fire', 'charge'] as const) {
  assert.deepEqual(binds[action], ['', '']);
  rebind(action, 0, 'KeyK');
  window.dispatchEvent(new dom.window.KeyboardEvent('keydown', {code:'KeyK'}));
  assert(input.actionDown(action) && input.actionPressed(action));
  assert.equal(promptText(action, 'kbm'), 'K');
  window.dispatchEvent(new dom.window.KeyboardEvent('keyup', {code:'KeyK'}));
  input.endStep();
  assert(!input.actionDown(action) && !input.actionPressed(action));
}
resetBinds();
assert.equal(promptText('fire', 'kbm'), 'LMB');
assert.equal(promptText('charge', 'kbm'), 'RMB');
const { TitleInput } = await import('../src/game/titlePlay');
const title = new TitleInput(input);
for (const action of ['fire', 'charge'] as const) {
  for (const menuKey of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'Backspace', 'Tab']) {
    rebind(action, 0, menuKey);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: menuKey }));
    assert(!title.actionDown(action) && !title.actionPressed(action), action + ' must ignore ' + menuKey);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: menuKey }));
    input.endStep();
  }
  rebind(action, 1, 'KeyK');
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK' }));
  assert(title.actionDown(action) && title.actionPressed(action), 'second non-menu binding still works');
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyK' }));
  input.endStep();
}
resetBinds();
const { Game, INPUT_EVERY } = await import('../src/game/game');
const { applySettings, settings } = await import('../src/game/settings');
const game = new Game(input, 16 / 9, document.getElementById('hud')!, document.getElementById('reticle')!);
game.role = 'client';
game.clientStart(42, 1, [{ name: 'Host' }, { name: 'Guest', hero: 'ronin' }]);
game.clientStage(1, 42);
const sent: boolean[] = [];
game.client = { send(m) { if (m.t === 'i') sent.push(m.c); } } as typeof game.client;
settings.chargeMode = 'toggle';
applySettings();
rebind('charge', 0, 'KeyK');
for (const event of ['keydown', 'keyup', 'keydown', 'keyup']) {
  window.dispatchEvent(new KeyboardEvent(event, { code: 'KeyK' }));
  game.stepN += INPUT_EVERY;
  game.clientUpdate(1 / 60);
}
assert.deepEqual(sent, [true, true, false, false], 'guest charge stays latched in outgoing packets until the next press');
assert(promptHtml('controls', 'kbm').includes('FIRE SECONDARY WEAPON (TOGGLE)'));
assert(promptHtml('padlegend', 'ps').includes('FIRE SECONDARY WEAPON (TOGGLE)'));
settings.chargeMode = 'hold';
applySettings();
assert(promptHtml('padlegend', 'xbox').includes('FIRE SECONDARY WEAPON (HOLD)'));

rebind('charge', 1, 'KeyL');
game.screens.show('controls');
const clear = document.querySelector<HTMLButtonElement>('[data-act=bind-clear][data-action=charge][data-slot="0"]')!;
assert(clear.hasAttribute('data-nav') && clear.getAttribute('aria-label')?.includes('K'));
const nav = game.screens.nav('controls');
(clear.previousElementSibling as HTMLButtonElement).focus();
window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' }));
game.screens.update(input, 1 / 60);
input.endStep();
window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight' }));
assert.equal(nav.element, clear);
window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
game.screens.update(input, 1 / 60);
input.endStep();
window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter' }));
assert.deepEqual(binds.charge, ['', 'KeyL']);
assert.equal(promptText('charge', 'kbm'), 'L');
const secondClear = document.querySelector<HTMLButtonElement>('[data-act=bind-clear][data-action=charge]')!;
(secondClear.previousElementSibling as HTMLButtonElement).focus();
input.virtual.active = true;
input.virtual.buttons[15] = true; // D-pad right, then A.
input.poll();
game.screens.update(input, 1 / 60);
assert.equal(nav.element, secondClear);
input.endStep();
input.virtual.buttons[15] = false;
input.virtual.buttons[0] = true;
input.poll();
game.screens.update(input, 1 / 60);
assert.equal(promptText('charge', 'kbm'), 'RMB');
resetBinds();
dom.window.close();
assert.equal(catalogIssues.length, 0, catalogIssues.join('\n'));
console.log('ok   seven complete catalogs, voice manifest, whole-screen palettes and weapon bindings');

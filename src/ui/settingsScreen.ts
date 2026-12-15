import type { Input } from '../core/input';
import { settings, SETTINGS_DEFAULTS, saveSettings, type Settings } from '../game/settings';
import { MenuNav } from './menu';
import type { Screens } from './screens';
import { promptHtml, promptState } from './prompts';
import { t, localize, LANGUAGES, onLanguageChange, localizeHtml } from '../i18n';

export const SETTINGS_TABS = ['VIDEO', 'AUDIO', 'CONTROLS', 'GAMEPLAY', 'ACCESSIBILITY', 'CO-OP'] as const;
export type SettingsTab = typeof SETTINGS_TABS[number];
export interface SettingRow {
  key: keyof Settings; label: string; desc: string; tab: SettingsTab;
  range?: readonly [number, number, number]; options?: readonly string[]; labels?: readonly string[];
}
export const commonSettings: Record<SettingsTab, readonly (keyof Settings)[]> = {
  GAMEPLAY: ['language', 'autoFire', 'tips'],
  CONTROLS: ['aimAssist', 'rumble'],
  VIDEO: ['graphics', 'windowMode', 'uiScale'],
  AUDIO: ['volume', 'musicVolume', 'sfxVolume'],
  ACCESSIBILITY: ['textScale', 'reduceScreenEffects', 'colorblindMode', 'captions'],
  'CO-OP': ['lobbyPublic', 'coopJoinable', 'voiceChat'],
};
const tabLabel = (tab: SettingsTab) => tab === 'GAMEPLAY' ? t('menus.game') : tab === 'CO-OP' ? t('menus.net') : localize(tab);
const rows: SettingRow[] = [];
function row(tab: SettingsTab, key: keyof Settings, label: string, desc: string, range?: SettingRow['range'], options?: readonly string[], labels?: readonly string[]): void {
  rows.push({ tab, key, label, desc, range, options, labels });
}
row('VIDEO', 'windowMode', 'WINDOW MODE', 'Desktop: windowed, fullscreen or borderless display. F11 toggles fullscreen.', undefined, ['windowed', 'fullscreen', 'borderless']);
row('VIDEO', 'resolutionScale', 'RESOLUTION SCALE', 'Scales the internal pixel resolution relative to QUALITY. Lower values reduce GPU work.', [50, 200, 25]);
row('VIDEO', 'frameCap', 'FRAME CAP', 'Presentation limit: 30, 60, 120 or unlimited. Simulation stays at 60 Hz. Browser refresh and VSync may limit the result.', undefined, ['30', '60', '120', 'unlimited']);
row('VIDEO', 'vsync', 'VSYNC', 'Desktop: synchronize presentation with the display. Restart the app to apply. Browsers always control synchronization.');
row('VIDEO', 'graphics', 'QUALITY', 'AUTO adjusts visual detail to keep the game running smoothly. POTATO is the lightest, for very old PCs.', [0, 4, 1], undefined, ['LOW', 'MEDIUM', 'HIGH', 'AUTO', 'POTATO']);
rows.push({ tab: 'VIDEO', key: 'renderer', get label() { return t('renderer.label'); }, get desc() { return t('renderer.help'); }, options: ['auto', 'webgpu', 'webgl'] });
row('VIDEO', 'highlightClips', 'HIGHLIGHT CLIPS', 'Keeps the last 15 seconds of silent gameplay for WebM export. Off on LOW/POTATO. Saves last until the next run.');
rows.push({ tab: 'VIDEO', key: 'batterySaver', get label() { return t('mobile.battery'); }, get desc() { return t('mobile.batteryDesc'); } });
rows.push({ tab: 'CONTROLS', key: 'touchOpacity', get label() { return t('mobile.opacity'); }, get desc() { return t('mobile.opacityDesc'); }, range: [25, 100, 5] });
rows.push({ tab: 'CONTROLS', key: 'touchAutoHide', get label() { return t('mobile.autoHide'); }, get desc() { return t('mobile.autoHideDesc'); } });
row('VIDEO', 'dynamicShadows', 'DYNAMIC SHADOWS', 'Real sun shadows for heroes, bosses and large props. HIGH quality only.');
row('VIDEO', 'retro', 'RETRO LOOK', 'Pixel-era colour depth, dithering and vertex wobble.', [0, 1, 0.1]);
row('VIDEO', 'glow', 'GLOW', 'Brightness of the soft glow around lights and effects.', [0, 1, 0.1]);
row('VIDEO', 'crt', 'CRT FILTER', 'Adds scanlines and darkens the screen edges.');
row('VIDEO', 'distortion', 'SHOCKWAVES', 'Heat shimmer and screen distortion. Reduce screen effects overrides this.');
row('VIDEO', 'nightStages', 'NIGHT STAGES', 'Allows night lighting on eligible stages.');
row('VIDEO', 'weather', 'WEATHER', 'Rain, snow and other weather particles.');
row('GAMEPLAY', 'weatherEffects', 'WEATHER EFFECTS', 'Combat weather events. In co-op, the host decides for everyone.');
row('VIDEO', 'animeLook', 'ANIME LOOK', 'Ink outlines, cel shading, speed lines and impact frames.');
row('VIDEO', 'uiScale', 'UI SCALE', 'Scales entire HUD panels and menus; capped to fit your window.', [75, 150, 25]);
row('VIDEO', 'showFps', 'SHOW FPS', 'Shows the frame-rate counter.');
for (const [key, label, desc] of [
  ['volume', 'MASTER VOLUME', 'Volume of all game audio.'], ['musicVolume', 'MUSIC', 'Music bus volume.'],
  ['sfxVolume', 'EFFECTS', 'Weapons, enemies and gameplay effects.'], ['ambienceVolume', 'AMBIENCE', 'Environmental background audio.'],
  ['voiceVolume', 'VOICE', 'Hero voice volume.'], ['uiVolume', 'MENU SOUNDS', 'Menu navigation and selection sounds.'],
] as const) row('AUDIO', key, label, desc, [0, 1, 0.1]);
for (const [key, label, desc] of [
  ['interactiveMusic', 'WEAPON MUSIC LAYERS', 'Adds musical layers for your equipped weapons.'],
  ['adaptiveSilence', 'DRAMATIC MUSIC DIPS', 'Lowers music during dramatic moments.'],
  ['lowHealthAudio', 'LOW HEALTH AUDIO', 'Audio feedback when your life is low.'],
  ['headphones3d', 'HEADPHONES 3D AUDIO', 'Spatial audio intended for headphones.'],
  ['announcer', 'ANNOUNCER', 'Announcer calls during the run.'], ['heroVoices', 'HERO VOICES', 'Hero barks and voice lines.'],
  ['crowd', 'CROWD', 'Arena cheers, gasps and boos.'], ['radioDj', 'RADIO DJ', 'Radio host chatter between stages.'],
  ['petSounds', 'PET SOUNDS', 'Companion zap sounds.'],
] as const) row('AUDIO', key, label, desc);
row('CONTROLS', 'rumble', 'CONTROLLER RUMBLE', 'Controller vibration for hits and actions.');
row('CONTROLS', 'chargeMode', 'CHARGE MODE', 'HOLD: hold to charge, release to fire. TOGGLE: press to start, press again to release.', undefined, ['hold', 'toggle']);
row('CONTROLS', 'dashRunMode', 'DASH-RUN MODE', 'HOLD: keep holding to dash whenever ready. TOGGLE: press to repeat dashes, press again to stop. Menus cancel it.', undefined, ['hold', 'toggle']);
row('CONTROLS', 'rewindMode', 'REWIND MODE', 'HOLD: hold for 0.35 seconds to confirm. TOGGLE: one press activates or agrees to team rewind.', undefined, ['hold', 'toggle']);
row('CONTROLS', 'teamMoveMode', 'TEAM MOVE MODE', 'HOLD: hold for 0.35 seconds to confirm. TOGGLE: one press activates the team move or buys a revive.', undefined, ['hold', 'toggle']);
row('CONTROLS', 'aimAssist', 'AIM ASSIST', 'Gamepad and touch: gently turns aim toward the nearest visible enemy within 12 metres and 25 degrees.');
row('CONTROLS', 'mouseAimAssist', 'MOUSE AIM ASSIST', 'Optional soft aim correction for mouse. Off by default; independent of gamepad and touch.');
row('CO-OP', 'netOverlay', 'NETWORK STATS', 'Shows ping, packet loss and snapshot rate for every player in online games.');
row('GAMEPLAY', 'language', 'LANGUAGE', 'English · العربية · Español · Français · Português (Brasil) · Deutsch · Türkçe', undefined, Object.keys(LANGUAGES));
rows.push({ tab: 'GAMEPLAY', key: 'beatCombat', get label() { return t('beat.setting'); }, get desc() { return t('beat.help'); } });
row('GAMEPLAY', 'autoFire', 'AUTO-FIRE', 'Automatically fires the primary weapon with keyboard and mouse.');
row('GAMEPLAY', 'tips', 'FIRST-TIME TIPS', 'Shows help when you encounter a mechanic for the first time.');
row('GAMEPLAY', 'classicHud', 'FULL COMBAT HUD', 'Show the loadout, dash panel and extra objective details. In compact view, the ring shows dash segments and a gold charge arc.');
row('GAMEPLAY', 'damageNumbers', 'DAMAGE NUMBERS', 'AUTO: thins out in crowded fights. ALL: every hit. MINE: your hits only. OFF: hides hit numbers; important labels remain.', undefined, ['auto', 'all', 'mine', 'off']);
row('GAMEPLAY', 'dynamicCamera', 'DYNAMIC CAMERA', 'Automatic swarm zoom and cinematic camera moves.');
row('GAMEPLAY', 'bossIntros', 'BOSS INTROS', 'Boss entrance camera pans and title cards.');
row('GAMEPLAY', 'slowMo', 'SKILL SLOW-MO', 'Solo slow motion on perfect dashes and special moments.');
row('GAMEPLAY', 'deathReplay', 'DEATH REPLAY', 'Replays the final moments before the game-over screen.');
row('GAMEPLAY', 'cinematics', 'CINEMATICS', 'Choose full, shorter or no cinematic sequences.', undefined, ['full', 'short', 'off']);
row('GAMEPLAY', 'finishers', 'BOSS FINISHERS', 'Comic panels on a stage boss finishing blow.');
row('GAMEPLAY', 'portraitPops', 'CHARACTER POP-INS', 'Portraits for announcer calls, bosses and pings.');
// Resolve casual copy when read so live language switching also updates focus descriptions.
for (const [key, name] of [['gameSpeed', 'speed'], ['oneStick', 'oneStick'], ['assistDash', 'dash'], ['assistIframes', 'iframes'], ['assistDamage', 'damage'], ['assistBullets', 'bullets'], ['assistMagnet', 'magnet']] as const) {
  rows.push({ tab: 'ACCESSIBILITY', key, get label() { return t(`casual.${name}`); }, get desc() { return t(`casual.${name}Desc`); }, options: key === 'gameSpeed' ? ['100', '85', '70'] : undefined });
}
row('ACCESSIBILITY', 'colorblindMode', 'COLOUR VISION', 'Local colour assistance for the whole scene and UI: bullets, danger zones, rarity, team colours and elite glows.', undefined, ['off', 'protanopia', 'deuteranopia', 'tritanopia']);
row('ACCESSIBILITY', 'colorblind', 'ALT BULLET PALETTE', 'Legacy high-contrast enemy bullet colours. Kept separately so your saved preference is preserved.');
row('ACCESSIBILITY', 'textScale', 'TEXT SIZE', 'Enlarges text independently of panel and icon scale. Menus scroll when needed.', [100, 150, 25]);
row('ACCESSIBILITY', 'reduceScreenEffects', 'REDUCE SCREEN EFFECTS', 'Together: disables shake, distortion and speed streaks, and reduces flashes and UI motion. Keeps your individual preferences.');
row('ACCESSIBILITY', 'reduceFlash', 'REDUCE FLASHING', 'Softens flashes, lightning, impact frames and UI animation.');
row('ACCESSIBILITY', 'shake', 'SCREEN SHAKE', 'Camera shake strength. Reduce screen effects overrides this.', [0, 1.5, 0.25]);
row('ACCESSIBILITY', 'captions', 'CAPTIONS', 'Text captions for announcer and voice lines.');
row('ACCESSIBILITY', 'soundArrows', 'SOUND ARROWS', 'Screen-edge arrows point toward off-screen threat sounds.');
row('CO-OP', 'coopPool', 'SHARED REVIVE POOL', 'Host rule for the next run: the team shares a limited pool of lives.');
row('CO-OP', 'coopJoinable', 'JOIN IN PROGRESS', 'Host rule: friends may join or reconnect after a run starts.');
row('CO-OP', 'lobbyPublic', 'PUBLIC LOBBY', 'Lists hosted games in Browse Games when the online service is enabled.');
row('CO-OP', 'voiceChat', 'VOICE CHAT', 'Talk to teammates in online games. Turning it on asks for your microphone.');
row('CO-OP', 'voiceMode', 'VOICE MODE', 'PTT: hold the talk key (N by default, L3 on a pad) to speak. OPEN: your mic sends whenever you speak louder than MIC SENSITIVITY.', undefined, ['ptt', 'open'], undefined);
row('CO-OP', 'voiceSensitivity', 'MIC SENSITIVITY', 'Open mic: higher values pick up quieter speech (and more background noise). Try it with TEST MIC below.', [0, 1, 0.1]);
row('CO-OP', 'voiceChatVolume', 'VOICE CHAT VOLUME', 'Volume of your teammates\' voices.', [0, 1, 0.1]);
row('CO-OP', 'teamRadio', 'TEAM RADIO', 'ON: hear every teammate at full volume. OFF: voices fade with distance (quiet beyond 25 m) and pan to where the speaker stands.');
row('CO-OP', 'helpGhosts', 'HELP GHOSTS', 'Allows friends’ recorded help ghosts to appear in your runs.');
row('CO-OP', 'tetherVisual', 'BUDDY TETHER', 'Shows the energy link between nearby teammates. The link bonus stays when hidden.');
row('CO-OP', 'coopCamera', 'CO-OP CAMERA', 'TEAM: the camera also frames nearby teammates. ME: it follows only your hero (handy in big, spread-out teams).', undefined, ['team', 'me']);
row('AUDIO', 'mateWeapons', 'TEAMMATE WEAPONS', 'Volume of other players’ weapon sounds in co-op. Your own weapons always play in full.', [0, 1, 0.1]);
row('CO-OP', 'spectators', 'SPECTATORS', 'Host rule: up to 8 friends may watch your games (they join as spectators when the game is full or by choice).');
row('CO-OP', 'spectateOverlay', 'BROADCAST OVERLAY', 'When you watch a game: every player’s card down the side and a clean HUD for streaming.');
export const SETTINGS_ROWS: readonly SettingRow[] = rows;

/** Only the active tab's keys; never loadouts, identity, bindings or other tabs. */
export function resetSettingsTab(tab: SettingsTab, target: Settings = settings): void {
  for (const r of SETTINGS_ROWS) if (r.tab === tab) (target as unknown as Record<string, unknown>)[r.key] = SETTINGS_DEFAULTS[r.key];
}

export class SettingsScreen {
  readonly el = document.createElement('div');
  readonly nav: MenuNav;
  private tabIndex = 0;
  private description: HTMLElement;
  private panel: HTMLElement;
  private panels: HTMLElement[];
  get selectedTab(): number { return this.tabIndex; }
  private hint: HTMLElement;
  private lastFocus: Element | null = null;
  private hintMode: string | null = null;
  constructor(screens: Pick<Screens, 'addScreen' | 'show'>, back: () => void, controls: () => void) {
    injectSettingsCss();
    this.el.id = 'scr-settings';
    this.el.className = 'screen dim';
    this.el.setAttribute('aria-label', localize('Settings'));
    this.el.innerHTML = localizeHtml(`<h1>SETTINGS</h1><div class="settings-shell"><div class="settings-tabs" role="tablist" aria-label="Settings categories">${SETTINGS_TABS.map((tab, i) => `<button data-nav data-tab="${i}" role="tab" id="settings-tab-${i}" aria-controls="settings-panel-${i}">${tabLabel(tab)}</button>`).join('')}</div>${SETTINGS_TABS.map((_, i) => `<div id="settings-panel-${i}" class="menu settings" role="tabpanel" aria-labelledby="settings-tab-${i}"></div>`).join('')}<p id="settings-description" class="settings-description" aria-live="polite"></p><div class="settings-footer"><button data-nav data-reset>RESET TAB</button><button data-nav data-settings-back>BACK</button></div><p class="settings-hint"></p></div>`);
    this.panels = Array.from(this.el.querySelectorAll<HTMLElement>('[role=tabpanel]'));
    this.panel = this.panels[0];
    this.panels.forEach((panel, i) => {
      panel.innerHTML = localizeHtml(SETTINGS_ROWS.filter((r) => r.tab === SETTINGS_TABS[i]).map((r) => r.range
        ? `<label><span>${r.label} <b data-value="${r.key}"></b></span><input data-setting="${r.key}" aria-label="${r.label}" aria-describedby="settings-description" type="range" min="${r.range[0]}" max="${r.range[1]}" step="${r.range[2]}"></label>`
        : `<button data-setting="${r.key}" ${r.key === 'tips' ? 'data-act="ob-tips"' : ''} aria-describedby="settings-description">${r.label} <b data-value="${r.key}"></b></button>`).join('')
        + (SETTINGS_TABS[i] === 'CONTROLS' ? `<button data-touch-layout>${t('mobile.layout')}</button><button data-rebind aria-label="Rebind keyboard controls">REBIND KEYS…</button>` : '')
        + (SETTINGS_TABS[i] === 'GAMEPLAY' ? '<button data-act="ob-tips-reset" aria-label="Reset first-time tips">RESET TIPS</button>' : ''));
    });
    this.el.querySelector('[data-setting=gameSpeed]')!.insertAdjacentHTML('beforebegin', localizeHtml(`<h2 class="casual-assists-heading">${t('casual.heading')}</h2><p class="casual-assists-note">${t('casual.note')}</p>`));
    const touchLayoutButton = this.el.querySelector('[data-touch-layout]')!;
    touchLayoutButton.parentElement!.prepend(touchLayoutButton);
    this.panels.forEach((panel, i) => {
      const tab = SETTINGS_TABS[i];
      const advanced = document.createElement('div');
      advanced.className = 'settings-advanced';
      advanced.id = `settings-advanced-${i}`;
      const common = commonSettings[tab];
      const members = Array.from(panel.children);
      for (const child of members) {
        const control = child.matches('[data-setting]') ? child : child.querySelector('[data-setting]');
        if (common.includes(control?.getAttribute('data-setting') as keyof Settings) || child.matches('[data-rebind],[data-touch-layout]')) continue;
        advanced.append(child);
      }
      for (const key of [...common].reverse()) {
        const control = panel.querySelector<HTMLElement>(`[data-setting="${key}"]`)!;
        panel.prepend(control.closest('label') ?? control);
      }
      const toggle = document.createElement('button');
      toggle.dataset.advanced = '';
      toggle.setAttribute('aria-controls', advanced.id);
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = localize('+ ' + t('menus.advanced'));
      advanced.hidden = true;
      toggle.onclick = () => {
        advanced.hidden = !advanced.hidden;
        toggle.setAttribute('aria-expanded', String(!advanced.hidden));
        toggle.textContent = localize((advanced.hidden ? '+ ' : '− ') + t('menus.advanced'));
        this.selectTab(i, true);
      };
      panel.append(toggle, advanced);
    });
    this.description = this.el.querySelector('.settings-description')!;
    this.hint = this.el.querySelector('.settings-hint')!;
    this.nav = new MenuNav(this.el, { onBack: back });
    screens.addScreen('settings', this.el, this.nav);
    this.el.querySelector('[data-settings-back]')!.addEventListener('click', back);
    this.el.querySelector('[data-reset]')!.addEventListener('click', () => { resetSettingsTab(SETTINGS_TABS[this.tabIndex]); saveSettings(); this.sync(); this.description.textContent = localize(`${SETTINGS_TABS[this.tabIndex]} defaults restored.`); });
    this.el.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => this.selectTab(Number(b.dataset.tab))));
    this.el.addEventListener('focusin', (e) => this.describe(e.target as HTMLElement));
    this.el.addEventListener('keydown', (e) => {
      // MenuNav owns activation and arrows. Prevent native controls from applying a second step.
      if (['Enter', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
      if (e.key === 'Tab') {
        e.preventDefault();
        const items = Array.from(this.el.querySelectorAll<HTMLElement>('[data-nav]'));
        const next = (Math.max(0, items.indexOf(document.activeElement as HTMLElement)) + (e.shiftKey ? -1 : 1) + items.length) % items.length;
        this.nav.refresh(next); items[next].focus({ preventScroll: true }); items[next].scrollIntoView({ block: 'nearest' });
      }
    });
    this.el.addEventListener('mouseover', e => {
      const target = e.target as HTMLElement;
      this.describe(target.closest('label')?.querySelector('input') ?? target.closest('button,input'));
    });
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-setting]');
      if (!b) return;
      const r = SETTINGS_ROWS.find((x) => x.key === b.dataset.setting)!;
      if (r.key === 'tips') e.stopPropagation(); // The legacy onboarding delegate shares this action name.
      const values = settings as unknown as Record<string, unknown>;
      values[r.key] = r.options ? r.options[(r.options.indexOf(String(values[r.key])) + 1) % r.options.length] : !values[r.key];
      saveSettings(); this.sync();
    });
    this.el.addEventListener('input', (e) => {
      const inp = e.target as HTMLInputElement;
      if (!inp.dataset.setting) return;
      (settings as unknown as Record<string, unknown>)[inp.dataset.setting] = Number(inp.value);
      saveSettings(); this.sync();
    });
    this.el.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-rebind]')) controls(); });
    this.el.querySelector('[data-touch-layout]')!.addEventListener('click', () => screens.show('touchlayout'));
    this.el.querySelector('[data-value=language]')!.setAttribute('translate', 'no');
    onLanguageChange(() => { this.hintMode = null; this.sync(); this.describe(this.el.querySelector('.focused')); });
    this.selectTab(SETTINGS_TABS.indexOf('GAMEPLAY'));
  }
  selectTab(index: number, keepFocus = false): void {
    this.tabIndex = (index + SETTINGS_TABS.length) % SETTINGS_TABS.length;
    const tab = SETTINGS_TABS[this.tabIndex];
    this.el.querySelectorAll<HTMLElement>('[data-tab]').forEach((b, i) => { b.setAttribute('aria-selected', String(i === this.tabIndex)); b.classList.toggle('on', i === this.tabIndex); });
    this.panels.forEach((panel, i) => {
      panel.hidden = i !== this.tabIndex;
      panel.querySelectorAll<HTMLElement>('button, input').forEach((el) => {
        if (i === this.tabIndex && !el.closest('.settings-advanced[hidden]')) el.setAttribute('data-nav', '');
        else { el.removeAttribute('data-nav'); el.classList.remove('focused'); }
      });
    });
    this.panel = this.panels[this.tabIndex];
    if (!keepFocus) this.panel.scrollTop = 0;
    this.description.textContent = localize(`${tabLabel(tab)} · ${t('langs.settings.saved')}`);
    this.lastFocus = null;
    this.sync(); this.nav.refresh(keepFocus ? this.nav.focus : this.tabIndex);
    if (!keepFocus && !this.el.hidden) this.focusTab();
  }
  private focusTab(): void {
    this.el.querySelector<HTMLElement>(`[data-tab="${this.tabIndex}"]`)?.focus({ preventScroll: true });
  }
  open(): void {
    // Consent and voice modules insert their own controls after this screen is constructed.
    for (const panel of this.panels) {
      const advanced = panel.querySelector('.settings-advanced')!;
      for (const b of panel.querySelectorAll(':scope > button:not([data-setting],[data-advanced],[data-rebind],[data-touch-layout],[data-voice-open])')) advanced.append(b);
      const mic = panel.querySelector('[data-voice-open]');
      if (mic) panel.querySelector('[data-advanced]')!.before(mic);
    }
    this.selectTab(this.tabIndex);
  }
  sync(): void {
    this.el.querySelectorAll<HTMLElement>('[data-setting]').forEach((el) => {
      const r = SETTINGS_ROWS.find((x) => x.key === el.dataset.setting)!;
      const v = settings[r.key];
      const raw = r.key === 'gameSpeed' ? `${v}%` : r.key === 'language' ? LANGUAGES[settings.language] : r.labels ? r.labels[Number(v)] : typeof v === 'boolean' ? (v ? 'ON' : 'OFF') : r.range ? `${Number(v).toFixed(r.range[2] < 1 ? 2 : 0)}${r.key === 'textScale' || r.key === 'uiScale' || r.key === 'resolutionScale' ? '%' : ''}` : String(v).toUpperCase();
      const value = r.key === 'language' ? raw : localize(raw);
      this.el.querySelector(`[data-value="${r.key}"]`)!.textContent = localize(value);
      el.setAttribute('aria-label', `${localize(r.label)}: ${value}`);
      if (el instanceof HTMLInputElement) { el.value = String(v); el.setAttribute('aria-valuetext', value); }
      else if (typeof v === 'boolean') el.setAttribute('aria-pressed', String(v));
    });
  }
  private describe(el: HTMLElement | null): void {
    if (!el) return;
    const r = SETTINGS_ROWS.find((x) => x.key === el.dataset.setting);
    if (r) this.description.textContent = localize(r.desc);
    else if (el.hasAttribute('data-advanced')) this.description.textContent = t('menus.advancedDesc');
    else if (el.hasAttribute('data-reset')) this.description.textContent = t('langs.settings.resetDesc');
    else if (el.hasAttribute('data-rebind')) this.description.textContent = t('mobile.rebindDesc');
    else if (el.hasAttribute('data-touch-layout')) this.description.textContent = t('mobile.help');
    else if (el.hasAttribute('data-voice-open')) this.description.textContent = t('menus.micDesc');
    else if (el.textContent === t('menus.packs')) this.description.textContent = t('menus.packsDesc');
    else if (el.textContent === t('desktop.help')) this.description.textContent = t('menus.helpDesc');
    else if (el.textContent?.startsWith(t('playtest.share'))) this.description.textContent = t('playtest.explain');
    else if (el.textContent === t('playtest.delete')) this.description.textContent = t('menus.deleteDesc');
    else if (el.hasAttribute('data-settings-back')) this.description.textContent = t('langs.settings.backDesc');
    else if (el.dataset.act === 'ob-tips-reset') this.description.textContent = localize('Show first-time tips again as you encounter each mechanic.');
    else if (el.dataset.tab !== undefined) this.description.textContent = localize(`${tabLabel(SETTINGS_TABS[Number(el.dataset.tab)])} · ${t('langs.settings.saved')}`);
  }
  update(input: Input, dt: number): void {
    const tabFocused = this.el.querySelector('.focused')?.getAttribute('role') === 'tab';
    if (input.keyPressed('KeyQ') || input.padButtonPressed(4) || (tabFocused && input.keyPressed('ArrowLeft'))) this.selectTab(this.tabIndex - 1);
    else if (input.keyPressed('KeyE') || input.padButtonPressed(5) || (tabFocused && input.keyPressed('ArrowRight'))) this.selectTab(this.tabIndex + 1);
    else this.nav.update(input, dt);
    const focused = this.el.querySelector('.focused');
    if (focused !== this.lastFocus) {
      this.lastFocus = focused; this.describe(focused as HTMLElement);
      if (focused && (input.device === 'pad' || input.keyPressed('ArrowDown') || input.keyPressed('ArrowUp') || input.keyPressed('KeyW') || input.keyPressed('KeyS') || input.keyPressed('KeyQ') || input.keyPressed('KeyE'))) (focused as HTMLElement).focus({ preventScroll: true });
    }
    if (this.hintMode !== promptState.mode) {
      this.hintMode = promptState.mode;
      this.hint.innerHTML = localizeHtml(promptState.mode === 'kbm' ? `Q / E · ${t('langs.settings.switch')}` : promptState.mode === 'touch' ? t('langs.settings.touch') : `${promptHtml('dash')} / ${promptHtml('bomb')} · ${t('langs.settings.switch')}`);
    }
  }
}

function injectSettingsCss(): void {
  if (document.getElementById('settings-css')) return;
  const css = document.createElement('style'); css.id = 'settings-css';
  css.textContent = `
#scr-settings { padding:calc(6 * var(--p)); gap:calc(3 * var(--p)); justify-content:center; }
#scr-settings h1 { margin:0; font-size:42px; }
.settings-shell { width:min(880px, 100%); min-height:0; display:flex; flex-direction:column; gap:calc(4 * var(--p)); }
.settings-tabs { display:flex; flex-wrap:wrap; gap:calc(3 * var(--p)); justify-content:center; }
#scr-settings .settings-tabs button { font:12px var(--label); padding:calc(3 * var(--p)); flex:1 1 auto; min-width:0; min-height:44px; }
#scr-settings .settings-tabs button.on { --bg:var(--blue); --hi:var(--cyan); color:var(--white); }
#scr-settings .settings[hidden] { display:none; }
#scr-settings .settings { width:100%; min-width:0; max-height:46vh; min-height:110px; overflow-y:auto; padding:calc(4 * var(--p)); box-sizing:border-box; gap:calc(3 * var(--p)); align-items:stretch; }
#scr-settings .settings > button, #scr-settings .settings > label { width:100%; box-sizing:border-box; flex:0 0 auto; height:auto; min-height:44px; white-space:normal; font-size:21px; }
#scr-settings .settings label { display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; }
#scr-settings .settings button { display:flex; align-items:center; justify-content:space-between; gap:12px; text-align:left; }
#scr-settings .settings b { color:var(--yellow); margin-left:8px; }
#scr-settings .settings input { width:min(250px, 45%); min-width:100px; }
.settings-description { color:var(--cyan); font:20px/1.15 var(--font); margin:0; min-height:3.5em; padding:0 calc(4 * var(--p)); }
.settings-footer { display:flex; justify-content:space-between; gap:20px; padding:0 calc(4 * var(--p)); }
.settings-footer button { font-size:20px; min-height:44px; }
.settings-hint { text-align:center; margin:0; color:var(--mist); font:10px var(--label); }
#scr-settings [data-nav]:focus-visible { outline:calc(2 * var(--p)) solid var(--cyan); outline-offset:var(--p); }
@media(max-width:600px) { #scr-settings { padding:12px; } #scr-settings h1 { font-size:30px; } #scr-settings .settings-tabs button { font-size:9px; padding:8px; } .settings-shell { gap:10px; } .settings-description { font-size:18px; } }
@media(max-height:550px) { #scr-settings { justify-content:flex-start; overflow:auto; } #scr-settings .settings { max-height:38vh; } }
`;
  document.head.append(css);
}

const scaledRules = new WeakSet<CSSStyleDeclaration>();
let textObserver: MutationObserver | undefined;
/** Scale declared font sizes, not boxes or icons. Runs on stylesheet insertion, never per frame. */
export function applyTextScale(percent: number): void {
  if (typeof document === 'undefined') return;
  const value = Number.isFinite(percent) ? Math.max(100, Math.min(150, percent)) : 100;
  document.documentElement.style.setProperty('--text-scale', String(value / 100));
  const visit = (rules: CSSRuleList): void => {
    for (const rule of Array.from(rules)) {
      const style = (rule as CSSStyleRule).style;
      if (style && !scaledRules.has(style)) {
        const size = style.getPropertyValue('font-size');
        if (size && /(?:px|rem)$/.test(size)) { style.setProperty('font-size', `calc(${size} * var(--text-scale, 1))`, style.getPropertyPriority('font-size')); scaledRules.add(style); }
      }
      if ('cssRules' in rule) visit((rule as CSSGroupingRule).cssRules);
    }
  };
  for (const sheet of Array.from(document.styleSheets)) { try { visit(sheet.cssRules); } catch { /* cross-origin sheets cannot be inspected */ } }
  if (!textObserver && typeof MutationObserver !== 'undefined') {
    textObserver = new MutationObserver(() => applyTextScale(Number(document.documentElement.style.getPropertyValue('--text-scale')) * 100));
    textObserver.observe(document.head, { childList: true, subtree: true });
  }
}

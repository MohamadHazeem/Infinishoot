import { loadJson, saveJson } from './storage';

/**
 * Rebindable keyboard controls: each action has two key slots. Mouse buttons
 * and the gamepad keep their fixed layout. Escape always pauses and backs out
 * of menus, whatever is bound.
 */
export type Action = 'up' | 'down' | 'left' | 'right' | 'dash' | 'bomb' | 'pause' | 'autofire' | 'reroll' | 'ping' | 'parry' | 'ult' | 'team' | 'cash' | 'cashpick' | 'rewind' | 'interact' | 'trade' | 'clip' | 'talk' | 'fire' | 'charge';

export const ACTIONS: { id: Action; name: string }[] = [
  { id: 'up', name: 'Move up' },
  { id: 'down', name: 'Move down' },
  { id: 'left', name: 'Move left' },
  { id: 'right', name: 'Move right' },
  { id: 'fire', name: 'Fire primary weapon' },
  { id: 'charge', name: 'Fire secondary weapon' },
  { id: 'dash', name: 'Dash' },
  { id: 'bomb', name: 'Special' },
  { id: 'parry', name: 'Parry' },
  { id: 'ult', name: 'Ultimate' },
  { id: 'clip', name: 'Save last 15 seconds' },
  { id: 'rewind', name: 'Rewind time' },
  { id: 'pause', name: 'Pause' },
  { id: 'autofire', name: 'Auto-fire' },
  { id: 'reroll', name: 'Reroll cards' },
  { id: 'ping', name: 'Ping (co-op)' },
  { id: 'team', name: 'Team move (co-op)' },
  { id: 'interact', name: 'Carry teammate (co-op)' },
  { id: 'cash', name: 'Cash in combo' },
  { id: 'cashpick', name: 'Cash-in choice' },
  { id: 'trade', name: 'Trade (co-op)' },
  { id: 'talk', name: 'Push to talk (voice chat)' },
];

const DEFAULTS: Record<Action, [string, string]> = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  fire: ['', ''],
  charge: ['', ''],
  dash: ['Space', 'ShiftLeft'],
  bomb: ['KeyQ', 'KeyE'],
  parry: ['KeyC', ''],
  ult: ['KeyV', ''],
  clip: ['KeyJ', ''], // clips lane: save the last 15 s (H is carry)
  rewind: ['KeyB', ''],
  pause: ['KeyP', ''],
  autofire: ['KeyF', ''],
  reroll: ['KeyR', ''],
  ping: ['KeyG', ''],
  team: ['KeyT', ''],
  cash: ['KeyX', ''],
  cashpick: ['KeyZ', ''],
  interact: ['KeyH', ''], // coopplay lane: carry a downed teammate / put them or the bomb down
  trade: ['KeyY', ''],
  talk: ['KeyN', ''],
};

/** Gamepad buttons (standard mapping) for the skill actions: B parries; L3 or R3 fires the ultimate. */
export const PAD_PARRY = [1];
export const PAD_ULT = [10, 11];
/** Gamepad: D-pad down fires the co-op team move. */
export const PAD_TEAM = [13];
/** Gamepad: D-pad right cashes in the combo, D-pad left switches the cash-in choice (src/game/systems/gameplay.ts). */
export const PAD_CASH = [15];
export const PAD_CASHPICK = [14];
/** Gamepad: D-pad up rewinds time (src/game/systems/time.ts). */
export const PAD_REWIND = [12];
/** Gamepad: hold L3 to talk while VOICE CHAT is on in push-to-talk mode (the ultimate then stays on R3; src/net/voice.ts). */
export const PAD_TALK = [10];

const KEY = 'keys.v1';

const saved = loadJson<Record<string, unknown>>(KEY, {});
export const binds = { ...DEFAULTS };
for (const { id } of ACTIONS) {
  const pair = saved[id];
  binds[id] = Array.isArray(pair) && pair.length === 2 && pair.every(code => typeof code === 'string')
    ? [pair[0], pair[1]] : [...DEFAULTS[id]];
}

export function rebind(a: Action, slot: 0 | 1, code: string): void {
  // A key belongs to one action: clear it anywhere else first.
  for (const k of Object.keys(binds) as Action[]) {
    binds[k] = binds[k].map((c) => (c === code ? '' : c)) as [string, string];
  }
  binds[a][slot] = code;
  saveJson(KEY, binds);
}

export function resetBinds(): void {
  for (const k of Object.keys(DEFAULTS) as Action[]) binds[k] = [...DEFAULTS[k]];
  saveJson(KEY, binds);
}

/** "KeyQ" -> "Q", "ArrowUp" -> "UP", "ShiftLeft" -> "L-SHIFT". */
export function keyLabel(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return code.slice(5).toUpperCase();
  const map: Record<string, string> = { ShiftLeft: 'L-SHIFT', ShiftRight: 'R-SHIFT', ControlLeft: 'L-CTRL', ControlRight: 'R-CTRL', AltLeft: 'L-ALT', AltRight: 'R-ALT', Space: 'SPACE', Escape: 'ESC', Enter: 'ENTER', Tab: 'TAB', Backspace: 'BKSP' };
  return map[code] ?? code.toUpperCase();
}

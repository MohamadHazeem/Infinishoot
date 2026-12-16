/** Game modes and difficulty levels, picked on the MODE screen before a solo run. */
export type ModeId = 'standard' | 'endless' | 'bossrush' | 'daily' | 'weekly' | 'gauntlet' | 'raid' | 'abyss';

export interface ModeDef {
  id: ModeId;
  name: string;
  desc: string;
}

export const MODES: ModeDef[] = [
  { id: 'standard', name: 'Standard', desc: 'Survive each stage, beat the boss, take the portal. Endless stages.' },
  { id: 'endless', name: 'Endless', desc: 'One arena, no portals. A boss every 4 minutes, the shop between, and it never ends.' },
  { id: 'bossrush', name: 'Boss Rush', desc: 'Every boss, two laps. Remixed second lap, timed shops every two bosses, combat timer and splits.' },
  { id: 'gauntlet', name: 'Survival Gauntlet', desc: 'Endless arena. Waves 30s, mini-bosses 3m, bosses 6m. No shops, level-ups only. Time × kills.' },
  { id: 'raid', name: 'Raid', desc: 'A colossal three-headed engine. 1–8 heroes, AI role helpers, a 15-minute limit.' },
  { id: 'weekly', name: 'Weekly Challenge', desc: 'A shared UTC ISO-week seed, two wild rules, fixed Rookie kit. Your own weekly score table.' },
  { id: 'daily', name: 'Daily Challenge', desc: "Today's seed, Normal difficulty. Same arenas for everyone; beat your best of the day." },
];

export type DifficultyId = 'easy' | 'assist' | 'normal' | 'hard' | 'nightmare' | 'legend';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  desc: string;
  enemyHp: number;
  enemyDmg: number;
  enemyCount: number;
  score: number;
  /** Enemy damage growth per stage when it differs from directorTuning.dmgPerStage (src/game/director.ts). */
  dmgGrowth?: number;
  /** Achievement that unlocks it. */
  unlock?: string;
  /** Co-op only (2+ players in an online co-op run; trading lane: LEGEND). Hidden on the solo MODE screen. */
  coopOnly?: boolean;
}

export const DIFFICULTIES: DifficultyDef[] = [
  { id: 'easy', name: 'Easy', desc: 'Softer enemies, fewer of them. Score x0.6.', enemyHp: 0.7, enemyDmg: 0.6, enemyCount: 0.8, score: 0.6 },
  { id: 'assist', name: 'Assist', desc: 'Level-ups heal. Rewind and last stand recharge each stage. Score x1.', enemyHp: 1, enemyDmg: 1, enemyCount: 1, score: 1 },
  { id: 'normal', name: 'Normal', desc: 'One team rewind per run. Phoenix items can save each hero once per run. No last stand, comeback or level-up heal. Score x1.5.', enemyHp: 1.25, enemyDmg: 1.3, enemyCount: 1.1, score: 1.5 },
  { id: 'hard', name: 'Hard', desc: 'Stronger enemies, larger hordes. Score x2.2.', enemyHp: 2, enemyDmg: 1.6, enemyCount: 1.3, score: 2.2, dmgGrowth: 0.4 },
  { id: 'nightmare', name: 'Nightmare', desc: 'Relentless hordes. Score x3.23.', enemyHp: 2.86, enemyDmg: 1.97, enemyCount: 1.47, score: 3.23, dmgGrowth: 0.4, unlock: 'hard_stage3' },
  // Trading lane (src/game/trading.ts `legendTuning`): co-op only; these base numbers are rescaled for 2/3/4+ players at run start.
  { id: 'legend', name: 'Legend', desc: 'Co-op only, above Nightmare. Bonus relic per boss, a gear per clear. Score x4.4.', enemyHp: 3.71, enemyDmg: 2.34, enemyCount: 1.64, score: 4.4, dmgGrowth: 0.4, unlock: 'hard_stage3', coopOnly: true },
];

export const DIFF_BY_ID = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d])) as Record<DifficultyId, DifficultyDef>;
export const MODE_BY_ID = Object.fromEntries(MODES.map((m) => [m.id, m])) as Record<ModeId, ModeDef>;

// Only the unlocked Play menu advertises this post-game mode.
MODE_BY_ID.abyss = { id: 'abyss', name: 'The Abyss', desc: 'Survive each floor for 45 seconds. A new weekly mutation stacks on every floor.' };

export function hasSafetyNets(id: DifficultyId): boolean {
  return id === 'easy' || id === 'assist';
}

export function savedDifficulty(value: unknown): DifficultyId {
  return typeof value === 'string' && Object.hasOwn(DIFF_BY_ID, value) ? value as DifficultyId : 'normal';
}

/** Kill drops, hits and XP use exported numeric tuning objects. Scope their reads to the
 * synchronous host action so independent games and nested Mod callbacks keep their own rules. */
export let assistedAction = false;
export function withDifficulty<G extends { difficulty: DifficultyDef }, Args extends unknown[], R>(
  action: (this: G, ...args: Args) => R,
): (this: G, ...args: Args) => R {
  return function () {
    const previous = assistedAction;
    assistedAction = hasSafetyNets(this.difficulty.id);
    try { return Reflect.apply(action, this, arguments); }
    finally { assistedAction = previous; }
  };
}

/** The daily board, seeds and weekly rotations share the UTC boundary. */
export function today(epoch = Date.now()): string {
  return new Date(epoch).toISOString().slice(0, 10);
}

/** The board always uses the UTC key. Omit the date while it is tomorrow locally. */
export function dailyRotation(epoch = Date.now()) {
  const now = new Date(epoch);
  const day = today(epoch);
  const localDay = today(epoch - now.getTimezoneOffset() * 60000);
  const minutes = 1440 - now.getUTCHours() * 60 - now.getUTCMinutes();
  const pad = (n: number) => String(n).padStart(2, '0');
  return { day, showDate: day <= localDay, remaining: `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}` };
}

/** The same seed for everyone on a given day. */
export function dailySeed(date = today()): number {
  let h = 2166136261;
  for (const c of date) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

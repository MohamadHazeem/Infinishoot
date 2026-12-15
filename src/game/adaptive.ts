// Inert view contract for the nemesis HUD. Keep old labels resolvable without
// tracking damage families, mutating spawns or sending resistance state.
export const damageFamilies = ['kinetic', 'fire', 'frost', 'shock', 'explosive', 'area', 'orbit', 'trail'] as const;
export const resistanceTuning = { step: 0 };

export class AdaptiveResistance {
  readonly thresholds: readonly number[] = [];
  readonly family = -1;
  levels(_uid: number): number { return 0; }
}

export function resists(_def: import('../data/enemies').EnemyDef): boolean { return false; }

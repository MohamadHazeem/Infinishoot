import type { Tag } from './tags';
import type { EnemyDef, Model } from './enemies';

export type Armour = 'plated' | 'ethereal' | 'shielded' | 'swarm';
export type WeakPoint = 'back' | 'core' | 'encounter';

export const armourTuning = {
  front: 0.6, rear: 1.5, arcCos: 0.5, plateLife: 0.28, plateCounter: 2,
  counter: 1.4, physical: 0.65, core: 1.5,
  // Put the socket on the cannon side when a foe faces the player. Both
  // ArmourView and the host use this signed fraction of body radius.
  coreOffset: -0.68, coreRadius: 0.36,
  recharge: 4, quietCueInterval: 0.35,
};

// One assignment per silhouette, shared by veterans and biome variants.
export const familyArmour: Partial<Record<Model, Armour>> = {
  charger: 'plated', soldier: 'plated', burrower: 'plated', snowball: 'plated',
  mirror: 'ethereal', ghost: 'ethereal', jellyfish: 'ethereal',
  shielder: 'shielded', swarmer: 'swarm', bee: 'swarm', bat: 'swarm',
};

// ArmourView reads only the definition and elite flag. Share a single bare
// variant per definition, without mutating the roster or changing the wire id.
// Enemy slots receive their canonical definition again when spawned.
const bare = new WeakMap<EnemyDef, EnemyDef>();
const intact = new WeakMap<EnemyDef, EnemyDef>();

export function withoutPlate(def: EnemyDef): EnemyDef {
  if (intact.has(def)) return def;
  let variant = bare.get(def);
  if (!variant) {
    variant = { ...def };
    bare.set(def, variant);
    intact.set(variant, def);
  }
  return variant;
}

export function intactDef(def: EnemyDef): EnemyDef {
  return intact.get(def) ?? def;
}

export function armourOf(def: EnemyDef, elite: boolean): Armour | undefined {
  if (intact.has(def)) return undefined;
  return def.armour ?? (elite && !def.hidden && !def.boss && !def.miniboss ? 'plated' : undefined);
}

export function countersArmour(tags: readonly Tag[], armour: Armour): boolean {
  switch (armour) {
    case 'plated': return tags.includes('explosive') || tags.includes('shock');
    case 'ethereal': return tags.includes('fire') || tags.includes('frost') || tags.includes('shock');
    case 'swarm': return tags.includes('area') || tags.includes('chain');
    case 'shielded': return false; // determined by the weapon slot
  }
}

export const armourTypes = ['plated', 'ethereal', 'shielded', 'swarm'] as const;

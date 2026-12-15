import type { TipDef } from '../game/tips';
import { localize } from '../i18n';

/**
 * First-time tips for the ground reactions (v3r6-chem lane): one per reaction, shown the first
 * time it happens near this machine's hero (detection: src/game/systems/chemistry.ts).
 * English only for now; other languages fall back to it. Titles stay canonical English: the tip
 * panel localizes them.
 */
export const CHEM_TIP_IDS = ['chemIce', 'chemArc', 'chemBrush', 'chemSteam'] as const;
export type ChemTipId = (typeof CHEM_TIP_IDS)[number];

export const CHEM_TIPS: Record<ChemTipId, TipDef> = {
  chemIce: {
    title: 'SLICK ICE',
    text: () => localize('Frost leaves ice on the ground. Enemies on it slide and cannot turn: knock them into a wall for a SPLAT. You slip a little too.'),
  },
  chemArc: {
    title: 'LIVE GROUND',
    text: () => localize('Lightning on ice or water electrifies the whole patch. Every enemy standing on it is Shocked and zapped. It never hurts heroes.'),
  },
  chemBrush: {
    title: 'BRUSHFIRE',
    text: () => localize('Fire runs along grass as a burning ribbon and sets enemies in its path alight. It burns out on its own after a few seconds.'),
  },
  chemSteam: {
    title: 'STEAM',
    text: () => localize('Fire on ice or water boils into a steam cloud. Enemy shooters cannot aim through it: put it between you and them.'),
  },
};

/**
 * v3-ui lane: original pixel-ink key art registry for menus (title, heroes, modes).
 * All assets live under `public/art/*.webp` (<= 250 KB each) and carry localized alt text.
 */
import { escapeHtml, localize, t } from '../i18n';

export interface KeyArtEntry {
  kind: 'title' | 'hero' | 'mode';
  id: string;
  file: string;
  width: number;
  height: number;
}

export const TITLE_KEY_ART: KeyArtEntry = {
  kind: 'title',
  id: 'title',
  file: 'title-keyart.webp',
  width: 1024,
  height: 768,
};

export const HERO_KEY_ART: Record<string, KeyArtEntry> = {
  rookie: { kind: 'hero', id: 'rookie', file: 'hero-rookie.webp', width: 448, height: 448 },
  bulwark: { kind: 'hero', id: 'bulwark', file: 'hero-bulwark.webp', width: 448, height: 448 },
  dash: { kind: 'hero', id: 'dash', file: 'hero-dash.webp', width: 448, height: 448 },
  ace: { kind: 'hero', id: 'ace', file: 'hero-ace.webp', width: 448, height: 448 },
  duelist: { kind: 'hero', id: 'duelist', file: 'hero-duelist.webp', width: 448, height: 448 },
  furnace: { kind: 'hero', id: 'furnace', file: 'hero-furnace.webp', width: 448, height: 448 },
  twin: { kind: 'hero', id: 'twin', file: 'hero-twin.webp', width: 448, height: 448 },
  ronin: { kind: 'hero', id: 'ronin', file: 'hero-ronin.webp', width: 448, height: 448 },
  tinker: { kind: 'hero', id: 'tinker', file: 'hero-tinker.webp', width: 448, height: 448 },
  medic: { kind: 'hero', id: 'medic', file: 'hero-medic.webp', width: 448, height: 448 },
  brawler: { kind: 'hero', id: 'brawler', file: 'hero-brawler.webp', width: 448, height: 448 },
};

export const MODE_KEY_ART: Record<string, KeyArtEntry> = {
  standard: { kind: 'mode', id: 'standard', file: 'mode-standard.webp', width: 768, height: 432 },
  endless: { kind: 'mode', id: 'endless', file: 'mode-endless.webp', width: 768, height: 432 },
  bossrush: { kind: 'mode', id: 'bossrush', file: 'mode-bossrush.webp', width: 768, height: 432 },
  gauntlet: { kind: 'mode', id: 'gauntlet', file: 'mode-gauntlet.webp', width: 768, height: 432 },
  raid: { kind: 'mode', id: 'raid', file: 'mode-raid.webp', width: 768, height: 432 },
  daily: { kind: 'mode', id: 'daily', file: 'mode-daily.webp', width: 768, height: 432 },
  weekly: { kind: 'mode', id: 'weekly', file: 'mode-weekly.webp', width: 768, height: 432 },
  abyss: { kind: 'mode', id: 'abyss', file: 'mode-abyss.webp', width: 768, height: 432 },
};

const MODE_FALLBACK: Record<string, string> = {
  trials: 'gauntlet',
  ascension: 'abyss',
};

export function allKeyArtEntries(): KeyArtEntry[] {
  return [TITLE_KEY_ART, ...Object.values(HERO_KEY_ART), ...Object.values(MODE_KEY_ART)];
}

export function artUrl(file: string): string {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${base.endsWith('/') ? base : base + '/'}art/${file}`;
}

export function heroArtEntry(id: string): KeyArtEntry {
  return HERO_KEY_ART[id] ?? HERO_KEY_ART.rookie;
}

export function modeArtEntry(id: string): KeyArtEntry {
  const key = MODE_FALLBACK[id] ?? id;
  return MODE_KEY_ART[key] ?? MODE_KEY_ART.standard;
}

export function titleArtHtml(): string {
  const e = TITLE_KEY_ART;
  const alt = escapeHtml(t('v3ui.titleArt'));
  return `<figure class="v3-title-art px"><div class="v3-art-frame"><img src="${artUrl(e.file)}" alt="${alt}" width="${e.width}" height="${e.height}" loading="lazy" decoding="async" fetchpriority="low" /></div></figure>`;
}

export function heroArtHtml(id: string, name: string, cls = 'v3-hero-art', decorative = false): string {
  const e = heroArtEntry(id);
  const alt = decorative ? '' : escapeHtml(t('v3ui.heroArt', { name: localize(name) }));
  const aria = decorative ? ' aria-hidden="true"' : '';
  return `<img class="${cls}" src="${artUrl(e.file)}" alt="${alt}"${aria} width="${e.width}" height="${e.height}" loading="lazy" decoding="async" />`;
}

export function modeArtHtml(id: string, name: string, cls = 'v3-mode-art', decorative = false): string {
  const e = modeArtEntry(id);
  const alt = decorative ? '' : escapeHtml(t('v3ui.modeArt', { name: localize(name) }));
  const aria = decorative ? ' aria-hidden="true"' : '';
  return `<img class="${cls}" src="${artUrl(e.file)}" alt="${alt}"${aria} width="${e.width}" height="${e.height}" loading="lazy" decoding="async" />`;
}

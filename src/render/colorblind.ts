/** Local presentation only: applied after composition to canvas AND DOM cues. */
export type ColorblindMode = 'off' | 'protanopia' | 'deuteranopia' | 'tritanopia';

/** Daltonization in linear sRGB. Add the primary channel error (original minus
 * its full-severity Machado simulation) back into RGB. The redistribution
 * weights separate the four authored rarity colours after simulated vision loss. */
function redistribute(error: readonly number[], weights: readonly number[]): number[] {
  return weights.flatMap((weight, row) => error.map((channel, col) => Number(row === col) + weight * channel));
}

export const COLORBLIND_MATRICES: Record<ColorblindMode, readonly number[]> = {
  off: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  protanopia: redistribute([0.847714, -1.052583, 0.204869], [-1, 0.5, 0.5]),
  deuteranopia: redistribute([-0.280085, 0.327499, -0.047414], [1.25, -1.5, -2]),
  tritanopia: redistribute([-0.004733, -0.691367, 0.696100], [1, -2, -1.75]),
};

/** The same linear-light SVG transform, for normalized sRGB swatches. */
export function correctedColor(rgb: readonly number[], mode: ColorblindMode): number[] {
  const m = COLORBLIND_MATRICES[mode];
  const linear = rgb.map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return [0, 1, 2].map(row => {
    const offset = row * 3;
    const c = Math.max(0, Math.min(1, m[offset] * linear[0] + m[offset + 1] * linear[1] + m[offset + 2] * linear[2]));
    return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  });
}

export function applyColorblind(mode: ColorblindMode): void {
  if (typeof document === 'undefined') return;
  if (mode === 'off' || !Object.hasOwn(COLORBLIND_MATRICES, mode)) {
    document.documentElement.style.filter = '';
    return;
  }
  if (!document.getElementById('settings-color-filters')) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'settings-color-filters';
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
    svg.innerHTML = `<defs>${Object.entries(COLORBLIND_MATRICES).map(([key, m]) => {
      const values = `${m.slice(0, 3).join(' ')} 0 0 ${m.slice(3, 6).join(' ')} 0 0 ${m.slice(6).join(' ')} 0 0 0 0 0 1 0`;
      return `<filter id="settings-color-${key}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${values}"/></filter>`;
    }).join('')}</defs>`;
    document.body.append(svg);
  }
  // A single final composite includes every current/future lane's cues, even inline DOM colours.
  document.documentElement.style.filter = `url("#settings-color-${mode}")`;
}

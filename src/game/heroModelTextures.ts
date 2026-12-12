import * as THREE from 'three';

/**
 * Small (32x32) nearest-neighbour hand-painted multiplicative surface textures
 * for hero armour, undersuit, hair, skin and core gems.
 *
 * Values stay intentionally bright and subtly hue-shifted (warm top highlights,
 * delicate cool-lavender shadows) so multiplying by `uColor` preserves every
 * SkinDef, co-op player team tint and Sweetie 16 customisation swatch cleanly
 * with crisp Mega Man Legends cel-toy charm.
 */
export interface HeroPaintMaps {
  armor: THREE.CanvasTexture;
  armorDark: THREE.CanvasTexture;
  accent: THREE.CanvasTexture;
  suit: THREE.CanvasTexture;
  hair: THREE.CanvasTexture;
  skin: THREE.CanvasTexture;
  gem: THREE.CanvasTexture;
}

type Painter = (g: CanvasRenderingContext2D, s: number) => void;

function paint32(draw: Painter): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  draw(g, 32);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const px = (g: CanvasRenderingContext2D, x: number, y: number, c: string, w = 1, h = 1) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};

/** Deterministic micro-dapple so textures carry a soft hand-brushed feel instead of noise. */
function brushDabs(g: CanvasRenderingContext2D, palette: string[], seed: number, count: number, len = 3): void {
  let s = seed >>> 0;
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s;
  };
  for (let i = 0; i < count; i++) {
    const x = next() % 30;
    const y = 3 + (next() % 24);
    const w = 1 + (next() % len);
    px(g, x, y, palette[next() % palette.length], w, 1);
  }
}

let cached: HeroPaintMaps | null = null;

/** Shared cached 32x32 hand-painted hero texture set (zero per-hero allocation). */
export function heroPaintMaps(): HeroPaintMaps {
  if (cached) return cached;

  // Glossy painted ceramic-enamel hero armour: luminous sunlit rim, crisp subtle bevel seam & tiny corner rivets.
  const armor = paint32((g, s) => {
    px(g, 0, 0, '#eef1f8', s, s);
    px(g, 0, 0, '#ffffff', s, 5);
    px(g, 0, 5, '#f7f8fc', s, 5);
    px(g, 0, 18, '#e3e7f3', s, 6);
    px(g, 0, 24, '#c1cce7', s, 5);
    // Offset the bright edge to the left of the crown centre seam.
    for (let j = 0; j < 6; j++) {
      px(g, 4 + j, 5 + j, '#ffffff', 4, 1);
      px(g, 22 + j, 6 + j, '#d7e1f5', 2, 1);
    }
    px(g, 0, 29, '#9daed6', s, 3);
    brushDabs(g, ['#f8f9fd', '#e6ebf6', '#eef2fa', '#dce2f1'], 101, 26, 4);
    // Crisp specular edge glint near top bevel (reads cleanly like painted PS1 cel art).
    px(g, 2, 2, '#ffffff', 12, 2);
    px(g, 18, 2, '#ffffff', 6, 1);
    // Delicate painted armour panel seam + highlight lip underneath.
    px(g, 0, 15, '#a6b5d6', s, 1);
    px(g, 0, 16, '#fbfcff', s, 1);
    px(g, 15, 0, '#ccd4e6', 1, 15);
    px(g, 16, 1, '#fafbff', 1, 14);
    // Tiny painted rivets near seams.
    for (const [rx, ry] of [[3, 12], [12, 12], [19, 12], [28, 12], [5, 20], [26, 20]]) {
      px(g, rx, ry, '#b8c3dc', 2, 1);
      px(g, rx, ry - 1, '#ffffff', 1, 1);
    }
  });

  // Secondary trim plate: tight diagonal painted brush sheen & mechanical step groove.
  const armorDark = paint32((g, s) => {
    px(g, 0, 0, '#e5e9f4', s, s);
    px(g, 0, 0, '#f8f9fd', s, 4);
    px(g, 0, 22, '#cfd7ea', s, 10);
    for (let i = -s; i < s; i += 8) {
      for (let t = 0; t < s; t += 2) px(g, (i + t + s) % s, t, '#eef1fa', 2, 2);
    }
    px(g, 0, 10, '#bcc6de', s, 1);
    px(g, 0, 11, '#f4f6fc', s, 1);
    px(g, 0, 24, '#b8c2da', s, 1);
    brushDabs(g, ['#f1f4fb', '#d7dfef', '#c9d2e6'], 207, 18, 3);
  });

  // Warm lacquer / brass accent trim: bright diagonal comic sheen band for crisp gold & cream accents.
  const accent = paint32((g, s) => {
    px(g, 0, 0, '#f1f2f7', s, s);
    px(g, 0, 0, '#ffffff', s, 6);
    px(g, 0, 23, '#dcdfec', s, 6);
    px(g, 0, 29, '#c89379', s, 3);
    for (let y = 0; y < s; y++) {
      const sx = (26 - y + s) % s;
      px(g, sx, y, '#ffffff', 4, 1);
      px(g, (sx + 4) % s, y, '#f9faff', 2, 1);
    }
    px(g, 0, 1, '#ffffff', s, 1);
    px(g, 0, 30, '#ffe1aa', s, 1);
  });

  // Ribbed athletic tech-fabric undersuit.
  const suit = paint32((g, s) => {
    px(g, 0, 0, '#e2e6f2', s, s);
    for (let y = 0; y < s; y += 4) {
      px(g, 0, y, '#eff2fa', s, 1);
      px(g, 0, y + 2, '#d2d8ea', s, 2);
    }
    for (let x = 0; x < s; x += 8) {
      px(g, x, 0, '#cad1e5', 1, s);
    }
    brushDabs(g, ['#eaeef8', '#d5dced'], 311, 16, 2);
  });

  // Hand-painted anime hair strands with bright Legends crown highlight ribbon.
  const hair = paint32((g, s) => {
    px(g, 0, 0, '#e4e7f2', s, s);
    for (let x = 0; x < s; x += 2) {
      const tone = x % 6 === 0 ? '#cfd5e8' : x % 4 === 0 ? '#eef0f8' : '#dde1ef';
      px(g, x, 0, tone, 2, s);
    }
    px(g, 0, 0, '#f3f4fa', s, 5);
    px(g, 0, 24, '#c7cee2', s, 8);
    // Scalloped glossy anime highlight streak across the upper fringe.
    for (let x = 0; x < s; x++) {
      const wave = (x % 8 < 4 ? x % 4 : 7 - (x % 8)) >> 1;
      px(g, x, 8 + wave, '#ffffff', 1, 3);
      px(g, x, 11 + wave, '#f3f5fb', 1, 1);
    }
  });

  // Creamy soft cel peach shading: spotless forehead & cheeks, faint warm-cool bounce near jaw.
  const skin = paint32((g, s) => {
    px(g, 0, 0, '#ffffff', s, 18);
    px(g, 0, 18, '#fbf6f7', s, 6);
    px(g, 0, 24, '#f3eaee', s, 5);
    px(g, 0, 29, '#e9dfe6', s, 3);
  });

  // Faceted jewel sheen for helmet fins and chest reactor core.
  const gem = paint32((g, s) => {
    px(g, 0, 0, '#eef0f8', s, s);
    px(g, 0, 0, '#ffffff', 18, 16);
    px(g, 18, 16, '#cfd5ea', 14, 16);
    px(g, 4, 4, '#ffffff', 9, 6);
    px(g, 0, 28, '#c0c7e0', s, 4);
  });

  cached = { armor, armorDark, accent, suit, hair, skin, gem };
  return cached;
}

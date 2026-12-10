import * as THREE from 'three';

/** Hero facial expression identifiers (kept backward-compatible with Player.updateFace & saves). */
export type Expression = 'normal' | 'blink' | 'focus' | 'happy' | 'hurt' | 'ko';

/** Subtle per-hero painted brow/eye personality presets sharing the Mega Man Legends style. */
export type HeroFaceStyle = 'bright' | 'bold' | 'sly' | 'sharp' | 'freckle' | 'gentle' | 'fierce';

export const EXPRESSIONS: readonly Expression[] = ['normal', 'blink', 'focus', 'happy', 'hurt', 'ko'];
export const HERO_FACE_STYLES: readonly HeroFaceStyle[] = ['bright', 'bold', 'sly', 'sharp', 'freckle', 'gentle', 'fierce'];

export const FACE_SIZE = 64;

const HERO_STYLE_MAP: Record<string, HeroFaceStyle> = {
  rookie: 'bright',
  bulwark: 'bold',
  dash: 'sly',
  ace: 'sharp',
  duelist: 'sharp',
  furnace: 'fierce',
  twin: 'sly',
  ronin: 'sharp',
  tinker: 'freckle',
  medic: 'gentle',
  brawler: 'bold',
};

export function heroFaceStyle(heroId: string | undefined): HeroFaceStyle {
  return (heroId && HERO_STYLE_MAP[heroId]) || 'bright';
}

const faceCache = new Map<string, THREE.Texture>();

function mixHex(hex: string, target: string, t: number): string {
  return '#' + new THREE.Color(hex).lerp(new THREE.Color(target), t).getHexString();
}

function drawFacePixels(g: CanvasRenderingContext2D, e: Expression, iris: string, style: HeroFaceStyle): void {
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  const ink = '#1a1c3c';
  const lashMid = '#2c2f5c';
  const sclera = '#ffffff';
  const scleraShade = '#cfe0fa';
  const irisRim = mixHex(iris, '#121633', 0.56);
  const irisMid = iris;
  const irisGlow = mixHex(iris, '#fff9cc', 0.52);
  const pupil = mixHex(iris, '#0d1026', 0.78);
  const browCol = style === 'bold' || style === 'fierce' ? '#1a1c3c' : '#2b1d38';
  const blush = '#ff859d';
  const blushHi = '#ffd6de';
  const lipLine = '#5b1930';
  const mouthDark = '#41112e';
  const tongue = '#ff6b81';
  const noseShade = '#c67d5b';
  const noseHi = '#fff2e4';

  const lx = 19; // hero's right eye (viewer left)
  const rx = 44; // hero's left eye (viewer right)

  const eyeSquint = style === 'sharp' ? 2 : style === 'fierce' ? 3 : style === 'sly' ? 1 : 0;
  const eyeExtraH = style === 'freckle' || style === 'gentle' || style === 'bright' ? 1 : 0;
  const browThick = style === 'bold' || style === 'fierce' ? 3 : 2;

  // Expressive curved Mega Man Legends anime eye with winged lash, shaded sclera & luminous lower iris.
  const openEye = (cx: number, side: -1 | 1, squint = 0, wide = 0) => {
    const top = 19 + squint + eyeSquint - wide;
    const bot = 39 + eyeExtraH;
    const h = Math.max(9, bot - top);
    const halfW = 7;

    // Rounded sclera fill.
    px(cx - halfW + 1, top + 1, sclera, halfW * 2 - 1, h - 1);
    px(cx - halfW, top + 3, sclera, halfW * 2 + 1, Math.max(4, h - 4));
    // Soft cool cast shadow beneath the upper lash.
    px(cx - halfW + 1, top + 2, scleraShade, halfW * 2 - 1, 3);
    px(cx - halfW, top + 3, scleraShade, halfW * 2 + 1, 2);

    // Tall glossy oval iris slightly biased inward for warm eye contact.
    const ix = cx - side;
    const iTop = Math.max(top + 2, 22 + Math.floor(squint * 0.65));
    const iBot = bot - 1;
    const ih = Math.max(6, iBot - iTop);
    px(ix - 5, iTop + 1, irisRim, 11, Math.max(4, ih - 2));
    px(ix - 4, iTop, irisRim, 9, ih);
    px(ix - 4, iTop + 1, irisMid, 9, Math.max(3, ih - 2));
    px(ix - 3, iTop + 2, irisMid, 7, Math.max(2, ih - 3));
    // Bright luminous lower anime crescent inside the iris.
    if (ih >= 7) {
      px(ix - 3, iBot - 4, irisGlow, 7, 2);
      px(ix - 2, iBot - 2, irisGlow, 5, 1);
    } else {
      px(ix - 2, iBot - 2, irisGlow, 5, 1);
    }
    // Deep oval pupil.
    const pTop = iTop + Math.max(2, Math.floor(ih * 0.28));
    const pH = Math.max(3, Math.floor(ih * 0.36));
    px(ix - 2, pTop, pupil, 5, pH);
    px(ix - 1, pTop - 1, pupil, 3, pH + 1);
    // Crisp twin specular catchlights (big upper-left pill, tiny lower-right sparkle).
    px(ix - 4, iTop + 1, '#ffffff', 3, 4);
    px(ix - 3, iTop + 1, '#ffffff', 4, 2);
    px(ix + 2, iBot - 4, '#ffffff', 2, 2);

    // Arched upper eyelid lash line with subtle tapered outer wing flick.
    px(cx - 5, top - 1, ink, 11, 2);
    px(cx - 7, top, ink, 15, 2);
    px(cx - 8, top + 2, lashMid, 2, 2);
    px(cx + 7, top + 2, lashMid, 2, 2);
    // Winged outer corner lash flick.
    const wingX = side < 0 ? cx - 9 : cx + 8;
    px(wingX, top + 1, ink, 2, 2);
    px(wingX - (side < 0 ? 0 : -1), top, lashMid, 1, 1);
    // Thin side framing line & soft broken lower lid arc (keeps faces friendly at 2x-4x scale).
    const outerX = side < 0 ? cx - halfW - 1 : cx + halfW;
    px(outerX, top + 3, ink, 2, Math.max(3, h - 5));
    const innerX = side < 0 ? cx + halfW : cx - halfW - 1;
    px(innerX, top + 3, lashMid, 1, Math.max(2, h - 7));
    px(cx - 5, bot, ink, 11, 1);
    px(cx - 3, bot + 1, lashMid, 7, 1);
    // Delicate upper lid crease line.
    px(cx - 4, top - 3, '#c88d72', 9, 1);
  };

  const closedEye = (cx: number, side: -1 | 1) => {
    px(cx - 7, 32, ink, 15, 2);
    px(cx - 5, 34, ink, 11, 1);
    px(cx - 8, 31, lashMid, 2, 2);
    px(cx + 7, 31, lashMid, 2, 2);
    px(side < 0 ? cx - 9 : cx + 8, 30, ink, 2, 1);
    px(cx - 4, 28, '#c88d72', 9, 1);
  };

  const happyEye = (cx: number, side: -1 | 1) => {
    // Bold joyous curved anime crescent ^
    px(cx - 4, 25, ink, 9, 3);
    px(cx - 6, 27, ink, 4, 3);
    px(cx + 3, 27, ink, 4, 3);
    px(cx - 8, 30, ink, 3, 3);
    px(cx + 6, 30, ink, 3, 3);
    px(side < 0 ? cx - 9 : cx + 8, 31, lashMid, 2, 2);
    px(cx - 3, 24, lashMid, 7, 1);
  };

  const hurtEye = (cx: number, side: -1 | 1) => {
    // Tight comic > < squeeze
    for (let i = 0; i < 6; i++) {
      const ox = cx - side * (5 - i * 1.5);
      px(ox - 1, 23 + i, ink, 4, 2);
      px(ox - 1, 35 - i, ink, 4, 2);
    }
    px(cx - side * 5, 29, lashMid, 3, 2);
  };

  const koEye = (cx: number) => {
    // Crisp chunky X with bright comic glint center
    for (let i = 0; i < 11; i++) {
      px(cx - 6 + i, 24 + i, ink, 3, 2);
      px(cx + 4 - i, 24 + i, ink, 3, 2);
    }
    px(cx - 1, 29, scleraShade, 2, 2);
  };

  const brow = (cx: number, side: -1 | 1, y: number, tilt: number) => {
    // tilt > 0 tilts inward edge DOWN (determined / fierce); tilt < 0 tilts inward edge UP (gentle / hurt)
    const segs = 6;
    for (let i = 0; i < segs; i++) {
      const u = i / (segs - 1); // 0 = inner, 1 = outer
      const bx = cx - side * (4 - i * 2.1);
      const by = y + (1 - u) * tilt - Math.sin(u * Math.PI) * 1.1;
      px(bx - 1, by, browCol, 3, browThick);
    }
  };

  // Rosy painted cheeks + specular manga gleam ticks (or cute Tinker freckles).
  const drawBlush = (strong = false) => {
    const bw = strong ? 9 : 7;
    const bh = strong ? 4 : 3;
    px(8, 41, blush, bw, bh);
    px(9, 40, blush, bw - 2, 1);
    px(56 - bw, 41, blush, bw, bh);
    px(57 - bw, 40, blush, bw - 2, 1);
    px(10, 41, blushHi, 2, 1);
    px(13, 42, blushHi, 1, 1);
    px(53, 41, blushHi, 2, 1);
    px(50, 42, blushHi, 1, 1);
    if (style === 'freckle') {
      for (const fx of [9, 12, 14, 49, 51, 54]) px(fx, 43, '#b86f50', 1, 1);
    }
  };

  // Subtle sculpted cel nose dot & lit highlight.
  const drawNose = () => {
    px(31, 39, noseShade, 3, 2);
    px(30, 38, noseHi, 2, 1);
  };

  const defaultTilt = style === 'gentle' ? -1.4 : style === 'fierce' ? 3.5 : style === 'bold' ? 1.8 : style === 'sly' ? 1.4 : style === 'sharp' ? 2.2 : 0.4;

  switch (e) {
    case 'normal':
      openEye(lx, -1, 0, 0);
      openEye(rx, 1, 0, 0);
      brow(lx, -1, 13, defaultTilt);
      brow(rx, 1, 13, style === 'sly' ? -0.6 : defaultTilt);
      drawNose();
      drawBlush(false);
      // Warm high-contrast smile lifted slightly so Rookie, Dash and Duelist read clearly at gameplay zoom.
      if (style === 'sly') {
        // Bold cheeky upturned racing smirk with crisp tooth flash (Dash, Twin).
        px(25, 44, lipLine, 12, 2);
        px(36, 43, lipLine, 4, 2);
        px(39, 42, lipLine, 2, 2);
        px(27, 46, lipLine, 11, 2);
        px(29, 48, lipLine, 7, 1);
        px(28, 45, '#ffffff', 8, 2);
        px(30, 47, tongue, 5, 1);
      } else if (style === 'fierce') {
        // Bold intense angled grit smirk (Furnace).
        px(24, 44, lipLine, 16, 2);
        px(25, 46, lipLine, 14, 3);
        px(27, 45, '#ffffff', 10, 2);
        px(31, 45, scleraShade, 2, 2);
      } else if (style === 'sharp') {
        // Crisp confident aristocratic side-grin (Duelist, Ace, Ronin).
        px(24, 45, lipLine, 13, 2);
        px(35, 44, lipLine, 4, 2);
        px(38, 43, lipLine, 2, 2);
        px(26, 47, lipLine, 11, 2);
        px(27, 46, mouthDark, 9, 1);
        px(32, 45, '#ffffff', 5, 1);
      } else {
        // Cheerful bright Legends open grin (Rookie, Bulwark, Tinker, Medic, Brawler).
        px(24, 43, lipLine, 16, 2);
        px(23, 42, lipLine, 2, 2);
        px(39, 42, lipLine, 2, 2);
        px(25, 45, lipLine, 14, 4);
        px(27, 49, lipLine, 10, 2);
        px(26, 45, '#ffffff', 12, 2);
        px(27, 47, mouthDark, 10, 1);
        px(28, 48, tongue, 8, 2);
      }
      break;
    case 'blink':
      closedEye(lx, -1);
      closedEye(rx, 1);
      brow(lx, -1, 16, -0.5);
      brow(rx, 1, 16, -0.5);
      drawNose();
      drawBlush(false);
      px(26, 45, lipLine, 12, 2);
      px(25, 44, lipLine, 2, 1);
      px(37, 44, lipLine, 2, 1);
      break;
    case 'focus':
      openEye(lx, -1, 6, 0);
      openEye(rx, 1, 6, 0);
      brow(lx, -1, 16, 4.6);
      brow(rx, 1, 16, 4.6);
      drawNose();
      drawBlush(false);
      // Clenched battle grit grin with bright teeth gleam.
      px(25, 44, lipLine, 14, 5);
      px(27, 45, '#ffffff', 10, 3);
      px(31, 45, scleraShade, 2, 3);
      break;
    case 'happy':
      happyEye(lx, -1);
      happyEye(rx, 1);
      brow(lx, -1, 11, -1.6);
      brow(rx, 1, 11, -1.6);
      drawNose();
      drawBlush(true);
      // Big radiant open anime laugh.
      px(23, 43, lipLine, 18, 2);
      px(24, 45, lipLine, 16, 6);
      px(26, 51, lipLine, 12, 2);
      px(25, 45, '#ffffff', 14, 2);
      px(26, 47, mouthDark, 12, 2);
      px(27, 48, tongue, 10, 3);
      px(29, 49, blushHi, 4, 1);
      break;
    case 'hurt':
      hurtEye(lx, -1);
      hurtEye(rx, 1);
      brow(lx, -1, 15, -3.5);
      brow(rx, 1, 15, -3.5);
      drawNose();
      drawBlush(true);
      // Comic blue panic glint near brow temple.
      px(52, 14, '#73eff7', 2, 5);
      px(51, 19, '#73eff7', 4, 3);
      px(52, 19, '#ffffff', 1, 2);
      // Wide wincing open gasp with tiny teeth highlights.
      px(25, 43, lipLine, 14, 9);
      px(26, 42, lipLine, 12, 1);
      px(26, 52, lipLine, 12, 1);
      px(27, 44, mouthDark, 10, 6);
      px(27, 44, '#ffffff', 10, 2);
      px(28, 49, tongue, 8, 2);
      break;
    case 'ko':
      koEye(lx);
      koEye(rx);
      brow(lx, -1, 15, -2.5);
      brow(rx, 1, 15, -2.5);
      drawNose();
      drawBlush(false);
      // Wobbly squiggle knocked-out mouth.
      for (let i = 0; i < 16; i++) {
        const wy = 46 + Math.round(Math.sin(i * 0.95) * 1.4);
        px(24 + i, wy, lipLine, 2, 2);
      }
      break;
  }
}

/** Painted anime face, 64x64 crisp nearest-neighbour pixel art on a transparent ground. */
export function faceTexture(e: Expression, iris: string, style: HeroFaceStyle = 'bright'): THREE.Texture {
  const key = `${e}|${iris}|${style}`;
  const hit = faceCache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = FACE_SIZE;
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  drawFacePixels(g, e, iris, style);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  faceCache.set(key, tex);
  return tex;
}

/** Render a horizontal 6-expression face sheet strip (384x64) for documentation and previews. */
export function renderFaceSheetCanvas(iris = '#2a9d4b', style: HeroFaceStyle = 'bright', skin = '#ffd7b0'): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = FACE_SIZE * EXPRESSIONS.length;
  cv.height = FACE_SIZE;
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.fillStyle = skin;
  g.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < EXPRESSIONS.length; i++) {
    const tex = faceTexture(EXPRESSIONS[i], iris, style);
    g.drawImage(tex.image as CanvasImageSource, i * FACE_SIZE, 0);
  }
  return cv;
}

import { DataTexture, LinearFilter } from 'three';

// A single horizontal strip for SpritePool. A transparent gutter lets bilinear
// sampling work even on the little 216p target. No image fetch or canvas readback.
export const enum Cell {
  Halo,
  Star,
  Needle,
  Meteor,
  Wake,
  Arc,
  Crown,
  Snow,
  Ribbon,
  Mist,
  Slime,
  Gear,
  Crystal,
  Pod,
  Fire,
}
export const fireFrames = 14;
export const cells = Cell.Fire + fireFrames;
const side = 64;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => x * x * (3 - 2 * x);

function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number): number {
  const i = Math.floor(x),
    j = Math.floor(y);
  const u = ease(x - i),
    v = ease(y - j);
  return (
    ((1 - u) * hash(i, j) + u * hash(i + 1, j)) * (1 - v) +
    ((1 - u) * hash(i, j + 1) + u * hash(i + 1, j + 1)) * v
  );
}

export function fireFrame(age: number): number {
  return Cell.Fire + Math.min(fireFrames - 1, Math.floor(clamp(age) * fireFrames));
}

let atlas: DataTexture | undefined;
export function vfxAtlas(): DataTexture {
  if (atlas) return atlas;
  const data = new Uint8Array(side * side * cells * 4);
  for (let frame = 0; frame < cells; frame++) {
    const k = (frame - Cell.Fire) / (fireFrames - 1);
    for (let j = 1; j < side - 1; j++)
      for (let i = 1; i < side - 1; i++) {
        const x = (2 * i + 1) / side - 1,
          y = (2 * j + 1) / side - 1;
        const r = Math.sqrt(x * x + y * y),
          angle = Math.atan2(y, x);
        const ax = Math.abs(x),
          ay = Math.abs(y);
        const fall = clamp(1 - r);
        const glow = fall * fall * (0.65 + 0.35 * fall);
        let a = 0,
          red = 1,
          green = 1,
          blue = 1;
        switch (frame) {
          case Cell.Halo:
            a = glow;
            break;
          case Cell.Star:
            a = clamp(1.3 * glow + clamp(1 - Math.min(ax, ay) * 22) * fall * 2.1);
            break;
          case Cell.Needle:
            a = clamp(2.6 - 3.5 * ax - 2.6 * ay);
            break;
          case Cell.Meteor: {
            const t = (y + 1) * 0.5;
            a = clamp((0.6 * t - ax) * 6) * t * clamp((1 - y) * 4);
            break;
          }
          case Cell.Wake:
            a = clamp(1 - Math.abs(ax - 0.43 + 0.31 * y) * 9) * fall * 2;
            break;
          case Cell.Arc:
            a = clamp(1 - Math.abs(x - 0.3 * Math.sin(y * 9)) * 7) * fall * 1.6;
            break;
          case Cell.Crown:
            a =
              clamp((0.79 - r) * 22) *
              clamp((r - 0.47) * 19) *
              clamp(4 - 6 * Math.abs(Math.sin(6 * angle)));
            break;
          case Cell.Snow:
            a = glow + clamp(1.2 - Math.abs(Math.sin(3 * angle)) * r * 7) * fall;
            break;
          case Cell.Ribbon: {
            // Two unequal, curved wind filaments, broadest in the middle.
            const u = x - 0.32 * Math.sin(4 * y);
            a =
              (clamp(1.6 - 12 * Math.abs(u)) + 0.58 * clamp(1.2 - 14 * Math.abs(u - 0.34))) * fall;
            break;
          }
          case Cell.Mist:
            a = fall * (0.3 + noise(3 * x, 4 * y) * 0.7);
            break;
          case Cell.Slime:
            a = clamp((0.75 + 0.1 * Math.sin(5 * angle) - r) * 16);
            red = green = blue = 0.7 + 0.3 * clamp((y - x) * 2);
            break;
          case Cell.Gear:
            a = clamp((0.72 + 0.12 * Math.sin(8 * angle) - r) * 22) * clamp((r - 0.32) * 20);
            break;
          case Cell.Crystal:
            a = clamp((0.9 - ax - ay) * 23);
            red = green = blue = x < 0 ? 1 : 0.65;
            break;
          case Cell.Pod: {
            // Enamel nose, inset cooling band, folded stabilizers and a
            // short pilot flame. Keep a navy contour against ice and smoke.
            const hull = Math.min(0.403 - ax, 0.89 - y - ax * 1.19, y + 0.49);
            const wing = Math.min(0.75 - ax, -y - 0.77 * ax + 0.18, y + 0.6);
            const shell = Math.max(hull, wing);
            const rim = shell < 0.085 || (wing > 0 && hull < 0.075);
            const heat = Math.min(0.29 - ax, y + 0.94 - ax * 1.2, -y - 0.38);
            if (shell < 0 && heat > 0) {
              a = 1;
              green = 0.41 + 0.5 * clamp(heat * 7);
              blue = 0.06;
            } else {
              a = clamp(shell * 28);
              const lit = x < -0.1 ? 1 : x < 0.13 ? 0.89 : 0.62;
              const band = y < -0.16 && y > -0.29 && hull > 0;
              const white = hull > 0 && y < 0.21 && y > -0.16;
              red = rim ? 0.065 : band ? 0.15 : lit;
              green = rim ? 0.08 : band ? 0.23 : white ? lit : lit * 0.53;
              blue = rim ? 0.18 : band ? 0.4 : white ? 1 : lit * 0.09;
            }
            break;
          }
          default: {
            // Advect two octaves up through an expanding envelope. First the
            // white core goes hollow, then the scalloped orange rim breaks apart.
            const u = x * (3.6 + 1.7 * k),
              v = y * 4.1 - k * 2.8;
            const f = noise(u, v) * 0.72 + noise(u * 2.4 + 6, v * 2.4 + k) * 0.28;
            const d = r + (f - 0.5) * (0.52 + 0.44 * k) + 0.056 * Math.cos(7 * angle);
            const heat = 1 - d + 0.14 * (1 - k) - k * k * 0.58;
            const hole = clamp((r + f * 0.48 - k * k * 1.25) * 8);
            a = clamp((0.77 - d) * 19) * hole * clamp((0.95 - r) * 10);
            red = 0.42 + 0.58 * clamp((heat - 0.23) * 7);
            green =
              0.055 +
              0.41 * clamp((heat - 0.41) * 17) +
              0.42 * clamp((heat - 0.57) * 13) +
              0.1 * clamp((heat - 0.8) * 10);
            blue = 0.06 + 0.16 * clamp((heat - 0.53) * 6) + 0.58 * clamp((heat - 0.8) * 8);
          }
        }
        const p = 4 * ((j * cells + frame) * side + i);
        data[p] = red * 255;
        data[p + 1] = green * 255;
        data[p + 2] = blue * 255;
        data[p + 3] = clamp(a) * 255;
      }
  }
  atlas = new DataTexture(data, cells * side, side);
  atlas.magFilter = atlas.minFilter = LinearFilter;
  atlas.needsUpdate = true;
  return atlas;
}

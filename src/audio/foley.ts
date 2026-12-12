import type { Material } from '../data/enemies';
import type { SynthKit } from './sfx';
import { playLaneWeapon } from './featureCues';

/** Layers share one spatial route and one lease. Offsets are short enough that
 * the transient still leads the recording on a cold device. */
export function report(k: SynthKit, id: string, p: number): void {
  switch (id) {
    case 'shoot':
    case 'buster':
    case 'drone':
    case 'bouncer': {
      const small = id === 'drone' || id === 'bouncer';
      const f = p * (small ? 1.5 : 1);
      k.noise(0.034, 0.23, 4750 * f, 1350, 1.15);
      k.tone('triangle', 810 * f, 140 * f, 0.093, 0.115);
      k.tone('sine', 225 * f, 79 * f, 0.122, small ? 0.07 : 0.165, 0.004);
      k.noise(0.108, 0.11, 1380, 310, 1.4, 0.031, 0.009);
      if (id === 'bouncer') k.tone('sine', 375, 830, 0.098, 0.06, 0.046);
      break;
    }
    case 'scatter':
    case 'pellets':
    case 'rail': {
      const rail = id === 'rail';
      k.noise(0.048, 0.41, 6200 * p, 1700, 0.75);
      k.tone('sine', 181 * p, 47, 0.23, 0.29, 0.005);
      k.noise(0.24, 0.36, 970 * p, 120, 0.63, 0.01);
      if (rail) k.tone('triangle', 2910 * p, 165, 0.217, 0.141);
      else k.noise(0.061, 0.21, 2450 * p, 780, 1.6, 0.024);
      k.noise(0.048, 0.118, 2800, 4100, 2, 0.113);
      k.tone('sine', 1440 * p, 1290 * p, 0.091, 0.035, 0.126);
      break;
    }
    case 'storm':
    case 'lightning':
    case 'minionZap':
    case 'zap':
      k.noise(0.041, 0.33, 7100, 1070, 0.85);
      k.tone('sawtooth', 1200 * p, 110, 0.082, 0.08);
      k.noise(0.139, 0.27, 610, 170, 1, 0.009);
      k.noise(0.069, 0.23, 3150, 6800, 2.1, 0.053);
      if (id !== 'minionZap') k.tone('sine', 156 * p, 59, 0.186, 0.145, 0.012);
      break;
    case 'sweeper':
    case 'laser':
    case 'beam': {
      const big = id === 'beam';
      const length = big ? 0.68 : 0.185;
      k.noise(0.025, 0.215, 3950, 8600, 1.2);
      k.tone('triangle', 1590 * p, 212, length, 0.137);
      k.swell('sine', 807 * p, 102, length, 0.156, 0.018);
      k.noise(length, 0.23, 3280, 440, 1.3, 0.033);
      if (big) k.tone('sine', 120, 36, 0.72, 0.32);
      break;
    }
    case 'orb':
    case 'chargeShot':
    case 'meteor':
    case 'lob':
    case 'missile':
      k.noise(0.06, 0.35, 2470 * p, 790, 1);
      k.tone('sine', 208 * p, 51, 0.27, 0.31);
      k.swell('triangle', 470 * p, 94, 0.19, 0.143, 0.012);
      if (id === 'orb' || id === 'chargeShot')
        k.tone('triangle', 1980 * p, 182, 0.21, 0.114, 0.006);
      else k.noise(0.29, 0.32, 380, 3550, 1.27, 0.018, 0.054);
      k.noise(0.29, 0.19, 1480, 310, 0.61, 0.087, 0.018);
      break;
    case 'mine':
    case 'grab':
    case 'block':
      k.noise(0.038, 0.25, 3130, 710, 1);
      k.tone('triangle', 315 * p, 116, 0.11, 0.2);
      k.tone('sine', 1170 * p, 1110 * p, 0.134, 0.052, 0.044);
      break;
    case 'aura':
    case 'nova':
    case 'freeze':
    case 'shieldUp': {
      const f = p * (id === 'freeze' ? 1370 : id === 'shieldUp' ? 451 : 677);
      k.noise(0.069, 0.26, 7780, 2790, 1.17);
      k.tone('sine', 287, 81, 0.18, 0.15);
      k.swell('sine', f * 0.78, f, 0.32, 0.117, 0.022);
      k.tone('sine', f * 1.501, f * 1.49, 0.36, 0.052, 0.048);
      k.noise(0.28, 0.15, 2870, 5770, 3, 0.058, 0.048);
      break;
    }
    case 'disc':
    case 'swordCombo':
    case 'swordSlash':
    case 'swordDash':
    case 'throw':
      k.noise(0.135, 0.36, 590, 4750, 1.1, 0, 0.036);
      k.tone('triangle', 271 * p, 67, 0.148, 0.165, 0.032);
      k.noise(0.179, 0.194, 2790, 670, 1.3, 0.057);
      if (id !== 'throw') k.tone('sine', 2100 * p, 1490 * p, 0.214, 0.057, 0.052);
      if (id === 'swordCombo') k.noise(0.196, 0.33, 3980, 330, 0.78, 0.113);
      break;
    case 'punch':
    case 'punchHeavy':
      k.noise(0.052, 0.39, 1950, 360, 1.1);
      k.tone('sine', 191 * p, 56, 0.14, 0.26);
      k.noise(0.139, 0.25, 767, 280, 1, 0.047);
      if (id === 'punchHeavy') k.swell('sine', 92, 38, 0.29, 0.32, 0.021);
      break;
    case 'blackhole':
    case 'vortex':
      k.noise(0.061, 0.27, 1600, 210, 1.4);
      k.swell('sine', 150 * p, 43, 0.55, 0.29, 0.035);
      k.noise(0.43, 0.25, 250, 2400, 2.5, 0.044, 0.109);
      k.tone('triangle', 620 * p, 1540, 0.28, 0.068, 0.121);
      break;
    case 'flame':
      k.noise(0.046, 0.286, 3700, 780, 1.1);
      k.tone('triangle', 176 * p, 64, 0.21, 0.131);
      k.noise(0.26, 0.39, 550, 2050, 0.73, 0.01, 0.047);
      k.noise(0.165, 0.151, 2850, 340, 1, 0.134);
      break;
    case 'explode':
      blast(k, false, p);
      break;
    case 'charge':
    case 'chargeFull':
    case 'summon':
    case 'healBeam':
    case 'uplink':
    case 'ready': {
      const f = (id === 'charge' ? 440 : id === 'healBeam' ? 659 : id === 'ready' ? 1047 : 880) * p;
      k.noise(0.037, 0.088, 2900, 4900, 2);
      k.tone('triangle', f * 0.78, f, 0.103, 0.077);
      k.swell('sine', f, f * 1.5, 0.157, 0.074, 0.02, 0.04);
      if (id === 'uplink' || id === 'summon' || id === 'chargeFull')
        k.tone('sine', f * 2, f * 2, 0.19, 0.067, 0.098);
      break;
    }
    default:
      playLaneWeapon(k, id, p);
  }
}

/** A short crack, a pressure wave, then staggered, progressively smaller pieces. */
export function blast(k: SynthKit, heavy: boolean, p: number): void {
  const d = heavy ? 1.72 : 1;
  k.noise(0.067, 0.45, 3950 * p, 790, 0.83);
  k.tone('triangle', 281 * p, 65, 0.17 * d, 0.24);
  k.swell('sine', 109 * p, heavy ? 32 : 46, 0.43 * d, heavy ? 0.5 : 0.32, 0.019);
  k.noise(0.49 * d, 0.59, 850, 84, 0.6, 0.005, 0.023);
  k.noise(0.41 * d, 0.31, 430, 102, 0.87, 0.092 * d, 0.041);
  for (let i = 0; i < (heavy ? 6 : 3); i++) {
    const delay = ((0.083 + i * i * 0.011 + i * 0.013) * d) / p;
    const f = (1250 + ((i * 1867) % 3100)) * p;
    k.noise(0.064, 0.17 / (1 + i * 0.38), f, f * 0.6, 1.37, delay);
    if (i % 2) k.tone('sine', f, f * 0.91, 0.105, 0.057 / i, delay);
  }
}

export function contact(k: SynthKit, material: Material, p: number, level: number): void {
  k.noise(0.029, 0.27 * level, 2980 * p, 755, 0.81);
  k.tone('sine', 225 * p, 72, 0.121, 0.21 * level);
  switch (material) {
    case 'metal':
      k.tone('sine', 980 * p, 943 * p, 0.168, 0.085 * level);
      k.tone('sine', 2684 * p, 2610 * p, 0.094, 0.057 * level, 0.009);
      break;
    case 'shield':
      k.swell('triangle', 690 * p, 1150 * p, 0.185, 0.124 * level, 0.011);
      k.tone('sine', 1410 * p, 2260 * p, 0.19, 0.064 * level, 0.014);
      break;
    case 'stone':
      k.noise(0.1, 0.28 * level, 1170, 280, 1.15);
      k.noise(0.066, 0.17 * level, 2600, 910, 1.6, 0.051);
      break;
    case 'slime':
      k.noise(0.13, 0.32 * level, 590, 1530, 3, 0.004, 0.021);
      k.tone('sine', 356 * p, 945 * p, 0.102, 0.121 * level, 0.028);
      break;
    case 'flesh':
      k.noise(0.088, 0.3 * level, 990, 210, 0.69, 0.013);
      k.tone('triangle', 281 * p, 145, 0.065, 0.116 * level, 0.018);
      break;
  }
}

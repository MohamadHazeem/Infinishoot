import { ISLAND_RULES } from '../data/biomeRules';
import { Model, PI } from './propsModel';
import { sides, bush, crystal, flame, cog, banner, themes } from './propsKits';

const cream = '#fff2ca',
  gold = '#ffbd46',
  red = '#de4141';
function sails(m: Model, x: number, y: number, z: number, r: number, count: number, c: string) {
  for (let k = 0; k < count; k++) {
    const a = (k * PI * 2) / count + 0.53;
    const dx = Math.cos(a),
      dy = Math.sin(a);
    m.part('bar', '#703a35', x + dx * r * 0.5, y + dy * r * 0.5, z, r, 0.087 * r, 0.066 * r, a);
    m.part(
      'box',
      c,
      x + dx * r * 0.65 - dy * r * 0.092,
      y + dy * r * 0.65 + dx * r * 0.092,
      z + 0.048 * r,
      r * 0.65,
      0.24 * r,
      0.05 * r,
      a,
    );
    m.part(
      'bar',
      red,
      x + dx * r * 0.86 - dy * r * 0.092,
      y + dy * r * 0.86 + dx * r * 0.092,
      z + 0.08 * r,
      0.088 * r,
      0.25 * r,
      0.035 * r,
      a,
    );
  }
  m.part('drum', '#693739', x, y, z + 0.12 * r, r * 0.19, r * 0.22, r * 0.19, 0, PI / 2);
  m.part('leaf', gold, x, y, z + 0.24 * r, r * 0.109, r * 0.109, r * 0.095);
}

export function landmark(id: string) {
  const m = new Model();
  const [base, mid, trim, accent] = themes[id];
  m.shade(6, 4, -0.4, -0.24);
  switch (id) {
    case 'meadow':
      m.part('taper', cream, 0, 1.38, 0, 1.08, 2.76, 1.08);
      m.part('drum', '#aa4740', 0, 0.27, 0, 1.13, 0.43, 1.13);
      m.part('drum', base, 0, 2.68, 0, 1.13, 0.22, 1.13);
      m.part('peak', red, 0, 3.39, 0, 1.26, 1.45, 1.26);
      m.part('peak', '#ff8352', 0, 3.84, 0, 0.55, 0.78, 0.55);
      m.part('leaf', gold, 0, 4.24, 0, 0.15, 0.17, 0.15);
      m.part('box', base, 0, 0.56, 1, 0.58, 1.09, 0.26);
      for (const i of sides) {
        m.part('box', base, i * 0.52, 1.72, 0.71, 0.28, 0.48, 0.17);
        m.part('bar', '#ffcf62', i * 0.52, 1.73, 0.805, 0.17, 0.32, 0.05, 0, 0, 0, 'light');
        bush(m, i * 1.03, 0.46, 1.08);
      }
      sails(m, 0, 2.91, 1.15, 1.94, 4, cream);
      break;
    case 'dunes':
      for (let i = 0; i < 3; i++)
        m.part(
          'box',
          i === 1 ? base : mid,
          0,
          0.21 + i * 0.34,
          0,
          3.62 - i * 0.53,
          0.43,
          2.6 - i * 0.42,
        );
      m.part('peak', trim, 0, 2.62, 0, 1.41, 3.26, 1.41);
      m.part('hoop', gold, 0, 3.93, 0, 0.81, 0.81, 0.9);
      m.part('gem', accent, 0, 3.93, 0, 0.38, 0.56, 0.4, 0, 0, 0, 'light');
      for (const i of sides) banner(m, i * 1.21, 1.89, 0.68, '#c54943');
      break;
    case 'peaks':
      for (const i of [-2, -1, 1, 2, 0])
        crystal(
          m,
          0.58 * i,
          0.44 * Math.cos(i),
          4.37 - Math.abs(i) * 1.04,
          -0.24 * i,
          i % 2 ? '#494fc4' : '#498be9',
        );
      for (let j = 0; j < 5; j++) m.part('stone', trim, j * 0.65 - 1.35, 0.23, 1, 0.65, 0.44, 0.66);
      break;
    case 'magma':
      for (let k = 0; k < 3; k++)
        m.part(
          'taper',
          k === 2 ? '#d36d3d' : k === 1 ? mid : base,
          0,
          0.42 + k * 0.62,
          0,
          1.67 - k * 0.23,
          0.84,
          1.58 - k * 0.26,
        );
      for (const i of sides) {
        m.part('peak', base, i * 1.17, 1.57, 0, 0.56, 3.22, 0.56, -i * 0.3);
        m.part('peak', accent, i * 1.55, 2.86, 0, 0.16, 0.63, 0.16, -i * 0.3, 0, 0, 'light');
        m.part('bar', gold, i * 0.42, 1.35, 0.95, 0.63, 0.21, 0.15, i * 0.41, 0, 0, 'light');
      }
      flame(m, 0, 2.08, 0, 2.16);
      break;
    case 'neon':
      // Lucky cat rooftop advert, ears and whiskers in bent light tubes.
      for (const i of sides) m.part('drum', mid, i * 0.94, 1.25, 0, 0.14, 2.5, 0.14);
      m.part('box', base, 0, 2.34, 0, 3.78, 2.45, 0.42);
      m.part('box', mid, 0, 2.34, 0.2, 3.53, 2.19, 0.16);
      for (const i of sides) {
        m.part('peak', trim, i * 0.94, 3.7, 0, 0.71, 1.01, 0.24, -i * 0.29, 0, 0, 'light');
        m.part('arc', accent, i * 0.64, 2.56, 0.35, 0.32, 0.36, 0.39, 0, 0, 0, 'light');
        m.part('arc', trim, i * 0.23, 2.06, 0.35, 0.24, 0.21, 0.45, PI, 0, 0, 'light');
        for (let k = 0; k < 2; k++)
          m.part(
            'bar',
            accent,
            i * 1.32,
            1.92 + 0.31 * k,
            0.33,
            0.62,
            0.08,
            0.08,
            i * (k - 0.5) * 0.53,
            0,
            0,
            'light',
          );
        m.part('bar', trim, 0, 2.34 + i * 1.14, 0.28, 3.63, 0.07, 0.07, 0, 0, 0, 'light');
      }
      break;
    case 'factory':
      m.part('box', base, 0, 0.57, 0, 2.65, 1.1, 1.78);
      m.part('box', mid, 0, 1.83, 0, 1.92, 1.52, 1.37);
      m.part('box', accent, 0, 2.71, 0, 2.3, 0.39, 1.67);
      cog(m, 0.22, 2.64, 1, 1.34);
      cog(m, -1.11, 1.26, 1.04, 0.82, '#59dace');
      m.part('gem', trim, 0, 3.63, 0, 0.54, 0.91, 0.47);
      break;
    case 'sky':
      // Twin stabilisers, golden harness, hanging gondola and propeller.
      m.part('puff', '#f5c577', 0, 3.18, 0, 2.28, 1.17, 1.16);
      for (const i of sides) {
        m.part('drum', base, i * 0.94, 3.18, 0, 1.101, 0.21, 1.09, PI / 2);
        m.part('bar', base, i * 0.74, 1.71, 0, 0.08, 1.66, 0.09, -i * 0.18);
        m.part('box', red, 2.04, 3.14 + i * 0.59, 0, 0.79, 0.99, 0.21, -i * 0.47);
      }
      m.part('box', mid, 0, 1.15, 0, 1.69, 0.68, 0.94);
      m.part('box', gold, 0, 1.5, 0, 1.83, 0.13, 1.04);
      for (let i = -1; i <= 1; i++)
        m.part('drum', accent, i * 0.41, 1.16, 0.49, 0.13, 0.08, 0.13, 0, PI / 2, 0, 'light');
      sails(m, -1.85, 2.96, 0.88, 0.97, 3, trim);
      break;
    case 'candy':
      for (let i = 0; i < 3; i++) {
        const r = 1.54 - i * 0.41;
        m.part('drum', i === 1 ? mid : accent, 0, 0.53 + i * 0.96, 0, r, 1, r);
        m.part('drum', trim, 0, 0.94 + i * 0.96, 0, r + 0.045, 0.25, r + 0.045);
        for (let j = 0; j < 10; j++)
          m.part(
            'leaf',
            trim,
            Math.sin(j * 0.2 * PI) * r,
            0.79 + i * 0.96,
            Math.cos(j * 0.2 * PI) * r,
            0.21,
            j % 2 ? 0.31 : 0.19,
            0.2,
          );
      }
      m.part('puff', red, 0, 3.36, 0, 0.52, 0.55, 0.54);
      m.part('bar', '#52af6d', 0.15, 3.99, 0, 0.11, 0.65, 0.11, -0.58);
      break;
    case 'ruins':
      for (const i of sides) {
        m.part('taper', mid, i * 1.29, 1.52, 0, 0.56, 3, 0.56);
        m.part('box', trim, i * 1.29, 3, 0, 1.08, 0.44, 1.06);
      }
      m.part('arc', trim, 0, 3, 0, 1.34, 1.36, 1.8);
      for (let i = -3; i <= 3; i++)
        m.part(
          'stone',
          i % 2 ? '#ff735e' : '#feae7a',
          i * 0.39,
          1.29 - 0.11 * Math.abs(i),
          0,
          0.32,
          1.36,
          0.41,
          -i * 0.35,
        );
      m.part('puff', '#c1fff6', 0, 1.31, 0.65, 0.67, 0.67, 0.67, 0, 0, 0, 'light');
      break;
  }
  return m;
}

export function vault(id: string) {
  const m = new Model(),
    [base, mid, trim, accent] = themes[id];
  m.shade(6.6, 4.79);
  m.part('box', base, 0, 0.1, 0, 4.67, 0.2, 3.45);
  for (let i = -2; i <= 2; i++) m.part('box', mid, i * 0.83, 0.19, 0, 0.81, 0.15, 3.13);
  for (const i of sides) {
    m.part('box', trim, 2.02 * i, 0.31, 0, 0.39, 0.46, 3.32);
    m.part('box', base, 1.41 * i, 0.86, 0, 0.63, 1.45, 0.94);
    m.part('box', trim, 1.41 * i, 1.51, 0, 0.76, 0.22, 1.02);
    if (id === 'meadow') {
      bush(m, 1.8 * i, 1.13, 1.14);
      m.part('peak', red, 1.41 * i, 2.02, 0, 0.59, 0.98, 0.59);
    }
    if (id === 'dunes') m.part('gem', accent, i * 1.41, 1.99, 0, 0.32, 0.57, 0.32);
    if (id === 'peaks') crystal(m, i * 1.83, 0, 2.56, -i * 0.17);
    if (id === 'magma') flame(m, i * 1.45, 1.7, 0, 0.95);
    if (id === 'sky') {
      m.part('drum', gold, i * 1.41, 1.95, 0, 0.078, 1.22, 0.078);
      banner(m, 1.42 * i, 2.52, 0.26, red);
    }
    if (id === 'neon') {
      m.part('bar', accent, 1.42 * i, 0.98, 0.49, 0.22, 0.93, 0.1, 0, 0, 0, 'light');
      for (let j = 0; j < 3; j++)
        m.part(
          'bar',
          trim,
          1.9 * i,
          0.57,
          j * 0.36 + 0.48,
          0.6,
          0.08,
          0.17,
          0,
          0,
          0.43 * i,
          'light',
        );
    }
    if (id === 'factory') cog(m, i * 1.47, 1.37, 0.58, 0.63);
    if (id === 'candy') m.part('puff', accent, i * 1.41, 1.89, 0, 0.44, 0.46, 0.44);
    if (id === 'ruins') m.part('arc', trim, i * 1.34, 1.56, 0, 0.48, 0.65, 1.02);
  }
  if (id === 'dunes') {
    // Sandstone lintel, with a sun-disc above the lock.
    for (let tier = 0; tier < 3; tier++)
      m.part(
        'box',
        tier === 1 ? accent : trim,
        0,
        1.67 + 0.16 * tier,
        0,
        2.91 - 0.43 * tier,
        0.18,
        1.16,
      );
    m.part('drum', gold, 0, 2.19, 0, 0.51, 0.26, 0.51, 0, PI / 2);
    m.part('gem', accent, 0, 2.19, 0.15, 0.27, 0.37, 0.21, 0, 0, 0, 'light');
  } else if (id === 'candy') {
    m.part('box', base, 0, 1.7, 0, 2.78, 0.42, 1.22);
    for (let j = -3; j <= 3; j++) {
      m.part('puff', trim, j * 0.414, 1.95, 0, 0.43, 0.32, 0.69);
      m.part('leaf', j % 2 ? red : '#5efedf', j * 0.414, 2.25, 0.1, 0.14, 0.16, 0.14);
    }
  } else if (id === 'meadow') {
    const c = red;
    for (const i of sides) {
      m.part('box', c, i * 0.81, 1.83, 0, 1.98, 0.27, 1.58, -i * 0.38);
      for (let k = -1; k <= 1; k++)
        m.part('bar', cream, i * 0.81, 1.98, k * 0.61, 1.91, 0.055, 0.14, -i * 0.38);
    }
  } else if (id === 'ruins') {
    m.part('arc', mid, 0, 1.04, 0, 1.32, 1.08, 2.69);
    for (let i = -2; i <= 2; i++)
      m.part(
        'box',
        i % 2 ? mid : trim,
        i * 0.46,
        2.04 - i * i * 0.093,
        0,
        0.45,
        0.45,
        0.92,
        -i * 0.27,
      );
    m.part('puff', accent, 0, 2.36, 0, 0.29, 0.28, 0.29, 0, 0, 0, 'light');
  } else if (id === 'magma') {
    m.part('arc', mid, 0, 1, 0, 1.19, 1.35, 2.37);
    m.part('gem', accent, 0, 2.31, 0.18, 0.41, 0.55, 0.38, 0, 0, 0, 'light');
  } else if (id === 'sky') {
    m.part('box', mid, 0, 1.72, 0, 2.78, 0.44, 1.26);
    for (const i of sides)
      for (let j = 0; j < 3; j++)
        m.part(
          'box',
          trim,
          i * (0.72 - j * 0.1),
          2.01 + 0.074 * j,
          (j - 1) * 0.32,
          1.61 - j * 0.27,
          0.15,
          0.32,
          i * 0.28,
        );
    m.part('gem', accent, 0, 2.06, 0.36, 0.28, 0.37, 0.24);
  } else if (id === 'factory') {
    m.part('box', mid, 0, 1.76, 0, 2.75, 0.45, 1.28);
    for (const i of sides)
      for (let j = -1; j <= 1; j++) m.part('drum', trim, 0.8 * j, 2.05, 0.31 * i, 0.23, 0.19, 0.23);
  } else if (id === 'peaks') {
    m.part('box', mid, 0, 1.72, 0, 2.76, 0.37, 1.17);
    for (let j = -2; j <= 2; j++) {
      m.part('stone', trim, 0.54 * j, 1.94, 0.04, 0.59, 0.28, 0.76);
      if (j) m.part('peak', accent, 0.54 * j, 1.8, 0.65, 0.14, 0.58, 0.14, PI);
    }
  } else {
    m.part('box', trim, 0, 1.73, 0, 2.71, 0.31, 1.32);
    for (let j = -2; j <= 2; j++)
      m.part('bar', accent, j * 0.46, 1.91, 0, 0.28, 0.11, 0.83, 0, 0, 0, 'light');
  }
  m.part('box', base, 0, 1, 0, 2.4, 1.5, 0.86);
  // Tip the lock toward the high camera. Keep the gold seam centred over the shoot target.
  m.part('drum', trim, 0, 1.13, 0.61, 0.83, 0.24, 0.83, 0, 1.06);
  m.part('drum', '#352c44', 0, 1.22, 0.75, 0.68, 0.18, 0.68, 0, 1.06);
  for (const [x, y, w, h, angle] of [
    [-0.12, 0.21, 0.16, 0.54, -0.49],
    [0, 0, 0.51, 0.14, 0],
    [0.11, -0.22, 0.16, 0.53, -0.49],
  ])
    m.part(
      'bar',
      '#ffcb45',
      x,
      1.31 + y * 0.87,
      0.88 - y * 0.49,
      w,
      h,
      0.09,
      angle,
      -0.51,
      0,
      'light',
    );
  return m;
}

/** The open chamber has two low braziers and a hinged treasure coffer.
 * Keep the opening clear and the hinge on the north side. */
export function furnaceVault() {
  const floor = new Model(), lid = new Model();
  const [base, mid, trim] = themes.magma;
  floor.part('taper', '#35253b', 0, .09, 0, 2.58, .18, 1.92);
  floor.part('drum', base, 0, .18, 0, 2.32, .13, 1.75);
  floor.part('drum', '#332539', 0, .25, 0, 1.58, .08, 1.28);
  floor.part('hoop', trim, 0, .30, 0, 1.43, 1.15, .42, 0, PI / 2);
  for (const side of sides) {
    const x = side * 1.78;
    for (let j = 0; j < 3; j++) {
      const h = 1.08 - .26 * j;
      floor.part('taper', base, x, .21 + h / 2, -.95 + .6 * j, .54, h, .49);
      floor.part('drum', mid, x, .21 + h, -.95 + .6 * j, .43, .1, .41);
      floor.part('gem', trim, x, .25 + h, -.95 + .6 * j, .22, .24, .25);
    }
    flame(floor, x, 1.35, -.95, .72);
    floor.part('stone', mid, side * 1.62, .23, .91, .4, .36, .38);
    floor.part('stone', base, side * 1.34, .21, 1.15, .25, .25, .24);
  }
  floor.part('box', '#be5837', 0, .56, 0, 1.45, .56, .94);
  floor.part('box', '#43314b', 0, .83, 0, 1.36, .07, .89);
  floor.part('box', '#fff598', 0, .58, .51, .32, .28, .12, 0, 0, 0, 'light');
  lid.part('box', '#ffba48', 0, .12, .47, 1.52, .25, .99);
  lid.part('box', '#d75b28', 0, .23, .47, 1.44, .17, .7);
  for (const s of sides) {
    floor.part('bar', trim, .5 * s, .59, 0, .13, .55, 1.);
    lid.part('box', '#ffe18c', .5 * s, .17, .47, .15, .36, 1.02);
  }
  return { floor, lid };
}

/** Surround the three field signs with iron and obsidian. Leave the
 * raised glyphs, corners and coloured arch of the shelter exposed. */
export function forgeSettings(sites: readonly number[]) {
  const m = new Model();
  const [base, mid, trim] = themes.magma;
  for (const [i, kind] of ISLAND_RULES.magma.terrain.entries()) {
    const x = sites[2 * i], z = sites[2 * i + 1];
    if (x === undefined || x === 127) continue;
    m.part('drum', '#402a3b', x, .081, z, 1.25, .094, 1.22);
    m.part('hoop', trim, x, .13, z, 1.07, 1.07, .35, 0, PI / 2);
    for (const side of sides) {
      for (const k of sides)
        m.part('taper', mid, x + side * 1.7, .082, z + k * 1.7, .55, .15, .55);
      m.part('stone', base, x + side * .62, .21, z - 1.67, .43, .32, .38);
      if (kind !== 'shelter') continue;
      m.part('taper', mid, x + side * .51, .41, z - 1.7, .27, .68, .32);
      m.part('peak', trim, x + side * .51, 1.02, z - 1.7, .25, .47, .29);
    }
  }
  return m;
}

import { Model, PI } from './propsModel';

export const themes: Record<string, readonly [string, string, string, string]> = {
  meadow: ['#735044', '#dbac6f', '#fff0bb', '#7bc443'],
  dunes: ['#ac5037', '#ef9654', '#ffda8a', '#1db4b0'],
  peaks: ['#354775', '#6595bf', '#e9ffff', '#79eaff'],
  magma: ['#37243c', '#664356', '#efa04a', '#ff5025'],
  neon: ['#241c54', '#50498c', '#ff72b3', '#56faff'],
  factory: ['#3157ac', '#ed4647', '#ffce46', '#36dab1'],
  sky: ['#344775', '#9e5339', '#ffe19a', '#30bfdf'],
  candy: ['#914358', '#f39288', '#fff1cd', '#ff548b'],
  ruins: ['#244862', '#478481', '#c2e7be', '#4ceacb'],
};
const gold = '#ffc64b',
  ivory = '#fff1c5';
export const sides = [-1, 1];

export function bush(m: Model, x: number, z: number, s: number, autumn = false) {
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4,
      k = s * (0.48 - 0.053 * i);
    m.part(
      'leaf',
      autumn ? ['#ce4932', '#ff8a25', '#ffbf39'][i % 3] : ['#1c8066', '#49b443', '#95d638'][i % 3],
      x + Math.cos(a) * s * 0.33,
      k * 0.67,
      z + Math.sin(a) * s * 0.42,
      k * 1.32,
      k,
      k,
      a,
      0,
      a,
      'foliage',
    );
  }
  for (let i = 0; i < 3; i++)
    m.part(
      'leaf',
      i === 1 ? gold : ivory,
      x + s * (i - 0.7) * 0.23,
      s * (0.51 + 0.12 * (i % 2)),
      z + 0.24 * s,
      0.12 * s,
      0.13 * s,
      0.12 * s,
      0,
      0,
      0,
      'foliage',
    );
}

export function crystal(
  m: Model,
  x: number,
  z: number,
  h: number,
  lean = 0,
  c = '#409fea',
  tip = '#a8ffff',
) {
  const r = h * 0.205;
  m.part('taper', c, x - Math.sin(lean) * h * 0.36, h * 0.32, z, r, h * 0.85, r, lean);
  m.part(
    'peak',
    tip,
    x - Math.sin(lean) * h * 0.84,
    h * 0.83 * Math.cos(lean),
    z,
    r * 0.77,
    h * 0.34,
    r * 0.77,
    lean,
    0,
    0,
    'light',
  );
}

export function flame(m: Model, x: number, y: number, z: number, s: number) {
  m.part('taper', '#562e40', x, y, z, 0.45 * s, 0.52 * s, 0.45 * s, PI);
  m.part('drum', '#c97339', x, y + 0.24 * s, z, 0.48 * s, 0.11 * s, 0.48 * s);
  for (const i of [-1, 1, 0])
    m.part(
      'gem',
      i ? '#ff5324' : '#ffce39',
      x + i * s * 0.18,
      y + s * 0.56,
      z + (i ? 0 : 0.14 * s),
      s * 0.23,
      s * (i ? 0.41 : 0.59),
      s * 0.23,
      -i * 0.35 - 0.17,
      0,
      0,
      'light',
    );
}

function pine(m: Model) {
  m.part('taper', '#654258', 0, 0.59, 0, 0.34, 1.2, 0.32);
  for (let j = 0; j < 3; j++) {
    const r = 1.45 - j * 0.31,
      y = 0.79 + j * 0.9;
    m.part('peak', '#145370', 0, y + 0.72, 0, r, 1.55, r, 0, 0, j, 'foliage');
    m.part(
      'peak',
      j === 2 ? '#faffff' : '#c8edff',
      0,
      y + 1.05,
      0,
      r * 0.96,
      1.68,
      r * 0.96,
      0,
      0,
      j,
      'foliage',
    );
    for (let i = 0; i < 5; i++) {
      const a = i * PI * 0.4 + j;
      m.part(
        'leaf',
        '#e2f7ff',
        Math.cos(a) * r * 0.6,
        y + 0.25,
        Math.sin(a) * r * 0.6,
        r * 0.41,
        0.29,
        r * 0.44,
        0.07,
        0.08,
        a,
        'foliage',
      );
    }
  }
  m.part('stone', '#b1d8f5', -0.4, 0.12, 0.23, 0.53, 0.26, 0.58);
}
function orchard(m: Model, autumn: boolean) {
  m.part('taper', '#995036', 0, 1, 0, 0.38, 2.12, 0.37, -0.06);
  for (const i of sides) {
    m.part('taper', '#ad5a36', i * 0.45, 1.54, 0, 0.2, 1.38, 0.2, -i * 0.75);
    m.part('taper', '#794033', i * 0.29, 0.19, 0.12, 0.22, 0.81, 0.23, i * 0.95);
  }
  const leaves = autumn
    ? ['#b44136', '#e96227', '#fd9432', '#ffc345']
    : ['#167560', '#209951', '#57be38', '#b1da37'];
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      layer = Math.floor(i / 2),
      r = 1.11 - layer * 0.08;
    m.part(
      'stone',
      leaves[layer],
      Math.cos(a) * (0.87 - layer * 0.17),
      2 + i * 0.225,
      Math.sin(a) * (0.88 - layer * 0.17),
      r * 1.06,
      r * 0.95,
      r,
      0.32 * i,
      0.1,
      a,
      'foliage',
    );
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    m.part(
      'leaf',
      i % 2 ? '#f55039' : '#ffab37',
      Math.cos(a) * 1.12,
      2.35 + 0.28 * i,
      Math.sin(a) * 1.21,
      0.16,
      0.18,
      0.16,
      a,
      0,
      0,
      'foliage',
    );
  }
  bush(m, -0.52, 0.4, 0.83, autumn);
}

function cactus(m: Model) {
  for (const i of [-1, 0, 1]) {
    const h = i ? 1.04 : 2.71,
      y = i ? 1.32 + i * 0.27 : 0,
      r = i ? 0.23 : 0.42;
    if (i) m.part('drum', '#269662', i * 0.44, y, 0, r, 0.71, r, PI / 2);
    m.part('drum', '#35b875', i * 0.74, y + h * 0.5, 0, r, h, r);
    m.part('stone', '#7acc5d', i * 0.74, y + h, 0, r, r, r);
    for (let j = -1; j <= 1; j++)
      m.part(
        'bar',
        '#93db65',
        i * 0.74 + j * 0.63 * r,
        y + h * 0.5,
        r * (j ? 0.76 : 1),
        0.045,
        h * 0.91,
        0.045,
      );
    if (i !== -1)
      for (let k = 0; k < 5; k++)
        m.part(
          'leaf',
          k % 2 ? '#ff4461' : '#ff9784',
          i * 0.74 + 0.18 * Math.sin(k * 1.26),
          y + h + r,
          0.16 * Math.cos(k * 1.26),
          0.13,
          0.22,
          0.12,
          -Math.sin(k * 1.26),
        );
  }
}

function basalt(m: Model, h: number) {
  for (let i = 0; i < 5; i++) {
    const a = 2.4 * i,
      k = h * (i ? 0.25 + 0.09 * i : 1),
      x = i ? Math.cos(a) * 0.52 : 0,
      z = i ? Math.sin(a) * 0.51 : 0;
    const r = i ? 0.35 : 0.52,
      lean = -x * 0.36;
    m.part('taper', '#3b2848', x, k * 0.33, z, r, k * 0.77, r, lean, 0, a);
    m.part(
      'taper',
      '#ff5729',
      x - lean * k * 0.37,
      k * 0.702,
      z,
      r * 0.83,
      k * 0.099,
      r * 0.83,
      lean,
      0,
      a,
      'light',
    );
    m.part(
      'peak',
      '#69405d',
      x - lean * k * 0.52,
      k * 0.84,
      z,
      r * 0.84,
      k * 0.31,
      r * 0.84,
      lean,
      0,
      a,
    );
  }
}

export function cog(m: Model, x: number, y: number, z: number, s: number, c = gold) {
  m.part('drum', c, x, y, z, s * 0.81, s * 0.23, s * 0.81, 0, PI / 2);
  for (let i = 0; i < 10; i++) {
    const a = i * 0.2 * PI;
    m.part(
      'bar',
      c,
      x + Math.cos(a) * s * 0.84,
      y + Math.sin(a) * s * 0.84,
      z,
      s * 0.32,
      s * 0.32,
      s * 0.22,
      a,
    );
  }
  m.part('drum', '#aa4331', x, y, z + s * 0.11, s * 0.54, s * 0.12, s * 0.54, 0, PI / 2);
  m.part('drum', ivory, x, y, z + s * 0.18, s * 0.25, s * 0.19, s * 0.25, 0, PI / 2);
}
export function banner(m: Model, x: number, y: number, z: number, c: string) {
  m.part('bar', gold, x, y, z, 1.45, 0.11, 0.13);
  m.part('bar', c, x, y - 0.66, z, 1.1, 1.26, 0.08, 0.03, 0, 0, 'foliage');
  m.part('bar', c, x + 0.03, y - 1.24, z, 0.77, 0.77, 0.075, PI / 4, 0, 0, 'foliage');
  m.part('bar', gold, x, y - 0.72, z + 0.05, 0.54, 0.54, 0.04, PI / 4, 0, 0, 'foliage');
  m.part('bar', ivory, x, y - 0.72, z + 0.08, 0.3, 0.3, 0.03, PI / 4, 0, 0, 'foliage');
}
function coral(m: Model) {
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.45,
      h = 2.4 - 0.36 * Math.abs(i) + 0.32 * Math.sin(i * 4),
      c = i % 2 ? '#ff9164' : '#e44a69';
    m.part('taper', c, x * 0.6, h / 2, 0, 0.22, h, 0.23, -i * 0.25);
    m.part('taper', c, x, h + 0.18, 0, 0.17, 0.59, 0.17);
    m.part('leaf', gold, x, h + 0.48, 0, 0.15, 0.19, 0.16, 0, 0, 0, 'light');
    m.part('taper', c, x + 0.19, h - 0.22, 0.1, 0.13, 0.6, 0.13, -0.74);
  }
}

export function tree(id: string, variant = 0, autumn = false) {
  const m = new Model();
  m.shade(4, 3.2, -0.24, -0.23);
  switch (id) {
    case 'meadow':
      orchard(m, autumn);
      break;
    case 'dunes':
      cactus(m);
      break;
    case 'peaks':
      pine(m);
      break;
    case 'magma':
      basalt(m, 3.7);
      break;
    case 'neon': {
      const c = ['#66ffff', '#ff6797', '#ffbc4a'][variant % 3];
      m.part('drum', '#332962', 0, 1.54, 0, 0.13, 3.1, 0.13);
      m.part('box', '#423573', 0.38, 3.1, 0, 1.5, 0.23, 0.38);
      m.part('bar', c, 0.75, 2.94, 0, 0.61, 0.13, 0.31, 0, 0, 0, 'light');
      m.part('box', '#241842', 0, 1.98, 0, 1.21, 1.42, 0.4);
      m.part('hoop', c, 0, 2, 0.24, 0.43, 0.43, 0.42, 0, 0, 0, 'light');
      for (const j of sides)
        m.part('bar', '#fff2ad', j * 0.114, 2, 0.26, 0.092, 0.26, 0.09, 0, 0, 0, 'light');
      break;
    }
    case 'factory':
      m.part('box', '#3468c4', 0, 0.45, 0, 1, 0.9, 0.86);
      m.part('box', '#e94843', 0, 1.1, 0, 0.68, 0.42, 0.71);
      cog(m, 0, 1.94, 0, 1.05);
      cog(m, -0.75, 1, 0.24, 0.58, '#36cec5');
      break;
    case 'sky':
      m.part('taper', '#76503b', 0, 1.9, 0, 0.14, 3.8, 0.14);
      m.part('drum', '#344775', 0, 0.24, 0, 0.44, 0.48, 0.43);
      m.part('gem', gold, 0, 3.89, 0, 0.19, 0.39, 0.19);
      banner(m, 0, 3.42, 0.18, variant % 2 ? '#d44a47' : '#217abe');
      break;
    case 'candy':
      m.part('drum', ivory, 0, 1.3, 0, 0.14, 2.6, 0.14);
      m.part('drum', '#f75b8f', 0, 2.76, 0, 1.13, 0.42, 1.13, 0, -1.17);
      for (let i = 0; i < 30; i++) {
        const a = i * 0.37,
          r = 0.05 + 0.03 * i,
          y = r * Math.sin(a);
        m.part('leaf', ivory, r * Math.cos(a), 2.88 + y * 0.91, 0.23 - y * 0.39, 0.12, 0.13, 0.12);
      }
      break;
    case 'ruins':
      coral(m);
      break;
  }
  return m;
}

export function rock(id: string, variant: number) {
  const m = new Model();
  m.shade(3, 2.5);
  const [base, mid, trim, accent] = themes[id];
  switch (id) {
    case 'magma':
      basalt(m, 1.55);
      break;
    case 'peaks':
      for (const i of [-1, 0, 1]) crystal(m, i * 0.36, 0.1 * i, i ? 1.23 : 2.35, -i * 0.45);
      break;
    case 'neon':
      m.part('box', base, 0, 1.08, 0, 1.22, 2.18, 0.97);
      m.part('box', mid, 0, 1.33, 0.44, 1.12, 1.47, 0.16);
      m.part('bar', accent, 0, 1.85, 0.53, 0.95, 0.18, 0.045, 0, 0, 0, 'light');
      for (const y of [0.96, 1.45])
        for (const j of [-1, 0, 1]) {
          m.part(
            'drum',
            j ? (j < 0 ? trim : accent) : gold,
            j * 0.29,
            y,
            0.57,
            0.108,
            0.27,
            0.11,
            0,
            0,
            0,
            'light',
          );
          m.part('drum', ivory, j * 0.29, y + 0.15, 0.57, 0.084, 0.056, 0.09);
        }
      m.part('bar', '#181335', 0, 0.46, 0.49, 0.77, 0.19, 0.09);
      break;
    case 'sky':
      // A fantasy deck cannon with enamel cheeks and brass wheels.
      m.part('box', mid, 0, 0.41, 0, 1.01, 0.6, 1.13);
      for (const i of sides) m.part('drum', trim, i * 0.56, 0.39, 0, 0.38, 0.21, 0.38, PI / 2);
      m.part('drum', base, 0, 0.97, 0.15, 0.38, 1.48, 0.38, 0, 1);
      m.part('drum', gold, 0, 1.36, 0.77, 0.43, 0.21, 0.43, 0, 1);
      m.part('drum', '#222044', 0, 1.44, 0.9, 0.28, 0.12, 0.28, 0, 1);
      break;
    case 'candy':
      m.part('puff', variant % 2 ? '#6bddd0' : accent, 0, 0.36, 0, 0.92, 0.92, 0.92);
      for (let i = 0; i < 7; i++)
        m.part(
          'bar',
          i % 2 ? ivory : gold,
          0.55 * Math.cos(i),
          1.08,
          0.55 * Math.sin(i),
          0.22,
          0.09,
          0.08,
          0,
          0,
          i,
        );
      break;
    case 'factory':
      m.part('box', mid, 0, 0.72, 0, 1.47, 1.44, 1.47);
      for (const i of sides) {
        m.part('bar', trim, i * 0.59, 0.72, 0, 0.14, 1.28, 1.5);
        m.part('bar', trim, 0, 0.72 + i * 0.58, 0, 1.31, 0.13, 1.51);
      }
      m.part('gem', ivory, 0, 0.71, 0.77, 0.44, 0.44, 0.13);
      for (const i of sides)
        for (const j of sides) m.part('drum', trim, i * 0.32, 1.45, j * 0.32, 0.2, 0.2, 0.2);
      break;
    case 'ruins':
      m.part('box', base, 0, 0.2, 0, 1.38, 0.4, 1.4);
      m.part('taper', mid, 0, 1.03, 0, 0.65, 1.5, 0.65, 0.07);
      m.part('drum', trim, -0.04, 1.82, 0, 0.63, 0.24, 0.63);
      m.part('hoop', accent, -0.04, 1.56, 0, 0.55, 0.55, 0.59, 0, PI / 2, 0, 'light');
      for (let i = 0; i < 3; i++)
        m.part(
          'taper',
          '#eb7368',
          0.42 + i * 0.13,
          0.33,
          0.42,
          0.14,
          0.84 - i * 0.15,
          0.14,
          -i * 0.35,
        );
      break;
    case 'dunes':
      m.part('stone', mid, 0, 0.44, 0, 0.9, 0.75, 0.83, 0.17);
      for (let i = 0; i < 3; i++)
        m.part('arc', ivory, 0, 0.27, 0.66 - 0.38 * i, 0.76, 0.83 - i * 0.1, 0.55, 0.19);
      break;
    default:
      m.part('stone', '#898494', 0, 0.43, 0, 0.87, 0.85, 0.79, 0.24, 0.17);
      bush(m, -0.33, 0.5, 0.86);
  }
  return m;
}

export function wall(id: string, len: number, h: number, variant: number) {
  const m = new Model();
  const [dark, mid, trim, accent] = themes[id];
  m.shade(len * 1.65, 2.8);
  const n = Math.max(2, Math.round(len)),
    u = len / n;
  if (id === 'meadow' && variant % 3 === 1) {
    for (const y of [0.47, 1.07]) m.part('box', mid, 0, y, 0, len, 0.26, 0.26, 0.045);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) * 0.5) * u;
      m.part('box', dark, x, 0.73, 0.18, 0.28, 1.55, 0.32, 0.06 * Math.cos(i));
      m.part('box', trim, x, 1.52, 0.18, 0.38, 0.16, 0.44);
      if (i % 2 === 0) bush(m, x, 0.39, 0.82);
    }
  } else if (id === 'dunes') {
    const a = len * 0.31;
    for (const i of sides) {
      m.part('box', mid, i * a * 0.98, 0.76, 0, len * 0.31, 1.58, 0.95);
      m.part('box', trim, i * a * 0.98, 1.5, 0, len * 0.34, 0.27, 1.04);
    }
    m.part('arc', mid, 0, 1.51, 0, a, 1.37, 2.98);
    m.part('box', accent, 0, 2.86, 0, 0.52, 0.75, 1.09);
    // Knee-high infill keeps the blocked span readable under the arch.
    m.part('box', dark, 0, 0.3, 0, len, 0.61, 0.93);
    m.part('box', trim, 0, 0.63, 0, len, 0.18, 1.01);
  } else if (id === 'magma') {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) * 0.5) * u,
        y = h * (0.77 + 0.21 * Math.cos(i * 1.4));
      m.part('taper', dark, x, y * 0.48, 0, 0.72 * u, y, 0.65);
      m.part('drum', accent, x, y, 0, 0.55 * u, 0.13, 0.48, 0, 0, 0, 'light');
      m.part('taper', mid, x, y + 0.19, 0, 0.58 * u, 0.26, 0.51);
    }
    flame(m, -len / 2 + 0.5, h + 0.46, 0, 1.12);
  } else {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) * 0.5) * u;
      const y = h * (id === 'meadow' || id === 'ruins' ? 0.84 + 0.16 * Math.sin(variant + i) : 1);
      for (const j of [0, 1])
        m.part(
          'box',
          id === 'meadow' ? (j ? '#b2a58e' : '#847e77') : j ? mid : dark,
          x,
          y * (0.25 + j * 0.5),
          0,
          u - 0.012,
          y * 0.51,
          0.99,
        );
      m.part('box', trim, x, y + 0.1, 0, u, 0.24, 1.13);
      if (id === 'meadow') bush(m, x, 0.14, y * 0.37 + 0.22); // foot vines
      if (id === 'peaks' || id === 'meadow' || id === 'candy') {
        m.part('stone', id === 'meadow' ? accent : trim, x, y + 0.22, 0.1, 0.7 * u, 0.23, 0.62);
        m.part('peak', id === 'meadow' ? '#599d36' : trim, x + 0.19, y, 0.55, 0.16, 0.65, 0.14, PI);
      }
      if (id === 'neon' || id === 'sky' || id === 'ruins') {
        m.part('bar', accent, x, y * 0.8, 0.5, u, 0.11, 0.08, 0, 0, 0, 'light');
        m.part('gem', trim, x, y * 0.48, 0.49, 0.25, 0.29, 0.11);
      }
      if (id === 'candy')
        m.part('leaf', i % 2 ? accent : gold, x, y + 0.45, 0.11, 0.23, 0.24, 0.22);
      if (id === 'ruins' && i % 2)
        m.part('taper', '#fc725e', x, y + 0.48, 0.2, 0.19, 0.86, 0.19, 0.23);
    }
    if (id === 'peaks') crystal(m, len / 2 - 0.5, 0.29, h + 1.05, -0.18);
    if (id === 'sky') banner(m, 0, h + 0.15, 0.64, '#bb3649');
  }
  return m;
}

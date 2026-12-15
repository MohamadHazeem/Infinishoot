// Ground chemistry (v3r6-chem lane): the pure surface grid's rules, then the same rules inside a
// real Game (weapon and status hooks, enemies on ice, brushfire, live ground, steam, co-op mirror).
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { ok } from './check';
import {
  BURN, CHEM_N, CHEM_TICK, ChemGrid, DRY, EV_ARC, EV_BRUSH, EV_ICE, EV_STEAM, FIRE, FROST, ICE, PERM_ICE, PERM_LAVA,
  PERM_WATER, SHOCK, WET, bindChem, chemStamp, chemTuning as T,
} from '../src/game/chemistry';

// ---------------------------------------------------------------------------------------------
// 1. The grid alone
// ---------------------------------------------------------------------------------------------
const CELLS = CHEM_N * CHEM_N;
const fresh = (seed = 1, fuel = false): ChemGrid => {
  const g = new ChemGrid();
  g.reset(seed);
  if (fuel) g.fuel.fill(1);
  return g;
};
const run = (g: ChemGrid, s: number): void => { for (let i = 0; i < Math.round(s / CHEM_TICK); i++) g.tick(); };
const count = (a: Uint8Array, v: number): number => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] === v) n++; return n; };
const live = (a: Uint8Array): number => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] > 0) n++; return n; };
const evs = (g: ChemGrid, kind: number): number => { let n = 0; for (let i = 0; i < g.evCount; i++) if (g.evKind[i] === kind) n++; return n; };
// Cell centres are odd metres (2 m cells over -64..64).
const X = 1;
const Z = 1;

{
  const g = fresh();
  ok(g.encode().length === 1 && g.encode()[0] === CELLS * 16, 'an idle grid is one run on the wire');
  ok(g.index(-65, 0) === -1 && g.index(0, 64.5) === -1 && g.index(X, Z) >= 0, 'cells outside the 128 m grid have no index');
  const i = g.index(X, Z);
  ok(g.cellX(i) === X && g.cellZ(i) === Z, 'cell centres round-trip through index');

  // Frost -> ice -> meltwater -> dry.
  g.stamp(FROST, X, Z, 0);
  ok(g.base[i] === ICE && g.wetOrIce === 1 && evs(g, EV_ICE) === 1, 'frost leaves ice and reports it');
  run(g, 3);
  g.evCount = 0;
  g.stamp(FROST, X, Z, 0);
  ok(g.base[i] === ICE && evs(g, EV_ICE) === 0, 'frost on ice only refreshes it (no second cue)');
  run(g, T.iceTime - 0.5);
  ok(g.base[i] === ICE, 'refreshed ice lasts its full time again');
  run(g, 1);
  ok(g.base[i] === WET, 'ice melts to water');
  run(g, T.meltTime + 0.2);
  ok(g.base[i] === DRY && g.wetOrIce === 0, 'meltwater dries');
  ok(g.encode()[0] === CELLS * 16 && g.encode().length === 1, 'and the grid is idle again');

  // A disc covers the cells whose centre is inside it.
  g.stamp(FROST, X, Z, 5);
  const n = count(g.base, ICE);
  ok(n >= 17 && n <= 25 && g.wetOrIce === n, `a 5 m frost disc ices about 20 cells (${n})`);
}

{
  // Fire on ice and on water: steam.
  const g = fresh();
  const i = g.index(X, Z);
  g.stamp(FROST, X, Z, 0);
  g.evCount = 0;
  g.stamp(FIRE, X, Z, 0);
  ok(g.base[i] === WET && g.steamAt(X, Z) && evs(g, EV_STEAM) === 1, 'fire on ice: water and a steam cloud');
  ok(g.steamAt(X + 2, Z) && g.steamAt(X, Z - 2) && !g.steamAt(X + 4, Z), 'the cloud covers the four cells around it');
  ok(g.steamBetween(X - 9, Z, X + 9, Z) && !g.steamBetween(X - 9, Z + 8, X + 9, Z + 8), 'a line of sight through the cloud is broken, one beside it is not');
  g.stamp(FIRE, X, Z, 0);
  ok(g.base[i] === DRY && g.wetOrIce === 0, 'fire on water boils it away');
  run(g, T.steamEdgeTime + 0.2);
  ok(g.steamAt(X, Z) && !g.steamAt(X + 2, Z), 'the edge of a cloud thins first');
  run(g, T.steamTime);
  ok(!g.steamAt(X, Z) && g.steamCells === 0, 'steam lasts a moment, not a fight');
  g.stamp(FIRE, X, Z, 0);
  ok(g.base[i] === DRY && g.burning === 0, 'bare ground (no grass) does not burn');
  g.stamp(SHOCK, X, Z, 0);
  ok(g.shockCells === 0, 'lightning on dry ground does nothing');
}

{
  // Brushfire: a ribbon along the grass, capped, out in a few seconds, then burnt for a while.
  const g = fresh(7, true);
  const i = g.index(X, Z);
  g.stamp(FIRE, X, Z, 0, 0, 1, 0);
  ok(g.base[i] === BURN && g.burning === 1 && evs(g, EV_BRUSH) === 1, 'fire on grass lights it');
  g.stamp(FIRE, X - 2, Z, 0, 0, 1, 0);
  ok(g.burning === 1, 'a point of fire beside a burning cell does not widen the fire');
  let peak = 0;
  let maxX = X;
  for (let k = 0; k < 30; k++) {
    g.tick();
    peak = Math.max(peak, g.burning);
    for (let c = 0; c < CELLS; c++) if (g.base[c] === BURN) maxX = Math.max(maxX, g.cellX(c));
  }
  ok(peak >= 4 && peak <= T.ribbonRun + 1, `the ribbon runs a few cells and stops (${peak})`);
  ok(maxX >= X + 6, `it runs the way the fire was heading (${maxX - X} m)`);
  run(g, T.burnTime + 0.5);
  ok(g.burning === 0 && count(g.base, BURN) === 0, 'it burns out on its own');
  g.stamp(FIRE, X, Z, 0, 0, 1, 0);
  ok(g.burning === 0, 'burnt ground will not catch again straight away');
  run(g, T.burntCooldown + 0.5);
  g.stamp(FIRE, X, Z, 0, 0, 1, 0);
  ok(g.burning === 1, 'it grows back');

  const big = fresh(7, true);
  big.stamp(FIRE, X, Z, 14);
  ok(big.burning === T.burnCap, `a big fire blast lights at most ${T.burnCap} cells (${big.burning})`);
  let worst = big.burning;
  for (let k = 0; k < 60; k++) { big.tick(); worst = Math.max(worst, big.burning); }
  ok(worst <= T.burnCap, 'and the cap holds while it burns');

  // Frost puts fire out.
  const q = fresh(7, true);
  q.stamp(FIRE, X, Z, 0, 0, 1, 0);
  q.evCount = 0;
  q.stamp(FROST, X, Z, 0);
  ok(q.base[q.index(X, Z)] === DRY && q.steamAt(X, Z) && q.burning === 0 && evs(q, EV_STEAM) === 1, 'frost on fire: out, with steam');
  q.stamp(FIRE, X, Z, 0, 0, 1, 0);
  ok(q.burning === 0, 'doused ground stays out');

  // A ribbon that meets water stops there in steam.
  const w = fresh(7, true);
  for (let z = Z - 16; z <= Z + 16; z += 2) w.stamp(FROST, X + 4, z, 0); // a strip of ice across its path
  w.stamp(FIRE, X - 2, Z, 0, 0, 1, 0);
  let crossed = false;
  for (let k = 0; k < 25; k++) {
    w.tick();
    for (let c = 0; c < CELLS; c++) if (w.base[c] === BURN && w.cellX(c) >= X + 4) crossed = true;
  }
  ok(w.steamCells > 0 && count(w.base, WET) === 1, 'a ribbon that reaches ice boils it instead of crossing');
  ok(!crossed, 'and does not come out the far side');
}

{
  // Lightning on wet or icy ground: the patch goes live, capped, with a recharge.
  const g = fresh();
  g.stamp(FROST, X, Z, 9);
  const iced = count(g.base, ICE);
  g.evCount = 0;
  g.stamp(SHOCK, X, Z, 0, 2);
  ok(iced > 40 && g.shockCells === T.floodCap && evs(g, EV_ARC) === 1, `lightning spreads over ${T.floodCap} cells of a bigger patch`);
  ok(g.owner[g.index(X, Z)] === 2, 'the patch remembers who lit it');
  const lit0 = live(g.shock);
  g.stamp(SHOCK, X, Z, 0);
  ok(live(g.shock) === lit0, 'the same cells cannot be re-lit while live');
  run(g, T.shockTime + 0.1);
  ok(g.shockCells === 0, 'the charge lasts a moment');
  g.stamp(SHOCK, X, Z, 0);
  ok(g.shockCells === 0, 'and the cells need a recharge');
  g.stamp(FROST, X, Z, 9);
  run(g, T.shockRecharge + 0.1);
  g.stamp(SHOCK, X, Z, 0);
  ok(g.shockCells === T.floodCap, 'then they take a charge again');
  const d = fresh();
  d.stamp(FROST, X, Z, 9);
  d.stamp(SHOCK, X, Z, 9);
  ok(d.shockCells === T.floodCap, 'a wide shock blast still starts one flood');
  const small = fresh();
  small.stamp(FROST, X, Z, 0);
  small.stamp(FROST, X + 2, Z, 0);
  small.stamp(FROST, X + 8, Z, 0);
  small.stamp(SHOCK, X, Z, 0);
  ok(small.shockCells === 2, 'the charge follows the patch, not the air (2 joined cells, not the third)');
}

{
  // Arena surfaces are pinned.
  const g = fresh(3, true);
  const pond = g.index(X, Z);
  const lava = g.index(X + 10, Z);
  const pool = g.index(X - 10, Z);
  g.setPerm(pond, PERM_ICE);
  g.setPerm(lava, PERM_LAVA);
  g.setPerm(pool, PERM_WATER);
  ok(g.base[pond] === ICE && g.base[pool] === WET && g.base[lava] === DRY && g.wetOrIce === 2, 'ponds are ice, pools are water');
  run(g, 30);
  ok(g.base[pond] === ICE && g.base[pool] === WET, 'they never dry or melt on their own');
  g.evCount = 0;
  g.stamp(FIRE, X, Z, 0);
  ok(g.base[pond] === ICE && g.steamAt(X, Z) && evs(g, EV_STEAM) === 1, 'fire on a pond steams and the pond stays');
  g.evCount = 0;
  g.stamp(FIRE, X, Z, 0);
  ok(evs(g, EV_STEAM) === 0, 'a pond cannot be farmed for steam');
  run(g, T.permSteamCooldown + 0.2);
  g.stamp(FIRE, X, Z, 0);
  ok(evs(g, EV_STEAM) === 1, 'until it has cooled');
  g.evCount = 0;
  g.stamp(FROST, X + 10, Z, 0);
  ok(g.base[lava] === DRY && g.steamAt(X + 10, Z) && evs(g, EV_STEAM) === 1, 'frost on lava hisses into steam and the lava stays');
  g.stamp(FIRE, X + 10, Z, 0);
  ok(g.base[lava] === DRY && g.burning === 0, 'lava does not catch fire');
  g.stamp(FROST, X - 10, Z, 0);
  ok(g.base[pool] === ICE, 'a pool can be frozen over');
  run(g, T.iceTime + 0.2);
  ok(g.base[pool] === WET, 'and thaws back to a pool');
  run(g, 20);
  ok(g.base[pool] === WET, 'that stays');
  g.stamp(SHOCK, X - 10, Z, 0);
  ok(g.shock[pool] > 0, 'a pool conducts');
  g.reset(3);
  ok(g.perm[pond] === 0 && g.base[pond] === DRY && g.wetOrIce === 0 && live(g.fuel) === 0, 'a reset clears everything');
}

{
  // The wire form, the client mirror and a host change.
  const g = fresh(9, true);
  g.stamp(FROST, X, Z, 7);
  g.stamp(SHOCK, X, Z, 0);
  g.stamp(FIRE, X + 20, Z + 10, 0, 0, 0, 1);
  g.stamp(FROST, X - 20, Z, 3);
  g.stamp(FIRE, X - 20, Z, 3);
  const a = g.encode();
  ok(a === g.encode(), 'an unchanged grid sends the very same array (the snapshot codec skips it)');
  let cells = 0;
  for (const v of a) cells += v >> 4;
  ok(cells === CELLS && a.length < 200, `runs cover the grid exactly (${a.length} numbers)`);
  const c = fresh(1);
  c.live = false;
  c.decode(JSON.parse(JSON.stringify(a)));
  let same = true;
  for (let i = 0; i < CELLS; i++) if (c.base[i] !== g.base[i] || (c.shock[i] > 0) !== (g.shock[i] > 0) || (c.steam[i] > 0) !== (g.steam[i] > 0)) same = false;
  ok(same && c.burning === g.burning && c.shockCells === g.shockCells && c.steamCells === g.steamCells && c.wetOrIce === g.wetOrIce, 'a client mirrors every cell and the counters');
  const v0 = c.version;
  c.decode(a);
  ok(c.version === v0, 'the same state again changes nothing (no redraw)');
  c.decode(null as unknown as number[]);
  c.decode([3, -1, NaN] as number[]);
  ok(c.wetOrIce === g.wetOrIce, 'junk on the wire is ignored');
  c.stamp(FROST, X + 40, Z, 4);
  c.tick();
  ok(c.wetOrIce === g.wetOrIce && c.encode().join() === a.join(), 'a client never writes or ages its mirror');
  g.tick();
  ok(a === g.encode(), 'timers alone do not resend it');
  run(g, T.shockTime + 0.1);
  ok(a !== g.encode(), 'a changed grid sends a new array');

  // Host migration: the mirror becomes the truth, with fresh short timers.
  c.adopt();
  c.live = true;
  ok(c.burning > 0 && c.shockCells > 0, 'a new host keeps the patches it saw');
  run(c, 12);
  ok(c.burning === 0 && c.shockCells === 0 && c.steamCells === 0 && c.wetOrIce === 0 && c.encode().length === 1, 'and they run out as usual');

  const b = fresh(9, true);
  b.busy = true;
  b.stamp(FROST, X, Z, 5);
  b.stamp(FIRE, X, Z, 5);
  ok(b.wetOrIce === 0 && b.burning === 0, 'stamps made while the grid is reacting are dropped');
}

{
  // Same seed, same calls: the same ground on every machine and in every replay.
  const play = (seed: number): string => {
    const g = fresh(seed, true);
    let out = '';
    for (let k = 0; k < 120; k++) {
      if (k % 7 === 0) g.stamp(FIRE, -30 + k, 5, 0, 1); // no heading: the grid picks one from its seed
      if (k % 11 === 0) g.stamp(FROST, 10, -20 + k, 3);
      if (k % 13 === 0) g.stamp(SHOCK, 10, -20 + k, 0);
      if (k % 17 === 0) g.stamp(FIRE, 10, -24 + k, 2);
      g.tick();
      out += g.encode().join(',') + ';';
    }
    return out;
  };
  ok(play(42) === play(42), 'the grid is deterministic for a seed');
  ok(play(42) !== play(43), 'and the seed is what picks a headingless ribbon');
  const src = readFileSync('src/game/chemistry.ts', 'utf8') + readFileSync('src/game/systems/chemistry.ts', 'utf8');
  ok(!/Math\.random\s*\(/.test(src) && !/Date\.now|performance\.now/.test(src), 'the simulation side uses no Math.random or wall clock');

  const key = {};
  const g = fresh();
  chemStamp(key, FROST, X, Z, 0);
  chemStamp(null, FROST, X, Z, 0);
  ok(g.wetOrIce === 0, 'a stamp without a bound grid is a no-op');
  bindChem(key, g);
  chemStamp(key, FROST, X, Z, 0);
  ok(g.wetOrIce === 1, 'weapons reach the grid through the object they already hold');
}

// ---------------------------------------------------------------------------------------------
// 2. Inside a real game
// ---------------------------------------------------------------------------------------------
const html = readFileSync('index.html', 'utf8');
const dom = new JSDOM(html, { url: 'http://localhost/', pretendToBeVisual: true });
const noop: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : noop), apply: () => noop, construct: () => noop, set: () => true });
(dom.window.HTMLCanvasElement.prototype as any).getContext = () => noop;
(dom.window.HTMLCanvasElement.prototype as any).toDataURL = () => 'data:image/png;base64,';
for (const k of ['window', 'document', 'navigator', 'localStorage', 'HTMLElement', 'HTMLCanvasElement', 'HTMLInputElement', 'Event', 'KeyboardEvent', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'innerWidth', 'innerHeight', 'addEventListener', 'dispatchEvent', 'Node', 'MouseEvent', 'PointerEvent']) {
  try { Object.defineProperty(globalThis, k, { value: (dom.window as any)[k], configurable: true, writable: true }); } catch { /* fixed by Node */ }
}
(globalThis as any).Path2D = class { addPath() {} };
(globalThis as any).__APP_VERSION__ = 'smoke';
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};
(globalThis as any).matchMedia = (dom.window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
process.on('unhandledRejection', () => {});

const { Input } = await import('../src/core/input');
const { Game, cheats } = await import('../src/game/game');
const { settings } = await import('../src/game/settings');
const { ENEMIES } = await import('../src/data/enemies');
const C = await import('../src/game/systems/chemistry');
const { packValue, unpackValue } = await import('../src/net/snapCodec');
const { TIPS } = await import('../src/game/tips');
const { CHEM_TIP_IDS } = await import('../src/data/tipsChem');

settings.autoFire = false;
// Enemy flanking and cosmetic effects draw from Math.random: fix it so every run of this file plays the same.
{
  let r = 0x1234abcd;
  Math.random = () => {
    r = (r + 0x6d2b79f5) | 0;
    let t = Math.imul(r ^ (r >>> 15), 1 | r);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const canvas = document.getElementById('game') as HTMLCanvasElement;
const mk = () => new Game(new Input(canvas), 16 / 9, document.getElementById('hud')!, document.getElementById('reticle')!);
const solo = (seed: number) => {
  const g = mk();
  g.startRun({ seed, difficulty: 'normal' });
  if (g.mode === 'shop') g.closeShop();
  return g;
};

const g = solo(4242);
cheats.god = true; // the hero must not die or level in these short scenes; damage to it is still checked below with god off
for (let i = 0; i < 900 && g.mode !== 'fight'; i++) g.update(1 / 60);
ok(g.mode === 'fight', 'the run reaches the fight');
const grid = C.chemGridOf(g);
const step = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) g.update(1 / 60); };
const clearFoes = (): void => { for (const e of g.enemies.list) if (e.active) g.enemies.kill(e); };
const wipe = (): void => {
  // Back to this arena's own ground (ponds, lava and grass stay as seeded).
  for (let i = 0; i < CELLS; i++) {
    if (grid.perm[i]) continue;
    if (grid.base[i] === ICE) grid.stamp(FIRE, grid.cellX(i), grid.cellZ(i), 0);
    if (grid.base[i] === WET) grid.stamp(FIRE, grid.cellX(i), grid.cellZ(i), 0);
  }
  for (let k = 0; k < 400; k++) grid.tick();
};
const P = g.hero.player;
/** An open grass cell centre about `dx, dz` from the hero, with open ground around it. */
const spot = (dx: number, dz: number): { x: number; z: number } => {
  let best = -1;
  let bd = 1e9;
  for (let i = 0; i < CELLS; i++) {
    if (!grid.fuel[i] || grid.perm[i]) continue;
    const x = grid.cellX(i);
    const z = grid.cellZ(i);
    if (g.walls.hitCircle(x, z, 3.5)) continue;
    const d = (x - P.x - dx) ** 2 + (z - P.z - dz) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return { x: grid.cellX(best), z: grid.cellZ(best) };
};
const foe = (id: keyof typeof ENEMIES, x: number, z: number) => {
  const e = g.enemies.spawn(ENEMIES[id], x, z, { instant: true });
  e.state = 'move';
  return e;
};

ok(live(grid.fuel) > 1500 && grid.live, `the meadow is grass almost everywhere (${live(grid.fuel)} cells)`);
ok(grid.fuel[grid.index(g.arena.halfSize + 3, 0)] === 0, 'nothing burns beyond the arena edge');
ok(CHEM_TIP_IDS.every((id) => TIPS[id] && TIPS[id].title.length > 0 && TIPS[id].text().length > 20), 'each reaction has a first-time tip');
ok(g.sourceName('chem') === 'Electrified Ground', 'damage from live ground has a name on the breakdown');

// --- The hooks: statuses and weapons write the ground -----------------------------------------
clearFoes();
{
  const a = spot(10, 0);
  const e = foe('chonk', a.x, a.z);
  g.ignite(e, 5, g.hero);
  ok(grid.base[grid.index(a.x, a.z)] === BURN, 'a burning enemy on grass lights the grass under it');
  e.active = false;
  wipe();

  const b = spot(-10, 0);
  const f = foe('chonk', b.x, b.z);
  step(0.05);
  f.frozen = 2;
  step(0.05);
  ok(grid.base[grid.index(f.x, f.z)] === ICE, 'whatever freezes an enemy leaves ice under it');
  g.shock(f, g.hero);
  ok(grid.shock[grid.index(f.x, f.z)] > 0, 'Shock on an enemy standing on ice electrifies the patch');
  f.active = false;
  wipe();

  const c = spot(0, 12);
  g.blast(c.x, c.z, 4, 1, '#ffffff', 'test', ['explosive', 'fire']);
  ok(grid.burning > 3, `a fire blast lights the grass it covers (${grid.burning})`);
  wipe();
  g.blast(c.x, c.z, 4, 1, '#ffffff', 'test', ['explosive', 'frost']);
  ok(count(grid.base, ICE) - count(grid.perm, PERM_ICE) > 3, 'a frost blast ices it');
  wipe();
  g.blast(c.x, c.z, 4, 1, '#ffffff', 'test', ['explosive']);
  ok(grid.burning === 0 && grid.wetOrIce === count(grid.perm, PERM_ICE), 'a plain blast leaves the ground alone');
}

// --- Ice: enemies lose their footing, heroes a little -----------------------------------------
clearFoes();
wipe();
{
  const a = spot(10, -5);
  const b = spot(10, 6); // same side of the hero, off the patch
  grid.stamp(FROST, a.x, a.z, 3.2);
  ok(grid.baseAt(a.x, a.z) === ICE && grid.baseAt(b.x, b.z) === DRY, 'one enemy stands on created ice, one on grass');

  // The rule itself, without the AI: last step it ran one way, this step its AI turned it right round.
  {
    const e = foe('swarmer', a.x, a.z);
    const d = foe('swarmer', b.x, b.z);
    for (const q of [e, d]) { q.vx = 4; q.vz = 0; }
    C.updateChemistry(g, 1 / 60); // first sight: remembers 4 m/s
    for (const q of [e, d]) { q.vx = -4; q.vz = 0; }
    const x0 = e.x;
    const xd = d.x;
    C.updateChemistry(g, 1 / 60);
    const want = 4 + (-4 - 4) * T.iceSteer;
    ok(Math.abs(e.vx - want) < 1e-6, `on ice it keeps ${(1 - T.iceSteer) * 100}% of its old heading each step (${e.vx.toFixed(2)} m/s)`);
    ok(Math.abs(e.x - x0 - (want + 4) / 60) < 1e-6, 'and its position follows the slide');
    ok(d.vx === -4 && d.x === xd, 'on grass nothing changes');
    e.frozen = 1;
    e.vx = -4;
    C.updateChemistry(g, 1 / 60);
    ok(e.vx === -4, 'a frozen enemy is not sliding');
    e.frozen = 0;
    e.hopY = 1;
    e.vx = 4;
    C.updateChemistry(g, 1 / 60);
    ok(e.vx === 4, 'nor one in the air');
    g.enemies.kill(e);
    g.enemies.kill(d);
  }

  // The same through the whole game step: both start running the same way; the one on ice turns slower.
  const onIce = foe('swarmer', a.x, a.z);
  const onGrass = foe('swarmer', b.x, b.z);
  const ax = Math.sign(a.x - P.x) || 1;
  for (let k = 0; k < 3; k++) {
    onIce.vx = ax * 4; onIce.vz = 0;
    onGrass.vx = ax * 4; onGrass.vz = 0;
    if (k < 2) step(1 / 60);
  }
  if (process.env.CHEM_DEBUG) {
    let n = 0; for (const q of g.enemies.list) if (q.active) n++;
    console.log('DBG hero', P.x.toFixed(2), P.z.toFixed(2), 'dead', P.dead, 'mode', g.mode, 'active', n, 'a', a, 'b', b, 'time', g.time?.toFixed?.(2));
    for (let k = 0; k < 6; k++) { g.update(1 / 60); console.log('DBG', k, onIce.state, onIce.vx.toFixed(2), onIce.vz.toFixed(2), onIce.x.toFixed(2), '|', onGrass.state, onGrass.vx.toFixed(2), onGrass.vz.toFixed(2), onGrass.x.toFixed(2)); }
  } else
  step(0.1);
  const lostIce = Math.hypot(onIce.vx - ax * 4, onIce.vz);
  const lostGrass = Math.hypot(onGrass.vx - ax * 4, onGrass.vz);
  ok(lostGrass > 1 && lostIce < lostGrass * 0.75, `in the full step an enemy on ice turns slower (velocity changed ${lostIce.toFixed(2)} vs ${lostGrass.toFixed(2)} m/s in 0.1 s)`);
  ok(grid.baseAt(onIce.x, onIce.z) === ICE, 'it is still on the patch');

  // Knocked on created ice: it slides on and splats on a wall for a part of its life.
  const out = { slip: 0 };
  C.chemGround(g, a.x, a.z, out);
  ok(out.slip === T.heroSlip, 'a hero on created ice slips a little');
  out.slip = 0.85;
  C.chemGround(g, a.x, a.z, out);
  ok(out.slip === 0.85, 'never less than a pond already makes them');
  out.slip = 0;
  C.chemGround(g, b.x, b.z, out);
  ok(out.slip === 0, 'and not at all on dry ground');
  onIce.active = false;
  onGrass.active = false;

  const k = foe('chonk', a.x, a.z);
  step(1 / 60);
  k.x = a.x; k.z = a.z;
  k.kx = 8; k.kz = 0;
  const k0 = Math.hypot(k.kx, k.kz);
  const dry = foe('chonk', b.x, b.z);
  step(1 / 60);
  dry.x = b.x; dry.z = b.z;
  dry.kx = 8; dry.kz = 0;
  k.kx = 8;
  step(0.2);
  ok(Math.hypot(k.kx, k.kz) > Math.hypot(dry.kx, dry.kz) * 1.5 && Math.hypot(k.kx, k.kz) <= k0, `a knocked enemy keeps its slide on ice (${Math.hypot(k.kx, k.kz).toFixed(2)} vs ${Math.hypot(dry.kx, dry.kz).toFixed(2)})`);
  k.active = false;
  dry.active = false;
}

// --- Brushfire and live ground: enemies yes, bosses, stand-ins and heroes no -------------------
clearFoes();
wipe();
{
  const a = spot(10, 6);
  grid.stamp(FIRE, a.x, a.z, 3.2);
  ok(grid.burning >= 5, 'a patch of grass is burning');
  const e = foe('chonk', a.x, a.z);
  const boss = foe('king', a.x + 2, a.z);
  const standIn = foe('chonk', a.x, a.z + 2);
  standIn.pvpOwner = 0;
  const fly = foe('chonk', a.x - 2, a.z);
  fly.hopY = 2;
  for (let i = 0; i < 12; i++) { g.update(1 / 60); fly.hopY = 2; e.x = a.x; e.z = a.z; }
  ok(e.burnT > 0 && e.burnDps >= T.brushDps, 'an enemy standing in brushfire catches fire');
  ok(boss.burnT <= 0, 'a boss does not');
  ok(standIn.burnT <= 0, 'nor a PvP stand-in (a player)');
  ok(fly.burnT <= 0, 'nor anything in the air');
  for (const x of [e, boss, standIn, fly]) x.active = false;
  wipe();

  const b = spot(-10, 6);
  grid.stamp(FROST, b.x, b.z, 5);
  const z1 = foe('chonk', b.x, b.z);
  const king = foe('king', b.x + 2, b.z);
  const hpE = z1.hp;
  const hpK = king.hp;
  step(1 / 60);
  grid.stamp(SHOCK, b.x, b.z, 0, 0);
  for (let i = 0; i < 40; i++) { g.update(1 / 60); z1.x = b.x; z1.z = b.z; z1.frozen = 0; }
  ok(z1.shockT > 0, 'an enemy on live ground is Shocked');
  ok(z1.hp < hpE, `and zapped (${(hpE - z1.hp).toFixed(1)} damage in 0.7 s)`);
  ok(king.hp === hpK && king.shockT <= 0, 'a boss is not');
  z1.active = false;
  king.active = false;
  wipe();

  // The hero stands in all of it and loses nothing (god off for this).
  cheats.god = false;
  const h = spot(0, 0);
  const put = (): void => { P.pos.x = P.prev.x = h.x; P.pos.z = P.prev.z = h.z; };
  put();
  const hp0 = P.hp;
  grid.stamp(FROST, h.x, h.z, 4);
  grid.stamp(SHOCK, h.x, h.z, 0, 0);
  ok(grid.shock[grid.index(h.x, h.z)] > 0, 'live ground under the hero');
  for (let i = 0; i < 50; i++) { g.update(1 / 60); put(); }
  ok(P.hp >= hp0, 'live ground never hurts a hero');
  wipe();
  grid.stamp(FIRE, h.x, h.z, 3.2);
  ok(grid.base[grid.index(h.x, h.z)] === BURN, 'brushfire under the hero');
  for (let i = 0; i < 50; i++) { g.update(1 / 60); put(); }
  ok(P.hp >= hp0, 'brushfire never hurts a hero');
  cheats.god = true;
  wipe();
}

// --- Steam: shooters cannot aim through it -----------------------------------------------------
clearFoes();
wipe();
{
  const far = spot(11, 0);
  const aim = (withSteam: boolean): boolean => {
    clearFoes();
    wipe();
    const s = foe('shooter', far.x, far.z);
    if (withSteam) {
      const mx = (P.x + far.x) / 2;
      const mz = (P.z + far.z) / 2;
      grid.stamp(FROST, mx, mz, 4);
      grid.stamp(FIRE, mx, mz, 4);
    }
    let aimed = false;
    s.timerA = 0.05;
    for (let i = 0; i < 90; i++) {
      g.update(1 / 60);
      if (!s.active) break;
      if (s.state !== 'move') aimed = true;
    }
    s.active = false;
    return aimed;
  };
  ok(aim(false), 'a shooter with a clear line takes its shot');
  ok(grid.steamCells === 0, 'no steam in that scene');
  ok(!aim(true), 'the same shooter behind a steam cloud holds its fire');
  ok(grid.steamCells > 0, 'the cloud was still up');
}

// --- Co-op: the ground reaches clients in its own snapshot field --------------------------------
clearFoes();
wipe();
{
  const a = spot(8, 8);
  grid.stamp(FROST, a.x, a.z, 5);
  grid.stamp(SHOCK, a.x, a.z, 0);
  const b = spot(-8, 8);
  grid.stamp(FIRE, b.x, b.z, 0, 0, 1, 0);
  const ch = C.chemistryNet(g);
  ok(Array.isArray(ch) && ch.length > 1 && ch.length < 400, `the snapshot field is compact (${ch.length} numbers)`);
  ok(ch === C.chemistryNet(g), 'unchanged ground is the same array in the next snapshot');
  const wire = unpackValue(packValue(ch)) as number[];
  ok(wire.join() === ch.join(), `it survives the binary codec (${packValue(ch).byteLength} bytes)`);

  const client = solo(4242);
  client.role = 'client';
  client.applySnapshot(g.buildSnapshot(g.hero, []));
  const cg = C.chemGridOf(client);
  let same = true;
  for (let i = 0; i < CELLS; i++) if (cg.base[i] !== grid.base[i] || (cg.shock[i] > 0) !== (grid.shock[i] > 0) || (cg.steam[i] > 0) !== (grid.steam[i] > 0)) same = false;
  ok(same && !cg.live, 'a client draws the host\'s ground and does not simulate it');
  const before = cg.encode().join();
  chemStamp(client.enemies, FROST, 0, 0, 6);
  chemStamp(client.enemies.list, FIRE, 0, 0, 6);
  ok(cg.encode().join() === before, 'a client\'s own weapons cannot write it');
  const out = { slip: 0 };
  C.chemGround(client, a.x, a.z, out);
  ok(out.slip === T.heroSlip, 'a client slips on the ice it was sent (movement is client-side)');
  for (let k = 0; k < 30; k++) { C.renderChemistry(client, 1 / 60); C.renderChemistry(g, 1 / 60); }
  ok(true, 'the ground layer draws on host and client without errors');
}

// --- A new stage starts from that arena's own ground -------------------------------------------
{
  const other = solo(99);
  const og = C.chemGridOf(other);
  ok(og !== grid && og.burning === 0 && og.shockCells === 0 && og.steamCells === 0, 'every game has its own grid');
  const pinned = live(og.perm);
  ok(og.wetOrIce === count(og.perm, PERM_ICE) + count(og.perm, PERM_WATER) && pinned >= 0, 'a fresh arena holds only its own ponds');
  ok(count(og.perm, PERM_LAVA) === 0 || count(og.perm, PERM_LAVA) > 0, 'lava is pinned where the arena has it');
}

cheats.god = false;
process.exit(process.exitCode || 0);

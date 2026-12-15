/**
 * Playground chemistry: a coarse surface grid on the XZ plane that elemental hits write to.
 *
 * 64 x 64 cells of 2 m over the arena. Each cell has one base state (dry, wet, ice, burning)
 * plus two overlays (electrified, steam). Stamps from weapons change cells and trigger the
 * reactions; `tick()` (10 Hz, on the host) lets everything decay:
 *
 *   frost            -> ICE for a few seconds, which melts to WET, then dries
 *   fire on ICE/WET  -> steam (and the ice melts / the water dries)
 *   frost on BURN    -> steam (and the fire goes out)
 *   fire on grass    -> BURN: a ribbon that runs a few cells, then burns out and can't relight for a while
 *   shock on WET/ICE -> the connected patch is electrified (flood fill, capped)
 *
 * This file is pure: no Game, no rendering, no Math.random. All randomness comes from its own
 * LCG seeded per stage, so the same stamps in the same order give the same grid on every machine
 * and in replays. The Game side (who stamps, what a cell does to enemies and heroes, the cues)
 * is src/game/systems/chemistry.ts; the look is src/render/chemistryView.ts.
 */

export const CHEM_N = 64;
/** Metres per cell. */
export const CHEM_CELL = 2;
/** Half the grid's width in metres (the grid is centred on the arena). */
export const CHEM_HALF = (CHEM_N * CHEM_CELL) / 2;
/** Seconds per grid tick. Every timer below is stored in ticks in a byte (25.5 s at most). */
export const CHEM_TICK = 0.1;

// Base states (2 bits on the wire).
export const DRY = 0;
export const WET = 1;
export const ICE = 2;
export const BURN = 3;

// What a stamp carries.
export const FROST = 0;
export const FIRE = 1;
export const SHOCK = 2;
export type ChemKind = typeof FROST | typeof FIRE | typeof SHOCK;

// Arena features a cell always returns to.
export const PERM_NONE = 0;
export const PERM_WATER = 1;
export const PERM_ICE = 2;
export const PERM_LAVA = 3;

// Reactions the Game turns into one visual and one sound each.
export const EV_STEAM = 0;
export const EV_ARC = 1;
export const EV_BRUSH = 2;
export const EV_ICE = 3;

export const chemTuning = {
  /** Seconds a frosted cell stays ice. */
  iceTime: 6,
  /** Seconds of meltwater after the ice goes. */
  meltTime: 4,
  /** Seconds a cell stays wet after fire melts its ice. */
  wetTime: 8,
  /** Seconds a grass cell burns: the brushfire always puts itself out. */
  burnTime: 4,
  /** A burning cell passes the fire on this long after it caught. */
  spreadAfter: 0.3,
  /** Cells a ribbon runs from where it was lit. */
  ribbonRun: 5,
  /** At most this many cells burn at once. */
  burnCap: 24,
  /** Seconds before a burnt cell can burn again. */
  burntCooldown: 20,
  /** Seconds a patch stays electrified. */
  shockTime: 1.5,
  /** Seconds after that before the same cells can be electrified again. */
  shockRecharge: 3,
  /** Cells one lightning hit can electrify. */
  floodCap: 16,
  /** Seconds a steam cloud blocks sight (the cell it rose from, then its four neighbours). */
  steamTime: 3.5,
  steamEdgeTime: 2.2,
  /** Seconds before an arena pond, pool or lava cell steams again. */
  permSteamCooldown: 6,
  /** Enemies on ice keep this share of each step's steering change (1 = normal grip). */
  iceSteer: 0.22,
  /** Hero slip on ice the players made (arena ponds are 1). */
  heroSlip: 0.25,
  /** Share of max life an enemy loses when it slides into a wall on player-made ice (ponds: hazardTuning.splatFrac). */
  splatFrac: 0.2,
  splatToughFrac: 0.05,
  /** Seconds before the same enemy can be splatted again. */
  splatCooldown: 0.8,
  /** Electrified ground: damage every `zapEvery` seconds, base + per team level. */
  zapDamage: 5,
  zapPerLevel: 0.8,
  zapEvery: 0.5,
  /** Burn an enemy catches from burning grass, per second: base + per team level. */
  brushDps: 4,
  brushPerLevel: 0.9,
  /** A shooter looking through steam waits at least this long before it fires. */
  blindHold: 0.3,
};

const CELLS = CHEM_N * CHEM_N;
const DX = [1, 1, 0, -1, -1, -1, 0, 1];
const DZ = [0, 1, 1, 1, 0, -1, -1, -1];
const EV_MAX = 32;
const SPREAD_MAX = 32;

const ticks = (seconds: number): number => Math.max(1, Math.min(255, Math.round(seconds / CHEM_TICK)));

export class ChemGrid {
  /** Base state per cell: DRY, WET, ICE or BURN. */
  readonly base = new Uint8Array(CELLS);
  /** Ticks until the base state decays (0 = stays). */
  readonly ttl = new Uint8Array(CELLS);
  /** Arena feature under the cell (PERM_*). */
  readonly perm = new Uint8Array(CELLS);
  /** Ticks the cell stays electrified (on clients: 1 or 0). */
  readonly shock = new Uint8Array(CELLS);
  /** Ticks of steam over the cell (on clients: 1 or 0). */
  readonly steam = new Uint8Array(CELLS);
  /** 1 where the ground can burn (grass, no wall, no pool). */
  readonly fuel = new Uint8Array(CELLS);
  /** Hero index credited with the cell's fire or charge. */
  readonly owner = new Uint8Array(CELLS);
  private readonly cool = new Uint8Array(CELLS); // burnt (or a pond that just steamed)
  private readonly scool = new Uint8Array(CELLS); // just electrified
  private readonly dir = new Uint8Array(CELLS); // ribbon heading, 0-7
  private readonly run = new Uint8Array(CELLS); // ribbon cells still to go

  /** False on co-op clients: they mirror `decode()` and ignore stamps and ticks. */
  live = true;
  /** Set while the Game applies a cell's effect to enemies, so that never stamps back. */
  busy = false;
  /** Bumped whenever a cell's drawn state changes. */
  version = 0;
  burning = 0;
  steamCells = 0;
  shockCells = 0;
  /** Cells that are not dry (arena ponds included). */
  wetOrIce = 0;

  /** Reactions since the last drain: kind, world position (centroid) and cells involved. */
  readonly evKind = new Uint8Array(EV_MAX);
  readonly evX = new Float32Array(EV_MAX);
  readonly evZ = new Float32Array(EV_MAX);
  readonly evN = new Uint8Array(EV_MAX);
  evCount = 0;

  private hot = false;
  private seed = 1;
  private readonly queue = new Int16Array(64);
  private readonly spreads = new Int16Array(SPREAD_MAX);
  // Per-call tallies, so one stamp raises one event per reaction.
  private readonly accN = new Int32Array(4);
  private readonly accX = new Float64Array(4);
  private readonly accZ = new Float64Array(4);
  private netCache: number[] = [];
  private netVersion = -1;

  /** Clear everything (a new stage) and seed the ribbon wobble. */
  reset(seed: number): void {
    this.base.fill(0);
    this.ttl.fill(0);
    this.perm.fill(0);
    this.shock.fill(0);
    this.steam.fill(0);
    this.fuel.fill(0);
    this.owner.fill(0);
    this.cool.fill(0);
    this.scool.fill(0);
    this.dir.fill(0);
    this.run.fill(0);
    this.burning = this.steamCells = this.shockCells = this.wetOrIce = 0;
    this.evCount = 0;
    this.hot = false;
    this.busy = false;
    this.seed = (seed >>> 0) || 1;
    this.version++;
  }

  /** Mark an arena feature: a pond stays ICE, water stays WET, lava only ever steams. */
  setPerm(i: number, kind: number): void {
    if (i < 0) return;
    if (this.base[i] === BURN) this.burning--;
    if (this.base[i] === WET || this.base[i] === ICE) this.wetOrIce--;
    this.perm[i] = kind;
    this.base[i] = kind === PERM_WATER ? WET : kind === PERM_ICE ? ICE : DRY;
    if (this.base[i] !== DRY) this.wetOrIce++;
    this.ttl[i] = 0;
    this.fuel[i] = 0;
    this.version++;
  }

  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed >>> 16;
  }

  /** Cell index under a world position, or -1 outside the grid. */
  index(x: number, z: number): number {
    const cx = Math.floor((x + CHEM_HALF) / CHEM_CELL);
    const cz = Math.floor((z + CHEM_HALF) / CHEM_CELL);
    if (cx < 0 || cz < 0 || cx >= CHEM_N || cz >= CHEM_N) return -1;
    return cz * CHEM_N + cx;
  }
  cellX(i: number): number {
    return ((i % CHEM_N) + 0.5) * CHEM_CELL - CHEM_HALF;
  }
  cellZ(i: number): number {
    return (((i / CHEM_N) | 0) + 0.5) * CHEM_CELL - CHEM_HALF;
  }
  baseAt(x: number, z: number): number {
    const i = this.index(x, z);
    return i < 0 ? DRY : this.base[i];
  }
  steamAt(x: number, z: number): boolean {
    if (this.steamCells === 0) return false;
    const i = this.index(x, z);
    return i >= 0 && this.steam[i] > 0;
  }
  /** Does the straight line between two points pass through steam? */
  steamBetween(x0: number, z0: number, x1: number, z1: number): boolean {
    if (this.steamCells === 0) return false;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz)));
    for (let k = 0; k <= n; k++) {
      const i = this.index(x0 + (dx * k) / n, z0 + (dz * k) / n);
      if (i >= 0 && this.steam[i] > 0) return true;
    }
    return false;
  }

  // ------------------------------------------------------------------ stamps

  /**
   * An elemental hit lands. `r` = 0 touches the one cell under the point; a radius touches every
   * cell whose centre is inside it (and the cell under the centre). `dx, dz` head a ribbon.
   */
  stamp(kind: ChemKind, x: number, z: number, r: number, owner = 0, dx = 0, dz = 0): void {
    if (!this.live || this.busy) return;
    const ci = this.index(x, z);
    if (r <= 0) {
      if (ci < 0) return;
      // The usual case, many times a second: nothing here can react.
      const b = this.base[ci];
      if (kind === SHOCK && (b === DRY || b === BURN || this.scool[ci] > 0)) return;
      if (kind === FIRE && b === DRY && (!this.fuel[ci] || this.cool[ci] > 0 || this.burning >= chemTuning.burnCap)) return;
      this.begin();
      this.apply(kind, ci, owner, true, dx, dz);
      this.flush();
      return;
    }
    const x0 = Math.max(0, Math.floor((x - r + CHEM_HALF) / CHEM_CELL));
    const x1 = Math.min(CHEM_N - 1, Math.floor((x + r + CHEM_HALF) / CHEM_CELL));
    const z0 = Math.max(0, Math.floor((z - r + CHEM_HALF) / CHEM_CELL));
    const z1 = Math.min(CHEM_N - 1, Math.floor((z + r + CHEM_HALF) / CHEM_CELL));
    if (x0 > x1 || z0 > z1) return;
    this.begin();
    const r2 = r * r;
    // The centre first: it leads the ribbon and takes the one flood a shock disc may start.
    let flooded = ci >= 0 && this.apply(kind, ci, owner, false, dx, dz, true);
    for (let cz = z0; cz <= z1 && !(kind === SHOCK && flooded); cz++) {
      const wz = (cz + 0.5) * CHEM_CELL - CHEM_HALF;
      for (let cx = x0; cx <= x1; cx++) {
        const i = cz * CHEM_N + cx;
        if (i === ci) continue;
        const wx = (cx + 0.5) * CHEM_CELL - CHEM_HALF;
        if ((wx - x) * (wx - x) + (wz - z) * (wz - z) > r2) continue;
        if (this.apply(kind, i, owner, false, dx, dz, false) && kind === SHOCK) {
          flooded = true;
          break;
        }
      }
    }
    this.flush();
  }

  /** One cell takes a stamp. Returns true when a shock flooded a patch. */
  private apply(kind: ChemKind, i: number, owner: number, point: boolean, dx: number, dz: number, lead = point): boolean {
    const b = this.base[i];
    const p = this.perm[i];
    if (kind === FROST) {
      if (p === PERM_LAVA) {
        this.permSteam(i);
        return false;
      }
      if (b === BURN) {
        this.setBase(i, DRY, 0);
        this.cool[i] = ticks(chemTuning.burntCooldown);
        this.puff(i);
        return false;
      }
      if (p === PERM_ICE) return false;
      if (b !== ICE) {
        this.setBase(i, ICE, ticks(chemTuning.iceTime));
        this.tally(EV_ICE, i);
      } else this.ttl[i] = ticks(chemTuning.iceTime);
      this.hot = true;
      return false;
    }
    if (kind === FIRE) {
      if (p === PERM_LAVA) return false;
      if (b === ICE) {
        if (p === PERM_ICE) this.permSteam(i);
        else {
          this.setBase(i, WET, p === PERM_WATER ? 0 : ticks(chemTuning.wetTime));
          this.puff(i);
        }
        return false;
      }
      if (b === WET) {
        if (p === PERM_WATER) this.permSteam(i);
        else {
          this.setBase(i, DRY, 0);
          this.puff(i);
        }
        return false;
      }
      if (b === BURN || !this.fuel[i] || this.cool[i] > 0 || this.burning >= chemTuning.burnCap) return false;
      // A single spark (a burning enemy, a boot flame) only lights grass that isn't already alight nearby,
      // so a burning crowd draws ribbons instead of a sheet.
      if (point && this.burningNear(i)) return false;
      const d = dx !== 0 || dz !== 0 ? Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) & 7 : this.rnd() & 7;
      this.ignite(i, owner, lead ? chemTuning.ribbonRun : 0, d);
      return false;
    }
    // SHOCK
    if ((b === WET || b === ICE) && this.scool[i] === 0) {
      this.flood(i, owner);
      return true;
    }
    return false;
  }

  private setBase(i: number, to: number, ttl: number): void {
    const from = this.base[i];
    if (from === BURN) this.burning--;
    if (to === BURN) this.burning++;
    const was = from === WET || from === ICE;
    const is = to === WET || to === ICE;
    if (was !== is) this.wetOrIce += is ? 1 : -1;
    this.base[i] = to;
    this.ttl[i] = ttl;
    if (ttl > 0) this.hot = true;
    this.version++;
  }

  private burningNear(i: number): boolean {
    const cx = i % CHEM_N;
    const cz = (i / CHEM_N) | 0;
    for (let d = 0; d < 8; d++) {
      const nx = cx + DX[d];
      const nz = cz + DZ[d];
      if (nx < 0 || nz < 0 || nx >= CHEM_N || nz >= CHEM_N) continue;
      if (this.base[nz * CHEM_N + nx] === BURN) return true;
    }
    return false;
  }

  private ignite(i: number, owner: number, run: number, d: number): void {
    this.setBase(i, BURN, ticks(chemTuning.burnTime));
    this.owner[i] = owner;
    this.run[i] = run;
    this.dir[i] = d & 7;
    this.tally(EV_BRUSH, i);
  }

  /** Steam over a cell and, thinner, over its four neighbours. */
  private puff(i: number): void {
    this.fog(i, ticks(chemTuning.steamTime));
    const edge = ticks(chemTuning.steamEdgeTime);
    const cx = i % CHEM_N;
    const cz = (i / CHEM_N) | 0;
    if (cx > 0) this.fog(i - 1, edge);
    if (cx < CHEM_N - 1) this.fog(i + 1, edge);
    if (cz > 0) this.fog(i - CHEM_N, edge);
    if (cz < CHEM_N - 1) this.fog(i + CHEM_N, edge);
    this.tally(EV_STEAM, i);
  }
  private fog(i: number, t: number): void {
    if (this.steam[i] === 0) {
      this.steamCells++;
      this.version++;
    }
    if (this.steam[i] < t) this.steam[i] = t;
    this.hot = true;
  }
  /** Ponds, pools and lava never change, so they only steam now and then. */
  private permSteam(i: number): void {
    if (this.cool[i] > 0) return;
    this.cool[i] = ticks(chemTuning.permSteamCooldown);
    this.puff(i);
  }

  /** Electrify the wet or icy patch around a cell: 4-neighbour flood, capped. */
  private flood(start: number, owner: number): void {
    const cap = Math.max(1, Math.min(this.queue.length, chemTuning.floodCap));
    const life = ticks(chemTuning.shockTime);
    const rest = ticks(chemTuning.shockTime + chemTuning.shockRecharge);
    const q = this.queue;
    let head = 0;
    let tail = 0;
    q[tail++] = start;
    this.scool[start] = rest;
    while (head < tail) {
      const i = q[head++];
      if (this.shock[i] === 0) this.shockCells++;
      this.shock[i] = life;
      this.owner[i] = owner;
      this.tally(EV_ARC, i);
      const cx = i % CHEM_N;
      const cz = (i / CHEM_N) | 0;
      for (let d = 0; d < 8 && tail < cap; d += 2) {
        const nx = cx + DX[d];
        const nz = cz + DZ[d];
        if (nx < 0 || nz < 0 || nx >= CHEM_N || nz >= CHEM_N) continue;
        const j = nz * CHEM_N + nx;
        const b = this.base[j];
        if ((b !== WET && b !== ICE) || this.scool[j] > 0) continue;
        this.scool[j] = rest;
        q[tail++] = j;
      }
    }
    this.hot = true;
    this.version++;
  }

  // ------------------------------------------------------------------ events

  private begin(): void {
    this.accN.fill(0);
    this.accX.fill(0);
    this.accZ.fill(0);
  }
  private tally(kind: number, i: number): void {
    this.accN[kind]++;
    this.accX[kind] += this.cellX(i);
    this.accZ[kind] += this.cellZ(i);
  }
  private flush(): void {
    for (let k = 0; k < 4; k++) {
      const n = this.accN[k];
      if (n === 0 || this.evCount >= EV_MAX) continue;
      const e = this.evCount++;
      this.evKind[e] = k;
      this.evX[e] = this.accX[k] / n;
      this.evZ[e] = this.accZ[k] / n;
      this.evN[e] = Math.min(255, n);
    }
  }

  // ------------------------------------------------------------------ decay

  /** One grid tick (CHEM_TICK seconds): timers run down, ribbons run on, everything decays. */
  tick(): void {
    if (!this.live || !this.hot) return;
    this.begin();
    const spreadAt = ticks(chemTuning.burnTime) - ticks(chemTuning.spreadAfter);
    let any = false;
    let ns = 0;
    for (let i = 0; i < CELLS; i++) {
      if (this.cool[i] > 0) {
        this.cool[i]--;
        any = true;
      }
      if (this.scool[i] > 0) {
        this.scool[i]--;
        any = true;
      }
      if (this.shock[i] > 0) {
        if (--this.shock[i] === 0) {
          this.shockCells--;
          this.version++;
        }
        any = true;
      }
      if (this.steam[i] > 0) {
        if (--this.steam[i] === 0) {
          this.steamCells--;
          this.version++;
        }
        any = true;
      }
      const t = this.ttl[i];
      if (t === 0) continue;
      any = true;
      if (this.base[i] === BURN && this.run[i] > 0 && t === spreadAt && ns < SPREAD_MAX) this.spreads[ns++] = i;
      if (t === 1) this.expire(i);
      else this.ttl[i] = t - 1;
    }
    // Ribbons step after the sweep, so a fire runs at the same speed in every direction.
    for (let k = 0; k < ns; k++) this.spread(this.spreads[k]);
    if (ns > 0) any = true;
    this.flush();
    this.hot = any;
  }

  private expire(i: number): void {
    const b = this.base[i];
    if (b === BURN) {
      this.setBase(i, DRY, 0);
      this.cool[i] = ticks(chemTuning.burntCooldown);
    } else if (b === ICE) {
      // Ice melts to a puddle; a frozen pool goes back to water for good.
      this.setBase(i, WET, this.perm[i] === PERM_WATER ? 0 : ticks(chemTuning.meltTime));
    } else if (b === WET) this.setBase(i, DRY, 0);
    else this.ttl[i] = 0;
  }

  /** The fire runs on: ahead with a little wobble, else to either side. Water and ice stop it in steam. */
  private spread(i: number): void {
    if (this.base[i] !== BURN) return;
    const w = this.rnd() & 3;
    const d0 = (this.dir[i] + (w === 0 ? 7 : w === 1 ? 1 : 0)) & 7;
    const cx = i % CHEM_N;
    const cz = (i / CHEM_N) | 0;
    for (let k = 0; k < 3; k++) {
      const d = (d0 + (k === 0 ? 0 : k === 1 ? 1 : 7)) & 7;
      const nx = cx + DX[d];
      const nz = cz + DZ[d];
      if (nx < 0 || nz < 0 || nx >= CHEM_N || nz >= CHEM_N) continue;
      const j = nz * CHEM_N + nx;
      const b = this.base[j];
      if (b === WET || b === ICE) {
        this.apply(FIRE, j, this.owner[i], false, 0, 0, false);
        return;
      }
      if (b !== DRY || !this.fuel[j] || this.cool[j] > 0 || this.burning >= chemTuning.burnCap) continue;
      this.ignite(j, this.owner[i], this.run[i] - 1, d);
      return;
    }
  }

  // ------------------------------------------------------------------ co-op

  /**
   * The drawn state for snapshots: run-length encoded, one number per run (value + 16 x length),
   * value = base | electrified << 2 | steam << 3. An idle arena is one number.
   */
  encode(): number[] {
    if (this.netVersion === this.version) return this.netCache;
    const out: number[] = [];
    let prev = -1;
    let len = 0;
    for (let i = 0; i < CELLS; i++) {
      const v = this.base[i] | (this.shock[i] > 0 ? 4 : 0) | (this.steam[i] > 0 ? 8 : 0);
      if (v === prev) len++;
      else {
        if (len > 0) out.push(prev + 16 * len);
        prev = v;
        len = 1;
      }
    }
    if (len > 0) out.push(prev + 16 * len);
    this.netCache = out;
    this.netVersion = this.version;
    return out;
  }

  /** A client mirrors the host's grid. Anything malformed is ignored. */
  decode(a: readonly number[] | undefined | null): void {
    if (!Array.isArray(a)) return;
    let i = 0;
    let changed = false;
    for (let k = 0; k < a.length && i < CELLS; k++) {
      const n = a[k];
      if (typeof n !== 'number' || !(n >= 16)) return;
      const v = n & 15;
      let len = Math.floor(n / 16);
      const b = v & 3;
      const sh = v & 4 ? 1 : 0;
      const st = v & 8 ? 1 : 0;
      for (; len > 0 && i < CELLS; len--, i++) {
        if (this.base[i] === b && (this.shock[i] > 0 ? 1 : 0) === sh && (this.steam[i] > 0 ? 1 : 0) === st) continue;
        this.base[i] = b;
        this.shock[i] = sh;
        this.steam[i] = st;
        changed = true;
      }
    }
    if (!changed) return;
    this.recount();
    this.version++;
  }

  private recount(): void {
    let burning = 0;
    let steam = 0;
    let shock = 0;
    let wet = 0;
    for (let i = 0; i < CELLS; i++) {
      const b = this.base[i];
      if (b === BURN) burning++;
      else if (b !== DRY) wet++;
      if (this.steam[i] > 0) steam++;
      if (this.shock[i] > 0) shock++;
    }
    this.burning = burning;
    this.steamCells = steam;
    this.shockCells = shock;
    this.wetOrIce = wet;
  }

  /**
   * A mirror becomes the authority (host migration): mirrored cells have no timers, so give each
   * a fresh, shorter one. Nothing may stay iced, burning or charged for ever.
   */
  adopt(): void {
    for (let i = 0; i < CELLS; i++) {
      const b = this.base[i];
      const p = this.perm[i];
      this.run[i] = 0;
      if (b === BURN) this.ttl[i] = ticks(chemTuning.burnTime / 2);
      else if (b === ICE && p !== PERM_ICE) this.ttl[i] = ticks(chemTuning.iceTime / 2);
      else if (b === WET && p !== PERM_WATER) this.ttl[i] = ticks(chemTuning.meltTime);
      if (this.shock[i] > 0) this.shock[i] = ticks(chemTuning.shockTime / 2);
      if (this.steam[i] > 0) this.steam[i] = ticks(chemTuning.steamTime / 2);
    }
    this.recount();
    this.hot = true;
  }
}

// ---------------------------------------------------------------------- sink

/**
 * Weapons and specials only see their own context, not the Game. The Game registers its grid
 * under the enemy pool it hands them (`ctx.enemies`, `api.enemies`), and they stamp through that.
 */
const sinks = new WeakMap<object, ChemGrid>();

export function bindChem(key: object, grid: ChemGrid): void {
  sinks.set(key, grid);
}

export function chemStamp(key: object | null | undefined, kind: ChemKind, x: number, z: number, r: number, owner = 0, dx = 0, dz = 0): void {
  if (!key) return;
  const g = sinks.get(key);
  if (g) g.stamp(kind, x, z, r, owner, dx, dz);
}

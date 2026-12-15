# v3r6-chem: playground chemistry on the ground

Research idea #10 and the frost / lightning / steam part of signature moment 2 (`.agent-logs/research-wow.log`).
Elemental weapons the player already owns now change the ground, and two elements combine into a reaction. Nothing new
to pick or buy: it is a reward for combining elements, not another build layer (review change **7**, "cut the parallel
build layers": no new cards, shop items or meters). The reactions change behaviour, not just numbers (change **6**).
Player-made ground never hurts heroes, and every reaction warns with its own look, sound and first-time tip (change
**10**, "make hazards readable and fair": the top killer is already lava, so this lane adds no hero damage at all).

## What the player gets

| Ground | Made by | What it does |
|---|---|---|
| Slick ice (6 s, then 4 s of meltwater) | Frost Nova, Blizzard, frost blasts, anything that freezes an enemy (Cryo evolutions, Cryo Rounds, Cryo Well) | Enemies keep 22% of each step's steering change, so chargers overshoot and slide. A knocked-back enemy keeps sliding and **SPLAT**s on a wall for 20% of its life (elites and Reapers 5%). Heroes get a light 0.25 slip (frozen ponds stay 0.85). |
| Live ground (1.5 s, recharges 3 s) | Lightning (Chain Zap, Thunderstorm, any Shock) landing on wet or icy cells | The connected wet/icy patch is flood-filled (up to 16 cells = 64 m²): every grounded enemy on it is Shocked and zapped every 0.5 s for 5 + 0.8 × team level. |
| Brushfire ribbon (4 s per cell) | Fire on grass: Blaze Boots trail, burning enemies, fire blasts | Runs up to 5 cells along the direction it was lit (the way you ran, the way the shot flew), at most 24 cells at once, burnt cells can't relight for 20 s. Enemies walking through catch Burn (4 + 0.9 × level DPS). |
| Steam cloud (3.5 s, thinner 2.2 s at the edge) | Fire on ice or water, frost on fire, frost or fire on lava pools / ponds (6 s cooldown per pond cell) | Translucent puffs. A shooter whose line to its nearest hero crosses steam holds its fire ("?" pops over it). Bosses, spirals and non-shooter attacks are not affected. |

Arena features feed it: frozen ponds are permanent ice (they conduct), lava pools steam when frosted. Only grass biomes
(Bright Meadow and its remixes) have fuel, so brushfire is a meadow story and steam/arcs are the peaks story.

Excluded from the ground: bosses and mini-bosses (`bossLike`), fliers, burrowed, hopping, phased and hidden enemies,
PvP stand-ins. Eggs and spawners burn and conduct but don't slide.

## How it works

- `src/game/chemistry.ts`: pure 64 × 64 grid of 2 m cells (the whole 128 m arena), typed arrays only, one byte per
  timer, own LCG seeded per stage (never `Math.random`). Stamps (`FROST`, `FIRE`, `SHOCK`) apply the rules at once; a
  10 Hz `tick()` runs the timers and the ribbons, and skips entirely while nothing is live. Reactions are tallied per
  stamp into an event list (kind, centroid, cell count).
- Weapons and specials only see their ctx, so the Game binds its grid to `g.enemies` / `g.enemies.list` in a WeakMap
  and the hooks call `chemStamp(ctx.enemies, …)`. A point stamp that can't react returns after two array reads, so the
  many-times-a-second calls from `ignite()` / `shock()` cost nothing.
- `src/game/systems/chemistry.ts`: host step at the end of `updateStatuses` (enemies moved, statuses ticked): ice slide
  and SPLAT per step, burn/shock/zap/steam-blind at 10 Hz, one visual and one sound per reaction with a per-kind cooldown
  (steam `whoosh`, arcs `zap` + cyan ring, brushfire `flame` + embers, ice `freeze` + frost ring for 4+ cells; SPLAT
  reuses `impact`). The zap damage is credited to source `chem` ("Electrified Ground") through `envHit`.
- Co-op: snapshot field `ch`, the drawn state run-length encoded (`value + 16 × length`, value = base | shock << 2 |
  steam << 3). An idle arena is one number; a busy fight 10-60 numbers. The array object is reused while nothing drawn
  changed, so the compact snapshot codec skips it. Clients mirror and never stamp or tick; their own hero slips on
  the ice they were sent (movement is client-side). Host migration: the new host gives mirrored cells fresh, halved
  timers (`adopt()`).
- Determinism: stamps come from the simulation in a fixed order, the grid has its own seeded LCG, the per-arena seed is
  `seed ^ stage`, so replays and the host replay the same ground.

## The look (`src/render/chemistryView.ts`)

One flat 128 m quad at y 0.03 reading a 64 × 64 RGBA texture (R ice, G wet, B burning, A electrified), eased in
0.18 s / out 0.6 s, organic edges from value noise: wet darkening with sky glints, blue ice sheen with slanted
highlights and a bright rim, charred ground with an ember rim and flickering specks, cyan arcs that re-roll 14×/s.
No depth write, colour-only blending (it never adds to the glow mask), drawn under every character, bullet and
telegraph. Two small instanced pools: low emissive flames (two curled, feathered wisps per burning cell, ≤ 96) and
steam puffs (≤ 192, opacity 0.17, lit by the sky/sun so a night cloud isn't a lamp). Nothing allocates per frame; the
texture uploads only while a cell is fading; `commit()` uploads live instances only.

Two render bugs found from the screenshots and fixed: the layer wrote display-space colours into the linear scene
(ice and wet came out chalky white), now decoded like the retro material's `linearPaint`; and the fog factor was
computed at the quad's four corners 64 m away and interpolated, so every patch was fogged to pale blue-grey. Fog is
now per fragment from the view depth, with the retro material's falloff.

## Knobs

`chemTuning` (src/game/chemistry.ts): iceTime, meltTime, wetTime, burnTime, spreadAfter, ribbonRun, burnCap,
burntCooldown, shockTime, shockRecharge, floodCap, steamTime, steamEdgeTime, permSteamCooldown, iceSteer, heroSlip,
splatFrac, splatToughFrac, splatCooldown, zapDamage, zapPerLevel, zapEvery, brushDps, brushPerLevel, blindHold.
`chemLook` (src/render/chemistryView.ts): fadeIn, fadeOut, steamOpacity, steamRadius, flameSize. Cue gaps:
`CUE_GAP` in systems/chemistry.ts. Not wired into the debug panel (src/ui/* belongs to another lane).

## Test link and screenshots

- Inspect `weapons-fx` at 1080p and 720p around BOMB / REWIND / ULT. Check for a continuous charred ribbon,
  soft ember points and independently flickering gold cores. Reject square patches, rigid cones or visible card edges.

`?test&chem=ice,wet,fire,shock,steam` (or `chem=demo` for all): patches laid around where the hero stands and kept
alive (ice left, water right, ice + lightning below, a fire ribbon above, steam upper right).
Screenshots: `shots/v3r6-chem/` (`chem-demo`, `chem-arcs`, `chem-fire`, `chem-weapons` = Frost Nova + Chain Zap +
Blaze Boots at level 5 on the meadow, `chem-peaks`, plus `weapons-fx` and `meadow-crowd` unchanged). They were taken
with a copy of the showcase script with extra scenes, `shots/v3r6-chem/showcase-chem.mjs` (scripts/agents/ is not
mine): `node shots/v3r6-chem/showcase-chem.mjs shots/v3r6-chem --size 1280x720 --wait 1.5 --only chem-demo,chem-arcs`.

## Measurements

RESULTS_PLACEHOLDER

## Files

New: src/game/chemistry.ts, src/game/systems/chemistry.ts, src/render/chemistryView.ts, src/data/tipsChem.ts,
tests/v3r6-chem.test.ts, this note.
Owned, edited: src/game/systems/statuses.ts (stamps in `ignite`, `shock`, fire/frost `blast`; `updateChemistry` at the
end of `updateStatuses`; `chem` source name), src/game/weapons/fire.ts, lightning.ts, nova.ts (one stamp each),
src/game/specials.ts (Blizzard floor).
Shared, small additive edits: src/game/game.ts (import + `chemGround` before the local hero's `p.update`),
src/game/systems/render.ts (`renderChemistry`), src/dev/testLinks.ts (`chemistryLinks`), src/game/tips.ts (the four
tip ids spread in, like TIPS2), src/game/systems/netHost.ts (`ch: chemistryNet(this)`), src/game/systems/netClient.ts
(`applyChemistryNet` + `chemGround` for the client's hero). netHost/netClient were not in the brief's shared list:
two lines each, the same pattern weather2 uses.

## Unfinished or risky

- Nobody has played it. Ice coverage from a level-5 Frost Nova is large (its whole radius); if it reads as noise,
  shorten `iceTime` or stamp nova ice at 0.7 × radius.
- The rewind (time lane) does not restore the grid: after a rewind the ground keeps its current state for a few seconds.
- Local co-op and AI-squad heroes don't get the light slip (only the machine's own hero and online clients).
- Tips are English only (other languages fall back). No debug-panel wiring.
- Steam only blinds `shooter` behaviour; mortars, jellyfish rings and boss attacks ignore it by design.

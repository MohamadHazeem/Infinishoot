# v3r6-world · A world that reacts

## Handoff on 15 December

**Verification in progress at 23:17 Riyadh.** The detached serial job (shell PID 29159) writes to
`shots/v3r6-world/verify/`. The final focused test and typecheck both exited 0 (`lane.done`,
`types.done`). `git diff --check` passed. Full `TEST_JOBS=2 npm test` is running. The same job next
runs `npm run smoke` once, then one showcase browser at a time for the five 720p combat captures
and all eight 1080p captures. Each step writes `<name>.log` and its numeric exit code in
`<name>.done` (unit, smoke, combat720, combat1080). `status` names the current step and `DONE`
indicates that the queue ended. Check individual codes for success. The final captures will be
`verify/<scene>-<height>.png`. Their review, full-suite and smoke results remain open under the
owner's detached-job rule. Do not treat the earlier `final-test.log` as the current lane result.

Uncommitted work on v3-int. The visual pass addresses round 4 **magma #2** (impact light and scorch),
**weapons-fx #3** (blast hierarchy), **meadow-crowd #2** (hit weight), and research #4 and #8. The M1
guard here keeps dance motion out of warnings. The separate M1 flash priority and M2 HUD overlap are
outside this lane. MINOR 3 and 5 remain integration risks because the existing FX interfaces expose
neither a typed missile/bolt iterator nor an explicit blast event.

### Evidence and scores

All paths below are under `shots/v3r6-world/`. Baselines are `before/<scene>-1080.png` and
`before/<scene>-720.png`. The after column names the reviewed 1080p files. These are **provisional
scores for the captured builds**, preceding the final response tuning, rotor and boss inlay changes.
No uplift is credited for code that hasn't been seen in a capture. A/L/E means atmosphere, light and
world effects. The last column estimates the weakest NORTH-STAR criterion across the full frame.

| Scene | Reviewed after image | A/L/E before → after | Whole frame before → after |
|---|---|---|---|
| meadow-crowd | `final2/meadow-crowd-1080.png` | 6.5/6.5/5 → 6.5/6.5/5.5 | 5 → 5.5 |
| boss-king | `after4/boss-king-1080.png` | 7/6.5/5 → 7/6.5/5 | 5 → 5 |
| night-neon | `final/night-neon-1080.png` | 6/5.5/4.5 → 6/6/5 | 4.5 → 5 |
| magma | `after4/magma-1080.png` | 6.5/6.5/4.5 → 6.5/6.5/5 | 4.5 → 5 |
| weapons-fx | `after4/weapons-fx-1080.png` | 6.5/6.5/6 → 6.5/6.5/6 | 5 → 5 |

The scene stills fall short of 8. Boss warnings tint the hero red. The magma impact blends into the
lava fissures. In weapons-fx, petals, boxed numbers and the right HUD stack still compete with the blast.
Neon was the weakest ground response. Its `after1`, `after2`, `after3`, `after4` and `final` captures
track the iterations, all named `night-neon-1080.png`. The flat deck gets no grass response. The light
pool is the clearest cue there and smoke still obscures the centre.

### Motion review

- Meadow, inherited controlled blast in `demo4/meadow-crowd-1080-t0.1.png` and `-t0.6.png`. The
  pressure front was hard to see outside the smoke. Broadened it to 1.25 m, increased reach and sheen,
  and retained more energy out to the edge. The tail has a single small reverse lean.
- Neon, inherited controlled blast in `demo2/night-neon-1080-t0.3.png` and `-t0.6.png`. The flash
  vanishes into grey smoke. Also checked the ordinary fight at `motion/night-neon-720.png`. Added a
  broken hot edge for scorches and raised the deep crater's rim above the bloom threshold.
- Weapons, `after4/weapons-fx-1080.png` at tick 147 and `motion/weapons-fx-720.png` at tick 165,
  0.30 simulated seconds apart in separate seed-42 runs. The missile core clears, leaving a faint
  cracked patch and singed grass. Changed bolt light to cyan to separate it from the warm trails.
- The inherited demo pairs use injected explosions. They show scorch, not a deep crater or eight
  seconds of cooling. The normal showcase has no guaranteed crater at its capture tick. The 6 s
  and 10 s checks use real scar map samples. Beat timing and scale limits are unit-tested. These
  stills alone cannot establish audio sync or prove that every new beat cue is visible.
- The new 720p motion run used showcase's simulation time option `--wait 2.75`. Meadow hit the
  480 s page readiness timeout. See `motion/report-720.json`. The final verification queue includes
  another ordinary meadow capture. Previous secondary checks are in `final/peaks-snow-1080.png`
  and `final/sky-fortress-1080.png`. The earlier title capture failed. No scores assigned to those.

Lane brief: research ideas #4 (blast-wave grass, combat light pools, smouldering craters) and #8 (the grooving
diorama). The aim is to raise Atmosphere, Effects (world response) and Lighting in the combat scenes without
hurting readability. Everything here is presentation only: no gameplay state, no seeded RNG, no new render
target, no new draw call. Every trigger is something every machine already sees, so co-op clients get the
same world response as the host:
- ground stamps (the host replays them on the effects bus)
- `Fx.ring` (every machine plays it)
- synced enemy and hero state (hit flash, deaths, landings, dashes)

## What changed

### 1. Blast-wave grass (`src/render/blastRings.ts`, `terrainGrass.ts`)
- Six ring slots (two on LOW and POTATO) as uniforms on the existing grass material (`uBlasts[6]`, shape,
  sheen). Each ring is an expanding pressure front:
  - a short rise ahead of the front, full lean at the front
  - one damped counter-lean behind it, then rest (weight, not jelly: tests check there is no second swing)
  - blades are pressed down by up to 82% and turn their pale side up (sheen), so a passing ring reads as a
    pale band of flattened grass even in a still frame
- Flowers (CPU-driven) read the same field through `blastRings.pushAt`.
- Ring sources:
  - every ground stamp (explosions, bombs, boss slams, meteors, cover breaks: `blastFromStamp`)
  - every expanding explosion ring that `Fx.ring` draws, whatever its size (`onRing` in worldFx). Shrinking
    telegraphs and the danger colours are ignored, so a ring never fires before its impact.
  - dash starts, hero landings from jump pads, enemy and boss landings, boss footfalls, big kills
- Merging: stamps of one blast that land within 0.12 s and 1.6 m become one ring. A weak blast never steals a
  stronger ring's slot.
- **Scorched grass (new):** the grass vertex shader reads the live scar map at each blade root, one
  `textureLod` per vertex (`scarField` exported from groundScars.ts). Blades on a scorch or crater are charred
  and cut down to stubble. Fresh blast heat smoulders in the blade tips as orange embers, which cool over a few
  seconds. Small explosions that leave no scar stamp a heat-only `ember` spot instead (no lasting mark, so no
  floor clutter).

### 2. Combat light pools (`src/render/combatLights.ts`, `lightCluster.ts`)
The look system already lights muzzle flashes, explosion flashes, bullets and burning enemies. This lane adds:
- blast afterglow from ground stamps and explosion rings (ember orange, a cold flash for frost)
- kill pops (0.5 s)
- hit pops on the rising edge of an enemy's hit flash (0.16 s, at most 4 per frame)
- lightning strike points while a bolt is drawn
- missiles in flight

New pool radii are 3–6 m, including boss hits. Readability caps
- a global budget (6 by day, 9 at night)
- per-tile headroom: `LightCluster.load` sums what each grid tile was already offered, and
  `combatHeadroom` scales a new pool down to the tile cap (never below 35%)

Lights are strongest at night (mood 0.8 by day, 1.12 at night). REDUCE FLASHING halves every new
pool after normalizing the budget. A saturated volley can no longer reclaim the reduction. The old
focused test passed on resumption despite the saved failure log. Added checks for both saturated
budgets, individual flash sources and the actual LOW preset (the old test picked POTATO and skipped
the assertion). LOW keeps only explosion glows from this lane. Existing look-system lights, including
its per-hero muzzle and bullet/fireball paths, are outside these caps. The picker runs just before
worldFx, so newly sampled render-state lights reach it on the next frame.

### 3. Smouldering craters (`src/render/groundScars.ts`)
- A crater's thrown-up rim is stamped with heat (0.9; 0.4 on magma, where heat already lasts longer).
- `heatFade` went from 1/5 to 1/9 per second: the rim glows ember orange, sinks to deep red and goes out in
  about 8 s, then stays charred as the crater fades (shader `smoulder` / `cooled`). It is
  brighter at night.
- A scorch's heart is hotter and wider off Magma Isle (`scorchHeat`), so blasts on grass and dirt smoulder.
- New `ember` kind: heat only.

### 4. The grooving diorama (`src/render/beatPulse.ts`, `beatScenery.ts`)
- **The pulse:** one shared `beatPulse` (sharp 30 ms attack, decay 7/s). It follows `music.pulse`; when no live
  beat has arrived for 1.3 s, a steady 120 BPM clock with accented downbeats takes over. Strength is 3.2% at
  style rank D, plus 0.56% per rank, capped at 6%. Reduced motion keeps 30% of it, and it dies away while the
  world is frozen (pause, photo mode, menus over a solo run). It is fed once a frame in worldFx into
  `retroGlobals.uBeat` (x = pulse, y = strength).
- **What moves on the beat:**
  - grass blades hop a touch (pressed blades stay down) and flowers nod
  - plaza plant clusters stretch up and the mill's rotor turns briefly around its hub
  - boss floor trim, gems and banner fabric respond with the other luminous and wind materials
  - every luminous prop-kit material (`Palette.light`: neon parts, lamps, crystals, forge glows, plaza
    lights) brightens up to +45%, through the existing `emissiveIntensity` hint (no shader change)
  - prop foliage sway flicks up to +35%
  - Neon City's sign and lamp light pools (`arena.deco.lights[].k`, read only by the look system) throb up
    to +50%
  - grounded, unfrozen enemies in the actual `move` state bob in a march squash (at most 6%). The test
    previously used a nonexistent `chase` state. Spawning, recovery, wind-up, attack and bosses stay clear.
- REDUCE FLASHING halves the light throb.

## Decisions
- Ring and light triggers come from `Fx.ring` and the ground stamps, not from new effects-bus events. Both
  already reach every machine, so no netcode change was needed.
- The `Fx.ring` hook wraps the instance the same way the look system already does (once per Fx instance,
  passing every argument through).
- Hit lights use the enemy hit flash rising edge (synced state), capped at 4 per frame.
- Combat lights go through the look system's existing `lookHooks` list, so the light picker and cluster
  budget stay in one place.
- Boss dressing attaches its floor and props together at the end of `worldRender`. Track that pair on
  attachment and release it on removal. The floor cutoff admits the king's gold even in linear RGB.
  The mill reuses the blank body wind stream in its existing merged batch. Verify against the source
  landmark before marking any vertices. Changes to model order or dressing attachment need a recheck.
- A landing remembers peak hop height through a smooth descent. For QA at high FPS, verify one front
  on contact when the last frame of descent covers less than 0.4 m. Also check LOW dash and jump
  landings, a LOW switch after scorching grass, and that overlapping FX do not obscure red tells.

## Knobs
- `blastTuning` (blastRings.ts): slots, lowSlots, front, tail, push, flatten, sheen, travel, settle, merge.
- `worldBlastTuning` (worldFx.ts): dash, landing, hop, footfall, kill and explosion-ring sizes and strengths,
  and ember spots.
- `combatLightTuning` (combatLights.ts): budgets, tile cap, floor, day and night mood, and glow, spark, hit,
  bolt and missile sizes.
- `scarTuning.rimHeat`, `rimHeatMagma`, `scorchHeat`, `emberHeat`, `heatFade` (groundScars.ts).
- `grassTuning.flowerBlast`, `beatHop`, `beatNod`, `scarBurn`, `scarShrink`, `scarEmber` (terrainGrass.ts).
- `beatTuning` (beatPulse.ts), `beatSceneryTuning` (beatScenery.ts), `enemyAnimTuning.beat` (enemyAnim.ts).

## Shared-file edits (all small and additive)
- `src/render/retroMaterial.ts`: `uBeat` in `retroGlobals` (one uniform, nothing else).
- `src/world/propsView.ts` (owned) handles plaza stretch and the windmill rig.
- `src/game/enemyAnim.ts` (owned): the march bounce.
- No edits to systems/render.ts or settings.ts: worldFx runs once a frame from render and carries every feed.

## Performance
- No new draw calls or render targets.
- Grass: one vertex texture fetch plus a 6-slot loop per blade vertex.
- CPU uses fixed typed-array pools. The ring wrapper passes the style explicitly without a rest array.
- LOW: two rings, explosion glows only, no hit, kill, bolt or missile lights, no ember stamps (world effects
  off).
- The beat touches a handful of material hints and the deco light list.
- GPU timing and co-op parity need the lead's merged checks. No measured GPU delta or budget pass is claimed.

## Tests
`tests/v3r6-world.test.ts`:
- ring shape: no wobble
- merging, slot limits on HIGH and LOW, slot protection
- stamp mapping
- light budgets by day and night, tight radii, REDUCE FLASHING, LOW
- hit caps, glow lifetimes
- crater rim heat and cooling within 10 s
- beat strength cap and reduced motion, the fallback clock, live take-over, frozen quiet
- prop light, foliage and deco pulses and their restore
- enemy march bounce, and none in wind-up or attack

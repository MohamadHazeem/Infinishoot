# v3-terrain review

Base `5faa3cc` on the shared Apple M5 Pro. The lane changes presentation only. All changes are uncommitted. There are no shared-file edits, new UI strings, external art assets or new dependencies.

## What to look for

- The old tile map now drives **coverage** across a single indexed ground mesh. Each square metre has two triangles. Heights vary between roughly −49 mm and +6 mm in natural ground, taper on paths and return to zero on hard floors, height sites and the boundary. This keeps feet, projected warnings, hazard discs and shadows where the game expects them. Vertical scale comes from the existing raised routes and the cliffs beyond the collision fence. The mesh omits void cells exactly, including the ends of the bridges.
- A packed, mipmapped 256² texture carries two brush scales, distance to a stone edge and colour per stone. The material mixes it in world space at different scales with warping, seeded offsets, slope tints and ragged material transitions. LOW skips two detail reads. A road is quiet in the middle so the player, drops and danger rings stay legible.
- Meadow has worn flagstones, clustered grass, scattered stones and flowers. Autumn and Haunted swap the sky, field and petal colours. Dunes has wind ridges and sparse tufts, with violet sand at night. Peaks and Aurora use cold faults, drifts, sparkling ice and a turquoise sky for Aurora. Magma and Ashen use different basalt colours and glowing fissures. Candy has icing and sprinkles. Sunken Ruins has sea-green stone, caustics and aquatic flowers.
- Neon, Factory and Sky use staggered metal panels with chamfers, bolts and lit inserts. Their centres have a segmented amber helipad, a gear and a brass compass respectively. Breaking up the landing lights keeps them visually separate from a continuous danger ring. Sky retains its bridge geometry and deep cloud bed. City and Factory keep their rooftop and ball-pit backdrops.
- Grass grows in **81 cullable blocks** with immutable instance transforms and four blades per clump. A vertex shader bends blades with two wind frequencies, pushes tips away from up to 12 bodies and folds them under the boss floor. Heroes have priority, followed by nearby large enemies from the local or mirrored roster. The flower pool uses the same contact radii with spring recovery. The King's eased carpet and crown leave a planted annulus between them. LOW uses one fifth of each batch and POTATO disables it. Ground clutter avoids walls, ponds and raised routes.
- Outside the play area, a stepped shelf falls to the sea. Mesh strips follow the actual foot of the cliff, so shallow colour, breakers and foam follow the rock. Offshore islands give parallax. The camera-relative dome adds clouds, sun, moon, twinkling stars and a more distant ridgeline. Palette changes follow the stage, daylight, dusk and night. The normal camera seldom sees sky from the middle of the field. The sky also shows in reflections, haze, cloud shadows and shafts.
- Wakes, pads, bursts, glints and bubbles remain. Lake caustics, ice, puddle glints, molten crust and sea foam animate in the material. Lava supplies emission and up to four nearby bank lights via the existing cluster, alongside the pool centres in the look system. The sea surface undulates by 8.5 cm. The sky reflection plane clears the wave tops.
- The layout generator still consumes one tint draw per solid cell and the same hedge draws. Separate cosmetic RNGs build the atlas, edges, plants, islands and weather. No new network state. Layout and root positions come from the stage seed. Sway and glints use local presentation time, so animation phase can differ between displays.

## Files and controls

| Owned path | Change or tuning point |
| --- | --- |
| `src/world/fieldArena.ts` | Pass on the original path and gap masks, keep RNG order, dress the perimeter, bind pool materials, add the ground and coast after static merging. |
| `src/world/terrain.ts` | New grid, bilinear path coverage, relief and welded mesh. Adjust `relief` and the small lift near `buildGround`. |
| `src/world/heightView.ts` | Palette on route masonry and rails, shadow reception and darker lower faces. Three-argument callers still get the meadow default. |
| `src/world/terrainCoast.ts` | New shelf rings, facets and sea strips. `bands` controls water tessellation near shore. |
| `src/world/worldRender.ts` | Contact updates, boss-floor footprint and `lavaBanks` light count, range and falloff. |
| `src/game/ambience.ts` | Flower instance pool, weather stream and stage hooks for plant masks and sky identity. |
| `src/render/terrainGrass.ts` | New clumps, flowers, stones and interaction. `grassTuning` controls sampling density, block count, wind, contact threshold and reach. |
| `src/render/terrainPaint.ts` | New `swatches`, `terrainNoise`, `strata`, metal `inlay` and shared pigment injection. Palette order is cool, warm, path dark, path light, rock, edge. |
| `src/render/terrainWater.ts` | New surface shaders, `oceanLevel` (−3.6 m), `oceanColors` and wave amplitude. |
| `src/render/surfaces.ts` | Pond material and seeded cosmetic effects. Removes straight coastline strips. `surfaceTuning` controls event rates. |
| `src/render/terrainSky.ts` | New `archipelago` and `skyDome`. |
| `src/render/sky.ts` | Per-biome sky, reflection height, sky visibility and uploads. See `SKY_PALETTES` and `skyTuning`. |
| `tests/v3terrain.test.ts` | Pre-change arena fingerprints for all 14 biome keys at seed 42 with three conveyors, coverage and height bounds, cliff and sea winding, palettes, shader integration, contacts, quality changes, boss clearing and deterministic plant transforms. |
| `notes/lanes/v3-terrain.md` | This report. |

## Proof and self-assessment

All images are under `shots/v3-terrain/` in this worktree. Each comparison is a lossless horizontal join with the original on the left and the result on the right. The separate originals replace `compare-` with `before-` and `after-`. I inspected all 32 pairs full-size and verified their dimensions and both halves against the source pixels.

I used the eight NORTH-STAR URLs in a fresh Playwright Chromium context on loopback, WebGL2 on Metal. Both gameplay runs used seed 42, god mode and the specified HIGH or LOW preset, approximately 3.65 seconds after game readiness. The title uses `?screen=title`, roughly 3.95 seconds after declining sharing in the fresh profile. The title demo selects its own seed. These are live runs, so simulation ticks, prompts, drops and title action vary. No HUD suppression, camera change or post edits in the comparisons.

| Scene | 1920×1080 HIGH | 1920×1080 LOW | 1280×720 HIGH | 1280×720 LOW |
| --- | --- | --- | --- | --- |
| meadow-crowd | [1080 HIGH](../../shots/v3-terrain/compare-meadow-crowd-1080-high.png) | [1080 LOW](../../shots/v3-terrain/compare-meadow-crowd-1080-low.png) | [720 HIGH](../../shots/v3-terrain/compare-meadow-crowd-720-high.png) | [720 LOW](../../shots/v3-terrain/compare-meadow-crowd-720-low.png) |
| boss-king | [1080 HIGH](../../shots/v3-terrain/compare-boss-king-1080-high.png) | [1080 LOW](../../shots/v3-terrain/compare-boss-king-1080-low.png) | [720 HIGH](../../shots/v3-terrain/compare-boss-king-720-high.png) | [720 LOW](../../shots/v3-terrain/compare-boss-king-720-low.png) |
| night-neon | [1080 HIGH](../../shots/v3-terrain/compare-night-neon-1080-high.png) | [1080 LOW](../../shots/v3-terrain/compare-night-neon-1080-low.png) | [720 HIGH](../../shots/v3-terrain/compare-night-neon-720-high.png) | [720 LOW](../../shots/v3-terrain/compare-night-neon-720-low.png) |
| magma | [1080 HIGH](../../shots/v3-terrain/compare-magma-1080-high.png) | [1080 LOW](../../shots/v3-terrain/compare-magma-1080-low.png) | [720 HIGH](../../shots/v3-terrain/compare-magma-720-high.png) | [720 LOW](../../shots/v3-terrain/compare-magma-720-low.png) |
| peaks-snow | [1080 HIGH](../../shots/v3-terrain/compare-peaks-snow-1080-high.png) | [1080 LOW](../../shots/v3-terrain/compare-peaks-snow-1080-low.png) | [720 HIGH](../../shots/v3-terrain/compare-peaks-snow-720-high.png) | [720 LOW](../../shots/v3-terrain/compare-peaks-snow-720-low.png) |
| sky-fortress | [1080 HIGH](../../shots/v3-terrain/compare-sky-fortress-1080-high.png) | [1080 LOW](../../shots/v3-terrain/compare-sky-fortress-1080-low.png) | [720 HIGH](../../shots/v3-terrain/compare-sky-fortress-720-high.png) | [720 LOW](../../shots/v3-terrain/compare-sky-fortress-720-low.png) |
| weapons-fx | [1080 HIGH](../../shots/v3-terrain/compare-weapons-fx-1080-high.png) | [1080 LOW](../../shots/v3-terrain/compare-weapons-fx-1080-low.png) | [720 HIGH](../../shots/v3-terrain/compare-weapons-fx-720-high.png) | [720 LOW](../../shots/v3-terrain/compare-weapons-fx-720-low.png) |
| title | [1080 HIGH](../../shots/v3-terrain/compare-title-1080-high.png) | [1080 LOW](../../shots/v3-terrain/compare-title-1080-low.png) | [720 HIGH](../../shots/v3-terrain/compare-title-720-high.png) | [720 LOW](../../shots/v3-terrain/compare-title-720-low.png) |

Scores use the eight NORTH-STAR criteria in order. The frame score is the minimum. I scored the entire 1080p HIGH screenshot and separately assessed the ground treatment in that frame. The latter is useful for integration but cannot substitute for the frame score.

| Scene | Composition and depth | Light and shadow | Materials | Colour | Characters | FX | HUD | Sell | **Frame** | Ground |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| meadow-crowd | 3→5 | 4→5 | 2→7 | 4→7 | 3→3 | 4→4 | 4→4 | 2→4 | **2→3** | 2→8 |
| boss-king | 3→3 | 4→5 | 2→6 | 4→6 | 3→3 | 4→4 | 3→3 | 2→3 | **2→3** | 2→8 |
| night-neon | 3→5 | 4→5 | 3→7 | 4→7 | 4→4 | 4→4 | 4→4 | 3→5 | **3→4** | 3→8 |
| magma | 3→5 | 3→6 | 2→7 | 3→6 | 3→3 | 4→4 | 4→4 | 2→5 | **2→3** | 2→8 |
| peaks-snow | 3→5 | 4→5 | 2→7 | 4→7 | 3→3 | 4→4 | 4→4 | 2→4 | **2→3** | 2→8 |
| sky-fortress | 3→5 | 4→5 | 3→7 | 4→7 | 3→3 | 4→4 | 4→4 | 3→5 | **3→3** | 3→8 |
| weapons-fx | 3→5 | 4→5 | 2→7 | 4→7 | 5→5 | 6→6 | 5→5 | 3→5 | **2→5** | 2→8 |
| title | 4→5 | 4→5 | 2→6 | 5→6 | 4→4 | 4→4 | 5→5 | 3→4 | **2→4** | 2→7 |

The whole-frame 8/10 target remains open. The fixed camera shows little of the shore, enemies overlap the hero in the swarm scenes and tiny type competes with the action. At this timestamp most of the King is behind a tip at the left edge. The [later King](../../shots/v3-terrain/verify-late-king-720-high.png) shows the fight after he enters. Neon still has chunky searchlight dithering, magma can lose a red silhouette, and the title overlay suppresses fine ground detail. The weapons frame has the best separation. At 720p the same strengths and limits hold. LOW retains the broad material transitions and telegraphs, with sparse flowers, fewer grass silhouettes and some aliasing on ice and metal lines. I rate its ground about one point below HIGH.

### Additional inspections

These use the same seed, with specific positions and biomes for surfaces the showcase URLs miss.

- [South cliff and breakers](../../shots/v3-terrain/shorecheck-coast-720-high.png), [north shore](../../shots/v3-terrain/shorecheck-shore-720-high.png), [pond](../../shots/v3-terrain/shorecheck-pool-720-high.png), [molten pool](../../shots/v3-terrain/shorecheck-lavapool-720-high.png), [ice](../../shots/v3-terrain/shorecheck-icepool-720-high.png) and [open chasm](../../shots/v3-terrain/extra-gap-720-high.png).
- [Dusk](../../shots/v3-terrain/shorecheck-vista-720-high.png) and [night](../../shots/v3-terrain/shorecheck-nightvista-720-high.png) inspect the horizon. Only these views use a temporary browser camera at 10° pitch and 49° FOV, near the north edge. The shipped camera stays unchanged.
- [dunes](../../shots/v3-terrain/extra-dunes-720-high.png) · [factory](../../shots/v3-terrain/extra-factory-720-high.png) · [candy](../../shots/v3-terrain/extra-candy-720-high.png) · [ruins](../../shots/v3-terrain/extra-ruins-720-high.png) · [autumn](../../shots/v3-terrain/extra-autumn-720-high.png) · [haunted](../../shots/v3-terrain/extra-haunted-720-high.png) · [nightdunes](../../shots/v3-terrain/extra-nightdunes-720-high.png) · [aurora](../../shots/v3-terrain/extra-aurora-720-high.png) · [ashen](../../shots/v3-terrain/extra-ashen-720-high.png).
- [WebGPU grass](../../shots/v3-terrain/shorecheck-webgpu-meadow-720-high.png), [lava](../../shots/v3-terrain/shorecheck-webgpu-lava-720-high.png), [deck](../../shots/v3-terrain/shorecheck-webgpu-sky-720-high.png) and [boss](../../shots/v3-terrain/verify-boss-webgpu-720-high.png). No shader errors. The fresh Chromium context also requested a missing favicon on the original build.
- [Native detail sheet](../../shots/v3-terrain/native-overview.png) and [native south shore](../../shots/v3-terrain/native-shore-1080-high.png). For these development shots only, I used `postSettings.resolution = 0` and resized the renderer in the browser to inspect the underlying art at 1920×1080. The stock HIGH drawing buffer is 640×360 on this base. Full-resolution sources are `native-{meadow,water,magma,ice,sky,city,shore}-1080-high.png`.

## Validation

| Command | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npx vite build` | Pass. Vite still reports existing chunks over 1,000 kB. |
| `TEST_JOBS=4 npm test` | Pass, 170 files. Two automatic retries. See [log](../../shots/v3-terrain/tests-final.log). |
| `TEST_JOBS=4 npm test -- g6lighting v3terrain` | Pass, both files together. |
| `npm run smoke` | Pass, including training, challenge and death, no runtime errors. See [log](../../shots/v3-terrain/smoke.log). |
| `git diff --check` | Pass |
| `npm run bench:real -- --check` | **Fail** on both baseline runs and all three post-change runs. Full numbers below. |

The first full suite exposed a missing default for direct three-argument route construction. The next run caught the standalone weather backdrop losing its nearest-walker response. Both are fixed, including spring recovery when no terrain grid exists. The title attract save assertion in `worldGame` was intermittent and passed on the final retry. I reproduced the assertion on the original source from HEAD using an in-memory bundle with a diagnostic at the assertion. The first changes there were `save.tips` entries during stage 1. The [base trace](../../shots/v3-terrain/baseline-diagnostic.log) and [working-tree trace](../../shots/v3-terrain/demo-trace.log) document the variability. I made no profile or test-runner changes.

### Full-frame measurements

I ran `npm run bench:real -- --check` with `--output shots/v3-terrain/<run>-bench` to keep the reports local. The baseline retry reused the baseline build. Metal Chromium, 2 s warm-up and 5 s sampling per scene, default gate unchanged. The first after run overlapped the tail of smoke. After that this worktree ran only one check at a time. Other builders still shared the Mac. The entire report for each run is linked in its column, with matching JSON alongside.

Each cell shows **fps / frame p95 ms / GPU p95 ms**, 1920×1080 HIGH. The last three rows cover the full 62-row matrix.

| Scene | [before](../../shots/v3-terrain/before-bench.md) | [before-retry](../../shots/v3-terrain/before-retry-bench.md) | [after](../../shots/v3-terrain/after-bench.md) | [after-retry](../../shots/v3-terrain/after-retry-bench.md) | [after-quiet](../../shots/v3-terrain/after-quiet-bench.md) |
| --- | --- | --- | --- | --- | --- |
| heavy | 60.0 / 16.8 / 4.15 | 60.0 / 16.8 / 5.02 | 60.0 / 16.8 / 3.39 | 60.0 / 16.8 / 3.62 | 60.0 / 16.8 / 3.45 |
| double | 60.0 / 16.7 / 3.99 | 60.0 / 16.7 / 4.93 | 60.0 / 16.8 / 3.04 | 60.0 / 16.7 / 2.43 | 56.6 / 16.8 / 2.58 |
| boss | 60.0 / 16.8 / 3.23 | 54.0 / 16.7 / 3.33 | 60.0 / 16.8 / 2.58 | 60.0 / 16.7 / 2.00 | 50.0 / 33.4 / 70.85 |
| team | 60.0 / 16.7 / 3.20 | 60.0 / 16.8 / 2.90 | 60.0 / 16.8 / 5.82 | 60.0 / 16.8 / 4.01 | 60.0 / 16.7 / 3.94 |
| titan | 60.0 / 16.8 / 3.56 | 60.0 / 16.7 / 1.81 | 60.0 / 16.7 / 1.99 | 60.0 / 16.7 / 0.65 | 60.0 / 16.8 / 3.97 |
| night | 60.0 / 16.7 / 3.92 | 60.0 / 16.7 / 4.23 | 60.0 / 16.8 / 3.98 | 60.0 / 16.7 / 4.91 | 60.0 / 16.8 / 4.27 |
| lights webgl | 60.0 / 16.7 / 4.78 | 60.0 / 16.8 / 3.83 | 60.0 / 16.7 / 3.08 | 59.2 / 16.7 / 21.12 | 60.0 / 16.7 / 3.38 |
| lights webgpu | 50.4 / 16.8 / 5.57 | 55.2 / 16.8 / 6.23 | 59.6 / 16.8 / 8.00 | 58.6 / 16.8 / 8.26 | 60.0 / 16.8 / 6.62 |
| Missed gate rows | 11 | 30 | 8 | 6 | 9 |
| Max p95 draw calls | 341 | 335 | 335 | 338 | 341 |
| Max p95 triangles | 370,973 | 371,963 | 496,583 | 508,259 | 508,977 |

**The full performance gate failed.** Baseline and post-change results are separate complete runs. The last column is the third after run, started when there were fewer active browser processes on the Mac. The machine was still shared. The first two post-change runs held 60 fps in the six standard 1080p HIGH scenes. The last one dropped frames in double and boss, including a 70.85 ms GPU p95 in boss after 2.58 and 2.00 ms on the same code. The other misses in that run were 720p shadows boss and team, throttled LOW team and titan at 720p, throttled LOW team and night at 1080p, and WebGPU lights submission. HIGH heavy itself cleared the NORTH-STAR targets in every run. First baseline to last after, heavy moved from 175 calls and 276,965 triangles at p95 to 206 and 404,065. All draw budgets passed.

The persistent failure was **4× CPU LOW team simulation**. It measured 22.8 ms p95 at both sizes on the first baseline, then 12.2 and 12.6 ms on the last run against a 12 ms cap. In that run `ren.ambience`, `ren.sky` and `ren.worldfx` together averaged 0.13 ms per frame at each resolution. Those are rendering phases. I kept simulation untouched. [A separate diagnostic](../../shots/v3-terrain/misses.log) repeated the six misses from the first retry via the same `measureScene`. Four passed, while 720p team simulation and WebGPU submission still missed. The variation between runs prevents a clean attribution of the stalls or a claim of an overall speedup.

### Terrain GPU timing

I timed just the terrain geometry and its presentation layers with `EXT_disjoint_timer_query_webgl2` in Chromium on Metal. I stopped the loop in HIGH heavy after about 3.5 s, kept the current camera, stage lighting and culling, advanced shader time and drew the ground, route, shore, sea, islets, sky, plants, clutter, surfaces, reflections and weather into an offscreen target. No characters, other props, simulation, HUD or post. I discarded 24 warm-up samples per size. These measurements estimate lane cost separately from the official whole-frame gate.

The seeded heavy meadow had 122,320 blades across the full field. In the [first isolated check](../../shots/v3-terrain/gpu-solo.log), the camera submitted 38 draws and 148,307 triangles. Heavy median / p95 was 0.40 / 0.82 ms at the stock HIGH buffer and 1.34 / 2.17 ms at native 1080p. Native shore and magma p95 were 3.30 and 7.19 ms. In the [next check](../../shots/v3-terrain/gpu-quiet.log), native heavy measured 1.06 / 30.40 ms, shore 1.23 / 2.93 and magma 1.35 / 1.79.

I also alternated the full terrain with a one-draw ground control, then reversed the order, with about 280 measured samples per case. At native 1080p full terrain median / p95 was [1.79 / 2.58 ms](../../shots/v3-terrain/gpu-control.log) and [2.05 / 3.15 ms](../../shots/v3-terrain/gpu-order.log). Single ground draw p95 was 3.84 and 5.20 ms respectively. These measurements show substantial variability even for the control. **The heavy median meets the 2.5 ms lane budget. A sustained p95 under 2.5 ms is unverified.** An uncontended integrated measurement is still needed. No benchmark limits, quality settings or gameplay paths were changed to obtain a pass.

## Integration checks

- Recheck terrain shader input after the renderer lands. The new materials use `createRetroMaterial` and supply V3 hints. Ground and water inject the pigment before the factory's lighting calculation, and grass deforms the world position before projection. The current hooks rely on the source forms of `void main()`, `uColor`, `vWorld = wp.xyz;`, `vFog` and `outColor`. The terrain test detects broken pigment and vertex insertion. A changed output colour space or bloom mask also needs a visual check.
- The separate dynamic point-light overlay in `src/render/reflections.ts` places the sea at −0.39 m. It is outside this lane. Align its mirror height and mesh with `oceanLevel` during integration, or isolated moving glints may appear above the new surface near a cliff. The sky reflection and the physical sea already use the new level.
- Review camera framing, character overlap, HUD legibility, legacy dither and the actual integrated HIGH resolution together. Recheck glow strength after HDR grading, especially against hostile red lines on magma. Neither the combat camera nor the visual treatment of enemy attacks changed here.

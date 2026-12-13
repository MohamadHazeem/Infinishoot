# v3-props · Designed places

## What changed

I kept the field generator's placement and random draws intact. After layout, I replace tagged art using its original cover object. The merge keeps a list of vertex ranges per object, including foliage, glow, contact patches and adjacent sky or neon trim. Smashing a piece hides those ranges together. Two separate streams derived from the arena seed control art variation and planting. The layout fingerprint tests include all colliders in order, breakable membership, hazard, chest, barrel, prop and machine locations, height sites and animated decoration data.

The starting clearing gets a broken perimeter with open exits, two tall groups toward the back, low accents in front and an unmarked combat centre. A placement search skips occupied space, including synced sites. A late client rebuilds the planting when the layout arrives. The tall groups flatten as a hero walks through them. They never add colliders. A large version of the main landmark sits beyond the north edge, flanked by a line of smaller silhouettes. The current top-down camera does not show the horizon from spawn, so I included a smaller version in the playable clearing when room allows.

| Biome | Landmark | Local motifs |
| --- | --- | --- |
| Meadow | Red-roof windmill | Layered orchard canopies, flowers, shrubs, split rails, mossy stone |
| Dunes | Sun temple | Sandstone spans with low infill, rib bones, flowering cacti, striped tents |
| Peaks | Ice crown | Snow shelves on firs, frost caps, icicles, translucent-looking blue facets |
| Magma | Horned furnace | Basalt columns with cooling seams and small braziers |
| Neon | Lucky cat advertisement | Bent light tubes, vending shelves, framed holo panels |
| Toy factory | Gear tower | Studded bricks, enamel cogs, striped moving presses |
| Sky fortress | Airship | Pennants, moorings, deck cannons, compass inlay |
| Candy | Tiered cherry cake | Iced blocks, spiral lollipops, sprinkled gumdrops |
| Sunken ruins | Pearl arch | Broken capitals, coral fans, swaying kelp |

Every sealed vault has a different roof and side treatment. The yellow crack remains centred on the target. Opening the room restores the existing shrine, lair or treasure cues. King Bopper gets a lozenge carpet, inset chain and crown standards. Boss dressing replaces the plaza inlay during a fight. Cake, Kraken and Titan gain dedicated perimeter pieces. Existing boss sets receive shadow and occlusion flags. World loot gets hinged, ribbed chests, metal-banded explosive drums, braced wooden crates and segmented falling pillars. Shards use sheared chamfers and lighter exposed wood ends in the existing pools.

## Integration and tuning

- New files under `src/world/` are `propsKits.ts` (palettes and reusable motifs), `propsLandmarks.ts` (landmarks and vaults), `propsField.ts` (cover and north edge), `propsPlaza.ts` (placement and ground details), `propsModel.ts` (facet templates, vertex shading, materials and painted contact texture) and `propsView.ts` (live visual attachment).
- Other world edits are in `biome3Arena.ts`, `biomeProps.ts`, `bossDressing.ts` and `setPieces.ts`. Render edits are in `src/render/{geometry,mergeStatic,shatter}.ts`. Loot changes are in `src/game/{chests,barrels}.ts`. Tests are in `tests/v3props.test.ts`.
- The sole shared change is an import of `dressProps` and a call after `worldFx` in `src/game/systems/render.ts`. No new player-facing text, settings, messages or network fields.
- Tune colours in `themes`, emphasis and contact opacity in `Palette`, planting offsets and exclusion radii in `plaza`, and the large landmark in `dressField` (x −3.4, z −59.2, scale 2.1). The static merge uses 34 m spatial cells for the kit to let Three cull distant detail. Animated scenery retains its existing clocks and live instance counts.
- The `ao` attribute estimates cavity shade from local height and face orientation. The `wind` weight rises toward foliage tips. Material hints for AO, wind, emissive response, metal and roughness follow CONTRACT. This checkout still uses the legacy shader. Opaque kit parts request both shadows, while contact decals receive only. The renderer controls actual shadow selection.
- Integration dependencies are the crate and pillar pools on Interactives, the colour attribute and capacity of the moving press, the indexed height mesh and IslandField's named batch with its 4.7 × 3.5 plinth as the last section. Recheck these when those owners change their mesh layouts. Hand-authored PvP layouts bypass the procedural field pass. Existing seasonal props and some factory pieces retain their original art.

## Screenshot review

The 32 comparison PNGs are in `shots/v3-props/`. Each pair has the original on the left and this lane on the right at native resolution. Parallel filenames start with `before-` and `after-`. I used production previews in Chromium with a fresh context per scene, six seconds of wall time, seed 42 and god mode. The test prefix on `?test&seed=42&god&screen=title` bypasses the first-run prompt on both builds. Timing, tips and enemy positions can differ between shots.

The eight scores in each column follow NORTH-STAR order. They measure composition, lighting, materials, colour, characters, effects, HUD and sales appeal. The score is the minimum. This evaluates the whole scene in this worktree, including the unchanged camera, checkerboard, pixel filter, combat effects and UI.

| Scene | Before | After | Minimum | What stands out |
| --- | --- | --- | --- | --- |
| Meadow crowd | 2 3 2 5 3 4 4 2 | 6 4 5 6 3 4 4 4 | 2 → 3 | The mill and orchard frame the swarm. Enemies still pile into one silhouette. |
| Boss King | 2 3 3 4 2 3 3 2 | 5 4 5 5 2 3 3 3 | 2 → 2 | Royal trim reads clearly. The tip hides much of the King at the left edge. |
| Night neon | 2 2 2 4 2 3 3 2 | 5 4 4 6 2 3 3 4 | 2 → 2 | The sign and cyan lights establish the city. Alerts hide the hero and enemies. |
| Magma | 3 3 2 4 3 3 4 3 | 5 4 5 5 3 3 4 4 | 2 → 3 | The furnace and lock stand out. Red circles and fire compete with the crowd. |
| Peaks snow | 2 3 2 5 3 3 4 3 | 5 4 5 6 3 3 4 4 | 2 → 3 | Snow and crystal silhouettes read at the edges. The centre is washed out. |
| Sky fortress | 2 3 2 4 3 4 4 2 | 6 4 5 6 3 4 4 5 | 2 → 3 | Airship and moorings establish a dock. Pale enemies still merge together. |
| Weapons FX | 2 3 2 5 5 4 4 3 | 6 4 5 6 5 4 4 5 | 2 → 4 | Clear centre, but effects often land at the crop edge. |
| Title | 2 3 2 5 4 3 5 2 | 6 4 5 6 4 3 5 4 | 2 → 3 | The mill balances the logo. The full-screen dither still obscures details. |

| Comparison images | 1080p HIGH | 1080p LOW | 720p HIGH | 720p LOW |
| --- | --- | --- | --- | --- |
| meadow-crowd | [high-1080](../../shots/v3-props/compare-meadow-crowd-high-1080.png) | [low-1080](../../shots/v3-props/compare-meadow-crowd-low-1080.png) | [high-720](../../shots/v3-props/compare-meadow-crowd-high-720.png) | [low-720](../../shots/v3-props/compare-meadow-crowd-low-720.png) |
| boss-king | [high-1080](../../shots/v3-props/compare-boss-king-high-1080.png) | [low-1080](../../shots/v3-props/compare-boss-king-low-1080.png) | [high-720](../../shots/v3-props/compare-boss-king-high-720.png) | [low-720](../../shots/v3-props/compare-boss-king-low-720.png) |
| night-neon | [high-1080](../../shots/v3-props/compare-night-neon-high-1080.png) | [low-1080](../../shots/v3-props/compare-night-neon-low-1080.png) | [high-720](../../shots/v3-props/compare-night-neon-high-720.png) | [low-720](../../shots/v3-props/compare-night-neon-low-720.png) |
| magma | [high-1080](../../shots/v3-props/compare-magma-high-1080.png) | [low-1080](../../shots/v3-props/compare-magma-low-1080.png) | [high-720](../../shots/v3-props/compare-magma-high-720.png) | [low-720](../../shots/v3-props/compare-magma-low-720.png) |
| peaks-snow | [high-1080](../../shots/v3-props/compare-peaks-snow-high-1080.png) | [low-1080](../../shots/v3-props/compare-peaks-snow-low-1080.png) | [high-720](../../shots/v3-props/compare-peaks-snow-high-720.png) | [low-720](../../shots/v3-props/compare-peaks-snow-low-720.png) |
| sky-fortress | [high-1080](../../shots/v3-props/compare-sky-fortress-high-1080.png) | [low-1080](../../shots/v3-props/compare-sky-fortress-low-1080.png) | [high-720](../../shots/v3-props/compare-sky-fortress-high-720.png) | [low-720](../../shots/v3-props/compare-sky-fortress-low-720.png) |
| weapons-fx | [high-1080](../../shots/v3-props/compare-weapons-fx-high-1080.png) | [low-1080](../../shots/v3-props/compare-weapons-fx-low-1080.png) | [high-720](../../shots/v3-props/compare-weapons-fx-high-720.png) | [low-720](../../shots/v3-props/compare-weapons-fx-low-720.png) |
| title | [high-1080](../../shots/v3-props/compare-title-high-1080.png) | [low-1080](../../shots/v3-props/compare-title-low-1080.png) | [high-720](../../shots/v3-props/compare-title-high-720.png) | [low-720](../../shots/v3-props/compare-title-low-720.png) |

At 720p the minimap overlaps the right-hand vault more, and the peaks vault sits behind part of the action bar. LOW retains the silhouettes but loses fine edge contrast and much of the reflected glow. The 8/10 goal is still open. More scenery around the player would hide shots without fixing the weakest criteria.

I checked all 32 pairs at native size and verified that their two halves match the corresponding captures pixel for pixel. After those views I adjusted scenery outside their framing. At the northern boundary the first landmark was cropped, so I lowered its scale, brought it closer and staggered pairs of trees and solitary outcrops on small islands. I also brought the Candy and Ruins planting inward to clear the chocolate streams and currents.

Additional in-game views include [Meadow](../../shots/v3-props/detail-meadow-high-1080.png), [Dunes](../../shots/v3-props/dunes-drones.png), [Peaks](../../shots/v3-props/detail-peaks-high-1080.png), [Magma](../../shots/v3-props/detail-magma-high-1080.png), [Neon](../../shots/v3-props/detail-neon-high-1080.png), [Factory](../../shots/v3-props/detail-factory-high-1080.png), [Sky](../../shots/v3-props/detail-sky-high-1080.png), [Candy](../../shots/v3-props/detail-candy-high-1080.png), [Ruins](../../shots/v3-props/detail-ruins-high-1080.png) and [breaking cover](../../shots/v3-props/detail-smash-high-1080.png).

The [kit study](../../shots/v3-props/study-kits.png) and [loot study](../../shots/v3-props/study-loot.png) show the geometry up close. I rendered these separately with an orthographic camera, antialiasing and the game's retro materials. The preview uses solid colours on the factory blocks and disables vertex snapping, weather, the emissive alpha mask and post-processing. Only the production captures count toward scores.

## Verification

The new tests compare all nine layouts with fingerprints from the original generator, check the merged break ranges, validate vertex attributes, exercise ten boss sets and compare hashes of the planting and vault built on first arrival versus a late join after cover destruction. They also test the transition from sealed to open and preservation of the crate hit-flash buffer. This is a local simulation of layout arrival. A live two-machine co-op session remains unverified.

| Static field, seed 42 | Meadow | Dunes | Peaks | Magma | Neon | Factory | Sky | Candy | Ruins |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mesh batches | 77 | 59 | 76 | 72 | 89 | 65 | 84 | 49 | 65 |
| Live arena meshes | 81 | 63 | 80 | 76 | 102 | 70 | 118 | 53 | 63 |
| Live submissions per frame | 29 | 31 | 25 | 24 | 55 | 39 | 39 | 26–27 | 30 |

The first row counts unculled meshes for one pass including the plaza and vault, measured before live fixtures and boss dressing. Each boss set is under 16 meshes. The next two rows are from a separate production Chromium run at HIGH 1080p. I counted the live arena group including fixtures, then counted its Three.js `onBeforeRender` and `onBeforeShadow` callbacks for five frames in each detail view. The busiest sample was Neon at the holo sign. These counts are below 250. The separate browser benchmark measures all passes and also includes characters, effects and other systems.

| Command | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npx vite build` | Passed with Vite's existing chunk-size warning above 1000 kB |
| `TEST_JOBS=4 npm test` | All 170 files passed. The random title demo in `worldGame.test.ts` failed the save and local storage equality assertion once, then passed on the runner's isolated retry. The assertion did not identify the changed field. |
| `npm run smoke` | Passed, including local co-op and the death report. The smoke bundle predates the last shoreline and Candy / Ruins placement tweaks. |
| `npm run shot` | Passed with stage 2 and drones level 5 |
| `git diff --check` | Passed |
| `npm run bench:real -- --check` | Failed before, after and on the final retry |

## Performance

Apple M5 Pro, hardware Metal, production builds from 5faa3cc, Chromium 156, two seconds of warm-up and five seconds of sampling per case. I set `--output` under `shots/v3-props/` to keep the reports together. [Before](../../shots/v3-props/bench-before.md) missed 10 of 62 cases. The [first after run](../../shots/v3-props/bench-after.md) missed 30 while other work was in flight. Its HIGH 1080p heavy result was 60 fps, 16.7 ms frame p95, 4.22 ms GPU p95 and 193 calls. I stopped this lane's other jobs for the [final retry](../../shots/v3-props/bench-retry.md). It missed 22, including eight that failed on the baseline. The machine was still shared. Other Chromium GPU processes were running during the sample.

The table compares baseline with the final retry at 1920 × 1080 HIGH. All times are milliseconds. The last two rows are separate 1000-light stress cases.

| Scene | fps | Frame p95 | GPU p95 | Calls p95 | Triangles p95 |
| --- | --- | --- | --- | --- | --- |
| Heavy | 60 → 60 | 16.8 → 16.7 | 3.89 → 3.88 | 173 → 205 | 272725 → 389093 |
| Double | 60 → 60 | 16.7 → 16.7 | 4.09 → 4.39 | 149 → 161 | 361769 → 475895 |
| Boss | 60 → 60 | 16.7 → 16.7 | 2.67 → 5.00 | 135 → 157 | 157119 → 235651 |
| Team | 60 → 60 | 16.8 → 16.7 | 3.91 → 4.88 | 314 → 362 | 303325 → 374789 |
| Titan | 60 → 60 | 16.7 → 16.7 | 1.10 → 3.54 | 164 → 199 | 126609 → 213353 |
| Night | 60 → 60 | 16.7 → 16.8 | 4.29 → 4.13 | 200 → 232 | 268913 → 334499 |
| WebGL2 lights | 60 → 60 | 16.7 → 16.7 | 3.72 → 4.29 | 126 → 139 | 343883 → 461463 |
| WebGPU lights | 42.7 → 59.6 | 16.8 → 16.7 | 5.11 → 7.27 | 127 → 135 | 357215 → 452639 |

The six HIGH gameplay scenes met the NORTH-STAR timing targets. More detailed geometry has a cost. Heavy submitted 32 more calls and 116368 more triangles. Across all cases the maximum p95 rose from 338 to 381 calls and from 382979 to 583739 triangles. All stayed under the full-frame limits of 420 and 650000 respectively. No render CPU, heap or load check failed on retry.

The failed cases were 12 at 720p normal speed, two at 1080p with forced shadows, seven LOW with 4× CPU throttling and the WebGPU light stress case. All seven throttled failures exceeded the 12 ms simulation limit. The WebGPU test missed sustained throughput and took 4.2 ms to submit at p95. In the other cases the main problem was dropped frames. GPU time reached 156.6 ms p95 on the 720p night shadow test. The same build passed all six LOW 1080p tests at normal speed. This variance makes attribution uncertain. I kept the measurements and thresholds intact.

I used the same production build and benchmark functions for an [11-case diagnostic](../../shots/v3-props/gpu-diagnostic.json) after the gate. All six 720p LOW cases at normal speed and the five failed forced-shadow cases passed individually at 60 fps. Their GPU p95 ranged from 1.43 to 5.17 ms, with 720p night shadows at 3.87 ms. This suggests transient GPU contention. The full gate remains red. A quiet-machine run is still needed to assess the cost after integration with the new renderer.



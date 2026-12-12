# v3 characters

Built against 5faa3cc in the characters worktree. All changes are local and uncommitted. The screenshots show the renderer, camera, environment, warnings and UI from this base. The other v3 lanes were absent.

## Art and motion decisions

- A visible face at the gameplay camera was the priority. All 11 heroes keep the curved 64×64 nearest-filtered, expression-swapping portrait. I lifted the gaze, opened up the whites, strengthened the ink and made the jewels and face less dependent on overhead light. Suits retain their 32×32 painted swatches. I used larger cut corners, a secondary bevel, inset plates, recessed joints, a raised helmet ridge and a different shoulder or head profile for each hero. Match them in the same blue skin in the two hero sheets below.
- The compact rig is the initial and preview model. MEDIUM and HIGH gameplay refit the shell on the existing joints. Changing tier keeps mechanic gear, wardrobe, expression, live skin materials, pose and IK, releases the retired shell geometry and invalidates the merged overlay via the model revision. LOW and remote players in teams over four use the compact shell. This is a local graphics choice. All peers use the same hero IDs, outfits, motion cues and proportions.
- The torso breathes at rest and compresses on footfalls, fire and hits. The free arm counter-swings and reverses on a backpedal. The aiming arm absorbs recoil. Height sampling and the final pelvis solve use the enlarged visual scale. The x-ray uses a faceted value ramp in player colour to keep covered limbs readable. The rig's ground arrow has an open back.
- Common foes have broader colour blocks, night-safe white eyes and a brighter upper surface. Examples include scalloped wings and fangs on the swarmer, recessed eyes, plated bumpers, lobed bees, a finned sand shark, a crystal roller, a wind-up soldier, a lava slug and a prismatic mirror. The field commander has its own compact officer cap. A shared enamel texel tags secondary hardware for removal in crowds. The builder sorts those triangles into a tail before welding. Changing the draw range keeps the existing instancing, colour, flash and health data. A biome change refits the outline to the new index range. WebGL depth callbacks skip the duplicate outline instances just for the sun pass and restore the count for the colour pass.
- King has a lined, jewel-set crown and spotted mantle. Rex, Queen, Omega, their variants, the mirror duel, DJ, boxer, airship, Maestro, Pumpking, Cake and Kraken have new model work. Existing health masks still control breakage. Titan has a layered stone brow, iris and jaw. Hydra has paired plates and coloured head and neck geometry shared between copies, with a retracting pose. The Architect has a rotating crystal and gyroscope.
- Enemy idle, gait, landing, windup release and death are derived from the existing pose inputs. A boss compresses, rises and lands at entrance or phase roar. This uses the edge of the replicated roar flag because a guest does not receive the countdown. Equal time steps give matching results. Network arrival and interpolation can still shift a pose by a frame. Pool reuse clears the transient motion. Defeats stretch on launch, squash on the first bounce and shrink away, with a pulse on boss collapse.
- Character materials carry the CONTRACT hints in `userData.v3`. The existing material factory and colour pipeline remain in place. Skin changes update the gem emission colour. Hero solids, accessories and bosses cast. Ordinary batches cast on HIGH. Shadow maps, rim response, bloom and camera placement belong to v3-render. No external assets, new UI copy, attack logic, simulation inputs, collision changes, spawn changes or seeded RNG calls.

## Controls and limits

| Location | Setting | Decision |
|---|---|---|
| `heroModel.ts` | `heroAnimTuning.scale`, `gazeLift` | 1.29× in the pose and 0.39 rad upward |
| `enemyAnim.ts` | `enemyAnimTuning.bodyScale`, `bossScale` | 1.11× regular, 1.045× boss and miniboss |
| `lod.ts` | `characterTuning` | Close from level 3, ordinary shadows from level 4, full remote rigs through four players |
| `lod.ts` | `crowd`, `restoreCrowd`, `trimAbove`, `restoreBelow` | Drop secondary detail at 120 active or above 72 in a batch. Restore below 96 active and at most 55 in a batch. LOW always trims eligible models. |
| `rigOverlay.ts` | `heroMarkerTuning` | X-ray rim 1.65 internal pixels at 270p, radius 1.08 for the rig marker |

The test outfit with gear and scarf (`---30`) spans 2,672–2,948 visible triangles and 38–45 parts per detailed hero, under the overlay's 48 slots. Tests exercise 96 definition entries including the separately passed patrol commander. Regular bodies fit 1,200 triangles, with the largest at 1,032. The King family reaches 11,596 of the 15,000 boss budget. Counts for the marked solid casters on Titan, Hydra and Architect are 3,774, 10,374 and 1,524. The latter excludes its separate campaign-boss projection. Counts describe geometry before extra render passes.

## Review at gameplay zoom

All captures are under `shots/v3-characters/` in this worktree, outside Git. Each `compare-<scene>-<width>-<quality>.png` is before on the left, after on the right. Widths 1920 and 1280 mean 1920×1080 and 1280×720. Both have `high` and `low`. I inspected overviews and 1:1 crops of the subjects at each size and preset. The first column links the HIGH 720p pair for each scene. The other three filenames use the same scene stem.

Used the NORTH-STAR links with seed 42, god mode and the named preset. The Playwright capture clock advanced by 50 ms per game frame, typically to frame 46, King 162, night 105, weapons 48. Timing measurements use the benchmark clock. First-load timing can shift a tick. Title uses `?screen=title` with consent and intro already resolved. Its live backdrop varies.

Scores are my absolute estimates, taking the weaker read of the two sizes for each preset. Each digit is one criterion, in order of composition/depth, light/shadow, materials, colour, **characters**, effects, HUD and screenshot appeal. The scene score is the minimum. A stronger boss or portrait alone cannot raise that floor.

| Scene | HIGH before → after | HIGH min | LOW before → after | LOW min | Read at 720p |
|---|---|---|---|---|---|
| [meadow-crowd](../../shots/v3-characters/compare-meadow-crowd-1280-high.png) | 3 3 3 5 **3** 4 5 3 → 3 3 4 5 **6** 4 5 4 | 3 → 3 | 3 2 3 5 **3** 3 5 3 → 3 2 3 5 **5** 3 5 3 | 2 → 2 | Helmet emerges from the pack. Wings separate at the edges. The central ring crosses the suit. |
| [boss-king](../../shots/v3-characters/compare-boss-king-1280-high.png) | 4 4 4 5 **5** 5 4 4 → 4 4 6 6 **8** 5 4 6 | 4 → 4 | 4 3 3 5 **4** 4 4 3 → 4 3 5 6 **7** 4 4 5 | 3 → 3 | Crown lining, eye, jewels and collar survive the top view. Attack lines still cross the hero. |
| [night-neon](../../shots/v3-characters/compare-night-neon-1280-high.png) | 3 2 3 4 **2** 3 4 2 → 3 2 3 4 **4** 3 4 3 | 2 → 2 | 3 2 2 4 **2** 2 4 2 → 3 2 2 4 **3** 2 4 2 | 2 → 2 | Silhouette improves. Red warnings occlude most of the face. |
| [magma](../../shots/v3-characters/compare-magma-1280-high.png) | 3 2 3 4 **3** 3 4 3 → 3 2 4 5 **5** 3 4 4 | 2 → 2 | 3 2 2 4 **2** 3 4 2 → 3 2 3 4 **4** 3 4 3 | 2 → 2 | More distinct wings. Red shapes still merge with the floor. |
| [peaks-snow](../../shots/v3-characters/compare-peaks-snow-1280-high.png) | 3 3 3 5 **3** 4 5 3 → 3 3 4 5 **5** 4 5 4 | 3 → 3 | 3 2 3 5 **3** 3 5 3 → 3 2 3 5 **4** 3 5 3 | 2 → 2 | Bright snow light washes out the eyes and wing edges. |
| [sky-fortress](../../shots/v3-characters/compare-sky-fortress-1280-high.png) | 3 3 3 5 **3** 4 5 3 → 3 3 4 5 **6** 4 5 4 | 3 → 3 | 3 2 3 5 **3** 3 5 3 → 3 2 3 5 **5** 3 5 3 | 2 → 2 | Blue helmet and pale wings separate against planks. |
| [weapons-fx](../../shots/v3-characters/compare-weapons-fx-1280-high.png) | 4 4 3 6 **4** 6 5 4 → 4 4 4 6 **7** 6 5 5 | 3 → 4 | 3 3 3 5 **3** 5 5 3 → 3 3 3 5 **6** 5 5 4 | 3 → 3 | Both eyes now show under the helm. Lightning can still clip the portrait. |
| [title](../../shots/v3-characters/compare-title-1280-high.png) | 3 3 3 5 **3** 3 6 3 → 3 3 3 5 **5** 3 6 4 | 3 → 3 | 3 2 2 5 **3** 3 6 3 → 3 2 3 5 **4** 3 6 3 | 2 → 2 | Larger silhouette behind the menu. The screen overlay masks the paint. |

### Additional comparisons in the same directory

- `compare-heroes.png`, `compare-heroes-top.png`, `compare-foes.png`, `compare-bosses.png`, `compare-special.png` show the real models in a neutral inspection scene without the gameplay overlays. I used these to adjust faces, the Titan jaw and Hydra head separation.
- `compare-crowd51.png` checks a 150-foe array at about 51° with the proposed camera angle. `compare-mixed150-1280-high.png` and `compare-squad-1280-high.png` plus their other three variants show actual gameplay overlap and co-op. Many tell rings can still swamp a close group.
- `overview-<width>-<quality>.png` and `detail-<width>-<quality>-{0,5}.png` collect the pairs and native-scale crops for inspection.

## Integration and files

- Heroes in `src/game/{heroModel,heroModelParts,heroModelFaces,heroModelTextures}.ts`.
- Enemies in `src/game/{enemyModels,enemyAnim,biomeFoeView}.ts`.
- Boss and biome models in `src/game/{bosses3Models,biome3Models}.ts`. Presentation sections only in `src/game/{titan,architect/view,raid/arena,systems/halloween}.ts`.
- View helpers in `src/render/{accessories,lod,rigOverlay}.ts`.
- Only shared edit is `src/game/systems/render.ts`. Three imports bring in `closeHero` and `presentCrowd`, `renderQuality`, and `setHeroDetail`. One line selects the hero shell before player rendering and one applies crowd detail after enemy rendering.
- Tests in `tests/v3characters.test.ts` and this report in `notes/lanes/v3-characters.md`.

## Performance method

All runs use Apple M5 Pro, Chromium with ANGLE Metal and the unmerged production renderer. Reports, screenshots and probe data live together in `shots/v3-characters/`. No performance budgets, quality levels, game populations or benchmark scripts changed. Other worktrees used the same machine throughout. Even the unchanged base missed the complete gate on both attempts.

The initial post-change runs (`bench-after` and `bench-after-alone`) exposed two reproducible problems. The WebGPU translator produced a WGSL matrix negation in the x-ray shader. Negating the normal vector instead restored the same view-space lighting on both backends. WebGL also submitted the outline as a second shadow caster. The new callbacks suppress that redundant group while retaining the visible hull. The 1080p shadowed team test went from 422 calls and 664,471 triangles on the retry to 396 and 540,198 in the focused check. Double went from 717,859 to 576,126 triangles. That focused check (`shadow-and-webgpu.json`) had no shader errors and all five draw counts fit, though three timing rows missed.

### Isolated 150-foe cost

This small WebGL2 probe uses the game enemy batches, HIGH, a 40° FOV at roughly 51° pitch, a 15×10 array in view and a native 1920×1080 render target. It includes outlines, with no other scene content or post. The mixed set uses the swarmer, bopper, shooter, charger, exploder, shielder, splitter, leaper, burrower and bee. The extra depth case updates a 1024² directional shadow every frame. The base did not cast ordinary enemy shadows. The current in-game HIGH path draws the scene internally at 360p, and its optional 512² sun map refreshes at 30 Hz. Neither this test nor this branch measures the merged v3 shaders.

| 150 foes | Draws before → after | Triangles before → after | Single-render median / p95 ms in control run |
|---|---:|---:|---:|
| Mixed | 20 → 20 | 109,920 → 133,050 | 0.32 / 0.83 |
| Swarmers | 2 → 2 | 99,600 → 113,700 | 0.26 / 0.49 |
| Mixed + depth | 20 → 30 | 109,920 → 199,575 | 0.26 / 5.75 |

`control-gpu.json` interleaves clear-only, one, four and eight submissions per timer query after 48 warm-up frames, with 46 samples per case. The table uses the single-render mode only. Earlier single-render sweeps sampled every eighth frame for 38 readings using `EXT_disjoint_timer_query_webgl2`. GPU contention was severe. The unmodified mixed baseline had 82.96 ms p95 in `before-gpu.json`. After the fixes, mixed p95 reached 6.12 and 8.35 ms in `after-alone-gpu.json` and `after-final-gpu.json`, and 4.00 ms in the 360p variant `after-retro-gpu.json`. These are separate passes on a shared machine. The control run demonstrates sub-2 ms unshadowed rendering in a quiet window. The budget is not consistently verified under load.

A back-to-back run at native resolution using the same 38-sample protocol measured mixed GPU p95 of 4.43 → 4.60 ms, swarmers 3.09 → 3.51 ms and mixed with depth 2.90 → 4.21 ms. See `paired-before-gpu.json` and `paired-after-gpu.json`. This misses the 2 ms target on both builds.

### Full benchmark

Ran `npm run bench:real -- --check` with `--output shots/v3-characters/bench-<run>` so reports stayed out of shared performance docs. The baseline retry used `--skip-build` with the frozen original build. Each matrix covers 60 standard rows plus two lighting stress rows, with 2 seconds of warm-up and 5 seconds of measurement per scene, plus four startup checks. Packaged Electron was outside this benchmark. An `-alone` suffix means no competing tests or browser jobs in this worktree. Other lanes remained active on the host.

- Base `bench-before` and `bench-before-alone` failed 10 and 29 browser rows. On the first run 1080p HIGH heavy delivered 60.0 fps, 16.70 ms frame p95, and 4.46 ms GPU p95.
- Initial version `bench-after` and `bench-after-alone` failed 28 and 9 browser rows, including the shadow and WebGPU failures addressed above.
- Corrected `bench-final` failed six timing rows. 720p LOW Titan and MEDIUM team missed GPU time, both HIGH team scenes stalled, 720p throttled LOW team missed simulation time, and the 1080p shadowed night scene dropped frames. All draw checks passed. HIGH heavy at 1080p delivered 60.0 fps, 16.70 ms frame p95 and 4.30 ms GPU p95.
- The isolated retry `bench-final-alone` passed 61/62 scenes and all four startup checks. Only the 1080p LOW team simulation at 4× CPU throttle missed, 14.4 ms p95 against 12 ms. It had been 9.7 ms on `bench-final` and 22.3 and 25.1 ms on the two base runs. I left the simulation and budgets alone.

The following table compares the isolated retries `bench-before-alone` → `bench-final-alone`. Each has its Markdown report and full JSON in the capture directory. The HIGH rows use the unmodified game benchmark's five-second samples.

| Scene | FPS | Frame p95 ms | GPU p95 ms | CPU p95 ms | Calls p95 | Triangles p95 |
|---|---:|---:|---:|---:|---:|---:|
| 720p HIGH heavy | 46.8 → 60.0 | 16.80 → 16.70 | 4.98 → 2.08 | 6.30 → 4.10 | 213 → 178 | 284457 → 297079 |
| 1080p LOW heavy | 55.0 → 60.0 | 16.80 → 16.80 | 15.76 → 1.92 | 5.50 → 4.10 | 140 → 116 | 153663 → 172336 |
| 1080p HIGH heavy | 60.0 → 60.0 | 16.80 → 16.70 | 3.27 → 2.67 | 5.30 → 4.20 | 215 → 182 | 284095 → 324565 |
| 1080p HIGH double | 60.0 → 60.0 | 16.70 → 16.80 | 4.61 → 5.86 | 5.50 → 3.70 | 138 → 144 | 361775 → 418961 |
| 1080p HIGH boss | 60.0 → 60.0 | 16.70 → 16.80 | 2.55 → 1.52 | 3.40 → 2.40 | 133 → 141 | 168737 → 188627 |
| 1080p HIGH team | 54.0 → 60.0 | 16.80 → 16.80 | 3.50 → 3.63 | 7.10 → 4.70 | 321 → 323 | 318947 → 352415 |
| 1080p HIGH titan | 60.0 → 60.0 | 16.70 → 16.70 | 2.32 → 4.57 | 3.70 → 2.40 | 164 → 175 | 126601 → 161139 |
| 1080p HIGH night | 60.0 → 60.0 | 16.80 → 16.80 | 3.54 → 3.68 | 5.60 → 4.30 | 199 → 194 | 224327 → 271013 |
| 1080p SHADOWS double | 60.0 → 60.0 | 16.80 → 16.80 | 3.57 → 2.39 | 5.70 → 4.20 | 160 → 176 | 360707 → 575482 |
| 1080p SHADOWS team | 60.0 → 60.0 | 16.80 → 16.80 | 4.81 → 6.37 | 7.30 → 4.80 | 340 → 377 | 340149 → 539700 |
| 1080p HIGH lights webgl | 60.0 → 60.0 | 16.80 → 16.70 | 1.62 → 3.16 | 5.90 → 3.40 | 162 → 132 | 346943 → 387385 |
| 1080p HIGH lights webgpu | 59.6 → 60.0 | 16.80 → 16.80 | 3.93 → 5.24 | 8.00 → 6.20 | 121 → 125 | 357033 → 394421 |

The unchanged `bench-confirmation` matrix passed 59/62 scenes and all four startup checks. HIGH heavy at 1080p delivered 60.0 fps, 16.70 ms frame p95 and 2.35 ms GPU p95. Three timing failures remained.

| Scene | Full run miss | Focused recheck in `timing-recheck.json` |
|---|---|---|
| 720p LOW double | 50.4 fps, 79.53 ms GPU p95 | Passed at 60 fps and 1.23 ms GPU p95 |
| 1080p SHADOWS boss | 51.8 fps, 59.49 ms GPU p95 | Missed at 58.4 fps and 28.00 ms GPU p95 |
| 1080p LOW team, 4× CPU throttle | 12.7 ms simulation p95, 12 ms limit | Missed at 23.0 ms simulation p95 |

None of the corrected matrices missed a draw budget or reported the earlier shader error. The full performance gate remains **failed**. The different runs illustrate variance on the shared Mac. They cannot establish how much of each timing miss comes from contention.

## Final checks and open work

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npx vite build` | Passed with a chunk-size warning |
| `TEST_JOBS=4 npm test` | Passed all 170 files without retries on the final revision. An earlier run needed the runner's isolated retry for heroes3. |
| `npm run smoke` | Passed twice, including the final revision |
| `npm run bench:real -- --check` | Failed as detailed above |
| `git diff --check` | Passed |

- The 8/10 scene target is unmet. The King is the clearest improvement. At gameplay zoom the remaining problems are most apparent at night, in tightly packed warnings and on bright snow. The separate always-on circle in `systems/readability2.ts` still intersects the chest and can touch the eyes. The screen-space warning overlays, camera, lighting and HUD fall outside this lane.
- The 51° sheet is a camera study. Check the merged framing and shadow cost in the actual v3 renderer. In particular, verify that the emissive hints preserve colour after tonemapping and that the real LOW and HIGH resolutions keep the eye glints readable. The enlarged silhouettes extend beyond the unchanged collision footprint.
- The paired GPU measurements exceed the 2 ms target. Recheck the full matrix and 150-foe batches on an idle reference Mac with the combined renderer. WebGL skips the redundant outline shadow. The separate WebGPU sun path belongs to the renderer and needs its own cost check.
- Co-op coverage includes the suite's network tests and the new guest roar/host countdown comparison. I did not run a dedicated live peer playthrough. No new localized strings were needed.

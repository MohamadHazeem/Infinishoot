# v3-vfx · light, motion and impact

Base `5faa3cc`. Uncommitted lane changes only. The showcase uses this worktree's camera, materials, HUD and character rigs. The game-wide 8/10 minimum remains unmet here.

## Implementation and decisions

- `src/game/bulletShapes.ts` and new `src/render/vfxField.ts` derive seven projectile treatments from the shape, colour and dimensions available on both peers. The base gem can carry a comet tail, a short pellet wake or twin rails. Evolved stars spin, flames taper, electric bolts zigzag and lances have extended cores. Colour follows the owner's look. Existing geometry, interpolation, collision radii and hit records remain in place. This is a visual classification. Two weapons with identical replicated data share a treatment.
- The only shared edit is **two added lines** in `src/game/systems/render.ts`, the import and a call to `renderField(this, a, held)` immediately after `updateLook`. The light picker has already begun and published its cluster then. Its DataTexture still references the typed array until GPU submission. Shot accents use interpolated coordinates and the actual shot colour, independent of the legacy light picker's indexing of packed mesh colours. Keep this call between cluster construction and upload when integrating the renderer.
- `src/game/enemyBulletView.ts` and `src/render/noiseGovernor.ts` keep the magenta family and accessibility overrides. Wider ink for the five warning glyphs, highlights, no vertex snapping and a separate alpha blend keep the bloom mask out of threat cores. Danger renders after the pulse. Friendly accents thin with crowd and proximity, and never consume warning capacity.
- New `src/render/vfxAtlas.ts` generates a shared strip of 27 padded 64 px cells (432 KiB RGBA8). Fourteen frames of advected noise form expanding gas lobes, a cooling contour and a hollow late frame. New `src/render/vfxImpacts.ts` rebuilds live instances in a pair of ink and light pools. Only fast bursts containing smoke and sparks or debris ignite. Big blasts keep a slot during crowding. The boss death uses the existing chain of seven blasts, final burst, crater, shake, flash and projected shockwave.
- `src/game/fx.ts`, `src/game/particles.ts` and `src/render/particlesShader.ts` integrate those layers with eight-point hit stars, thinner 48-segment friendly rings, smoke drift, shaped sparks, splats, existing debris physics and scorch decals. Both particle shader languages use the same expressions. The original ring hook in `look.ts` projects large rings into the screen-space distortion pass. A short separate 24-slot FIFO derives jet glints and light from the replicated missile smoke profile. Recheck the profile if that weapon changes its two colours, speed or count.
- `src/game/vfx.ts` applies crit glints, gear teeth, splats, shards and phase accents on both local playback and guest replay. No changes to tuple formats, damage, combat RNG, spawns or localizable strings. Existing enemy mesh hit flashes and damage labels stay with combat and UI. The lane adds hit stars, emphasises critical pops at the point of contact and uses the replicated reward flourish for a helix of glints and gems around the hero. No new network message or extra HUD.
- New `src/render/vfxPunch.ts` samples a copy of the current colour target only during large blasts, evolution or a phase transition. A four-tap radial blur and colour split centre on the action, with a warm flash sharing the HUD gate. The copy precedes warnings and hostile rounds. LOW, reduced flashing, reduced motion, a crowded field or disabled distortion suppress the pulse. Reduced flashing also removes added weather, jets and accent lights and dampens the fireball. A live setting change clears the pulse.
- Weather lives in the same field view. One billboard pool adds rain streaks, snow crystals, suspended cinders, pulsing fireflies, pollen, cyan and violet haze and wind ribbons. Phases derive from seed and scene time. Short fading wind cycles avoid gusts rotating an entire run's accumulated displacement. I raised the haze to remove a hard ground intersection and narrowed the bright embers after they started to look like projectile heads.
- New `tests/v3vfx.test.ts` exercises the atlas, burst classification, lifecycle, co-op encode/decode, switched accessibility settings, salvos, shot lighting and interpolation. This note is `notes/lanes/v3-vfx.md`. These are all files touched outside the ignored proof directory.

### Tuning

| Knob | Current intent |
| --- | --- |
| `fieldTuning` | 128 visible shot accents at full quality, 32 at full pressure, 20 on LOW. At most 96 extra shot lights with base radius 2.65 and intensity 0.82. Weather density multiplier 1. |
| `impactTuning` | Up to 48 accents before the governor, 0.43 s regular and 0.74 s finisher life, radius capped at 3.6. |
| `punchTuning` | 0.19 s pulse, 0.72 s retrigger gap, 0.031 radial stretch and at most 0.075 additional flash. At 0.72 pressure the full-screen draw drops out along with secondary fire lobes. |
| `noiseTuning` | Original credits, crowd thresholds, opacity near the hero, shot pressure and flash cap remain in effect. New sprite buffers upload only their active prefix. |

## Visual evidence

All paths are under `shots/v3-vfx/` in this worktree. The 32 primary files use `compare-<scene>-<quality>-<height>.png` with the scene names below and every combination of `high` or `low` and `1080` or `720`. Left is base, right is changed. The full sheets are `overview-{high,low}-{1080,720}.png`. I reviewed each pair including native-size crops of the action. HIGH and LOW are 1920×1080 or 1280×720 browser captures. This base renderer internally scales the world from 360p or 216p.

Headless Playwright, Chromium Metal, Vite loopback, seed 42 and god mode. The showcase links used the CI stepping hook at 60 updates per second, generally 180 ticks. The primary title pair uses the normal startup path, Skip Story and 191 ticks of the title demo with the game's own title seed. The earlier `?test&screen=title` pairs over the seeded field are preserved as `compare-title-overlay-*.png`. The original 195-tick weapons samples taken before editing are retained in `before-secondary-volley-*.png` with corresponding `after-` and `compare-` pairs. Unpinned runs showed differences in active enemies even with the same stage seed. For the primary weapons comparison I replayed tick 150 with a fixed date and initial random sequence in the browser harness, loading base sources from HEAD in memory and changed sources normally. The original and changed gameplay hashes agree at both resolutions (HIGH 2984930690 and LOW 2221652374). No harness overrides ship.

### Absolute rubric

Each entry gives before → after on a 0–10 scale. The final column is the lowest criterion. Scores represent the full showcase frame, primarily HIGH at 1080p, checked against the other three variants. LOW has fewer accents, a simpler fireball and no screen copy.

| Scene | Depth | Light | Materials | Colour | Characters | Effects | HUD | Sells | Minimum |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| meadow-crowd | 2→2 | 3→3 | 2→2 | 4→4 | 2→2 | 3→4 | 4→4 | 2→2 | **2→2** |
| boss-king | 2→2 | 4→4 | 3→3 | 5→5 | 4→4 | 5→5 | 4→4 | 3→3 | **2→2** |
| night-neon | 3→3 | 4→5 | 3→3 | 5→6 | 3→3 | 4→6 | 4→4 | 3→4 | **3→3** |
| magma | 2→2 | 3→4 | 2→2 | 3→4 | 2→2 | 3→5 | 4→4 | 2→3 | **2→2** |
| peaks-snow | 3→3 | 4→4 | 3→3 | 5→6 | 2→2 | 3→6 | 4→4 | 3→4 | **2→2** |
| sky-fortress | 2→2 | 3→3 | 3→3 | 4→4 | 2→2 | 3→5 | 4→4 | 2→3 | **2→2** |
| weapons-fx | 3→3 | 4→5 | 2→2 | 4→5 | 4→4 | 5→7 | 4→4 | 3→5 | **2→2** |
| title | 3→3 | 3→3 | 2→2 | 4→4 | 3→3 | 4→5 | 5→5 | 3→3 | **2→2** |

The hero disappears into the stationary swarm, the boss is cut off on the left, and the overhead grid and repeated props dominate even after the new weather. The weapons shot reads better in flight, with a distinct tail, bright hot rim and darker smoke. The ground and HUD still limit the result. The title demo shows the new impacts through a heavy dither overlay. The quiet boss snapshot shows little change. Merged camera, geometry, rendering, character and UI work needs a fresh review.

### Additional HIGH 1080 comparisons

- `compare-shots-high-1080.png` and `compare-stress-high-1080.png` show a constructed fan of seven friendly and three hostile shots, then the live rain/circle benchmark with 500 bullets and over 200 active enemies. Pink cores remain identifiable over overlapping lightning. The lantern and multiple simultaneous arcs can still wash out nearby surfaces.
- `compare-blast-high-1080.png`, `compare-reward-high-1080.png` and `compare-phase-high-1080.png` show a staged impact, a staged evolution and the phase test link. `compare-timed-families-191-high-1080.png` exercises robot, goo, shards, a crit and a chest together via the existing bus.
- `compare-timed-finale-{184,189,194,201,207,214,226,240}-high-1080.png` samples the final boss explosion using the game's final boss-boom step at a fixed position. `compare-timed-calm-191-high-1080.png` exercises reduced flashing. `compare-timed-volley-*-high-1080.png` follows the real weapons link from tick 150 through 300. All 21 sampled gameplay hashes in `head-capture.log` and `now-capture.log` agree. Particle counts can differ. The tests cover replay of the visual events, not an end-to-end remote client screenshot comparison.

## Checks and before/after performance

| Check | Result on final code |
| --- | --- |
| `npm run typecheck` | Pass |
| `npx vite build` | Pass, with the existing large chunk warning |
| `TEST_JOBS=4 npm test` | Pass, 170 files on the first attempt of the final run, including 26 VFX assertions. Earlier in development the runner retried coopstress and meta successfully. |
| `npm run smoke` | Pass, including game over and no runtime errors |
| `npm run bench:real -- --check` | **Fail**, 59 of 62 scenes passed on the last matrix. Used the output option only to keep reports in this lane's shots directory. |
| `git diff --check` and Prettier on the new TypeScript files | Pass |

Chromium, ANGLE Metal on Apple M5 Pro. The standard 1920×1080 HIGH scenarios held 60.0 fps with zero missed slots on base and all three final-code matrices. Figures below compare `bench-before.md` with the last full matrix `bench-quiet.md`. Frame and GPU p95 are in ms. GPU covers the full frame. Hardware contention and live entity counts varied, so lower values cannot be attributed to the effects changes alone.

| 1080p HIGH | FPS | Frame p95 | GPU p95 |
| --- | --- | --- | --- |
| Heavy | 60→60 | 16.8→16.7 | 3.76→3.80 |
| Double | 60→60 | 16.8→16.7 | 3.55→2.08 |
| Boss | 60→60 | 16.7→16.8 | 3.98→3.30 |
| Team | 60→60 | 16.8→16.8 | 4.53→2.42 |
| Titan | 60→60 | 16.7→16.7 | 4.11→1.55 |
| Night | 60→60 | 16.8→16.7 | 4.48→1.81 |
| Lights, WebGL2 | 60→60 | 16.7→16.7 | 4.63→3.23 |
| Lights, WebGPU | 49.4→60 | 16.8→16.7 | 9.63→7.54 |

Reports under `shots/v3-vfx/bench-*.{md,json}` retain the actual rows including the test links and timings.

- Unmodified `before` missed 11 rows. Development `after` overlapped other work and missed 31. Its isolated `retry` missed four. Following the peak pressure change I measured again with no other work running from this lane.
- Final code `final` missed four rows (720p LOW 4× team, 1080p LOW 4× double and team, 1080p WebGL2 lights). The isolated `confirm` retry missed two (720p LOW 4× team simulation 12.1 ms and 1080p WebGPU lights GPU 18.15 ms). Both lights scenes ran at 60 fps on that retry.
- The last unchanged run `quiet` passed every 1080p row. 720p HIGH Titan and Night missed with 52.8 and 45.4 fps, GPU p95 of 65.17 and 73.68 ms. Both passed the two preceding matrices. 720p LOW 4× team missed simulation p95 at 12.7 ms against 12 ms, down from 21.4 ms on base. The latter is a recurring simulation bottleneck. Gameplay and benchmark thresholds were left untouched. The matrix remains a failure, with no rows excluded or combined across runs.

## Isolated GPU check

A separate diagnostic drew the existing combat and effects objects alone into a depth-equipped render target on Chromium Metal. It used a single frozen rain/circle stress frame, 14 warm-up draws, then 90 non-disjoint WebGL2 timer queries per case. It includes both projectile teams, active trails, weather motes, particles, debris, scars, flashes and impact layers. It excludes world rendering, the shared lighting and post passes, DOM and simulation. See the actual object list in `gpu-final.log`. These are diagnostic draw timings. They cannot establish the marginal frame cost of lights and compositing or bound worst-case scheduling on a shared GPU.

The first test under heavy load (`gpu-check-capture.log`, 213 enemies and 500 bullets) measured 0.98 / 1.21 ms p95 at the default HIGH target without / with the pulse, and 3.50 / 4.23 ms at a forced full-size target. After smoke (`gpu-quiet-capture.log`, 211 enemies and 500 bullets), these were 0.91 / 2.55 and 1.03 / 1.69 ms. I removed the full-screen copy above the same pressure threshold as the expensive secondary lobes. Reducing the blur strength alone still sampled the whole screen.

Final run (`gpu-final.log`) used 223 enemies, 500 bullets and 54 live particles. The finisher retained local flame and sparks. All four samples used 20 draws with no pulse. Host load also fell substantially between measurements. These results pass 1.5 ms at p95 under peak scene density, with individual outliers over that value. A strict 1.5 ms maximum is **unproven**.

| Target | Finisher | Median ms | p95 ms | Max ms |
| --- | --- | --- | --- | --- |
| Forced 1920×1080 | Off | 0.296 | 0.445 | 4.503 |
| Forced 1920×1080 | On | 0.274 | 0.458 | 6.259 |
| Current 640×360 HIGH | Off | 0.178 | 0.277 | 1.583 |
| Current 640×360 HIGH | On | 0.170 | 0.807 | 2.077 |

## Integration risks

- Confirm the light atlas still uploads after the effects offers. Bright hits can clip around the hero's night lantern. The previous picker also supplies fill light. Recheck radiance once HDR, bloom and tonemapping merge.
- Recheck the colour copy, orientation and cost if render targets change to MSAA, MRT, half float or a different WebGPU adapter. Current WebGPU smoke captures of blast, shots and the active reward pulse are `gpu-*-high-1080.png`. The shader for plain hostile rounds expects the existing retro vertex normal. The glyph shader uses the existing UV varying.
- The feedback reuses the established hit flash, damage-label pooling, death records, debris, scar and ring hooks. The camera, model flashes, HUD layout, underlying lantern, enemy crowd placement and arena materials have their own owners. Review them together after integration. No packaged Electron measurement was taken.


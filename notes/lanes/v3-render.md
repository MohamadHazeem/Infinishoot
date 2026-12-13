# v3-render | lighting, lens and display

Worktree base `5faa3cc`. The changes are uncommitted. Typecheck, build, unit and smoke tests pass. The real GPU gate and the 8/10 visual target remain open. Gameplay, simulation clocks, network snapshots, colliders, spawning and the game RNG are unchanged.

## Decisions and controls

- **MODERN** is the default. HIGH shades one pixel per CSS pixel at 100% resolution. MEDIUM uses 82% and LOW uses 60% per axis. AUTO starts at HIGH on desktop and can descend via LOW+ (70%) to POTATO (216 lines). The existing resolution slider multiplies these values. LOW uses the two-light budget and existing contact decals, skipping screen-space AO, focus blur, map shadows, bloom and hull draws.
- **RETRO** keeps the PS1 display path over the new shading. HIGH / MEDIUM / LOW start at 360 / 270 / 216 lines, with nearest upscale, vertex snap, affine UVs and five-bit ordered dithering at the default strength. The advanced retro strength slider remains available. Its effect is confined to RETRO. A saved explicit shadow preference wins over the new HIGH default.
- **Frame graph.** WebGL2 and WebGPU share the factory and post shaders. Linear half-float scene and light targets fall back to byte targets on WebGL devices lacking float colour attachments. The opaque scene alpha carries emissive coverage. On WebGL2 the half-size bloom extraction shares its alpha channel and two separable blurs with an eight-neighbour opposed-depth SSAO estimate. On WebGPU the composite gathers thirteen emissive samples in three rings with the same threshold and eight depth taps, saving three intermediate draws. WebGPU halos can look tighter, and the occlusion is less diffuse. See `postSettings` for exposure (1.32), AO strength (0.64) and tilt shift. A single composite resolves directional FXAA, depth-dependent edge defocus, bloom, ACES fitted display mapping, sRGB transfer and biome curves. The advanced VIDEO tilt shift toggle applies on HIGH MODERN and respects reduced screen effects.
- **Materials.** `createRetroMaterial` keeps its signature. sRGB vertex, instance and texture paint is decoded before lighting. The shader blends soft bands with continuous diffuse light, two-colour hemisphere fill, roughness-dependent specular, metallic tint, grazing rim and emitted radiance. `syncV3Hints` reads all CONTRACT hints at draw time, caches the decoded emission colour and accepts animated intensity. Default AO and wind weights are 1 and 0. World-position gusts move vertices in the colour pass. Keep wind-deformed grass out of the rigid caster pass to avoid still silhouettes. Unhinted legacy flat painted floors reduce neutral checker modulation and use continuous colour variation. Orange painted fissures get a glow mask in Magma. Setting `userData.v3` opts out of those legacy treatments.
- **Light.** HIGH uses the player-following 34 m orthographic sun map, snapped in light space, with nine weighted depth comparisons. `shadowTuning` sets extent, 512 map size, bias, strength and refresh rate. The existing world collector still limits prop batches to 18. Instanced enemies cast on HIGH and skip their outline hull in the depth pass. Hero plates share draws with a posed shadow proxy where eligible. The existing 32×32 cluster takes up to 1,280 candidates on MEDIUM and HIGH and evaluates the strongest four per cell. `lights.ts` sets day/night response and a 1.65 summed-light cap. A single mist sheet scatters up to six selected lights. Legacy full-screen haze is disabled through the exported sky tuning so the new distance haze and sky do not wash out the actors.
- **Camera.** 49° pitch, 30° vertical FOV, 27.5 m distance and separate aim and follow smoothing. Wheel zoom, team framing, dynamic zoom, kill camera and cinematic controls remain active. The upper ray still looks 34° below horizontal. A physical horizon would require a much wider lens or losing play space. `v3Horizon.ts` projects a procedural parallax sky, ridges, water, alpine caps and Neon skyline onto the far end of the view. It depth-tests against foreground geometry, leaves depth untouched for transparent warnings and steps aside for non-follow views. The sea and hills are optical scenery. The aim plane remains flat.
- **Area measurement.** At default zoom and 16:9, the unit test casts rays through the corners onto y=0 and integrates the trapezoid. The old 58° / 34° / 25 m camera saw 527.68 m². The new frustum covers 571.98 m² (+8.4%). Excluding the upper 8% sky strip leaves 487.50 m² (−7.6%). The mist transition extends past the strip. The measurement describes geometry at default framing and does not model contrast under weather or temporary camera motion.

## Integration

Shared edits are limited to `src/game/game.ts` (import and register the two VIDEO rows before constructing Screens), `src/game/settings.ts` (persist and apply look, focus, resolution and HIGH shadow defaults) and six keys each in `src/i18n/{en,ar,de,es,fr,pt-BR,tr}.ts`. The catalogs share a typed key set. The UI source is untouched. `v3Video.ts` extends the exported descriptor array once via a narrow mutable cast. If the UI lane replaces that table, move these descriptors into its new registration point.

Other files are `src/game/cameraRig.ts`, `tests/v3render.test.ts`, this note and the following files under `src/render/`.

- `renderer.ts`, `rendererGPU.ts`, `rendererNodes.ts`, `postfx.ts`, `graphicsPost.ts`, `quality.ts`, `retroSettings.ts`
- `retroMaterial.ts`, `lights.ts`, `shadows.ts`, `outlines.ts`, `stylisedLight.ts`, `volumeFog.ts`, `biomeLook.ts`
- New `v3Video.ts` and `v3Horizon.ts`

## Visual evidence

The PNGs are local, under `shots/v3-render/`. Left is the unmodified build, right is this lane in isolation. Each pair is a direct horizontal join at source resolution with no retouching. The gameplay captures use the NORTH-STAR links, seed 42, god mode and the indicated quality. A 30 Hz capture clock presses A at frame 3, switches to S at frame 44 and D at frame 80, and captures at 3.4 s to keep the player out of the middle of the pack. Weapons stays still until 3.7 s. Title uses `?screen=title`, skips the story and captures at 6 s. Attract mode chooses its own seed. Enemy poses, projectile phases and score can differ across runs. These pairs compare presentation, not deterministic replay equality. The stock halves used for the pairs are `active-*.png`. Earlier static trials under `before-*.png` sometimes reached a level-up or consent screen.


Each link opens a full-size pair. The numbers show the weakest criterion before → after on a ten-point scale. I inspected all 32 at source resolution.

| Scene | 1080 HIGH | 720 HIGH | 1080 LOW | 720 LOW |
|---|---|---|---|---|
| meadow-crowd | [3→5](../../shots/v3-render/compare-meadow-crowd-1080-high.png) | [3→5](../../shots/v3-render/compare-meadow-crowd-720-high.png) | [2→4](../../shots/v3-render/compare-meadow-crowd-1080-low.png) | [2→4](../../shots/v3-render/compare-meadow-crowd-720-low.png) |
| boss-king | [3→4](../../shots/v3-render/compare-boss-king-1080-high.png) | [3→3](../../shots/v3-render/compare-boss-king-720-high.png) | [2→4](../../shots/v3-render/compare-boss-king-1080-low.png) | [2→3](../../shots/v3-render/compare-boss-king-720-low.png) |
| night-neon | [3→4](../../shots/v3-render/compare-night-neon-1080-high.png) | [3→4](../../shots/v3-render/compare-night-neon-720-high.png) | [2→4](../../shots/v3-render/compare-night-neon-1080-low.png) | [2→4](../../shots/v3-render/compare-night-neon-720-low.png) |
| magma | [2→5](../../shots/v3-render/compare-magma-1080-high.png) | [2→5](../../shots/v3-render/compare-magma-720-high.png) | [2→4](../../shots/v3-render/compare-magma-1080-low.png) | [2→4](../../shots/v3-render/compare-magma-720-low.png) |
| peaks-snow | [3→5](../../shots/v3-render/compare-peaks-snow-1080-high.png) | [3→5](../../shots/v3-render/compare-peaks-snow-720-high.png) | [2→4](../../shots/v3-render/compare-peaks-snow-1080-low.png) | [2→4](../../shots/v3-render/compare-peaks-snow-720-low.png) |
| sky-fortress | [2→4](../../shots/v3-render/compare-sky-fortress-1080-high.png) | [2→4](../../shots/v3-render/compare-sky-fortress-720-high.png) | [2→4](../../shots/v3-render/compare-sky-fortress-1080-low.png) | [2→4](../../shots/v3-render/compare-sky-fortress-720-low.png) |
| weapons-fx | [3→5](../../shots/v3-render/compare-weapons-fx-1080-high.png) | [3→5](../../shots/v3-render/compare-weapons-fx-720-high.png) | [2→4](../../shots/v3-render/compare-weapons-fx-1080-low.png) | [2→4](../../shots/v3-render/compare-weapons-fx-720-low.png) |
| title | [3→4](../../shots/v3-render/compare-title-1080-high.png) | [3→4](../../shots/v3-render/compare-title-720-high.png) | [2→3](../../shots/v3-render/compare-title-1080-low.png) | [2→3](../../shots/v3-render/compare-title-720-low.png) |

Detailed scores at 1920×1080 HIGH follow the NORTH-STAR order. Read each row as composition and depth, light and shadow, material richness, colour harmony, characters, effects, HUD clarity and sales appeal.

| Scene | Before | After | What sets the score |
|---|---|---|---|
| meadow-crowd | 3 3 3 4 4 4 5 3 | 6 7 5 7 6 5 5 5 | The hero and the flying pack separate in shadow. The hard path corners and repeated bat pose dominate. |
| boss-king | 4 3 3 4 4 4 4 3 | 6 7 5 7 6 5 4 5 | The crown has volume and the attack arc reads. At 720p the objective and tutorial panels obscure the fight. |
| night-neon | 3 3 3 4 3 4 4 3 | 6 7 5 7 5 6 4 5 | The skyline, street lamps and helipad stand apart. Exclamation marks crowd the player and the left panels stack up. |
| magma | 3 2 3 3 3 4 5 3 | 6 7 6 7 6 6 5 6 | Embers and the red targeting beam stand out against darker rock. The fissures still repeat in squares. |
| peaks-snow | 3 3 3 4 3 4 5 3 | 6 6 5 6 5 5 5 5 | The midground has more range. Pale wings and translucent danger rings still lose contrast on bright ice, especially on LOW. |
| sky-fortress | 3 2 3 3 3 4 5 2 | 6 7 4 6 6 5 5 5 | The deck has sun and shade, but tiled planks, brick paving and the reused bunker still dominate. |
| weapons-fx | 3 3 3 4 4 5 5 3 | 6 7 5 6 6 5 5 5 | The helmet and missile arcs read clearly. The trails break into dots, and the transparent legacy smoke and gems look flat. |
| title | 3 3 3 4 4 4 5 3 | 5 5 4 5 4 4 5 4 | The far view adds a setting. A strong checker overlay over the attract fight mutes colour and detail. |

**The 8/10 bar is unmet in this worktree.** The review passes led to more definition in the sky, softer aerial perspective, reduced checker contrast, a brighter player ring, more distinct glowing fissures, less glare on enemies in lantern pools and softer searchlight edges. The small HUD text, tutorial placement, world geometry, cast and original effects still cap the combined scores. I left those assets and interfaces to their owners. Score the merged build again, particularly with a 150-unit crowd.

## Performance

I ran `npm run bench:real -- --check` on the shared M5 Pro with headless Chromium and Metal. Each report below has a matching JSON file under `shots/v3-render/`. Only the output stem changed, plus `--skip-build` when repeating the stock build on its original dist. The first stock 720p measurements overlapped some captures. The stock repeat and all subsequent gates ran without another browser, tests or build competing in this worktree. Other lanes share the host. I kept all results, including outliers.

The 1080p HIGH buffer went from 640×360 to 1920×1080. The first Modern WebGPU stress measurements exceeded the 12 ms GPU gate on both runs. I measured the individual pass timestamps and moved the glow and AO work into the WebGPU composite. In separate diagnostic samples, five passes measured 30.87 ms total GPU p95, and two with the combined filter measured 9.63 ms. These are whole-frame probes and include scheduling variability. [WebGPU stress frame](../../shots/v3-render/fused-gpu.png) shows the result. WebGL2 still uses the half-size Gaussian path.

| Run | Failed rows | GPU over 12 ms | Draw budget misses | 4× LOW simulation over 12 ms | Console errors | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| [Base](../../shots/v3-render/bench-before.md) | 13 / 62 | 0 | 0 | 8 / 12 | 0 | FAIL |
| [Base repeat](../../shots/v3-render/bench-base-isolated.md) | 30 / 62 | 18 | 0 | 9 / 12 | 0 | FAIL |
| [Modern](../../shots/v3-render/bench-after.md) | 6 / 62 | 2 | 0 | 3 / 12 | 0 | FAIL |
| [Modern repeat](../../shots/v3-render/bench-retry.md) | 8 / 62 | 7 | 0 | 1 / 12 | 0 | FAIL |
| [Final](../../shots/v3-render/bench-final.md) | 6 / 62 | 5 | 0 | 1 / 12 | 0 | FAIL |
| [Final repeat](../../shots/v3-render/bench-final-repeat.md) | 2 / 62 | 0 | 0 | 2 / 12 | 0 | FAIL |
| [Follow-up](../../shots/v3-render/bench-quiet.md) | 5 / 62 | 2 | 0 | 3 / 12 | 0 | FAIL |

1920×1080 entries give **FPS / frame p95 ms / GPU p95 ms**. The script explicitly disables the sun map for HIGH. The shadows rows reflect a fresh HIGH profile. The last two rows stress 1,024 friendly shots on top of the enemy wave.

| Scene | Base | Base repeat | Modern | Modern repeat | Final | Final repeat | Follow-up |
| --- | --- | --- | --- | --- | --- | --- | --- |
| high · heavy | 60.0 / 16.8 / 3.31 | 53.4 / 16.7 / 5.54 | 60.0 / 16.8 / 4.49 | 58.2 / 16.8 / 27.73 | 60.0 / 16.7 / 5.65 | 60.0 / 16.7 / 7.10 | 60.0 / 16.7 / 6.69 |
| high · double | 60.0 / 16.8 / 3.89 | 60.0 / 16.8 / 3.56 | 60.0 / 16.7 / 4.92 | 60.0 / 16.7 / 6.23 | 60.0 / 16.7 / 5.15 | 60.0 / 16.8 / 6.87 | 60.0 / 16.7 / 8.35 |
| high · boss | 60.0 / 16.7 / 3.85 | 60.0 / 16.7 / 3.03 | 60.0 / 16.7 / 4.31 | 60.0 / 16.7 / 3.93 | 49.9 / 50.0 / 61.77 | 60.0 / 16.8 / 5.19 | 60.0 / 16.8 / 8.75 |
| high · team | 60.0 / 16.7 / 2.96 | 60.0 / 16.7 / 2.75 | 60.0 / 16.8 / 4.86 | 59.4 / 16.8 / 30.24 | 60.0 / 16.7 / 9.22 | 60.0 / 16.8 / 7.66 | 60.0 / 16.7 / 6.23 |
| high · titan | 60.0 / 16.8 / 3.03 | 60.0 / 16.7 / 4.69 | 60.0 / 16.8 / 3.95 | 60.0 / 16.8 / 4.38 | 60.0 / 16.8 / 5.62 | 60.0 / 16.7 / 3.59 | 60.0 / 16.8 / 3.33 |
| high · night | 60.0 / 16.8 / 4.42 | 59.8 / 16.8 / 4.66 | 60.0 / 16.7 / 6.33 | 58.4 / 16.8 / 24.52 | 60.0 / 16.8 / 6.25 | 60.0 / 16.8 / 7.94 | 60.0 / 16.7 / 5.96 |
| shadows · heavy | 60.0 / 16.8 / 3.69 | 60.0 / 16.7 / 4.13 | 60.0 / 16.8 / 7.03 | 60.0 / 16.7 / 4.21 | 60.0 / 16.7 / 17.30 | 60.0 / 16.7 / 5.82 | 60.0 / 16.8 / 7.51 |
| shadows · double | 60.0 / 16.8 / 4.58 | 60.0 / 16.8 / 4.50 | 60.0 / 16.8 / 5.83 | 59.8 / 16.8 / 14.78 | 60.0 / 16.7 / 5.43 | 60.0 / 16.7 / 8.13 | 60.0 / 16.7 / 6.63 |
| shadows · boss | 60.0 / 16.7 / 1.11 | 60.0 / 16.8 / 3.55 | 60.0 / 16.8 / 7.51 | 60.0 / 16.7 / 5.38 | 60.0 / 16.7 / 4.70 | 60.0 / 16.7 / 7.19 | 60.0 / 16.8 / 6.12 |
| shadows · team | 60.0 / 16.8 / 3.71 | 60.0 / 16.8 / 4.71 | 60.0 / 16.8 / 6.27 | 60.0 / 16.7 / 6.24 | 60.0 / 16.7 / 6.91 | 60.0 / 16.8 / 8.27 | 60.0 / 16.7 / 7.68 |
| shadows · titan | 60.0 / 16.8 / 2.05 | 60.0 / 16.7 / 4.19 | 60.0 / 16.7 / 5.86 | 60.0 / 16.8 / 7.07 | 60.0 / 16.8 / 4.12 | 60.0 / 16.8 / 3.61 | 60.0 / 16.8 / 3.80 |
| shadows · night | 60.0 / 16.8 / 4.87 | 60.0 / 16.7 / 4.98 | 60.0 / 16.7 / 6.26 | 44.4 / 66.7 / 123.41 | 60.0 / 16.7 / 6.62 | 60.0 / 16.7 / 6.79 | 60.0 / 16.7 / 6.02 |
| webgl · lights | 60.0 / 16.8 / 3.74 | 60.0 / 16.7 / 4.50 | 60.0 / 16.8 / 3.69 | 60.0 / 16.8 / 6.55 | 60.0 / 16.7 / 6.52 | 60.0 / 16.8 / 7.12 | 60.0 / 16.8 / 5.40 |
| webgpu · lights | 50.2 / 16.8 / 5.24 | 58.8 / 16.8 / 3.93 | 59.0 / 16.8 / 20.71 | 59.2 / 16.8 / 22.68 | 59.6 / 16.8 / 9.83 | 60.0 / 16.8 / 9.31 | 56.6 / 16.8 / 9.57 |

The first final run missed six rows. Five showed large tail spikes, such as the HIGH boss at 1.07 ms median and 61.77 ms p95 GPU. The other missed 4× LOW team simulation. On the isolated repeat, all 60 non-team-throttled cases passed. Both 4× LOW four-player cases missed only the 12 ms simulation p95 budget. All frame delivery, GPU, draw, submission, memory, population and load checks passed on that repeat. The stricter NORTH-STAR goal of 8 ms GPU at 1080p was met on heavy with the sun (5.82 ms) and without it (7.10 ms). Double and team with shadows were just over at 8.13 and 8.27 ms.

| 4× LOW team | Base simulation | Base repeat simulation | Final simulation | Final repeat simulation | Final repeat render / submit / GPU | Final repeat FPS |
|---|---|---|---|---|---|---|
| 720p | 24.3 | 43.3 | 16.6 | 13.3 | 6.0 / 6.6 / 1.65 | 46.4 |
| 1080p | 27.2 | 21.9 | 10.4 | 14.1 | 6.0 / 6.2 / 3.47 | 45.0 |

Times are p95 ms. The profiler accumulates fixed game updates before drawing. The two largest mean simulation phases on the repeat are enemies and weapons plus specials. Neither belongs to this lane. I did not modify simulation, loads, time steps, profiling or budgets. The earlier run-to-run spread on identical code also warrants caution in interpreting small differences.

**The gate remains red.** After smoke and the tests exited, the unchanged final build passed 57/62 on one more run. All twelve regular 1080p HIGH and shadow cases held 60 fps and 16.7–16.8 ms frame p95. GPU p95 for HIGH heavy went from 3.31 to 6.69 ms, or 3.69 to 7.51 ms with sun shadows. The highest call and triangle p95 across the follow-up were 328 and 560,054, within 420 and 650,000. The follow-up misses were as follows.

- 720p MEDIUM night had 71.76 ms GPU p95 despite a 0.80 ms median. 720p LOW night with 4× CPU throttling had GPU and simulation p95 of 38.25 and 19.9 ms. Both missed frame delivery.
- The 4× LOW team scenes had simulation p95 of 15.0 and 12.3 ms at 720p and 1080p respectively.
- WebGPU lights had 1,022 local lights at the median and GPU p95 of 9.57 ms. It missed 17 refresh slots and averaged 56.6 fps. This case passed on the two preceding runs with the same code. The desktop default stays WebGL2. All three final runs stayed under 12 ms for this WebGPU measurement.

A shared-machine run cannot establish the cause of each stall. With the simulation misses recurring even on stock, the remaining work includes profiling four-player update cost on a quiet machine and repeating the frame delivery check after the lanes come together.

## Verification and integration risks

- `npm run typecheck` passed. `npx vite build` passed with Vite's large chunk warning (>1,000 kB).
- `TEST_JOBS=4 npm test` passed all 170 files twice. The final run retried heroes3 in isolation. The first run retried menus and worldGame, where the title demo had observed an in-memory tip difference. I moved VIDEO registration ahead of screen creation and verified `TEST_JOBS=4 npm test -- menus v3render` separately. The showcase pairs include the final lantern and translucent decal tuning. The later WebGPU change shares the same extraction math and leaves the WebGL2 filter in place.
- `npm run smoke` passed twice across all bot runs, including local co-op, with no runtime errors. The added `tests/v3render.test.ts` covers the camera footprint, smoothing, wheel, team and kill framing, horizon visibility, shadow stability and caster groups, filtering, material hints, preset changes, saved defaults, Arabic labels and WebGPU pass counts.
- `npm run shot -- "?test&stage=2&weapons=drones:5" shots/v3-render/x.png --wait 6 --size 1920x1080` passed. [Drones](../../shots/v3-render/x.png) and all showcase pairs were viewed. The showcase pairs are WebGL2. Also checked the WebGPU light stress view for shader errors. In Playwright, tested [English VIDEO](../../shots/v3-render/en-video.png), [Arabic on a small display](../../shots/v3-render/ar-video-small.png) and [Arabic RETRO gameplay](../../shots/v3-render/ar-retro-game.png). Toggling LOOK at 1280×720 HIGH changed the drawing buffer to 640×360 and back, and RETRO survived a reload.
- Per-lane integration needs a fresh look with the incoming meshes, terrain and VFX. Material hints opt a plate out of the legacy plain rig batch to preserve the shader settings. Watch the four-hero draw count if every plate is tagged. The backdrop is projected onto the distant ground. Tall silhouettes and later transparent sprites can cross the apparent horizon. Keep an eye on that transition with raised terrain, and check wind and grass stability in motion on both backends. FXAA and mip filtering reduce aliasing but cannot guarantee perfectly stable subpixel blades. No live network duo, packaged Electron, or separate integrated GPU was measured here. The benchmark measures the whole frame and cannot isolate the 2.5 ms post allocation.

# InfiniShoot v3 round 5 · light and Rookie

Base `d174f1d`, v3-int. All changes are uncommitted. The deck and alpine light made the largest gains. The new helmet, brass fittings and tree shadows survive at 720p. I still see a narrow strip of sky behind the upper HUD, particularly on magma, and effects obscure much of the hero in a close fight. I would keep working on composition before using these shots on a store page. No scene cleared 8 on every criterion.

## Rookie portrait handoff · item 10

The classic skin in `src/data/skins.ts` now uses the following sRGB colours.

| Area | Colour |
|---|---|
| Armour | Tangerine `#ff712e` |
| Dark armour | `#ad4d1f` at 68% in the game's paint space |
| Bill, ear insets, trim | Cream `#fff1c9` |
| Suit | Aubergine `#332744` |
| Hair | Chestnut `#55283b` |
| Power core and ear lights | Mint `#41f5d2` |
| Iris | Violet `#813db4` |
| Skin | Peach `#ffd7b0` |

The front view in [weapons-fx](../../shots/v3r5-light/after/weapons-fx-1080.png) and three-quarter view in [magma](../../shots/v3r5-light/after/magma-1080.png) are the best guides for the FX lane. Use a pair of swept triangular receiver ears with cream insets, a round orange cap and an upturned cream bill over the eyes. Leave the centre clear of any crest jewel. The existing HUD portrait picks up palette colours automatically but still has the old silhouette here. Title art, portraits, HUD and rings are outside this lane.

I built the ears and pack into Rookie's shell before merging by joint and material. They use the same armour paint as the rest of the player. The classic swatch is shared with other heroes in that wardrobe. Their head kits stay intact. Co-op still passes a per-player armour colour through `applySkin`. Detail changes and switches into or out of Rookie refit the shell once, dispose replaced geometry, keep the original pivots and leave gear and wardrobe children in place. Compact Rookie measured 646 triangles with gear. Close Rookie measured 2,660 with gear and wardrobe, across 34 parts. The shared shell helper lives outside this lane, so I remove its centred accent pieces before merging by material and position. Check that selection if the base cap changes.

## Decisions and controls

1. **Camera and horizon.** `cameraTuning` goes from 49° pitch, 30° vertical field of view and 27.5 m distance to 45°, 25° and 32.54 m. Four degrees reaches the lower pitch bound. The centre width changes by −2.10%. The follow camera adds 5.04 m times zoom to the colour pass fog distances to account for the longer lens. `KeyLight.restore` restores both distances after drawing. The event fog bank keeps the same distance relative to the player. Aim, focus, yaw, team framing logic and dynamic zoom controls are unchanged.
   - A legacy Close Call test caught a boss shoulder going offscreen in the tight cinematic orbit. The camera can now pull back by up to 28% of the boss's view depth before panning by at most half the available half-width. This applies only in the existing boss Close Call path. Normal framing, zoom and projection are preserved.
   - At default zoom and 16:9, ray intersections with the ground give **578.86 m²** for the whole projection, **478.55 m²** below the 9.8% edge and **475.73 m²** below the 10.1% sky and neon edge. These are 109.70%, 90.69% and 90.15% of the 527.678 m² reference. LOW's 8% edge leaves 495.78 m² or 93.95%. There is little room to move the solid edge farther down.
   - `horizonTuning` widens the HIGH mist transition to 17.5%. The existing projected backdrop gets parallax ridges, snowy faces, volcanic vents and hanging islands with watchtowers. The silhouette rises through the grass, hugs basalt at the top and writes no depth over warnings. Tall props and actors can cross this band. The true horizon is above the lens.
2. **Directional lighting.** Fixed the missing first WebGL shadow frame by resolving the depth attachment at upload, after Three allocates it. Explicit WebGPU assignment and disposal clear that reference. At plaza setup, the existing HIGH caster traversal gets planted clusters and nearby kit meshes first. The 512² map and 18 prop batch cap remain. `lightTuning.sunShadow` is 0.88 to keep colour in the shade. Sky gets a warm lateral key and lighter cloud cover. Peaks gets an opposing low key, blue fill, brighter snow and view-dependent broken highlights on the path and ice. Stage three's night state, lanterns and weather continue normally. The warm backlight is specific to base Peaks.
3. **Ground and kits.** Sky uses staggered 3.7–8.3 m cedar planks, teal paint, brass straps, nail heads and the winged compass. Neon’s tan checker came from the Night Raid lamp and beam texture. The MODERN detail shader shades a soft pool from its centre ink. It recognises instanced 32 px transparent canvas cutouts at unlit 1 and alpha test 0.05. The non-instanced shadow, 4 px warnings, RETRO and LOW retain the original sample. This is a narrow format dependency because the event view is outside the lane. A future matching decal would also qualify.
   - Magma stretches and warps the fault network, interrupts the bright runs with clinker and keeps the centre cool. The cell structure can still be seen at the left edge. Iron and obsidian surround the existing field signs. An open vault gets a coffer with a hinged lid and two braziers. The original terrain prefix, sign colours and interaction state survive. The cover uses the existing sealed kit. LOW restores the live instance count. The chamber replacement depends on the existing named batch, plinth dimensions and glyph-first order.
4. **Shading and MINOR 2.** Hero skin and face carry explicit `heroSurface` roles. Registration creates missing hints and sets toon to zero, independent of maps or expression. `lightTuning.skinDay` supplies 0.42 daylight paint contribution through `uSkinDay`, rising to the 0.50 `uUnlit` floor at night. This avoids the generic night dimmer. Face ink stays separate. The king's floor is petrol, navy and old gold. Damage-enabled boss batches with `modelHealth` get a cyan edge, amber on Peaks, at `bossRim = 1.02` before flashes. Separate boss rigs without that attribute retain their existing shading.
5. **Weather.** The scratch marks were wind. Sky keeps the signals from the flags, with 9% of normal weather density, 0.35 m blue wisps and 0.24 m tinted drops during actual rain. The user's density setting remains a multiplier. No changes to weather scheduling or simulation.

## Capture trail

The exact files are in [before](../../shots/v3r5-light/before/) and [after](../../shots/v3r5-light/after/) as `<scene>-1080.png` and `<scene>-720.png` with `report-1080.json` and `report-720.json`. These are the lane worktree's own showcase captures, HIGH live combat and the default title. All 16 final images were inspected at native size. Every final report entry is OK with no browser errors. For the seven gameplay scenes, the recorded tick, firing, enemies, bullets and kills fields match before and after at both sizes.

The following intermediate folders under `shots/v3r5-light/` contain 720p images from the same helper.

| Folder | Assessment and next decision |
|---|---|
| 01-lens | Sky, peaks, magma and meadow. The lens gave more depth. The deck still looked grey. |
| 02-light | Sky, peaks and meadow. The snow brightened. Hero shadows appeared but nearby props were missing and the ice sparkled too hard. |
| 02-casters | Sky and peaks. Prioritising local scenery grounded the flags and pines. Softened the ice. |
| 03-material | Sky, neon and magma. The planks worked. Magma was busy and the neon checker remained. |
| 03-ink | Same three. A softer lit edge removed the tan checker. Toned down molten runs and reinforced the brass fittings. |
| 03-forge | Magma. Replaced the purple room and dressed the terrain glyphs. Kept the backdrop low enough to show approaching enemies. |
| 04-face | King and neon. Cooler carpet, clearer king silhouette and more form in the cheeks. |
| 05-weather | Sky. The long white strokes disappeared. |
| 06-scout | Sky, magma and weapons. The split ears and cream bill hold up from the side and front. |
| 06-ensemble | All eight. The basalt wall appeared suspended at the top of the frame. |
| 07-dawn | Magma, peaks, sky and meadow. Warmer lit snow and better contact at the wall. The lower backdrop revealed stray grass, so the final pass confines that change to magma. |

## Absolute scores

The first four criteria are composition and depth, light and shadow, material richness and colour harmony. The next four are character readability, effects, HUD and whether the image sells the game. I used the round-4 review for baseline scores after looking at the baseline captures. The last two columns show the minimum of the first four and the minimum of all eight. These are my estimates before integration with other lanes. The HUD and effects often set the overall ceiling.

| Scene | Size | Before, all eight | After, all eight | Lane minimum | Scene minimum |
|---|---|---|---|---|---|
| meadow-crowd | 1080 | 6 6 6.5 6.5 · 6 5 6 5.5 | 6.5 7 6.5 7 · 6.5 5 6 6 | 6 → 6.5 | 5 → 5 |
| meadow-crowd | 720 | 6 6 6.5 6.5 · 6 5 5.5 5.5 | 6.5 7 6.5 7 · 6 5 5.5 6 | 6 → 6.5 | 5 → 5 |
| boss-king | 1080 | 6.5 6.5 6.5 6 · 4.5 5 5.5 6 | 7 7 6.5 7 · 5.5 5 5.5 6.5 | 6 → 6.5 | 4.5 → 5 |
| boss-king | 720 | 6.5 6.5 6.5 6 · 4.5 5 5.5 6 | 6.5 7 6.5 7 · 5 5 5.5 6 | 6 → 6.5 | 4.5 → 5 |
| night-neon | 1080 | 5.5 5.5 5 6 · 6 4.5 5 5 | 6.5 6.5 6.5 7 · 6.5 4.5 5 6 | 5 → 6.5 | 4.5 → 4.5 |
| night-neon | 720 | 5.5 5.5 5 6 · 6 4.5 5 5 | 6 6.5 6.5 7 · 6 4.5 5 5.5 | 5 → 6 | 4.5 → 4.5 |
| magma | 1080 | 5 6.5 6 6 · 5.5 4.5 5 5 | 6 7 7 6.5 · 6 4.5 5 6 | 5 → 6 | 4.5 → 4.5 |
| magma | 720 | 5 6.5 6 6 · 5.5 4.5 5 5 | 5.5 7 6.5 6.5 · 5.5 4.5 5 5.5 | 5 → 5.5 | 4.5 → 4.5 |
| peaks-snow | 1080 | 5.5 5.5 6 6.5 · 6 4.5 5.5 5 | 6.5 7.5 7 7 · 6 4.5 5.5 6 | 5.5 → 6.5 | 4.5 → 4.5 |
| peaks-snow | 720 | 5.5 5.5 6 6.5 · 6 4.5 5.5 5 | 6 7 7 7 · 6 4.5 5.5 6 | 5.5 → 6 | 4.5 → 4.5 |
| sky-fortress | 1080 | 5.5 5 5 5.5 · 6 4.5 6 4.5 | 6.5 7.5 7.5 7.5 · 6.5 5 6 6.5 | 5 → 6.5 | 4.5 → 5 |
| sky-fortress | 720 | 5.5 5 5 5.5 · 6 4.5 6 4.5 | 6.5 7 7.5 7 · 6 5 6 6 | 5 → 6.5 | 4.5 → 5 |
| weapons-fx | 1080 | 6.5 6.5 6.5 6 · 6 6 5 6 | 6.5 7 6.5 6.5 · 7 6 5 6.5 | 6 → 6.5 | 5 → 5 |
| weapons-fx | 720 | 6.5 6.5 6.5 6 · 6 6 5 6 | 6.5 7 6.5 6.5 · 6.5 6 5 6 | 6 → 6.5 | 5 → 5 |
| title | 1080 | 6 6.5 5.5 6.5 · 6 5 6.5 5.5 | 6 6.5 5.5 6.5 · 6 5 6.5 5.5 | 5.5 → 5.5 | 5 → 5 |
| title | 720 | 6 6.5 5.5 6.5 · 6 5 6.5 5.5 | 6 6.5 5.5 6.5 · 6 5 6.5 5.5 | 5.5 → 5.5 | 5 → 5 |

The biggest remaining composition issue is how much of the skyline sits under panels or behind props, especially in magma and peaks. At 720 the distant islands are small. The compass can still draw attention away from the hero. In meadow and weapons the flowers, shards and numbers compete with the attack. Neon still has stacked alerts and a bright smoke puff. The king reads against his carpet, but the tree cuts into his silhouette and three overlapping warnings tint Rookie red. The x-ray overlay washes out the boots on several floors. The captured title still shows the existing gold key art. M1, M2, the other MINOR findings, the title and HUD integration stay with the FX lane.

## Files, cost and verification

- `src/data/` — biomes.ts (light values only), skins.ts (classic palette).
- `src/game/` — cameraRig.ts, ambience.ts (weather drawing and tint), heroModel.ts.
- `src/render/` — biomeLook.ts, renderer.ts, retroMaterial.ts, shadows.ts, sky.ts, stylisedLight.ts, terrainPaint.ts, terrainWater.ts, v3Horizon.ts.
- `src/world/` — bossDressing.ts, propsLandmarks.ts, propsPlaza.ts, propsView.ts.
- `tests/v3r5-light.test.ts` and this note. No shared-file changes, gameplay or collision edits, new strings, protocol changes, simulation RNG draws or changes to capture scripts.
- No new render targets, texture assets, point lights or per-frame collections. The detailed deck and basalt each add one fetch of the existing paint map. The sky shader covers a larger strip. The shadow map is available one frame earlier. Detailed magma adds up to four meshes in the stage group using existing palette materials. The kit follows the arena disposal path. The caster sort runs when constructing the plaza. Rookie uses merged parts. The new tests cover stable refits, paint and hint changes, boss rim eligibility, quality switches, fog, aim centre and ground area, first shadow binding, glyph counts, late-arriving layout, lid state and disposal.
- LOW keeps the simple floor, old band size, original vault batch, no new caster pass and no detailed disc shading. The skin uniform check and lens changes still apply. I did not measure GPU or frame p95. The shared-Mac instructions reserve the benchmark and live co-op checks for the lead. LOW, RETRO and WebGPU have no visual verification here. The narrow margin in the area test applies to the default 16:9 view only.
- `npm run typecheck`, `npm test -- v3r5-light` and `git diff --check` passed. The showcase helper closed each browser and server before the next capture.
- [Full suite log](../../shots/v3r5-light/unit.log) — `TEST_JOBS=2 npm test` ran once, **185 of 185 files passed**. Two files passed on the runner's built-in isolated retry. I fixed the Close Call camera during the run after the initial `v3r2-look` failure, before the retry rebuilt that test. The title demo save and localStorage equality assertion in `worldGame` passed on retry without a title or save change. Its first failure did not identify the changed field. The [previous lane](v3r4-light.md) also saw that intermittent failure.
- [Smoke log](../../shots/v3r5-light/smoke.log) — `npm run smoke` ran once and passed with no runtime errors. After smoke, typecheck and the lane test passed again with explicit left and right Close Call assertions and return-to-follow coverage. The [additional boss captures](../../shots/v3r5-light/08-boss/) at 1080 and 720 retained the normal fight framing and scores. The helper does not force the orbit itself. Both reported 278 ticks, 277 firing, 68 enemies, 3 bullets and 3 kills.

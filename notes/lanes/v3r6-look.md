# v3r6-look · Comic shading and sunlight

## Scope and merge notes

Working tree only. The material, post and skyline changes are in `src/render/{retroMaterial,biomeLook,outlines,graphicsPost,postfx,v3Horizon}.ts`. `src/game/systems/graphics.ts` owns the controls and the top-edge fix. Checks live in `tests/v3r6-look.test.ts`. No shared-file edits, new strings, hero or enemy model edits, terrain edits, FX hooks, gameplay changes, seeded draws or messages. The other lane's FX and HUD work is absent from these captures.

- **Research 2.** `shadowPigment` sets the skylight in shadow for each base biome. Dark paint receives a little of the same colour. The key, weather, local lights and flash order survive. Roughness controls a second short reflection. Painted shells get an extra edge on the side away from the key. Skin and face retain round five's MINOR 2 exemptions.
- **Selection.** Positive `uV3Options.w` keeps the authored edge and negative flags a solid prop. The screen-space dot lattice only covers the first cel transition of these surfaces. Signed HDR alpha marks near-side edges in the existing depth composite. Positive glow takes priority, including hits and night eyes. On targets that clamp negative components to zero the extra line drops out, leaving hulls. ANIME LOOK retains full-depth ink, thick hulls, dash lines and the existing impact API.
- **Research 9.** The real sun is outside the follow lens. The projected disc and shaft origin now share a uniform. HIGH gathers six depth samples inside the upper fan. Compare inverse depth with the expected floor at each tap so masts and cliffs interrupt the shafts. This is a screen approximation. Offscreen occluders cannot interrupt the rays. MEDIUM uses the same direction with a cheaper wash. Peaks has a day key at night, so it gets cool shafts. Neon retains local lights. Motion reduction and flash reduction suppress the shafts. The focus filter is limited to the outer 16% above and 12% below, with a depth check, leaving the middle 72% untouched.
- **Top edge, review M2 group.** The strip measured six UI pixels, 18 at 720 and 24 at 1080. It was the ink background and two shadows on the empty XP track in `v3Theme.ts`. Following the lane CSS convention, `clearHorizonTrack` in graphics installs one scoped rule pair for the track and its fill. The fill retains an ink edge, the empty span shows the sky. The UI files, meter size, spark, dock and level plaque are unchanged. Fold this into the theme when merging if the HUD owner has also restyled that rail. M2's orange squares, M1 and warning, x-ray and VFX findings are separate.

## Capture trail and regression checklist

All paths below are under `shots/v3r6-look/`. Each pass is the next pass's baseline. The allowed showcase helper fixes HIGH for combat, defaults for title. Use `<folder>/<scene>-<height>.png` and the corresponding `report-<height>.json`. The static title card covers the live renderer at capture. The reference round-five set is in `../v3r5-light/shots/v3r5-light/after/`.

| Folder | What to check |
|---|---|
| before | All eight, 1080 and 720. Check tangerine helmet, compass paint, grass, ice and the lava borders against round five. |
| 01-shading | All eight, 720. Saw dots on the deck and paths. A height-route pass can give the ground the AO hint. Test the actual terrain material with that hint. |
| 02-sun | All eight, 720. Deck clear again. Inspect the sun at the far left and right of the fan for a comb of narrow aliased lines. The first x/y fan failed here. |
| 03-edge | All eight, 720. Bounded direction cosine and a smooth fade near the disc remove the comb. Confirm sky reaches row zero, and verify a partially filled XP bar retains its transform. |
| 04-ember | Magma, 720. The horizon now reads as a molten lake. The orange underlight was too strong on the lime shells. |
| 05-cool | Magma and King, 720. The cool edge helped, but filling the whole shell cost contrast around the crown and lamp eyes. |
| 06-balance | Magma, Peaks and Meadow, 720. Keep shell saturation, a narrow cool edge, the lighter lava bounce and a cleaner band on props. Look for dot crawl in motion on a real run. |

### Integration checks

- HIGH and MEDIUM use the existing scene, depth and glow buffers. No new pass, target, geometry, light, texture or per-frame container. The existing dark-stage light picker no longer builds an array for its two slots. HIGH spends up to five depth reads on marked pixels for ink, six in the sun fan and four scene reads only at defocused margins. MEDIUM skips default depth ink, dots, radial depth gathering and tilt shift. LOW keeps its existing paths with the new effects gated out. No bench or co-op run here per the shared-Mac rules. Check the merged GPU p95 against 8 ms at 1080 and frame p95 against 16.8 ms. No timing claim.
- Check active local and remote heroes in motion under pressure. Keep faces clear of print, make sure ink yields to flashes, check for lost lines at maximum zoom and ghosting across transparent warnings. Check camera cuts and rain, AUTO through LOW, the retro switch, the stronger anime setting, reduced motion and reduced flashes. LOW, WebGPU, RETRO, split views and moving combat have no visual sign-off from these HIGH stills.
- At both heights verify all seven reports against the corresponding baseline's five combat counters and require no errors. With XP empty inspect a full-width row at y=0. It must have variation in every combat scene. With XP gained check the cyan fill edge and an unobstructed level plaque. The title card is outside this check.

## Absolute scoring

I would keep the sunlight over the new sky, especially at sunset, and the stronger reflection under the Magma shells. The character close-ups still fall short of a store shot. The x-ray boot fill reads as white cardboard, tiny shells have jagged crowns, and the boss warnings bleach the hero. Crowd poses and the stacked numbers in Weapons still dominate the view. The low sun is partly behind basalt in Magma and almost entirely behind the HUD on Peaks. Rays are more apparent across the grass and at sunset than over bright planks. The static title has none of the new material work.

I used the round-four review for calibration. Each row gives composition and depth, light, material, colour, character, effects, HUD and store appeal. The scene score takes the lowest. Air is a separate estimate of the atmosphere requested for this lane. The lane minimum uses light, material, character and air. HUD and effect variation caused by capture timing gets no credit. Paths are [before](../../shots/v3r6-look/before/) and [after](../../shots/v3r6-look/after/) with the exact scene and height in each filename.

| Scene | Height | Before | After | Air | Lane | Scene |
|---|---|---|---|---|---|---|
| meadow-crowd | 720 | 6 6.5 6.5 7 6 5 5.5 5.5 | 6.5 7.5 7 7.5 6.5 5 5.5 6 | 6 → 7 | 6 → 6.5 | 5 → 5 |
| boss-king | 720 | 6.5 7 6.5 6.5 5 5 5 5.5 | 7 7.5 7 7 5.5 5 5 6 | 6.5 → 7.5 | 5 → 5.5 | 5 → 5 |
| night-neon | 720 | 6 6.5 6.5 7 6 4.5 5 5.5 | 6.5 6.5 6.5 7 6 4.5 5 5.5 | 6 → 6.5 | 6 → 6 | 4.5 → 4.5 |
| magma | 720 | 5.5 6.5 6.5 6 5.5 4.5 5 5 | 6 7.5 7 7 6 4.5 5 6 | 5.5 → 7 | 5.5 → 6 | 4.5 → 4.5 |
| peaks-snow | 720 | 6 7 7 7 5.5 4.5 5.5 5.5 | 6.5 7 7 7 6 4.5 5.5 6 | 6 → 6.5 | 5.5 → 6 | 4.5 → 4.5 |
| sky-fortress | 720 | 6.5 7 7 7 6 5 6 6 | 7 7.5 7.5 7.5 6.5 5 6 6.5 | 6.5 → 7 | 6 → 6.5 | 5 → 5 |
| weapons-fx | 720 | 6 7 6.5 6.5 6.5 5.5 5 6 | 6 7 7 6.5 6.5 5.5 5 6 | 6 → 6.5 | 6 → 6.5 | 5 → 5 |
| title | 720 | 6 6.5 5.5 6.5 6 5 6.5 5.5 | 6 6.5 5.5 6.5 6 5 6.5 5.5 | 6 → 6 | 5.5 → 5.5 | 5 → 5 |
| meadow-crowd | 1080 | 6.5 7 6.5 7 6.5 5 6 6 | 7 7.5 7 7.5 7 5 6 6.5 | 6.5 → 7.5 | 6.5 → 7 | 5 → 5 |
| boss-king | 1080 | 6.5 7 6.5 7 5.5 5 5.5 6 | 7 7.5 7.5 7 6 5 5.5 6.5 | 7 → 7.5 | 5.5 → 6 | 5 → 5 |
| night-neon | 1080 | 6.5 6.5 6.5 7 6 4.5 5 6 | 6.5 7 7 7 6.5 4.5 5 6 | 6.5 → 7 | 6 → 6.5 | 4.5 → 4.5 |
| magma | 1080 | 6 7 7 6.5 6 4.5 5 5.5 | 6.5 7.5 7.5 7 6.5 4.5 5 6 | 6 → 7 | 6 → 6.5 | 4.5 → 4.5 |
| peaks-snow | 1080 | 6.5 7 7 7 6 4.5 5.5 6 | 6.5 7.5 7.5 7 6.5 4.5 5.5 6 | 6 → 7 | 6 → 6.5 | 4.5 → 4.5 |
| sky-fortress | 1080 | 6.5 7.5 7.5 7 6.5 5 6 6.5 | 7 7.5 7.5 7.5 7 5 6 7 | 6.5 → 7 | 6.5 → 7 | 5 → 5 |
| weapons-fx | 1080 | 6.5 7 6.5 6.5 7 6 5 6 | 6.5 7.5 7 7 7 6 5 6.5 | 6.5 → 7 | 6.5 → 7 | 5 → 5 |
| title | 1080 | 6 6.5 5.5 6.5 6 5 6.5 5.5 | 6 6.5 5.5 6.5 6 5 6.5 5.5 | 6 → 6 | 5.5 → 5.5 | 5 → 5 |

## Verification and handoff

- The work is uncommitted on 63f2b14. Final `npm run typecheck`, `npm test -- v3r6-look` and `git diff --check` passed. The first dusk check inherited the last biome in the test table. The test now sets Meadow explicitly before checking dusk.
- I inspected all eight scenes at native size at 720 and 1080 before and after, plus the three intermediate sets at 720 and the Magma refinements. The final 720 set includes the three captures from 06-balance and five from the same revision. All capture reports succeeded. For future comparisons, verify dimensions, compare the combat counters at each resolution and check for scene detail on row zero in all seven gameplay shots. All three checks passed. The central crop of each baseline matched the round-five reference within 0.02 mean absolute RGB levels on a 0–255 scale (28–70% across, 26–79% down).
- **Pending** under the shared Mac rule. I launched a detached serial run of `TEST_JOBS=2 npm test` followed by `npm run smoke`. Each writes a log and an exit code in [the capture directory](../../shots/v3r6-look/) under `unit.log`, `unit.done`, `smoke.log` and `smoke.done`. The combined `checks.done` marker must show both exits at zero before sign-off. The lead's integrated GPU run must still verify 1080 HIGH against the 8 ms p95 budget. The scores above are my estimates pending independent review.

# Round 4 • HUD and title

## Scope and decisions

I worked from v3-int on the UI parts of Group B #6 and #10, including the boss-king #2, peaks-snow and title #1–3 scene notes. M1–M5 and m1–m8 belong to the renderer, world and effects lanes. I left the version and the release process alone.

- The boss projection was making two decisions it couldn't resolve. It cost more than the loadout in the dock and then forced compression even if it filled the column. The dock now minimizes actual UI overlap, then actor overlap, then movement. A large boss can still pass behind the objective. The fit engine only shrinks for layout conflicts. Folding keeps the objective header, count, title, progress and result. The empty frame below it came from giving a hidden event display:grid.
- The objective uses a contrasting count chip, a larger title, clearer unfilled segments and wrapping. A language change invalidates its cached text. I kept the translated names intact. Stage, boss, cash-in, action prompts and challenge text also got larger. The self-only map is hidden. Other players, elites, bosses, closed chests and portals all wake it, still throttled to 66 ms. The reticle and charge indicator paint below the HUD. The chest pointer respects the same vertical limits as other edge markers.
- Toasts and first-time tips occupy an outer column, at most 28% wide, mirrored for Arabic. Toasts also respect the central keep-out in the dock. The existing queue owns timing, so no changes to toastQueue.ts.
- Gold Tinker has a readable pair of goggles, a tool and a matching cyan chest light. A solo pose gives the menu room. The squad study had clipped props, two competing silhouettes and less negative space. A full-bleed shot replaces the 4:3 illustration. The opening yields to the live demo after 7 s of the idle hint plus a 0.6 s stepped fade, or immediately when the playing hint switches on. The idle camera uses 0.60 radians, distance 12, chest height 0.92 and horizontal NDC ±0.36, with the normal camera retained for manual play. Time of day 0.38, rain disabled on title, x-ray suppressed during the title look pass and restored in finally. The menu keeps its navigation, full attribution in one small footer and existing version.
- All 11 hero portraits are game renders. Wardrobe colours are art choices, independent of the player's selection. No mode art changed. All seven catalogs add v3ui.titleScene. Screens reapplies that description on language changes because menu.ts still refreshes the previous illustration key and is outside this lane.

## Capture recipe and passes

Everything below is relative to `shots/v3r4-ui/`. Only the provided showcase CLI was used, sequentially with one browser. Prior captures are in subdirectories because the CLI reuses filenames and report paths. The worktree did not contain round 3 captures, so I captured all eight before edits.

- `01-hud/{boss-king,night-neon,peaks-snow}-720.png` checked the header, unwanted second frame, small text, map, toast and keys. I adjusted objective padding and opacity, pointer clearance and toast wrapping after this pass.
- `02-studio/title-1080.png` exposed a hidden player and unsuitable camera height. For `03-studio/title-1080.png` I used a temporary DEV-only title capture in src/dev/testLinks.ts. In the meadow I hid the live player and HUD, attached a detailed Tinker rig with Gold Rush, focused expression and mid-stride pose. The camera looks down the Z axis at (-0.88, 1.08, 0) from distance 5.18 and pitch 0.365 radians. I used the game's native lighting and material pipeline. The route was removed entirely. The chosen frame went through cwebp -q 88 -m 5 -sharp_yuv, 1920×1080, 209,948 B.
- `04-squad/title-1080.png` is the rejected three-character study. `05-keyart/title-720.png` shows how the old plaque compressed the chosen image and left two different heroes on screen. `06-live/title-720.png` has the art temporarily hidden to check the dry live camera and small footer. The showcase title link puts the menu over a run, so a hit flash and damage digit can appear in this check. `07-opening/title-720.png` shows the full-bleed composition. I increased the gap between the logo, controls and prompt and enlarged the 720 logo after seeing it.
- `08-portraits/title-1080.png` is a contact sheet captured from consecutive game frames with a temporary DEV-only hook. Each rig has the corresponding model and gear, on the same meadow set. Crops are 360×360, spaced 480 horizontally and 360 vertically, encoded individually with cwebp -q 91 -sharp_yuv. In row order the skins are Cadet, Forest, Candy, Prism, Crimson, Magma, Shadow, Shadow, Gold, Ice and Forest. A second optional sheet timed out under host load. Ace and Duelist touch the top edge on the chosen sheet. No capture hook remains.

## Files and merge notes

- HUD in src/ui/{gameplayHud,hud,hudFit,hudLayout,objectiveHud,v3Theme}.ts. Title in src/ui/{keyArt,screens,v3Theme}.ts and src/game/systems/attract.ts. New regression file tests/v3r4-ui.test.ts.
- Shared edits in src/game/systems/render.ts are the title helpers import, title-only light selection, dry ambience guard, idle camera framing and title look pass. Catalog additions only in src/i18n/{ar,de,en,es,fr,pt-BR,tr}.ts. No net edits to testLinks.ts, settings, game, showcase or the other lanes.
- public/art/title-keyart.webp and public/art/hero-{ace,brawler,bulwark,dash,duelist,furnace,medic,ronin,rookie,tinker,twin}.webp. No new game GPU resources, render passes, simulation, spawn, RNG or network changes. The title image is a DOM asset. Combat retains the existing render path.

## Scores and evidence

All images inspected at native size. Paths are `shots/v3r4-ui/{before,after}/<scene>-{1080,720}.png`, with scene names exactly as below. The first complete pass led to another 720-only pass on the smallest labels. `10-labels/` records the larger challenge, event and gear text. In Night Raid, the darker card made empty meter segments hard to see, so I gave them the objective bar's slate. `11-meter/` records that adjustment.

The starting numbers are from the independent round 3 review. I scored the new stills against the store-page bar. Pairs are **1080 / 720**. The scene score is the minimum, including criteria owned by other lanes. This is the UI worktree alone, with the old capture timing. The two resolutions often show different moments of combat.

| Scene | HUD before | HUD after | Scene before | Scene after | What holds it back |
|---|---|---|---|---|---|
| meadow-crowd | 6 / 5.5 | 7.5 / 7.5 | 4 / 4 | 4 / 4 | Static ring of small enemies. Tiny gear icons still take attention to decode. |
| boss-king | 4.5 / 4 | 7 / 7 | 4 / 4 | 4.5 / 4.5 | Complete objective but a dense bottom-left stack. The boss can still be hidden by trees. |
| night-neon | 5.5 / 5.5 | 7 / 7 | 3 / 3 | 3 / 3 | Two panels compete on the left. Little action against the tiled floor. |
| magma | 4.5 / 4.5 | 7 / 7 | 2.5 / 2.5 | 3 / 2.5 | Clean margins, but effects obscure the central character. |
| peaks-snow | 5 / 5 | 7.5 / 7.5 | 4.5 / 4.5 | 4 / 4 | Side toast clears the hero. Idle 1080 frame and crowded 720 frame. |
| sky-fortress | 6 / 6 | 7.5 / 7.5 | 3 / 3 | 3 / 3 | Readable keycaps and clear space. An idle swarm blends into the deck. |
| weapons-fx | 5.5 / 5.5 | 7 / 7 | 3.5 / 3.5 | 4 / 3.5 | Cash-in text reads better but the panel sits above distant effects. |
| title | 5 / 5 | 8 / 8 | 4 / 4 | 6.5 / 6.5 | Strong silhouette and menu hierarchy. Simple goggle lenses, a flat stretch of path and sparse effects. |

For the full rubric the order is composition, light, materials, colour, character, effects, HUD, sells. I would not claim the screenshots meet 8 across the board.

| Scene | 1080 | 720 |
|---|---|---|
| meadow-crowd | 6, 5, 6, 6.5, 6, 4, 7.5, 5 | 6, 5, 6, 6.5, 5.5, 4, 7.5, 5 |
| boss-king | 6, 6, 6.5, 6, 4.5, 5, 7, 5.5 | 6, 6, 6, 6, 4.5, 5, 7, 5.5 |
| night-neon | 5, 5, 4.5, 5, 4, 3, 7, 4.5 | 5, 5, 4.5, 5, 4, 3, 7, 4.5 |
| magma | 4.5, 6.5, 6, 5, 3, 4, 7, 4 | 4.5, 6.5, 6, 5, 2.5, 4, 7, 4 |
| peaks-snow | 5.5, 5.5, 6, 5.5, 5, 4, 7.5, 5 | 5, 5.5, 6, 5.5, 4, 4.5, 7.5, 5 |
| sky-fortress | 5, 5, 5, 5, 4, 3, 7.5, 4.5 | 5, 5, 5, 5, 4, 3, 7.5, 4.5 |
| weapons-fx | 6, 5.5, 6, 6.5, 6.5, 4, 7, 4.5 | 6, 5.5, 6, 6.5, 6.5, 3.5, 7, 4 |
| title | 7.5, 7, 6.5, 7.5, 7.5, 6.5, 8, 7 | 7.5, 7, 6.5, 7.5, 7.5, 6.5, 8, 7 |

## Checks and remaining risk

- Typecheck and the focused v3r4-ui test passed on the final files. The single two-worker full run passed all 181 files. During that run g6-perf caught a hidden-map redraw regression. I distinguished an intentionally empty scan from a hidden active canvas and added tests for both. The runner's built-in isolated retry of g6-perf passed with the fix. The single smoke run completed with no runtime errors. The final typecheck needed explicit boolean coercion of HTMLElement.hidden, which also admits the string until-found. I reran typecheck and the focused test after that type-only correction. Logs are under shots/v3r4-ui/.
- All 32 before and final PNGs have the requested dimensions and clean showcase reports. The 720 after directory combines the untouched final title from the first complete layout pass (09-layout), the subsequent combat label pass and the last Night Raid capture. The 1080 pass is unchanged by those 720-only rules. I verified all 12 WebP headers, dimensions and sizes. Portraits range from 31,006 to 38,160 B. git diff --check passed. No browser or server left running by this lane.
- The permitted showcase captures are in English. I exercised seven locale changes, forced folding, RTL camera position and manual camera takeover in tests. I did not visually inspect each language or play through the timed title handoff. The test link does not reproduce a native pointer over the keys. I checked stacking and edge markers, and saw clear keys in both boss images. Large text or a full co-op stack can still take more vertical room. A boss and hero can be close enough on the map to look like one marker.
- The HUD still has dense corner stacks in the boss and Night Raid. A static hero shot cannot fix material detail or add motion to the world. The combat minima remain dominated by crowd readability and effects. No LOW timing, benchmark, co-op harness or merged-lane measurements here. The lead owns those gates. All work is uncommitted.

# InfiniShoot v3 round 3 · Group B · v3r3-fx

The largest gains are the silhouette gap in the meadow and sky, King Bopper's crown, and the visual distinction between equipped lightning, homing missiles and incoming fire. The weakest frames are still on ice and lava. The hero is identifiable in the final shots, but simultaneous hit flashes, large bodies, note icons and overlapping attack paths still compete for attention. I would not rate every criterion at 8 yet.

## Basis and ownership

I used the four Group B items in the brief, the NORTH-STAR rubric and the two round 2 lane notes. The requested independent review log appeared during the build. It records a failed delegation with exit 1. Its report contains only the delegation notice. There are no finding IDs to cite. I captured fresh before images from this worktree.

Everything here is presentation. Enemy matrices change after interpolation. The effects still read the original weapon, bullet and effects streams. No changes to simulation, event timing, seeded randomness, target selection, damage, collisions, weapon definitions, packets, localization catalogs or persistence. All changes are uncommitted.

## What changed and where

1. **Weapon identity and impacts**  
   `src/game/bullets.ts`, `src/game/fx.ts`, `src/game/streaks.ts`, `src/render/vfxAtlas.ts`, `src/render/vfxField.ts`, `src/render/vfxImpacts.ts`. Apply the existing friendly tint guard to a scratch copy of the skinned shot as well as its wake. Enemy bullet cores keep #ff3df0 and their ink. Muzzle silhouettes distinguish a pointed burst, fan, crystal, explosive cap and electric cross. Six-point hit sparks, short kill glints, a widening lip and tapered shards strengthen existing impacts. Detailed salvos get 1.09 times the fireball scale. `impactTuning.salvoRadius` remains 1.95 and the lifetime stays 0.57 s. Cyan forks show charge while the stronger arc trails use the transmitted path. No invented targets.  
   Real missile headings come from the existing 0.16-wide, 0.22 s streak at height 1. Reject jumps over 3 m to avoid connecting unrelated snapshot slots. A fixed buffer holds 24 headings for fins and hot tips. The trail has an amber edge and a shorter gold core. Small paired launcher pods identify the equipped weapon even between volleys. These are cosmetic attachments, independent of ammo and fire timing. They use one extra 64-square cell in the existing atlas, and the existing impact pools after real hits. They fade by pressure 0.25 and are absent on LOW and in calm mode.

2. **Warning hierarchy**  
   `src/game/enemies.ts` (display only) and `src/game/fx.ts`. Ground warnings retain original outer radii, countdown, widths, lengths and off-screen handling. Replace broad fills with a continuous carmine edge and traveling coral highlights. Use rails for wide lanes and a single stroke for narrow sights. Copy beams use the same plane and shader as charges. Keep every warning above weather and below live projectiles. The shader uses the existing hero uniform to attenuate strokes across the projected chest, with a minimum 29% multiplier in normal mode. Disc opacity is bounded by min(0.075, 0.21 / count). This conservative estimate also dims separated discs. Straight alpha prevents additive hot spots. High contrast keeps white cues. Reduced flashing stops travel. LOW takes a static shader branch with thicker sampling coverage. The separate shrinking-ring pool retains safe-gap and friendly meteor colors. The King's gold count-in and legacy magenta warning ink draw red.

3. **Crowd and hero**  
   `src/render/lod.ts`, `src/render/rigOverlay.ts`, `src/render/outlines.ts`, and the drawing code in `src/game/enemies.ts`. Spread near contacts once per instance upload around the nearest visible hero. `characterTuning` has reach 4.5, base push 0.84, detailed Z compensation 0.47 and minimum swarm scale 0.78. Boppers use 72% of that push and at most 11% shrink. Elite-scale bodies skip shrink. Blob shadows and targeting remain at true positions. Boost hero hull width by 32%, separate the x-ray tones, strengthen the gold elite outline and show the second champion modifier as an inset hex in the existing pool. Limit windup and hit washout. Simultaneous non-boss tumbles get smaller after the first two, down to 58% of normal size, including their shadows.  
   An independent safety ring in readability2 was still painting over the boots. The existing scene traversal recognizes the 90/89 parent and child RingGeometry pair and enables depth testing on both. The pair is created after that traversal, so correction begins on the following frame. In combat, post-hit blink beats now use a brief cyan tint in place of hiding the rig. Calm mode leaves the rig visible without that tint. Downed, disconnected and scripted hiding remain separate.

4. **HUD**  
   `src/ui/hud.ts`, `src/ui/hudLayout.ts`, `src/ui/hudFit.ts`, `src/ui/gameplayHud.ts`, `src/ui/v3Theme.ts`. Keep multiplier and combo count on one row with a quieter meter and reduce pop from 22% to 8%. Cash-in shows the selection, price, affordability, switch/reset hint and buttons. Other tiers are visible when cycled. Cache primitives instead of rebuilding arrays each frame. Enlarge level-up values to 7 type units and labels, synergy and recipe text to 5.75 at widths of 760 px and above. Arabic labels use 5 with taller lines. Preserve wrap and compact vertical gaps. Existing localized markup and prompts are reused.  
   Only the goals stack gets an optional projected exclusion box in `resolveDock` and fit calculations. Candidate positions immediately above and below the boss compete with ordinary dock positions, with eightfold weight on covering the boss. The measured layout pass remains authoritative. This is best effort on impossibly crowded layouts and during movement between measurements. The fixed boss HP bar can still touch the far tip of the crown at 720p.

**Shared edits** are confined to `src/game/systems/render.ts`. Call the blink helper after Player.render, pass the game as an optional second argument to the effects renderer for the equipped pods, and project the existing frameBoss subject using the interpolated host or client pose, the camera matrix and the existing scratch vector. The exclusion box uses the head at 2.1 radii and covers 2.72 by 3.52 projected radii. The existing framing guard excludes the intro, Titan and Architect.

**Tests** in `tests/v3r3-fx.test.ts` exercise hostile/friendly color separation, wire color preservation, streak reset and discontinuities, 150 instances without state changes or repeated displacement, the two ground-ring layers, combat blink, overlapping countdowns, accessibility, LOW, owner/decoded rings, pressure gating, dock positions at both sizes and sides, and localized cash-in and level-up DOM for every configured language. The first focused run exposed my comparison against Arabic bidi isolates. The corrected assertion strips isolates only in the test.

## Image record

All image paths are relative to `shots/v3r3-fx/`. Use `before/<scene>-1080.png` and `before/<scene>-720.png` for the originals, and `<scene>-1080.png` and `<scene>-720.png` for the final comparisons. Inspected at native size. The root holds the last capture per scene. The batches have separate JSON reports. The permitted script runs HIGH for gameplay, with seed 42. Title uses the script's title defaults. The five-second delay does not select a fixed simulation tick. The script gained `&nolevel` externally while I was capturing baselines. I did not edit or revert `scripts/agents/showcase.mjs`. Timings, enemy counts and open menus vary. The original 720p snow frame shows a level-up menu, and the original 1080p magma frame lacks the HUD. Those comparisons are partial.

| Directory | Evidence and response |
| --- | --- |
| before | All eight scenes at both sizes. Title 720 timed out once and succeeded on retry. |
| 01-fire | Weapons and magma 720. Visible salvos, but the broad crossfire erased the hero. |
| 02-warnings | Weapons, magma and snow 720. Lighter lanes, residual torso crossings and crowd overlap. |
| 03-crowd | Added meadow and boss at 720. Better silhouette space and boots. Objective still reached the crown. |
| 04-hud | Boss, weapons, magma and snow 720. Goal moved down in Close Call. Cash-in became compact. |
| 05-crossfire | All eight at both sizes. Root retains meadow, neon, sky and title from this batch. Both weapons frames fell between volleys, motivating the resting pods. |
| 06-pods | Weapons, boss, magma and snow at both sizes. Root retains weapons and boss. The 1080p weapons shot catches a burst partially screened by a tree. |
| 07-tumble | Magma and snow at both sizes. Snow 1080 timed out once, then the successful retry captured the entire rig blinking away. |
| Root reports | Last magma and snow batch at both sizes after the blink and near-hit fixes. Both heroes visible. The blink code was then extracted into a tested helper. |

## Absolute self-scores

Each vector gives composition/depth, light/shadow, material richness, colour harmony, **character, effects, HUD**, then screenshot appeal. The last column gives the minimum of all eight criteria. A dash means the capture cannot support that judgment. Quiet shots receive no credit for action outside the frame. Differences include the live capture timing.

| Scene | Height | Before | After | Minimum |
| --- | ---: | --- | --- | --- |
| meadow-crowd | 1080 | 7 6 7 7 **5 5 8** 6 | 7 6 7 7 **8 6 8** 7 | 5 → 6 |
| meadow-crowd | 720 | 7 6 7 7 **5 5 8** 6 | 7 6 7 7 **8 6 8** 7 | 5 → 6 |
| boss-king | 1080 | 6 6 7 6 **5 5 6** 5 | 7 7 7 7 **8 7 8** 7 | 5 → 7 |
| boss-king | 720 | 6 6 7 7 **5 4 6** 5 | 7 7 7 7 **7 7 7** 7 | 4 → 7 |
| night-neon | 1080 | 7 6 7 8 **5 6 7** 6 | 7 6 7 8 **8 7 7** 7 | 5 → 6 |
| night-neon | 720 | 7 6 7 8 **5 6 7** 6 | 7 6 7 8 **8 7 7** 7 | 5 → 6 |
| magma | 1080 | 5 6 7 5 **3 3 –** 4 | 6 6 7 6 **7 6 8** 6 | 3 → 6 |
| magma | 720 | 5 6 7 5 **3 3 7** 4 | 6 6 7 6 **6 6 7** 6 | 3 → 6 |
| peaks-snow | 1080 | 6 6 7 6 **5 5 7** 5 | 6 6 7 6 **6 7 8** 6 | 5 → 6 |
| peaks-snow | 720 | – – – – **– – 6** – | 6 6 7 6 **6 6 7** 6 | – → 6 |
| sky-fortress | 1080 | 7 6 7 7 **4 5 8** 6 | 7 6 7 7 **8 6 8** 7 | 4 → 6 |
| sky-fortress | 720 | 7 6 7 7 **4 5 8** 6 | 7 6 7 7 **7 6 8** 7 | 4 → 6 |
| weapons-fx | 1080 | 7 6 7 7 **6 4 5** 5 | 7 7 7 7 **8 8 8** 7 | 4 → 7 |
| weapons-fx | 720 | 7 6 7 7 **6 5 6** 6 | 7 7 7 7 **8 8 8** 7 | 5 → 7 |
| title | 1080 | 8 6 7 8 **6 5 8** 7 | 8 6 7 8 **7 6 8** 7 | 5 → 6 |
| title | 720 | 7 6 7 7 **5 5 8** 6 | 7 6 7 7 **7 6 8** 7 | 5 → 6 |

## Residual risk and verification

- Snow still has low local contrast around the feet. At high density music notes, armor and live bullet glyphs can cover individual actors. The visual displacement is bounded but it can separate bodies from ground shadows and hit positions, particularly with a rotated camera. The 150-body invariant test does not establish that every silhouette can be counted in a moving crowd.
- The missile stroke signature, King's shrink factor, and safety ring identification depend on existing callers. Revisit if the weapon renderer, boss move or readability overlay changes. New graphics use existing scene-level pools and atlas, with shared lane geometry and fewer distinct warning materials. There is no new stage-owned allocation. LOW disables streak extras, extra champion hexes, pods, detailed impacts, animated edges and detailed crowd scale. A previously invisible blink frame now draws the hero. GPU cost and LOW parity require measurement.
- The approved capture helper offers neither LOW nor an explicit level-up scene. Card values and tags were verified in the DOM. Pixel fit at couch distance, Arabic wrapping, extreme zoom, retro appearance and multiplayer camera movement still need visual QA. Host/client agreement has packet and presentation coverage only. Performance numbers and multiplayer release checks are reserved for the lead under the shared Mac rule.

## Final checks

- `npm run typecheck` passed.
- `npm test -- v3r3-fx` passed during development. The final version including the blink regression passed in the full suite.
- One `TEST_JOBS=2 npm test` run passed all 178 files. The built-in solo retries passed for `coop2.test.ts` (ghost fade) and `hostmig.test.ts` (reconnect constructor). Log at `shots/v3r3-fx/unit.log`.
- One `npm run smoke` run passed with no runtime errors. Log at `shots/v3r3-fx/smoke.log`.
- `git diff --check` passed. Each retained before and after image has a successful showcase report without page or console errors. Capture processes exited. No benchmark or separate release suite was run.

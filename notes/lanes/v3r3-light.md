# v3 round 3 · Light

Lane `v3r3-light`. Presentation only. Work is uncommitted. This note is the decision log for the lead. I used the five numbered items in the Group A brief. The independent review at `/Users/Netways/Coding/Infinishoot/.agent-logs/review-v3r2-visual.log` contains a delegate failure (exit 1) and no finding IDs. Its sibling report has only the delegation notice.

## Decisions and controls

1. **Form and contact.** Moved the key further to the side, with a warmer sun, cool sky and less ground fill. `lightTuning` in stylisedLight sets the multipliers to 1.25, 0.83 and 0.58. The character and prop shader uses two soft transitions, with three diffuse values plus continuous specular. Explicit nonzero toon hints are capped at two transitions. Smooth ground stays continuous. A narrower, directional rim replaces the broad wash across the camera-facing half of the model. The secondary night rim reuses the edge calculation. Hit flashes, eyes, unlit shots, the weather veil, batching and material defines retain their priority or contracts. Point lights wrap less onto the back of a surface.
   - On HIGH the existing depth taps cover a broader footprint and darken near contacts more strongly. AO strength is 0.86. Baked prop AO deepens on all rungs. The 16×16 legacy blob canvases now use a soft black falloff in place. The old purple was brighter than the night ground in the linear buffer. Recognition uses the two existing square plane sizes, render order, material and texture type, including late joins. A source tag would be preferable if the model files open up.
2. **Colour and air.** Adjusted all nine base grades and the five remix overrides, including candy and ruins. Night blends in at 32%, dusk at 56%, preserving biome colours. One daylight phase now drives key, sky reflections, horizon and grade, including the fixed or partial dusk biomes. Scratch storage avoids allocating sunset weights each frame. The camera's normal fog reach extends by up to 14 m during scene rendering and is restored with the lighting. The event fog still ends at 33 m. Mist density falls from 0.087 to 0.042, with a wider clear centre and less scattering.
3. **Bright receivers.** Screen shafts now check the emission mask and gather eight samples per shaft instead of ten. A pale surface alone can no longer light the surrounding screen. Local light limits are 0.36 on snow, 0.29 on ice and 0.79 on dunes, sky and candy. Snow and ice pigments leave room for highlights. Shot materials keep their own light settings. Small splats under 0.8 m keep their random orientation but shrink to 69% radius and last up to 1.25 s. The whole stain batch now preserves glow alpha. Colours and crater rim ink are decoded for linear blending. Larger patches keep their radius and lifetime.
4. **Terrain and sky.** Reused the warp sample for diagonally brushed grain, path edges, broken bevels, deck wear and wet neon reflections. Separated the cool basalt shelf from thinner hot cores. Deepened the crust on lava pools and broke up pond specular. Mirror coordinates move continuously and three reversed smoothsteps now have defined edges. Distant land has two parallax rates, light-facing facets and a clearer strip of reflected sky. Added horizon palettes for the five remixes. Horizon footprint and depth behaviour stay fixed.
5. **Quality.** No new draw passes, render targets, assets, GPU resources or per-frame collections. Same 512² HIGH shadow map, same AO tap count, same ground sample count. LOW retains a single paint sample on land and no screen AO. Water reuses the swell on LOW, reducing pond and ocean paint fetches from 2 to 1, ice from 3 to 2 and lava from 3 to 1. LOW drops two horizon noise reads and the star field. MEDIUM retains full terrain detail, rim and grading, contact planes and baked occlusion. Real sun shadows and screen AO remain HIGH only. These are counts from the shader code. Actual timings are unmeasured. The lead owns before and after frame/GPU p95, integrated performance and multiplayer checks.

## Scope

- `src/render/` — biomeLook.ts, graphicsPost.ts, groundScars.ts, postfx.ts, reflections.ts, renderer.ts, retroMaterial.ts (lighting only), sky.ts, stylisedLight.ts, terrainPaint.ts, terrainWater.ts, v3Horizon.ts, volumeFog.ts.
- `src/data/biomes.ts` (only the five remix grades), `src/game/scars.ts`, `tests/v3r3-light.test.ts`, this note. No shared game files, settings, UI, strings, catalogues, VFX, model edits, simulation, random draws or net changes by this lane.
- During the run `scripts/agents/showcase.mjs` gained `&nolevel` externally. I left that change untouched. The later captures use it. The two sizes and before/after are different wall-clock moments, even at seed 42. Weather, combat, damage, crowding, level-up panels and title backgrounds vary.

## Evidence

Paths under `shots/v3r3-light/`. The baseline is `before/<scene>-{1080,720}.png`. The first title load timed out at 1080p and succeeded on retry. See `before/report-first-1080.json` and `before/report-1080.json`. Final captures are `after/<scene>-{1080,720}.png`. The showcase fixes gameplay at HIGH and uses the title default. MEDIUM and LOW have logic coverage only. I did not override the script or open a second browser.

- `01-key/{boss-king,peaks-snow}-1080.png`. Clearer planes on the crown, shoulder and beads. The level-up panel blocked the snow centre.
- `02-grade/{peaks-snow,night-neon}-720.png`. Less haze. A pale blue pool still competed with the snow telegraphs. Softened the contact canvas after the first shadow tint experiment.
- `03-snow/{peaks-snow,weapons-fx}-1080.png`. The shop-side ice is blue with readable cracks. The obvious lavender splashes under gems are gone in this frame. Some grey smoke remains.
- `04-paint/{peaks-snow,magma,sky-fortress}-720.png`. Snow holds with the refined brushwork. Cooled magma edges and the recessed compass read at 720p.

- `05-quality/{night-neon,title}-{1080,720}.png` and `05-quality/report-{1080,720}.json`. The fifth pass covered all eight scenes. It exposed a hard vertical seam at the mountain shading repeat on the title, and weak ground contact in the centre of neon. Tapered the light at the valley and reused the four lamp positions to suggest reflections on the wet deck. Both scenes were recaptured at both sizes and are in `after/`, with their own reports. The other six shots in `after/` are from pass five, before that final small change to the distant hill shading.

## Absolute self-scores

Each cell shows before → after. Depth includes framing. Cast covers character readability and appeal. Sell is the screenshot judgement. Lane is the minimum of Light, Material and Colour. Scene is the NORTH-STAR minimum of all eight criteria. I scored the displayed frame at full size. A clearer frame can reflect shot timing as well as shader changes.

| Scene | Depth | Light | Material | Colour | Cast | FX | HUD | Sell | Lane | Scene min |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **1080p** | | | | | | | | | | |
| meadow-crowd | 7→7 | 5→8 | 7→8 | 7→8 | 6→6 | 5→5 | 8→8 | 6→7 | 5→8 | 5→5 |
| boss-king | 7→7 | 6→8 | 7→8 | 7→8 | 6→6 | 4→4 | 7→7 | 6→7 | 6→8 | 4→4 |
| night-neon | 7→7 | 5→7 | 6→8 | 7→8 | 6→6 | 5→5 | 7→7 | 6→7 | 5→7 | 5→5 |
| magma | 6→6 | 5→6 | 6→8 | 6→7 | 4→4 | 4→4 | 7→7 | 5→5 | 5→6 | 4→4 |
| peaks-snow | 6→7 | 4→7 | 6→8 | 5→8 | 4→6 | 4→5 | 7→7 | 5→7 | 4→7 | 4→5 |
| sky-fortress | 7→7 | 5→7 | 6→8 | 7→8 | 6→6 | 5→5 | 8→8 | 6→7 | 5→7 | 5→5 |
| weapons-fx | 7→7 | 5→7 | 6→8 | 6→8 | 7→7 | 5→6 | 7→7 | 6→7 | 5→7 | 5→6 |
| title | 8→8 | 5→6 | 6→7 | 7→8 | 7→7 | 5→5 | 8→8 | 7→7 | 5→6 | 5→5 |
| **720p** | | | | | | | | | | |
| meadow-crowd | 7→7 | 5→7 | 7→8 | 7→8 | 6→6 | 5→5 | 8→8 | 6→7 | 5→7 | 5→5 |
| boss-king | 6→6 | 6→8 | 7→8 | 7→8 | 6→5 | 4→4 | 6→6 | 6→7 | 6→8 | 4→4 |
| night-neon | 7→7 | 5→7 | 6→7 | 7→8 | 6→6 | 5→5 | 7→7 | 6→7 | 5→7 | 5→5 |
| magma | 6→6 | 5→6 | 6→7 | 6→7 | 3→4 | 3→4 | 5→6 | 5→5 | 5→6 | 3→4 |
| peaks-snow | 6→6 | 4→7 | 6→7 | 5→7 | 3→4 | 3→4 | 5→6 | 5→6 | 4→7 | 3→4 |
| sky-fortress | 7→7 | 5→7 | 6→8 | 7→8 | 6→6 | 5→5 | 8→8 | 6→7 | 5→7 | 5→5 |
| weapons-fx | 7→7 | 5→7 | 6→8 | 6→8 | 7→7 | 5→6 | 7→7 | 6→7 | 5→7 | 5→6 |
| title | 7→7 | 5→6 | 6→7 | 7→8 | 7→7 | 5→5 | 8→8 | 7→7 | 5→6 | 5→5 |

## What remains

- Meadow has the best mix of soft directional shadows, complementary greens and warm earth. At 720p the cast shadow of the packed group merges into one dark shape. The boss has readable gold crown faces, pearls and a rounded body. The large pink rings at 1080p and red stripe at 720p obscure the player. The letterbox clips the crown and bottom prompts at 720p.
- Snow kept detail by the shop. Crystal tips remain hot and at 720p multiple red lines and a blast cross the hero. Magma has a stronger basalt texture and thinner molten seams. The central effects still compete with the player, especially at peak enemy density. Look for short hard transitions in overlapping light pools. The renderer selects up to four local lights per tile on MEDIUM and HIGH.
- The neon lamps cast a clearer blue reflection. The amber Night Raid overlays are still dithered and some contacts are subtle against navy. The sky deck has a strong compass and hull silhouette. The blimp underside and the repeated long panels could use more variation. The weapons frame still has a smoke veil in patches. The thick player marker covers most of the boot contact on every background. The dimmed title backdrop has less shadow definition than HIGH gameplay.
- Shots, warning decals, searchlight overlays, outlines and the player marker belong to other files. Evaluate their combined result after integration. No co-op or performance claims from screenshots.

## Verification

- `npm run typecheck`, `npm test -- v3r3-light`, `git diff --check` passed. The focused test changes quality on existing materials, checks rim, fog and sun restoration, tests all biome and remix grades at day and night, and exercises short and long splat expiry.
- Inspected all eight before and after scenes at both sizes, plus intermediate passes. The two complete sets in `05-quality/report-*.json` and the two repeat pairs in `after/report-*.json` all completed with no reported errors.
- `TEST_JOBS=2 npm test` ran once. **177 of 178 files passed.** All v3 tests passed. The runner retried three files in isolation. `hostmig` and `mpCoop` passed on retry. In `worldGame`, the demo timing went from 6.40 ms to 1.92 ms and passed, but the title demo save comparison failed on both attempts at `tests/worldGame.test.ts:160`. That assertion compares both the whole save and local storage. It gives no changed field. [The earlier terrain lane](v3-terrain.md) reproduced this assertion on its unchanged base with a tips difference. The cause in this particular run is unconfirmed. Profile, title simulation and those tests are outside this lane. See [unit.log](../../shots/v3r3-light/unit.log).
- `npm run smoke` ran once and passed with no runtime errors. See [smoke.log](../../shots/v3r3-light/smoke.log). All showcase processes exited. No performance benchmark, standalone multiplayer or other lead-only runs.

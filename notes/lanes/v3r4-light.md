# InfiniShoot v3 round 4 · lighting and world

The biggest visible change is the silhouette of the winged compass against the sky deck. Night Raid has a warm face and a dark wet roof with pools of reflected light. On magma I can pick out the face even when the ground is busy. At 1080p the notes, shards and crossed warnings still dominate that fight. I would not put these shots on the store page yet.

## Decisions and controls

1. **Key and contact, m8.** In `lightTuning`, key/sky/bounce went from 1.25/0.83/0.58 to 1.61/0.64/0.42. Day and moon are more lateral. The cool side has less red, tighter lacquer highlights and a narrower range of contact shadows. HIGH uses the same eight depth taps at a radius factor of 0.116 instead of 0.18, with strength 0.98 and a gap cutoff of 1.8 m. Prop feet have darker baked cavities and smaller, denser contact patches. Night lift adds a fraction of the original paint, preserving the directional shading that the old minimum could flatten. Check the result with the other lane's new tints.
   - On first rig registration the named face and the material using the cached hero skin map get toon 0. The skin keeps 0.58 of its painted colour through helmet shadow and at night. This crosses the shader's 0.5 night-dimming cutoff and contributes a little to the glow mask. Eyes and expressions retain their maps. Armour still uses the existing cel bands and plate batching. This assumes heroModel continues to use heroPaintMaps().skin.
2. **Deck material.** Replaced 5.4 × 2.8 m repeating plates with 7.4–12.2 m spans on folded 6.2 m courses. The shader offsets each row, cuts its corners, wears the bevels and adds recessed rivets. Neon has individual service lights, four pairs of short cyan leads and broken reflections. Sky has swept brass wings, a petrol enamel centre and pale warm plating. Sky chasm faces darken from a warm lip into cool shadow on the existing vertices. No changes to bridges, collision or the gap mask. Factory shares the larger plate base and retains the cog emblem. LOW keeps one paint fetch and wider-spaced seams.
3. **Value and emission, m7.** Adjusted the peaks, magma, neon and sky swatches and grades. Snow and ice use `snowLightLimit` of 0.62 on HIGH, up from 0.36 and 0.29. Other rungs get 0.48, a compromise for lower-resolution warnings and the round-3 MEDIUM contract. This uniform follows AUTO without rebuilding materials. Peaks trims near-whites in the grade. Lava emission is back to 0.85 plus a hotter flowing core. The centre of the magma plaza has cooler crust to leave space for warnings. The furnace rim and basalt tops pick up warmer paint. This is baked colour. No new point lights.
4. **Depth.** The existing horizon plane on LOW+ and above uses up to 9.1% for sky and neon with a translucent veil out to 14.8%. The default lens retains about 90.4% of the reference ground area at the solid edge. Notches cut toward the sky. Clouds, towers, roof lights, receding terrain and reflected colour separate the deck from the distant scene. This is a projected backdrop. The real coast and sky gaps are elsewhere on the island. Actor depth, warning depth, aim and the camera remain unchanged.
5. **Shared ink, m3.** The 16² shadow canvas gets a quadratic black falloff at source in `textures.blob`. Removed the runtime plane-size check, canvas mutation and texture upload. The renderer retains normal filter handling.

## Files and budget

- `src/render/` — biomeLook.ts, postfx.ts, renderer.ts, retroMaterial.ts (shading), stylisedLight.ts, terrainPaint.ts, terrainWater.ts, textures.ts, v3Horizon.ts.
- `src/world/` — fieldArena.ts (sky cliff vertex paint), propsKits.ts, propsLandmarks.ts, propsModel.ts.
- `tests/v3r4-light.test.ts`, this note. No shared game, UI, string, capture, gameplay, seeded stream or network edits. All changes uncommitted.
- No new GPU resources, meshes, draws, dynamic light slots, render targets or per-frame collections. LOW keeps zero screen AO, the existing horizon size and no deck detail. HIGH spends extra arithmetic on the deck inlay and a larger horizon strip, with no new texture samples. No frame or GPU p95 claims. Benchmarks, co-op checks and merged visual comparisons belong to the lead. The approved helper covers HIGH gameplay and title defaults. LOW, WebGPU, RETRO and moving co-op views remain unverified visually.

## Image record

Paths relative to `shots/v3r4-light/` in this worktree. The referenced round-3 directory was absent. I made and inspected a fresh set from the lane base at both sizes. Use `before/<scene>-{1080,720}.png` and `after/<scene>-{1080,720}.png`. The seed is fixed, the simulation tick at capture varies. These are the old showcase links without the other builders' updated combat, HUD or title work.

| Pass | Evidence and response |
| --- | --- |
| 01-key | Neon and magma 720. Warmer cheeks in both. The dark furnace still lacked clear planes. |
| 02-decks | Neon and sky 720. Grid gone. Reduced speckle in the wet reflection and moved service stripes off the compass wings. |
| 03-grade | Peaks and magma 720. A blast lights the ice, cracks remain visible. Even with the cooler centre, pickup icons swamp the magma frame. |
| 04-horizon | Neon and sky 720. The first sky finish looked brown. Brightened the enamel, deepened the underside of the cloud bank and thickened the far lip. |
| 05-contact | Full 720 set after the contact change and warmer furnace pass. Kept the initial neon, sky and weapons frames here. The weapons stylesheet returned HTTP 408. Other five frames are in after. See report-720.json here. |
| 06-framing | Moved the ledge notches inward and checked the measured area. Recaptured both decks and weapons at 720, all eight at 1080. The first neon 1080 frame had black actors with WebGL validation failures on MeshDepthMaterial and ShaderMaterial, no compiler diagnostic. Retained the frame and initial 1080 report here. |
| after | Final PNGs. The clean neon 1080 retry used unchanged code and a fresh process. Cause of the first failure unknown. The two reports here cover this retry and the three refreshed 720 scenes. All retained final frames have clean entries across these reports and the previous two directories. |

## Absolute scores

Before uses the independent round-3 review as the reference. After is my judgement of the final frame at native size. Columns give composition/depth, light/shadow, material, colour, character, effects, HUD and screenshot appeal in that order. Lane is the lowest of the first four. Scene is the lowest of all eight. Neither includes credit for changes in other worktrees.

| Scene | Height | Before | After | Lane | Scene |
| --- | ---: | --- | --- | --- | --- |
| meadow-crowd | 1080 | 6 5 6 6.5 6 4 6 5 | 6.5 7 7 7 6 4 6 5.5 | 5 → 6.5 | 4 → 4 |
| meadow-crowd | 720 | 6 5 6 6.5 6 4 5.5 5 | 6 6.5 6.5 7 6 4 5.5 5.5 | 5 → 6 | 4 → 4 |
| boss-king | 1080 | 6 6 6.5 6 4 5 4.5 5.5 | 6 7.5 7 6.5 4.5 5 4.5 5.5 | 6 → 6 | 4 → 4.5 |
| boss-king | 720 | 6 6 6.5 6 4 5 4 5.5 | 5.5 7 7 6.5 4 5 4 5 | 6 → 5.5 | 4 → 4 |
| night-neon | 1080 | 5 5 4.5 5 4 3 5.5 4.5 | 6 6.5 7 7 6 3 5.5 5.5 | 4.5 → 6 | 3 → 3 |
| night-neon | 720 | 5 5 4.5 5 4 3 5.5 4.5 | 6 6.5 6.5 7 5.5 3 5 5 | 4.5 → 6 | 3 → 3 |
| magma | 1080 | 4.5 6.5 6 5 2.5 4 4.5 4 | 4.5 7 7 5.5 3 4 4.5 4 | 4.5 → 4.5 | 2.5 → 3 |
| magma | 720 | 4.5 6.5 6 5 2.5 4 4.5 4 | 5 7 6.5 6 4 4 4.5 4.5 | 4.5 → 5 | 2.5 → 4 |
| peaks-snow | 1080 | 5.5 5.5 6 5.5 4.5 5 5 5 | 5.5 6.5 6.5 6 4.5 5 5 5 | 5.5 → 5.5 | 4.5 → 4.5 |
| peaks-snow | 720 | 5.5 5.5 6 5.5 4.5 5 5 5 | 5.5 6.5 6.5 6 4 5 5 5 | 5.5 → 5.5 | 4.5 → 4 |
| sky-fortress | 1080 | 5 5 5 5 4 3 6 4.5 | 6.5 7 7.5 7 5.5 3 6 6 | 5 → 6.5 | 3 → 3 |
| sky-fortress | 720 | 5 5 5 5 4 3 6 4.5 | 6.5 6.5 7 7 5.5 3 5.5 5.5 | 5 → 6.5 | 3 → 3 |
| weapons-fx | 1080 | 6 5.5 6 6.5 6.5 3.5 5.5 4 | 6.5 7.5 7 7 6.5 5 5.5 6 | 5.5 → 6.5 | 3.5 → 5 |
| weapons-fx | 720 | 6 5.5 6 6.5 6.5 3.5 5.5 4 | 6 7 6.5 7 6 5 5.5 5.5 | 5.5 → 6 | 3.5 → 5 |
| title | 1080 | 5 5.5 5.5 5 5 4 5 4.5 | 5 6 6 5.5 5 4 5 4.5 | 5 → 5 | 4 → 4 |
| title | 720 | 5 5.5 5.5 5 5 4 5 4.5 | 5 5.5 5.5 5 5 4 5 4.5 | 5 → 5 | 4 → 4 |

Remaining limits include overlapping cast shadows in the meadow, a cropped crown and objective panel in the 720 boss frame, dithered searchlights over the wet roof, and the shallow band of sky visible between HUD elements. Snow still has pale enemies in a bright blast and a sharp light boundary near the left edge at 1080. The 720 frame caught a more crowded tick than the baseline. The weapons captures caught volleys, which helps those scores. The title demo still varies with weather and scene. The central plaza views do not establish how well the actual chasm walls or lava pool margins read from every angle.

## Checks

Typecheck, the focused v3r4-light test and git diff --check passed. The test covers live rig expressions, plate eligibility, quality transitions, snow and ice caps, lava emission, key restoration, horizon area and late shadow attachment.

- Ran `TEST_JOBS=2 npm test` once. **180 of 181 files passed** including all v3 tests. The built-in isolated retry cleared the hostmig reconnect constructor error. It did not clear the two title attract-mode assertions in `worldGame.test.ts`. Step time was 11.78 ms then 7.55 ms against <4 ms at line 154. The combined save and localStorage equality check at line 160 also failed both times. The test does not report the changed field. Earlier [terrain notes](v3-terrain.md) found a tips difference on their base. The cause here is unconfirmed. No title, save or test-runner edits. [Full test log](../../shots/v3r4-light/unit.log).
- Ran `npm run smoke` once after the suite. **Passed** with no runtime errors. [Smoke log](../../shots/v3r4-light/smoke.log). All showcase processes finished and closed. No lead-only runs.

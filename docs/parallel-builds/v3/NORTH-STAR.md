# InfiniShoot v3: the visual and audio leap (north star)

The owner rates today's game 2/10 and expects 11/10 after this push. Fundamental changes are allowed. This page is the bar every v3 lane builds to and is scored against.

## What is wrong today (before shots: shots/v3-before/*.png, 1920x1080 HIGH)
- Camera nearly straight down: the world reads as a flat board, no sky, no horizon, no depth.
- Ground is flat checkerboard squares (looks like a debug grid), no terrain shape, no material richness.
- Characters tiny on screen and flatly lit; blob shadows only; enemies read as small blobs.
- Few, boxy props; the same grey bunker in every biome; arenas don't look designed.
- Night and magma are muddy and dithered; lava does not glow; no light from shots or effects.
- HUD type is tiny and the corners are crowded.

## The target: a premium stylized 3D action game that sells itself in one screenshot
Think of a top-tier modern indie/console action game with a handcrafted diorama look: lush sculpted islands, warm cinematic light, chunky charming characters, glowing juicy effects, and a punchy soundtrack. Original art only: never copy a specific existing game's characters, art or levels (Mega Man Legends stays a mood reference for chunky, cheerful, toy-like charm, nothing more).

Pillars (every lane serves them):
1. **Depth and framing:** lower camera pitch (about 45-55 degrees) with a narrower FOV, sky and far islands/ocean visible at the top of the frame, soft atmospheric depth, optional tilt-shift diorama depth of field at the frame edges. The visible play area stays within 10% of today's at default zoom (twin-stick readability).
2. **Light:** linear HDR pipeline with filmic tonemapping, a warm sun with real soft shadows near the player, ambient occlusion, hemisphere fill, rim light on characters, bloom on emissives, per-biome colour grading, light from shots, explosions and lava.
3. **Ground and world:** sculpted terrain with gentle height and cliffs dropping to a living ocean; blended materials (grass with tonal variation, worn dirt paths, sand, rock, snow) with a hand-painted stylized feel; dense GPU grass and flowers that sway and part around heroes; water, lava and ice that shimmer, glow and foam.
4. **Designed places:** each biome gets its own prop kit with strong silhouettes (trees with clustered foliage, faceted rocks with AO, ruins, fences, crystals, neon signs, toy machinery) composed into arenas that look designed, not scattered. No prop repeats across biomes.
5. **Characters with presence:** heroes and enemies larger and more detailed (budget raised), stylized materials with rim and emissive accents, clean outlines, expressive animation; every enemy readable in a crowd of 150 at gameplay zoom.
6. **Effects with weight:** glowing projectiles that light the ground, layered impacts and explosions (flash, fireball, smoke, sparks, shockwave, debris, scorch), trails, hit flashes, screen-space punch on big moments; enemy shots always distinct and readable.
7. **Sound with weight:** a mastered mix (compression, EQ, reverb, ducking), layered impact sounds, and a real soundtrack per biome and boss that builds with intensity.
8. **Clear, confident UI:** a larger, cleaner HUD with fewer panels in play, readable at 1080p from a couch, menus with key art, consistent styling.

## Retro look
The PS1 low-resolution look becomes an option (SETTINGS > VIDEO > LOOK: MODERN / RETRO, default MODERN), applied on top of the new shading.

## Scoring (absolute 0-10, every showcase scene, both by the lane itself and by an independent model)
Composition and depth · Light and shadow · Material richness · Colour harmony · Character readability and appeal · Effects (juice and readability) · HUD clarity · "Does this screenshot sell the game?" A scene's score is its lowest criterion. Target: 8 or more on every scene; 9+ is the goal.

## Showcase scenes (test links; capture at 1920x1080 and 1280x720, quality HIGH and LOW, seed 42, god mode)
- meadow-crowd: `?test&seed=42&god&quality=high&stage=1&swarm=60&day`
- boss-king: `?test&seed=42&god&quality=high&stage=1&bossnow&nointro`
- night-neon: `?test&seed=42&god&quality=high&biome=neon&night&swarm=40`
- magma: `?test&seed=42&god&quality=high&stage=4&swarm=50`
- peaks-snow: `?test&seed=42&god&quality=high&stage=3&swarm=40`
- sky-fortress: `?test&seed=42&god&quality=high&biome=sky&swarm=40`
- weapons-fx: `?test&seed=42&god&quality=high&weapons=lightning:4,missiles:4&swarm=30`
- title: the title screen (`?screen=title` or the default start; check src/dev/testLinks.ts)
Before shots of the first five are in shots/v3-before/ on the lead's checkout; capture your own "before" from your base before changing anything.

## Performance (hard gate)
`npm run bench:real -- --check` must pass. HIGH 1080p heavy scenes hold 60 fps on the reference Mac (frame p95 <= 16.8 ms, GPU p95 <= 8 ms). LOW keeps today's budgets for integrated GPUs (simpler shading, no AO, fewer grass blades). Report before/after numbers.

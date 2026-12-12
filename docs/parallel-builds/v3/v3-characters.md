Lane v3-characters: heroes, enemies and bosses with presence.
Owns: src/game/{heroModel.ts,heroModelFaces.ts,heroModelParts.ts,heroModelTextures.ts,enemyModels.ts,enemyAnim.ts,procAnim.ts,biome3Models.ts,bosses3Models.ts,biomeFoeView.ts,animMath.ts}, src/render/{accessories.ts,rigOverlay.ts,lod.ts}, the model-building and pose code of the bosses (bosses.ts and friends: presentation parts only, never their attack logic), tests/v3characters.test.ts, notes/lanes/v3-characters.md. Read docs/ART-BIBLE.md and notes/lanes/g6-models.md first (the Gate 6 refresh you build on).
Build:
(1) Raise the bar: heroes with more detail (budget up to about 3,000 triangles each, LOD for crowds and LOW), clean bevels, layered armour, glowing emissive accents, the painted faces kept and sharpened; every hero instantly recognisable by silhouette.
(2) The common enemies and every boss redone to the same standard (enemies up to about 1,200 triangles with LODs; bosses up to about 15,000), with personality and clear readable silhouettes in a crowd of 150; set userData.v3 hints (rim, emissive, outline) per the CONTRACT; cast shadows.
(3) Animation with weight: run cycles with arm swing and squash/stretch, idle breathing, anticipation and follow-through on attacks, hit reactions, deaths that pop; boss entrances and phase changes with presence. Keep it procedural or keyframed in code; no external assets.
(4) Larger on screen: coordinate with the new camera (v3-render lowers the pitch); characters must read clearly at gameplay zoom at 1280x720.
Keep the crowd of 150 within <= 2 ms GPU on HIGH.

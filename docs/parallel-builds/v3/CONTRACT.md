# v3 lane contract (shared rules so parallel lanes fit together)

Lanes: v3-render, v3-terrain, v3-props, v3-characters, v3-vfx, v3-audio, v3-ui. Each owns the files its brief lists; shared files (src/game/game.ts, src/game/systems/render.ts, src/game/settings.ts, src/dev/testLinks.ts, i18n catalogs) take small additive edits only.

## Materials
- `createRetroMaterial` (src/render/retroMaterial.ts) stays the single factory and keeps its signature. v3-render upgrades its shader (lit, shadowed, stylized) so every existing mesh improves without changes elsewhere.
- New per-material hints for v3-render go in `material.userData.v3` (any lane may set them now; they are ignored until v3-render merges): `{ roughness?: number, metal?: number, emissive?: '#hex', emissiveIntensity?: number, rim?: number, outline?: boolean, ao?: boolean (mesh has a vertex attribute 'ao' 0..1), wind?: number (sway strength for foliage), toon?: number (band count) }`.
- Vertex attribute names: `color` (sRGB authored), `ao` (0..1, 1 = unoccluded), `wind` (0..1 weight).
- Colours stay authored as sRGB hex; v3-render converts for its linear pipeline. Never `.clone()` retro materials.

## Lights and shadows
- v3-render owns lights, shadow maps, AO, fog, tonemapping, grading and the camera (src/game/cameraRig.ts).
- Meshes declare `castShadow` / `receiveShadow`: heroes, enemies, bosses and props cast; terrain, water and decals receive; instanced crowds may cast on HIGH only.
- Dynamic lights from effects go through the existing light cluster API (src/render/lightCluster.ts); v3-vfx emits, v3-render renders.

## Simulation stays untouched
Presentation only: nothing in v3 may change gameplay state, collision, spawn positions or the seeded RNG. Cosmetic randomness uses the cosmetic stream, never Math.random in gameplay code. Collider footprints of walls and cover keep their positions and sizes (visuals around them may change; extra decor must not collide). Co-op clients must see the same world: anything visual derived from the seed or synced state.

## Budgets (1080p HIGH heavy scene, reference Mac; LOW has its own simpler paths)
- Terrain + grass + water + sky: <= 2.5 ms GPU. Props: <= 250 draw calls for the whole static world (merge and instance). Characters: crowd of 150 <= 2 ms GPU. VFX: <= 1.5 ms GPU at peak. Post (AO, bloom, grade, DOF): <= 2.5 ms GPU.
- No per-frame allocations in hot paths; instanced pools upload live slots only (`commit(attr, count)`).

## Proof each lane delivers
Before/after captures of the showcase scenes (NORTH-STAR.md) at 1920x1080 and 1280x720, HIGH and LOW, put side by side in shots/<lane>/compare-*.png and LOOKED AT; an honest self-score per scene on the NORTH-STAR rubric; bench:real numbers before/after; all checks passing.

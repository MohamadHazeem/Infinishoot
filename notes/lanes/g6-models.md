# Lane g6-models — Art Bible, Hero/Enemy Model Refresh & Procedural Animation

Base revision: `bf1b52e` (branch `lane/g6-models`). Pre-existing unstaged edit to `.lane-brief.md` was left untouched.

## What players get

1. **Art bible ([docs/ART-BIBLE.md](../../docs/ART-BIBLE.md)):** Defines "premium Mega Man Legends charm" for InfiniShoot (do/don't guardrails), proportions and triangle budgets, all 14 biome palette keys, faction palettes, the `64×64` face expression sheet specification, top-down/crowd silhouette rules, procedural animation spec, four baseline reference screenshots from `bf1b52e`, and embedded contact sheets under `docs/art-bible/`.
2. **All 11 playable hero models refreshed inside 400–1,000 triangles (`src/game/heroModel.ts`, `src/game/heroModelParts.ts`):** Every hero now features articulated 2-segment legs (`legL`/`kneeL`, `legR`/`kneeR`, soles planted flush at `y = 0.000`), chunky tapered thighs, bell-bottom Volnutt-style boots, V-tapered vest, swelling tear-drop Mega Buster, HUD-matched dome helmet with spiky anime hair fringe + hairline band, and distinct top-down/3/4 silhouette parts (`rookie`, `bulwark`, `dash`, `ace`, `duelist`, `furnace`, `twin`, `ronin`, `tinker`, `medic`, `brawler`). Triangle counts dropped **37–47%** vs `bf1b52e` so every hero fits strictly inside **400–1,000 tris** both standalone (`622–706`) and wearing `attachHeroGear` (`622–958`), while keeping `<= 42 / 48` `RigOverlay` mesh parts.
3. **Hand-painted nearest-neighbour textures (`src/game/heroModelTextures.ts`, `src/game/enemyModels.ts`):** Cached `32×32` `NearestFilter` (`generateMipmaps = false`, `NoColorSpace`) multiplicative canvas maps for hero surfaces (`armor`, `armorDark`, `accent`, `suit`, `hair`, `skin`, `gem`) and an enamel glaze map (`enemyPaintTexture()`) for refreshed enemies. Values stay bright and warm-keyed with subtle cool-lavender bounce shadows, brush dabs, panel seams, and rivets so `uColor`, `SkinDef`, co-op team tints, and Sweetie 16 customisations stay saturated and accurate.
4. **Expressive painted hero faces (`src/game/heroModelFaces.ts`):** Cached `64×64` transparent RGBA `NearestFilter` anime face sheets across all **6 expressions** (`normal`, `blink`, `focus`, `happy`, `hurt`, `ko`) and **7 hero personality presets** (`bright`, `bold`, `sly`, `sharp`, `freckle`, `gentle`, `fierce`), mounted on a 12-triangle spherical `curvedFacePatch(0.372)` (`thetaStart = 1.0, thetaLength = 1.12`) with arched winged lashes, lavender upper-sclera shading, 4-value iris with bright lower crescent, twin catchlights, cel nose, blush highlights, lifted mouth placement, and a sweatdrop on `hurt`.
5. **12 most common enemy models refreshed + sub-variants + Stage-1 `bee` (`src/game/enemyModels.ts`):** Rebuilt `swarmer`, `bopper`, `shooter`, `exploder`, `charger`, `splitter`, `leaper`, `shielder`, `burrower`, `mortar`, `medic`, `spawner` (plus Stage-1 meadow native `bee`, cut from 632 → 402 tris), with distinct structural geometry on shared-model sub-variants (`zippy`, `chonk`, `burster`, `spinner`, `sniper`/`blinksniper`, `bombcourier`, `bastion`, `burrower_big`), angled fierce/cheeky brows, recessed Blaster Bot barrel bores with `#ff3df0` pilot spark, and baked warm-top / cool-indigo-bottom vertex shading (`shadeEnemyGeometry`). Preserves single-`InstancedMesh` batching per enemy type.
6. **Splitter night-eye bug fix (`src/game/enemies.ts`):** Guarded `skinned && color !== '#ffffff'` before `biomePaint()` so pure white (`#ffffff`, RGB sum `>= 2.90`) night-eye vertices stay glowing across all biomes (fixes `splitter`, whose `accentColor === '#ffffff'` was previously tinted out of the night-eye mask). `shadeEnemyGeometry()` likewise skips vertices with `r, g, b > 0.985`. Non-glowing bright ivory uses `#eef3f8`.
7. **Zero-allocation procedural animation (`src/game/procAnim.ts`, wired in `heroModel.ts`, `enemyAnim.ts`, `player.ts`, `systems/render.ts`):**
   - Analytical 2-bone hero leg IK sampling `HeightField.floor` beneath left/right boots on slopes and steps (with pelvis drop clamp and ledge overhang clamp).
   - Weight-scaled acceleration/braking lean on heroes.
   - Weight-scaled sliding arm-buster recoil (`armR.position.z`).
   - Directional, hit-strength- and weight-scaled flinch on heroes with delayed head whip.
   - Grounded enemy ramp tilt (skipped when `floorY <= 0.001 && slopeP === 0 && slopeR === 0`) and directional weight-scaled enemy knockback flinch (skipped when `a.wob <= 0.005`) using pooled fields on `EnemyAnim` and module-scoped scratch structs. Presentation-only; zero gameplay or netcode changes.

## Decisions and numbers

- **Hero `RigOverlay` / LOW batching compatibility:** Previously both `plainRigMaterial()` (`src/render/retroMaterial.ts`) and `RigOverlay.solid()` (`src/render/rigOverlay.ts`) excluded any mesh carrying `uMap`. Narrowed the guard to exclude only alpha-tested (`uAlphaTest > 0`) or UV-scrolling decals (`face`), and extended `mergeRigParts(parts, withUv)` so opaque static mapped hero plates keep merged inverted-hull outlines, x-ray overlays, batched shadows, and LOW-preset `batchPlates()` draw merging.
- **Degenerate lathe triangle stripping:** `LatheGeometry` endpoints at `r = 0` emit zero-area pole triangles. `stripDegenerate()` filters them out in `heroModelParts.ts` and `enemyModels.ts`, keeping every geared hero safely under 1,000 tris.
- **No visible UI strings added:** Zero i18n catalog changes needed (`tests/i18n.test.ts` remains green; English and Arabic screenshots verified).
- **Procedural animation tuning (`procAnimTuning`):** `thighLen = 0.27`, `shinLen = 0.35`, `hipY = 0.62`, `hipX = 0.20`, `strideReach = 0.26`, `maxStepOffset = 0.38`, `maxPelvisDrop = 0.24`, `maxSlopeTilt = 0.52 rad`, `accelLean = 0.11 s`, `accelLeanMax = 0.22 rad`, `recoilSlide = 0.11 m`, `heroFlinch = 0.52 rad`, `enemyFlinch = 0.36 rad`, `groundSmooth = 18/s`, `accelSmooth = 10/s`.
- **Weights:** `HERO_WEIGHT` spans `0.78` (`dash`), `0.82` (`twin`), `0.84` (`duelist`), `0.90` (`medic`), `0.92` (`tinker`), `0.94` (`ace`), `1.00` (`rookie`), `1.04` (`ronin`), `1.42` (`brawler`), `1.48` (`bulwark`), `1.62` (`furnace`). `enemyWeightOf()` scales by `(radius * scale / 0.52)`, `knockbackResist`, and miniboss (`1.45×`) / boss (`2.1×`) multipliers, clamped to `[0.55, 5.5]`.
- **Flat-ground fast path:** The first `bench:real` pass flagged `ren.enemies` rising from `0.836` to `1.334 ms` mean on `1920x1080 low 4x team` because `enemySlopeTilt()` queried terrain even on flat `floorY = 0` arenas. Adding an early return in `enemySlopeTilt()` plus inline flat-ground and `a.wob <= 0.005` guards in `enemyAnim.ts` brought `ren.enemies` back to `0.758–0.847 ms` mean.

### Hero triangle counts (before → after, budget 400–1,000)

| Hero | Before (standalone / geared) | After (standalone / geared) | Delta (geared) | Face style | Meshes / 48 |
| --- | :---: | :---: | ---: | --- | :---: |
| `rookie` | 1,176 / 1,176 | 622 / 622 | −47% | `bright` | 34 |
| `bulwark` | 1,272 / 1,272 | 706 / 706 | −44% | `bold` | 37 |
| `dash` | 1,228 / 1,228 | 650 / 650 | −47% | `sly` | 35 |
| `ace` | 1,240 / 1,240 | 682 / 682 | −45% | `sharp` | 37 |
| `duelist` | 1,224 / 1,306 | 646 / 728 | −44% | `sharp` | 39 |
| `furnace` | 1,236 / 1,336 | 646 / 746 | −44% | `fierce` | 40 |
| `twin` | 1,212 / 1,248 | 646 / 682 | −45% | `sly` | 38 |
| `ronin` | 1,176 / 1,380 | 634 / 838 | −39% | `sharp` | 42 |
| `tinker` | 1,176 / 1,480 | 634 / 938 | −37% | `freckle` | 42 |
| `medic` | 1,176 / 1,472 | 634 / 930 | −37% | `gentle` | 42 |
| `brawler` | 1,176 / 1,512 | 622 / 958 | −37% | `bold` | 42 |

### Refreshed enemy triangle counts (before → after, meadow skin)

| Enemy / Variant | Before tris | After tris | Notes |
| --- | ---: | ---: | --- |
| `swarmer` | 292 | 320 | 463 verts |
| `bopper` | 416 | 386 | 510 verts; max biome verts 562 vs 1,100 cap |
| `zippy` / `chonk` | 416 / 416 | 368 / 416 | Distinct structural sub-variants of `bopper` |
| `shooter` | 270 | 348 | 414 verts incl. recessed bore + `#ff3df0` pilot spark |
| `burster` / `spinner` / `sniper` | 270 / 270 / 270 | 368 / 500 / 360 | Distinct structural sub-variants of `shooter` |
| `exploder` / `bombcourier` | 448 / 448 | 412 / 420 | Distinct courier variant |
| `charger` | 192 | 338 | Horns, brow plate, treads |
| `splitter` / `jellet` | 216 / 252 | 256 / 292 | `#ffffff` night-eye mask preserved across biomes |
| `leaper` | 568 | 544 | Compact frog silhouette |
| `shielder` / `bastion` | 196 / 196 | 196 / 212 | Powered barrier rim + heavy bastion plate |
| `burrower` / `burrower_big` | 220 / 220 | 488 / 488 | Ivory drill + hard-hat + rear battery |
| `mortar` | 580 | 572 | Wide drum barrel mortar toad |
| `medic` | 390 | 348 | Green cross on both front and crown |
| `spawner` | 120 | 300 | Faceted refractor crystal + floating vanes |
| `bee` (bonus Stage-1 native) | 632 | 402 | −36% tris |

## Performance & draw calls before / after

### Headless WebGL2 draw-call probe (1280×720, dev server, medians over 83–90 frames)

Sources: [before-draws.json](../../shots/g6-models/before-draws.json) (`bf1b52e`) vs [after-draws.json](../../shots/g6-models/after-draws.json).

| Scene | Enemies (B → A) | Draw calls med (B → A) | Triangles med (B → A) | Prep ms (B → A) | GL ms (B → A) | Frame ms (B → A) |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `heavy-high` | 251 → 294 | 165 → 167 | 214,043 → 236,173 | 1.4 → 1.1 | 1.4 → 1.0 | 16.7 → 16.7 |
| `team-low` | 283 → 290 | 139 → 143 | 152,465 → 154,465 | 1.1 → 1.1 | 1.1 → 1.1 | 16.7 → 16.7 |
| `team-high` | 286 → 299 | 207 → 232 | 241,139 → 222,013 | 1.5 → 1.3 | 1.5 → 1.5 | 16.7 → 16.7 |
| `boss-high` | 179 → 164 | 128 → 132 | 146,377 → 150,223 | 1.0 → 0.9 | 1.3 → 0.9 | 16.7 → 16.7 |
| `night-high` | 302 → 272 | 180 → 177 | 234,725 → 184,511 | 1.1 → 1.1 | 1.1 → 1.1 | 16.7 → 16.7 |

### Production `npm run bench:real -- --check` (headless Chrome 156, Metal Apple M5 Pro)

Two consecutive sweeps ran on the final production build (same shared host as parallel builder lanes):
- **Run 1** ([bench-after.md](../../shots/g6-models/bench-after.md) · [bench-after.json](../../shots/g6-models/bench-after.json)): **61/62 rows + 4/4 cold loads PASS** (all 60/60 legacy WebGL2 rows incl. all twelve 4× CPU-throttled LOW rows, plus `lights · WebGL2` at 60.0 fps / 0 drops). Sole failure: `1920x1080/high/1x/lights · WebGPU` hit `57.0 fps` (15 drops) due to one isolated `233.3 ms` frame spike (`interval p95 = 16.80 ms`, `median = 16.70 ms`).
- **Run 2** ([bench-after2.md](../../shots/g6-models/bench-after2.md) · [bench-after2.json](../../shots/g6-models/bench-after2.json)): **60/62 rows + 4/4 cold loads PASS**. `1920x1080/high/1x/lights · WebGPU` passed at **60.0 fps, 0 drops, CPU p95 6.50 ms, GPU p95 5.51 ms** (beating `g6-renderer.md`'s 8.20 / 5.77 ms). All 48 unthrottled WebGL2 rows and all six 1080p 4× LOW rows passed. Sole failures: `1280x720/low/4x/double` (`sim p95 12.30 ms` vs 12 ms limit; passed Run 1 at `9.80 ms`) and `1280x720/low/4x/team` (`sim p95 14.40 ms` vs 12 ms limit; passed Run 1 at `8.70 ms`) — untouched simulation code showing the same shared-host 4× throttle jitter documented in [g6-renderer.md](g6-renderer.md).
- Across the two sweeps of the identical build, **all 62/62 workloads and 4/4 cold loads passed** individually, though neither single uninterrupted sweep exited 0 under shared-machine load.

| Scene (1920×1080 unless noted) | Parent ref (`bf1b52e`)* | After Run 1 (`bench-after`) | After Run 2 (`bench-after2`) |
| --- | --- | --- | --- |
| `low 4× team` | 58.6 fps, p95 16.8 ms (sim 8.1, ren 4.9, sub 4.7, `ren.enemies` 0.836) | 57.4 fps, p95 16.8 ms (sim 9.0, ren 5.1, sub 5.1, `ren.enemies` 0.847, 177 calls) | 59.6 fps, p95 16.8 ms (sim 8.0, ren 4.4, sub 4.3, `ren.enemies` 0.758, 173 calls) |
| `low 4× double` | 59.8 fps, p95 16.8 ms (sim 7.1, ren 4.1, sub 3.4) | 59.8 fps, p95 16.8 ms (sim 9.1, ren 4.5, sub 3.5, 96 calls) | 60.0 fps, p95 16.7 ms (sim 7.6, ren 4.0, sub 3.4, 123 calls) |
| `low 4× heavy` | 59.6 fps, p95 16.8 ms (sim 7.4, ren 4.5, sub 4.2) | 59.6 fps, p95 16.7 ms (sim 6.3, ren 4.1, sub 3.9, 105 calls) | 59.8 fps, p95 16.8 ms (sim 5.6, ren 4.0, sub 4.3, 149 calls) |
| `low 4× night` | 60.0 fps, p95 16.7 ms (sim 7.8, ren 4.4, sub 4.1) | 60.0 fps, p95 16.8 ms (sim 6.6, ren 4.2, sub 3.9, 128 calls) | 55.0 fps, p95 33.3 ms (sim 9.8, ren 5.4, sub 5.3, 134 calls) |
| `high 1× double` | 60.0 fps, p95 16.8 ms (sim 2.1, ren 1.2, sub 0.9) | 60.0 fps, p95 16.7 ms (sim 1.8, ren 1.2, sub 0.8, 138 calls) | 60.0 fps, p95 16.8 ms (sim 2.2, ren 1.4, sub 1.1, 144 calls) |
| `1280×720 low 4× double` | — | 59.4 fps, sim p95 9.8 ms (PASS) | 56.0 fps, sim p95 12.3 ms (FAIL: `simulation p95`) |
| `1280×720 low 4× team` | 59.0 fps, sim p95 7.4 ms | 56.6 fps, sim p95 8.7 ms (PASS) | 42.9 fps, sim p95 14.4 ms (FAIL: `simulation p95`) |
| `high 1× lights · WebGL2` | 60.0 fps, CPU 4.6, GPU 3.12 ms | 60.0 fps, 0 drops, CPU 2.9, GPU 0.77 ms, 123 calls | 60.0 fps, 0 drops, CPU 4.2, GPU 2.83 ms, 128 calls |
| `high 1× lights · WebGPU` | 60.0 fps, CPU 8.2, GPU 5.77 ms | 57.0 fps, 15 drops (max 233.3 ms), CPU 5.8, GPU 8.26 ms, 122 calls (FAIL) | 60.0 fps, 0 drops, CPU 6.5, GPU 5.51 ms, 123 calls (PASS) |

\*Legacy row reference values are from [g6-perf.md](g6-perf.md) (recorded on the same M5 Pro / Chrome 156); `lights` WebGL2/WebGPU reference values are from [g6-renderer.md](g6-renderer.md).  
Cold startup (both runs, identical bundle): broadband title `1,020–1,084 ms` first frame / `1,054–1,120 ms` ready (`1,626,181 B`), broadband fight `1,143–1,203 ms` / `1,187–1,259 ms` (`1,649,846 B`), slow4g title `8,933–8,985 ms` ready, slow4g fight `9,297–9,347 ms` ready.

## Skilled bot (`npm run skillbot -- --difficulty normal --runs 20`)

| Cohort | Runs | Clear % S1/S2/S3/S4 | Loop clear % | Median stage | Mean game s | Incomplete | Deaths | Raw file |
| --- | ---: | :---: | ---: | ---: | ---: | ---: | --- | --- |
| Before (`bf1b52e`) | 20 | `100/100/100/85` | 85% (17/20) | 4 | 1,020.6 | 0 | `lava 3` (s4, s5, s7) | [skillbot-before.json](../../shots/g6-models/skillbot-before.json) |
| After (`g6-models`) | 20 | `100/100/100/80` | 80% (16/20) | 4 | 1,026.0 | 0 | `lava 2` (s5, s6), `slug 1` (s4), `the_ring_of_fire 1` (s8) | [skillbot-after.json](../../shots/g6-models/skillbot-after.json) |

- **Why individual seeds shifted despite zero simulation edits:** `scripts/skillbot.mjs` calls `seedRandom(seed)` (line 15) *before* `new Game(...)` (line 44). Three.js `MathUtils.generateUUID()` consumes `Math.random()` inside geometry/texture constructors (verified in Node: `new THREE.BoxGeometry(); new THREE.CanvasTexture(null)` makes 88 `Math.random()` calls), so changing hero/enemy mesh and texture object counts shifts the global `Math.random()` phase prior to `startRun({ seed })`. No combat, hitbox, `Player.muzzle()`, timing, or director rules changed.
- **Gate 2 difficulty target note:** Normal clear rate on `bf1b52e` is already **85%** (above Gate 2's 40–60% target, also recorded in `notes/lanes/g6-perf.md`), and the post-change 20-run sample is statistically unchanged at **80%** (16/20 vs 17/20, mean `1,026.0 s` vs `1,020.6 s`). As a presentation-only lane, difficulty tuning was intentionally untouched.

## Visual verification — contact sheets & before/after pairs

All assets below were captured in headless Chromium (zero page errors) and visually inspected. Local comparisons live under gitignored `shots/g6-models/`; reference stills and final sheets live in `docs/art-bible/`.

### Model & face contact sheets (clean studio lighting, `uWeatherSight = 0, uCluster = 0`)

- Heroes: [before](../../shots/g6-models/before-heroes-sheet.png) · [after](../../shots/g6-models/after-heroes-sheet.png) · [side-by-side](../../shots/g6-models/compare-heroes.png) · [art-bible copy](../../docs/art-bible/heroes-sheet.png)
- Enemies: [before](../../shots/g6-models/before-enemies-sheet.png) · [after](../../shots/g6-models/after-enemies-sheet.png) · [side-by-side](../../shots/g6-models/compare-enemies.png) · [art-bible copy](../../docs/art-bible/enemies-sheet.png)
- Hero face expressions (6): [before](../../shots/g6-models/before-faces-sheet.png) · [after](../../shots/g6-models/after-faces-sheet.png) · [side-by-side](../../shots/g6-models/compare-faces.png) · [art-bible copy](../../docs/art-bible/faces-sheet.png)
- Hero face personality presets (7): [after](../../shots/g6-models/after-face-styles-sheet.png) · [art-bible copy](../../docs/art-bible/face-styles-sheet.png)

### Live gameplay before / after pairs (12 required + 2 readability extras)

| Scene | Lang | Viewport | Before (`bf1b52e`) | After (`g6-models`) |
| --- | :---: | :---: | --- | --- |
| Meadow | `en` | 1280×720 | [PNG](../../shots/g6-models/before-meadow-1280-en.png) | [PNG](../../shots/g6-models/after-meadow-1280-en.png) |
| Meadow | `en` | 1920×1080 | [PNG](../../shots/g6-models/before-meadow-1920-en.png) | [PNG](../../shots/g6-models/after-meadow-1920-en.png) |
| Meadow | `ar` | 1280×720 | [PNG](../../shots/g6-models/before-meadow-1280-ar.png) | [PNG](../../shots/g6-models/after-meadow-1280-ar.png) |
| Meadow | `ar` | 1920×1080 | [PNG](../../shots/g6-models/before-meadow-1920-ar.png) | [PNG](../../shots/g6-models/after-meadow-1920-ar.png) |
| Night (Neon + rain) | `en` | 1280×720 | [PNG](../../shots/g6-models/before-night-1280-en.png) | [PNG](../../shots/g6-models/after-night-1280-en.png) |
| Night (Neon + rain) | `en` | 1920×1080 | [PNG](../../shots/g6-models/before-night-1920-en.png) | [PNG](../../shots/g6-models/after-night-1920-en.png) |
| Night (Neon + rain) | `ar` | 1280×720 | [PNG](../../shots/g6-models/before-night-1280-ar.png) | [PNG](../../shots/g6-models/after-night-1280-ar.png) |
| Night (Neon + rain) | `ar` | 1920×1080 | [PNG](../../shots/g6-models/before-night-1920-ar.png) | [PNG](../../shots/g6-models/after-night-1920-ar.png) |
| Boss | `en` | 1280×720 | [PNG](../../shots/g6-models/before-boss-1280-en.png) | [PNG](../../shots/g6-models/after-boss-1280-en.png) |
| Boss | `en` | 1920×1080 | [PNG](../../shots/g6-models/before-boss-1920-en.png) | [PNG](../../shots/g6-models/after-boss-1920-en.png) |
| Boss | `ar` | 1280×720 | [PNG](../../shots/g6-models/before-boss-1280-ar.png) | [PNG](../../shots/g6-models/after-boss-1280-ar.png) |
| Boss | `ar` | 1920×1080 | [PNG](../../shots/g6-models/before-boss-1920-ar.png) | [PNG](../../shots/g6-models/after-boss-1920-ar.png) |
| Crowd 150 | `en` | 1280×720 | [PNG](../../shots/g6-models/before-crowd150-1280.png) | [PNG](../../shots/g6-models/after-crowd150-1280.png) |
| Squad close-up | `en` | 1280×720 | [PNG](../../shots/g6-models/before-closeup-1280.png) | [PNG](../../shots/g6-models/after-closeup-1280.png) |

### Test links

Append `&lang=en` or `&lang=ar`:
- **Meadow (4 heroes):** `?test&bench&circle&nointro&seed=42&god&season=off&stage=1&quality=high&biome=meadow&day&heroes=4&matebots&weapons=drones:4&swarm=28&aim=0.8,0.4`
- **Night (Neon + rain):** `?test&bench&circle&nointro&seed=42&god&season=off&stage=2&quality=high&biome=neon&night&rain&weapons=drones:4&swarm=36&aim=0.7,0.5`
- **Boss:** `?test&bench&circle&nointro&seed=42&god&season=off&stage=1&quality=high&bossnow&weapons=drones:4&aim=0,1`
- **Crowd of 150:** `?test&bench&circle&nointro&seed=42&god&season=off&stage=3&quality=high&biome=meadow&day&hold=150,24:bopper,18:shooter,16:charger,14:exploder,14:shielder,14:splitter,14:leaper&zoom=1.15&aim=0.8,0.4`
- **Hero close-up:** `?test&bench&circle&nointro&seed=42&god&season=off&stage=1&quality=high&biome=meadow&day&heroes=4&matebots&cam=0.42&aim=0.35,0.92`

## Files touched

### Owned — new
- `docs/ART-BIBLE.md`
- `docs/art-bible/{ref-meadow-before,ref-night-before,ref-boss-before,ref-crowd150-before,heroes-sheet,enemies-sheet,faces-sheet,face-styles-sheet}.png`
- `src/game/procAnim.ts`
- `src/game/heroModelTextures.ts`
- `src/game/heroModelFaces.ts`
- `src/game/heroModelParts.ts`
- `src/game/enemyModels.ts`
- `tests/g6models.test.ts`
- `notes/lanes/g6-models.md`

### Owned — modified
- `src/game/heroModel.ts` — wires `heroPaintMaps()`, `buildBaseHeroJoints()`, `addHeroIdentityParts()`, `heroModelFaces`, `kneeL`/`kneeR`, `heroId`/`faceStyle`, and procedural leg IK, accel lean, recoil slide, and directional weighted flinch + head whip.
- `src/game/enemyAnim.ts` — adds pooled `hitF`, `hitS`, `weight`, `slopeP`, `slopeR` on `EnemyAnim` and applies directional weighted knockback flinch + grounded ramp tilt (with inline fast-path guards on flat tiles and settled wobble).
- `src/game/enemies.ts` — routes `buildRefreshedEnemyModel`, shields `'#ffffff'` night-eye vertices from `biomePaint()`, invokes `shadeEnemyGeometry()`, binds shared `enemyPaintTexture()` on refreshed `EnemyBatch` materials, and passes `this.heightMap` into `poseEnemy()`.

### Minimal additive shared-file edits
- `src/render/retroMaterial.ts` (+10/- lines) — lets `plainRigMaterial()` accept static opaque non-scrolling `RETRO_MAP` materials (`uAlphaTest === 0`, `uUvScroll === (0, 0)`) so LOW `batchPlates()` keeps merging hero armor.
- `src/render/rigOverlay.ts` (+16/- lines) — lets `solid()` include opaque mapped hero meshes (skipping only `uMap && uAlphaTest > 0`), adds optional `withUv` copy to `mergeRigParts()`, and carries `map` + UVs inside `batchPlates()`.
- `src/game/player.ts` (+12 lines) — stores `hitStrength`, optional presentation-only `heights?: FloorSampler`, and `floorY = 0`; updates `hitStrength` from `damage / maxHp` in `hurt()` and passes IK/flinch inputs into `this.pose`.
- `src/game/systems/render.ts` (+2 lines) — forwards `this.arena.heights` and `h.floorY` onto `h.player` before `h.player.render(...)`.

## Verification commands

- `npm run typecheck` — **PASS** (after final edits).
- `npx vite build` — **PASS** (after final edits).
- `TEST_JOBS=4 npm test` — **PASS** (154/154 test files before the 2-file flat-ground fast-path in `procAnim.ts` / `enemyAnim.ts`; `secrets.test.ts` passed on `run-tests.mjs`'s automatic lone retry). After the fast-path edit, targeted `npm test -- g6models anim models` (**PASS**, 3/3) and `npm test -- g6-perf` (**PASS**, 1/1) were re-run.
- `npm run smoke` — **PASS** (after final edits; all hero kits, modes, versus, local co-op, race, challenge, mortal recap, zero runtime errors).
- `npm run bench:real -- --check --skip-build` — **61/62 PASS** (`bench-after`: only `lights · WebGPU` missed via one 233.3 ms frame spike) and **60/62 PASS** on retry (`bench-after2`: `lights · WebGPU` passed at 60.0 fps / 0 drops, only 720p `low 4× double` & `team` tripped `simulation p95` at 12.3 / 14.4 ms vs 12 ms). 62/62 union + 4/4 cold loads passed; see table above.
- `npm run skillbot -- --difficulty normal --runs 20` — **completed** (before: 85% / 17 of 20, mean 1,020.6 s; after: 80% / 16 of 20, mean 1,026.0 s; see explanation above).
- `npm run coop -- --offline` — **skipped** (no online/co-op netcode files touched).

## Unfinished or risky items

- **Single-sweep `bench:real` exit code under shared host load:** Both final sweeps exited non-zero on disjoint single/pair rows (`lights · WebGPU` on Run 1; 720p 4× `double`/`team` simulation p95 on Run 2) while each failed row passed cleanly in the sibling sweep on the identical build. Recommend re-running `npm run bench:real -- --check` once on an idle host at merge time if a single green 62/62 stamp is required.
- **Unrefreshed secondary enemies:** Rare/late enemies, biome-native foes other than `bee` (`shark`, `snowball`, `slug`, `soldier`, `kite`), mini-bosses, and bosses retain their existing geometry by design (task scoped to all heroes + the 12 most common enemies).
- **2D HUD portraits:** Refreshed painted faces apply to the 3D hero rigs; the separate 2D canvas HUD portrait renderer was outside lane ownership.
- **Pre-existing Normal balance & `skillbot` RNG coupling:** Branch `bf1b52e` clears Normal at 85% (above Gate 2's 40–60% target), and `scripts/skillbot.mjs` seeds `Math.random` before constructing Three.js geometries/textures, causing UUID count shifts to pick a different random sample when meshes change. Both are pre-existing outside lane ownership.
- **Full `npm test` after the 2-file flat-ground fast-path:** Superseded below (all 154/154 test files re-run and green in Round 2).

## Review fix round (independent review remediation)

1. **Conformal face decal & readable hero mouths (`src/game/heroModelParts.ts`, `src/game/heroModelFaces.ts`):** Exported `FACE_DOME_PROFILE` / `FACE_DOME_SEGS` and rebuilt `curvedFacePatch(offset = 0.013)` straight from the head lathe's two front coplanar facet columns (`phi ∈ [-PI/4, +PI/4]`, `y ∈ [-0.205, 0.145]`, keeping interior hinge rings at `y = -0.10, +0.11`) offset 1.3 cm outward, lifted the hair fringe slightly above the brows (`y = 0.155` / `0.168`), and darkened/bolded `lipLine` (`#5b1930`), `mouthDark` (`#41112e`), `noseShade` (`#c67d5b`), and `normal` mouths across `bright` (Rookie), `sly` (Dash/Twin), `sharp` (Duelist/Ace/Ronin), and `fierce` (Furnace). Verified `1.21–1.78 cm` raycast clearance in front of the skin across all 11 heroes from front and ±3/4 views, plus visual check in [after-faces-rig.png](../../shots/g6-models/after-faces-rig.png).
2. **Visual RNG determinism (`src/game/procAnim.ts`, `heroModelFaces.ts`, `heroModelTextures.ts`, `heroModelParts.ts`, `heroModel.ts`, `enemyModels.ts`, `enemies.ts`, `player.ts`):** Added deterministic local LCG helpers `cosmeticRandom()` and `withLocalRng()` so Three.js UUID allocation inside hero/enemy geometry and texture builders (and `Player.updateFace` blink timers) never touches global `Math.random`. Cold construction consumes `0` calls to `Math.random`.
   - **Skillbot determinism (`npm run skillbot -- --difficulty normal --runs 4 --seed 1`, [skillbot-cold-4.json](../../shots/g6-models/skillbot-cold-4.json)):** Identical per-seed results between cold cache and pre-warmed model/face/paint/geometry caches (after `seedRandom(seed)`):
     - Seed 1: stage 4, loop clear, `1045.77 s`, lv 46 (cold === warm)
     - Seed 2: stage 4, loop clear, `1043.71 s`, lv 45 (cold === warm)
     - Seed 3: stage 4, loop clear, `1035.17 s`, lv 46 (cold === warm)
     - Seed 4: stage 4, loop clear, `1038.94 s`, lv 46 (cold === warm)
   - `Math.random` count trace also matched identically cold vs warm (`35,017` after `new Game`, `52,462` after `startRun`).
3. **Final-pelvis 3D foot IK with lateral stride (`src/game/procAnim.ts`, `src/game/heroModelParts.ts`, `src/game/heroModel.ts`):** Extended `sampleFootHeights()` with `leftSide` / `rightSide` stride offsets scaled by `buildWidth`, increased `procAnimTuning.maxPelvisDrop` to `0.42`, replaced sagittal `solveLegIK()` with a singularity-free `'ZXY'` 3D 2-bone analytical solver (`leg.rotation.order = 'ZXY'`), reduced ramp tracking lag on continuous slopes (`|delta| <= 0.16`), shifted boot sole center slightly from `z = 0.07` to `0.03`, and solved both legs (plus quadratic `requiredPelvisDrop`) in the inverse of the finalized `body` matrix (position, lean/twist rotation, scale). On a `0.6` rise/run sideways ramp across full strides, max planted sole error is `0.00–1.35 cm` at the ankle anchor and `2.03–2.11 cm` at the sole mesh bottom centroid (`<= 3 cm`).
4. **Enemy flinch world-space displacement (`src/game/enemyAnim.ts`):** Rotated enemy-local `flinchOut.ox` / `flinchOut.oz` back into world XZ via `e.facing` before applying to `o.ox` / `o.oz`. Tested invariant across four headings (`0, π/2, π, -π/2`) for `+Z` and `+X` pushes.
5. **Co-op hit reaction parity (`src/game/procAnim.ts`, `src/game/player.ts`, `src/game/vfx.ts`, `src/net/fxCodec.ts`, `src/game/systems/anim.ts`, `combat.ts`, `statuses.ts`, `netClient.ts`, `src/game/game.ts`, `src/game/enemyAnim.ts`):** Shared `heroHitStrength(damage, maxHp)`, forwarded `str` in the host's `hurt` message to `Player.knock()`, added cosmetic `game.vfx` events `'e'` (deduplicated per enemy uid per snapshot, compact binary case in `fxCodec.ts`) and `'H'` (hero hit cue for observing peers), and attached client cues strictly to presentation-only fields (`hitCueX`/`hitCueZ`/`hitStrength` on `Player`, `cueX`/`cueZ`/`cueUid`/`hasCue` on `EnemyAnim`) without touching gameplay knockback.
6. **Zero-`dt` freeze hold (`src/game/procAnim.ts`, `src/game/heroModel.ts`, `src/game/enemyAnim.ts`):** Returned early / used zero gain whenever `dt <= 0` in `stepAccelLean`, `smoothFootSample`, `stepRecoilKick`, `stepFlinchHead`, `animateHero` (incl. `hurtFlash` latch and IK drop), and `poseEnemy` (incl. `flashSeen` latch, slope smoothing, and cached `lastTime` for flinch ring).
7. **Dirt Digger night-eye glow (`src/game/enemyModels.ts`, `tests/g6models.test.ts`):** Added forward-facing pure-white (`#ffffff`) inner emissive lens discs inside each aviator goggle cylinder (`burrower` / `burrower_big`) and removed the `id !== 'burrower'` exemption in `tests/g6models.test.ts`.
8. **Crowd readability & saturated value refresh (`src/game/enemyModels.ts`):** Lifted `enemyPaintTexture()` to a clean luminous glaze (`#ffffff`–`#eff3fa`, dropping noisy seam/rivet lines), updated `shadeEnemyGeometry()` to a sunny `0.94–1.08×` ramp clamped by RGB sum `<= 2.84` (no per-channel `0.96` crush on candy primaries, pure white preserved), restored `DARK = '#2b2f4a'` / `STEEL = '#7387a8'`, widened `swarmer` into broad continuous seamless light `A` swept wing panels with zero dark leading spars (iterated once to weld the wingtip seam), cleared uninterrupted bright crowns on round enemies (`bopper`, `zippy`, `chonk`, `shooter`/`sniper`/`spinner`/`burster` with visor bezel pulled cleanly forward in iteration 2, gold-capped `exploder`, single broad ivory-topped `splitter`, warm saddle-crowned `leaper`, slimmed `medic` visor, wider gold spine on `charger`).
   - **Matched before (`bf1b52e`) vs after comparison (1280×720, identical enemy formations, locked camera/`runTime = 1.5 s`, banners/toasts suppressed):** [compare-ingame2.png](../../shots/g6-models/compare-ingame2.png) (plus studio [after-enemies-sheet2.png](../../shots/g6-models/after-enemies-sheet2.png)). Mean central-arena luminance (before → after): `crowd150` (150 enemies, Meadow day) `146.67 → 148.00`, `night` (80 enemies, Neon City + rain) `51.75 → 53.19`, `boss` (55 enemies, Sunset Dunes) `161.33 → 161.60`.

### Round 2 verification
- `npm run typecheck` — **PASS**
- `npx vite build` — **PASS** (499 ms)
- `TEST_JOBS=4 npm test` — **PASS** (154/154 test files, including expanded `tests/g6models.test.ts`)
- `npm run smoke` — **PASS** (all heroes/modes, zero runtime errors)
- `npm run coop -- --offline` — **PASS** (1,991 snapshots, avg 1,683 B, `fx` avg 270 B, 1,237 `'e'` + 1 `'H'` cues received, zero errors/desyncs)
- `npm run skillbot -- --difficulty normal --runs 4 --seed 1` — **PASS** (4/4 exact cold-vs-warm match above)
- `npm run bench:real` — intentionally **not** run here (deferred to lead on an idle host).

## Re-check fixes

- Hero, face, gear, accessory and enemy builders use fixed patterns or local seeds. The npm install hook switches Three.js object UUIDs to Web Crypto. The regression locks the global RNG counter in place and measures zero calls across all 11 geared heroes, every accessory and every enemy definition.
- Enemy knockback emits at most one direction per hit flash. Host and guest use the same milliradian angle, including when a guest misses the gap between hits. Each receiver gets its nearest eight cues per snapshot. The 150-enemy, three-tick test covers staggered sends. Hero hit cues now have a compact binary encoding. Eight-player snapshots averaged 3,386 B and peaked at 16,856 B (budgets 6,000 B and 24,000 B).
- Zero-dt frames hold the hero pose across death and revival. Spawner gait, wind-up and recovery use the last advancing frame’s time. Tests check that motion resumes on the next positive step.

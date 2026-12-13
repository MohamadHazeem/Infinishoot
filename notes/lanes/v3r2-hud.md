# v3r2-hud

Presentation changes only. No new game text, save keys, telemetry choices, input bindings, spawn rules, hit geometry, RNG calls or network fields. The lane is uncommitted.

## Decisions and controls

- **B1** — `src/ui/timeHud.ts` puts live bars at z-index -1 inside the fixed HUD stacking context. The safe inset is zero at both edges. This includes the exit transition and a concurrent wide clutch revive. Death replay uses `tm-cine` to keep its own cover. The Close Call caption clears the enlarged keycaps.
- **Visual 7** — `src/game/enemyModels.ts` fits swarm parts to 1.1× the gameplay radius in XZ while preserving head height. Swept wings, glints and eye placement keep the small flyer recognizable. The seasonal Bat bypasses this builder, so the final merge recognizes the three standard brood cubes from `enemyGeometry` and uses their spacing to fit the unskinned shell. The footprint test includes the actual merged biome accessories. If the armour marks change, pass the def directly to the shader preparation step in a future change to `enemies.ts`.
- **Crowd presentation** — `src/render/lod.ts` reuses the animated outline and the live player ring colour uniform. RigOverlay's depth-tested x-ray stays in place. Every living visible rig is eligible, including peers. For small shells, `characterTuning.smallRadius` is 0.55 m, `contactPush` is 0.72 m at contact and `contactReach` fades it out by 3 m. Only the submitted matrices move, at most once per upload version. Aim, damage, shadows painted on the ground and physical contact still use simulation positions. Some separation from the visual model is the trade-off. Overlapping heroes can change which one is nearest.
- **Night Raid** — `src/ui/worldEventHud.ts` asks `AlertMarkers` in `lod.ts` to thin the three alert batches immediately after WorldEventView fills them. Player heads and torsos get priority, followed by hunting, suspicious and unaware symbols. The HUD counts all hunters. This relies on the current three 96-instance, order-six billboard pools. Prefer an explicit view hook if that renderer is opened for changes. No additional draws or mesh copies.
- **Visual 4** — `src/game/heroModel.ts` marks living roots and remembers the seed seen by each rig. The small shared edit in `src/game/systems/render.ts` selects the shell once on first draw for that seed. AUTO, preset switches and a fifth join cannot rebuild the party. A later join chooses its own shell. Reusing a rig and seed also reuses that detail. Checked `RigOverlay.update/build` against `fitIdentity` — modelRevision triggers a fresh parts list, hull, plate batches and shadow proxy. The rim references the reused material uniform and retains no meshes.
- **M1, M3, M4, M6, M7** — `src/ui/hudLayout.ts` includes the portrait in zoom and stores docking translations in local CSS units. `src/ui/v3Theme.ts` reserves clock and pause clearance, lets the health track shrink and wraps equipment before it reaches the central meters. The existing 720p fit cap is 1.20 and 1080p accepts 1.50. With both controls enlarged, only the extra panel zoom is tempered. At both sliders at 150%, panel zoom is 1.08 and 1.20 respectively, with text at 150% of that scale. `--v3-type` uses the existing TEXT SIZE variable. Label bands occupy bottom padding outside the ten-step content-box fill. Intrinsic widths keep the translations intact. Secondary labels are generally 16–18 px, actions 20–24 px at 1080p default. `src/ui/gameplayHud.ts`, `worldEventHud.ts` and `objectiveHud.ts` cover cash-in, Night Raid and pointers.
- **M2, N7** — `src/ui/hud.ts` tracks title, progress, instruction, HP, teammate state, equipment IDs and levels. A dedicated downed flag keeps the stack awake. The chest challenge now shares the objective frame and survives progress redraws. `src/ui/hudFit.ts` clears stale expanded state. Quiet CSS honours hot and open cards and only softens idle children. Quiet map opacity is 0.78.
- **M5, N1–N6 and menus** — The theme uses palette mixes and grid units, logical Arabic alignment, taller mode copy and explicit urgent and profile colours. Play Hub stacks below 550 px. Cards show real words during the reel, with a permanent lock row clear of the slot ribbon. `src/ui/consent.ts` reuses the title logo and localized key art and keeps NO focused first. `src/game/settings.ts` adds one shared body class for the RETRO switch. MODERN uses flat ink scrims. No i18n catalog changes.
- **Boss tutorials** — The small shared `src/game/game.ts` change pauses elapsed onboarding time while `bossIntro.active` is true, outside training. This preserves reading time while the HUD suppresses the tip. The normal onboarding queue still selects and records tips, and recap sampling continues. The same delta also delays the onboarding save debounce during the intro. The existing cutscene class or visible intro panel holds the tip offscreen, then the dock places it along the right edge in either direction. The elite toast also moves out of the boss banner.
- **Regression tests** — `tests/v3ui.test.ts` covers palette and grid rules in both injected stylesheets, the bar layer through live/revive/replay/exit, intrinsic footer sizing across the catalog, changed instructions, hot/open overrides, team HP and downed state, merged swarm radii and held-frame offsets.

## Verification

The listed clean and integrated PNGs were absent in this worktree. I captured fresh before and after sets with the same single-browser Metal showcase, HIGH and the supplied links. Timing varies on this shared machine, including which part of the deal is on screen. The title link bypasses consent. Scores below are my own for these frames, separate from the reviews.

For localized QA I used a temporary in-memory copy of the showcase script with localized links, the same GPU browser and cleanup, and DOM measurements after loading. I sent four extra weapon entries only to the loadout HUD to avoid a different combat build levelling up during the test. I held the live bar height at 6vh for stress coverage and also inspected the natural Close Call. All 24 snapshots of visible HUD bounds had seven weapon slots, no offscreen boxes, no pairwise overlaps over 2 px and no clipped footer labels. The matrix was EN/AR × 1080p/720p × UI/text percentages 75/100, 100/100, 125/100, 150/100, 100/150, 150/150. It samples a changing game. A temporary toast or tip is only checked when present.

- Evidence under `shots/v3r2-hud/qa/` — `{en,ar}-UI-TEXT-HEIGHT.json` and selected matching PNGs, `{en,ar}-level-UI-HEIGHT.png`, `consent{En,Ar}-UI-HEIGHT.png` and `consent{En,Ar}-play-{phone,landscape}.png`. Play Hub uses one column at 390×844 and two at 844×390. Verified both consent actions on-screen through 150%. The 1080p settled card names at 75/100/150% measured 23.4/31.2/34.3 px in English and 18/24/26.4 px in Arabic. The lock strip and ribbon had a positive gap on every measured card.
- The script also checked ten labels per language with the loaded fonts. All seven locales in the runtime registry are included. `widths-{720,1080}.json` contains the measurements. Widest footer by language, in CSS pixels at default scale, with its containing tile width follows.

| Locale | Widest | 720p footer / tile | 1080p footer / tile |
|---|---|---|---|
| en | PARRY 3 | 54 / 72 | 72 / 96 |
| ar | إرجاع الزمن | 64 / 72 | 86 / 96 |
| es | REBOBINAR | 68 / 74 | 90 / 98 |
| fr | PARADE 3 | 60 / 72 | 81 / 96 |
| pt-BR | REBOBINAR | 68 / 74 | 90 / 98 |
| de | RÜCKLAUF | 62 / 72 | 82 / 96 |
| tr | SAVUŞTUR 3 | 76 / 82 | 102 / 110 |

- Extra checks in `shots/v3r2-hud/extra/` — `intro-ar.png` and `after-intro-ar.png` document an actual Arabic boss entrance with the default tip queue. The hidden tip retained 8 s, appeared on the right when the entrance ended, then yielded to the boss tip after the gap. `peaks-pointer.png` follows the overlap in `qa/peaks-before-pointer-1080.png`. The distance text ended at y=930 and the first keycap started at y=946.69. I also checked the first 10% charge step above the footer.
- No page errors in `report-all-1080.json`, the subsequent `report-1080.json`, `qa/report-{720,1080}.json` or `extra/report-1080.json` under `shots/v3r2-hud/`. These captures used HIGH. I left the performance, multiplayer and extended checks for integration as requested.

## NORTH-STAR scores

Both sets use the path **`shots/v3r2-hud-before/<scene>-1080.png` → `shots/v3r2-hud/<scene>-1080.png`**. Each entry is before → after. The last column takes the lowest criterion.

| Scene | Composition | Light | Material | Colour | Character | Effects | HUD | Sells | Overall |
|---|---|---|---|---|---|---|---|---|---|
| meadow-crowd | 6→7 | 5→5 | 7→7 | 6→7 | 3→7 | 3→5 | 7→8 | 4→6 | **3→5** |
| boss-king | 4→6 | 6→6 | 7→7 | 6→7 | 4→6 | 5→6 | 4→8 | 3→6 | **3→6** |
| night-neon | 5→6 | 4→5 | 5→6 | 5→7 | 2→7 | 3→6 | 5.5→7.5 | 3→6 | **2→5** |
| magma | 4→6 | 5→5 | 5→6 | 4→6 | 3→5 | 2→5 | 4→7.5 | 3→6 | **2→5** |
| peaks-snow | 4→6 | 4→5 | 5→6 | 5→6 | 4→5 | 2→5 | 5→7.5 | 2→6 | **2→5** |
| sky-fortress | 6→7 | 5→5 | 6→6 | 6→7 | 3→7 | 3→5 | 7→8 | 4→6 | **3→5** |
| weapons-fx | 6→7 | 5→5 | 7→7 | 6→6 | 7→7 | 4→4 | 6.5→8 | 5→6 | **4→4** |
| title | 7→8 | 5→5 | 6→6 | 6→7 | 7→7 | 5→5 | 8.5→8.5 | 6→7 | **5→5** |

The title score is for the title link. The original reviewer scored the unbranded consent screen 2. I would give the new consent screen 7 overall and 8 for interface clarity. The key art, logo and options are clear, though the live world behind them is busy. The final Magma and Peaks shots show the level-up panel. Peaks catches the moving reel with both words and the separate lock strip visible. See the QA folder for settled cards. Card stats and synergy tags still read small at couch distance.

The hero has breathing room in Meadow, Night and Sky, though the smaller enemies still overlap each other. The ground ring cuts across the lower body in this camera. Several simultaneous warning rings can still compete with the silhouette, especially on the bright ice. Boss framing varies and the objective can partly cover the crown. Haze, bloom, lighting, hard-edged smoke, projectiles and camera work belong to the other lane. The full-scene target of 8 remains unmet here.

## Checks and integration follow-up

- `npm run typecheck`, `npm test -- v3ui` and `git diff --check` passed, including after the last LOW correction.
- `TEST_JOBS=2 npm test` ran once. 174/176 files passed. See `shots/v3r2-hud/unit.log`. The automatic solo retry of `v3characters.test.ts` picked up a fix made during the run. It was a real logic error. When outline registration arrived first it enabled shadows and the subsequent LOD check could latch a small shell as a boss. The small-shell test now excludes that promotion. A new `v3ui` assertion exercises that order. The screenshots predate this final classification correction. It affects the initial material hint and LOW shadow eligibility if the outline pass wins the ordering.
- `npm run smoke` passed on its single run. The bot exercised all eleven heroes, training, local co-op, versus, challenge and the game-over flow. No runtime errors. See `shots/v3r2-hud/smoke.log`.

The two LOW plate failures share a conflict already in the merged code. `src/render/rigOverlay.ts:297` gives even plain solid parts a default `userData.v3`. Hero paint already has explicit hints in `src/game/heroModel.ts`. Meanwhile `plainRigMaterial` in `src/render/retroMaterial.ts:488` rejects every part with that field. As a result `RigOverlay.batchPlates()` skips both the two plain boxes in `g6-perf.test.ts:119` and painted armour in `g6models.test.ts:163–168`. Neither renderer file is owned here. Both are unchanged from HEAD, as are the hero paint assignments. The renderer owner should reconcile hint eligibility with the existing copy of the source hints at `rigOverlay.ts:402`, preserving the exclusions for alpha tests, scrolling UVs and nonstandard shaders.

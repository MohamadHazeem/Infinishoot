# v3r4-fx · Live combat and readable warnings

Seven combat scenes on v3-int. No gameplay edits, save or wire format changes, new strings or changes to the game's RNG. The title and the other builders' HUD and lighting changes are outside this review.

## Decisions, tuning and files

- **Item 6** — `scripts/agents/showcase.mjs` uses the existing test loop with seed 42, steps normal virtual-stick input at 60 Hz, warms the view at 30 Hz and submits the final frame. Target the boss first and otherwise favor the front arc at medium range. A short strafe breaks the idle ring. The reticle is hidden for capture. The weapons demo stays still and begins with 66 targets because the two level-four weapons clear 56 by tick 147. Reports record combat counters. An explicit `--wait` overrides combat tick counts. Title retains its wall-clock wait.
- **M1** — `src/render/lod.ts` caps radial contact separation at 0.28 of the authored draw radius, tapering to zero at 2.4 m. Scale stays at 1 with no extra Z push. Instance buffer versions guard held frames.
- **M2, M3** — `src/game/enemies.ts` restores the wind-up to 0.35 ± 0.35. Hits go from 0.74 down to 0.45 under pressure, capped at 0.51 on bosses. Reduce-flash uses 0.22 for wind-up and 0.17 for hits. No distance multiplier on the victim.
- **M4, M5, m1, m2** — In the same file, strike rings span 0.90–1.00 of the radius. Separate strikes keep 0.16–0.21 fill. Fully coincident volleys share 0.21 across the stack. On higher settings the fill shader skips overlap with up to eight earlier footprints in the same draw. LOW skips those masks. Narrow LOW lanes up to 0.30 m wide are solid at 0.55. Rail opacity is constant through the hero. Circular strokes alone ease over the projected head. Amber marks spawns, red marks strikes and charge lanes, violet marks copies. High contrast keeps the white override.
- **Item 8, m6** — `src/render/vfxField.ts` reads actual bolt paths, adds a 0.37 to 0.28 m electric core, glow and a fork of sparks per hop within existing segment and pressure limits. `src/game/streaks.ts` bridges missile launch and snapshot resets with the interpolation endpoints or nearby launcher. Drop discontinuities over 3 m. An ignition star, exhaust tip and two-tone trail lead into a stronger hot edge and larger shatter accent in `src/render/vfxImpacts.ts`. The basic muzzle silhouette in `src/game/fx.ts` is larger.
- **Crowd clutter** — `src/game/soundLaneView.ts` limits enemy notes and sleep marks to one per octant beyond 4.8 m, at 0.54 m. `src/game/pickups.ts` shrinks, lowers and dims XP gems near the hero. LOW uses fixed tier sizes. Pickup and shot centers stay accurate. Some large pink diamonds are hostile shots and retain their warning size.
- **Item 9, m4** — `src/render/rigOverlay.ts` draws the unlit ring as an opaque cutout at 48, after scenery and before x-ray 49/50 and body 51. Depth test and write are off on the ring. Radius is 1.24, x-ray bias 0.16 and rim 1.95. The duplicate local fallback is recognized by its nested ring geometry and matching hero pose, independent of draw order. `src/render/biomeSkins.ts` bakes persimmon/red for snow and sky, amber for neon, lime and saffron for magma. Bosses, unique natives, eye whites and status cues retain their identities.
- **m5** — The only shared edit is `src/game/systems/render.ts`, which scopes streak style around weapon draws. Dispatch follows weapon behavior, including fusion parts. Ring calls accept friendly, countdown or danger. The effects wire lacks a style field, so live King warnings use the delayed shockwave at the replicated position within 5 cm, independent of the old grow and gold values. Legacy red/magenta hazard colors and shrinking-ring semantics are supported. Only previews with no boss field retain the old gold fallback.
- **Tests** — `tests/v3r4-fx.test.ts` exercises contact transforms, flash and accessibility limits, fill and mask budgets, warning materials, ring ordering, palette and clutter, snapshot launches, fusion dispatch and warning identity.

## Visual evidence

This worktree had no round-three PNGs. I inspected the following captures at their native sizes. Paths are relative to `shots/v3r4-fx/`. Substitute each scene name below for `<scene>`.

- `before/<scene>-720.png` uses the original capture script and renderer. `live/<scene>-1080.png` uses the first live-combat script with the original renderer, so the 1080 baseline already includes combat. Night and weapons timings changed later to clear the stage banner.
- `warnings/magma-720.png` restored contact size and rails, leaving a crowded center. `impacts/magma-720.png` cleared music marks and pickups but the feet still disappeared. `marker/magma-720.png` brought back the ring and separated colors. The final frame differentiates the walkers too. The same 215-enemy frame at tick 176 was used across these passes.
- `impacts/weapons-fx-720.png`, `marker/weapons-fx-720.png` and `marker/night-neon-720.png` document the impact and contrast passes. `crossing/boss-king-720.png` shows the initial stacked strokes. `helmet/boss-king-{720,1080}.png` shows the first face adjustment before the overlap mask and head-height correction.
- Final images are `<scene>-1080.png` and `<scene>-720.png`, HIGH. The two `report-*.json` files combine the full sweeps with the later boss retakes.

All seven pairs matched on simulation counters with zero reported browser errors. Boss used 278 ticks, weapons 147, magma 176, peaks and night 158, meadow and sky 132. Each had firing on all but the first tick, 2–4 active bullets and 3–56 kills. The retake needed a longer loading timeout under host contention. UI fades, shader clocks and first-frame uploads can differ from a real-time run. The reports verify the combat moment, without guaranteeing byte-identical pixels.

## Absolute scores

Before uses the independent round-three review in `.agent-logs/review-v3r3-visual.log`. After is my estimate for these isolated lane frames at store-page scale. The comparison includes capture changes. C/E means character readability and appeal / effects. The scene score is the lowest of all eight criteria.

| Scene | Before C/E | After C/E 1080 | After C/E 720 | Scene before → after 1080, 720 | What still costs points |
|---|---|---|---|---|---|
| meadow-crowd | 6/4 | 6.5/6 | 6/5.5 | 4 → 5.5, 5 | Hero is clear, feet go pale and most enemies repeat one pose. |
| boss-king | 4/5 | 6/6.5 | 5.5/6 | 4 → 5, 4.5 | Good shot path and distinct zones. Red fill still tints the hero and a tree clips the King. |
| night-neon | 4/3 | 6/5.5 | 5.5/5 | 3 → 4.5, 4.5 | Amber shells stand out, alert icons crowd the helmet and the helipad dominates. |
| magma | 2.5/4 | 6/5.5 | 5.5/5 | 2.5 → 4.5, 4.5 | Findable cyan ring under crossed rails, individual enemies still merge on the left. |
| peaks-snow | 4.5/5 | 6/5.5 | 5.5/5 | 4.5 → 5, 4.5 | Red shells separate, pale shots and x-ray compete with snow. Banner nearly touches the helmet at 720. |
| sky-fortress | 4/3 | 6/6 | 5.5/5.5 | 3 → 5, 5 | Hits read against the deck. Compass dominates, boots still flatten in a cluster. |
| weapons-fx | 6.5/3.5 | 7/7 | 6.5/6.5 | 3.5 → 5.5, 5 | Clear launch, lightning paths and fireball. Debris and a HUD message obscure the upper hits. |

Remaining six criteria in order are composition/depth, light/shadow, materials, color, HUD, and store appeal. Each pair gives 1080 and 720. One value applies to both.

| Scene | Composition | Light | Materials | Color | HUD | Store |
|---|---|---|---|---|---|---|
| meadow-crowd | 6 | 5.5 | 6 | 6.5 | 6/5.5 | 5.5/5 |
| boss-king | 6 | 6 | 6.5 | 6 | 5/4.5 | 6/5.5 |
| night-neon | 5 | 5 | 4.5 | 5.5 | 5/4.5 | 5/4.5 |
| magma | 5 | 6.5 | 6 | 5.5 | 4.5 | 5/4.5 |
| peaks-snow | 5.5 | 5.5 | 6 | 5.5 | 5/4.5 | 5 |
| sky-fortress | 5 | 5 | 5 | 5.5 | 5.5/5 | 5 |
| weapons-fx | 6 | 5.5 | 6 | 6.5 | 5.5/5 | 6.5/6 |

## Risks and verification scope

- The 8+ target remains open. These stills demonstrate the hero marker and live firing at selected ticks. They cannot prove every frame in a run. The fallback marker in readability2 has no public identity. A rig change or first frame can temporarily show both markers.
- The two weapon classes and the effect protocol are outside this lane. Read-only bracket access to the existing missile list and lightning bolts avoids allocating packets in the render loop. This depends on missile draw order and six segments per hop. A snapshot stream without an intervening empty frame can miss a lightning afterglow. A friendly countdown exactly on a delayed boss wave can inherit its red tint. Snapshot and style tests cover the common cases.
- No new stage-owned resource or extra draw pass. The warning materials belong to the existing scene pools, and the existing shared ring texture is now 128 square. The extra paths use bounded buffers and existing trails, sprites and budgets. LOW skips trails, distance tint on gems and strike footprint masks. Overlap can deepen beyond eight masks or on LOW. LOW was checked in tests only. No performance numbers or multiplayer run here under the shared-Mac rules. The lead owns those gates after integration.

## Check results

- Final `npm run typecheck`, `npm test -- v3r4-fx`, `git diff --check` and the single `npm run smoke` passed. Smoke reported no runtime errors. All capture browsers and Vite servers exited.
- One full `TEST_JOBS=2 npm test` run ended with **179 of 181 files passing**. Logs are in `shots/v3r4-fx/unit.log` and `shots/v3r4-fx/smoke.log`.
- I fixed one regression caught during that run. `v3r2-look.test.ts` expected the authored magenta in a standalone preview. The warning pool now retains that color and carries a separate danger flag through compaction, applying carmine to the game view on both peers. The runner's isolated retry passed. The final focused test covers both paths. The HIGH images precede this preview fix, which leaves the live warning palette unchanged.
- `hostmig.test.ts` failed both attempts in the reconnect path at `new NetClient` with `import_bundler.default is not a constructor`. The retry got farther, to the heal case. `worldGame.test.ts` failed the title demo's average step limit (10.17 ms, then 7.94 ms vs <4 ms) and the save/localStorage equality assertion on both attempts. The machine was heavily loaded, but the causes are unconfirmed. I left networking, title, saves and the two tests untouched per lane ownership. No second full run.

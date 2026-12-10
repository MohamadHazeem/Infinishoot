# Gate 10 stability

Long sessions release shop and jackpot display objects, evolved drone geometry and arena instance buffers. The mortal QA pilot can enter the watch-fort doorway on its delayed controls. Secret-room QA starts the intended seeded arena.

## Resource ownership

The previous soak reported early/late third medians of 5,335 → 6,672 nodes, 569 → 626 listeners and 293 → 365 renderer geometries. I used a diagnostic copy of the development bundle to record the constructor stack when a geometry entered the WebGL renderer and delete its ID on disposal. The probe held IDs and stack strings only. CDP collected garbage before each census and grouped attached elements by tag/class and registered listeners by target/type. I also inspected detached DOM trees and compared renderer IDs against geometries in the scene.

- Fourteen short restart samples on stage one had 109–113 geometries. A second series of fourteen end-run/restart samples after unlocking more content had 253–255. The short-lived `i.px-bit` shop particles accounted for 24 of the 26 extra listeners between the first two early samples. Shop offer, sell and upgrade controls added mouse-enter listeners as inventory filled. Later samples added owned-relic chips and their tips. The jackpot alone left 102 reel cells and their icon subtrees in its hidden cabinet. The detached-node census mostly contained texture canvases and two persistent file inputs.
- Combat now releases the previous merchant's generated cards, hovered navigation targets and view model. Closing a relic pick releases its generated offers and inventory strip. Entering and returning from the workbench keeps the current merchant live. Jackpot stop clears the three generated reel strips. Reopening deals all three strips again. A shop popup previously depended entirely on CSS animation completion. Reduced motion disables that animation. Popups now expire after 850 ms and shop particles expire 50 ms after their authored delay and duration. During regular play this cleanup happens after the last transparent animation frame.
- In a continuing run, stage-one to stage-three growth included 21 biome-swapped enemy batch geometries and eight petals on an active world-event flower. Stage four to eight included four more enemy batch geometries, three boss-dressing rings and the current stage's merged props. At the stage-eight census, 296 of 298 registered geometries were in the scene. The full-screen compositor and one cached muzzle shape accounted for the other two. The same check after resetting an equipped run gave 252 of 254 in the scene. Enemy batches are keyed by enemy definition. The CPU geometry cache uses the definition and one of 14 biome skin keys for skinned enemies. Echo movement storage caps out at 128 four-number samples.
- A drone evolution replaces its gem mesh geometry with a shield plate. Teardown formerly disposed only the currently selected body, so an uploaded gem could survive every evolved-drone run. Teardown now disposes both forms, the ring, both instanced meshes and their materials. Arena teardown and the shared batch used by crafted and other weapons now dispose the instanced mesh itself. Three releases its instance matrix and color buffers on the mesh's dispose event. The previous special-case disposal listener for island machinery is redundant with arena ownership and was removed.

The local owner and DOM censuses are in `shots/g10-stability-diff-{churn,endRuns,stage,natural1,natural2}.json`. Only the diagnostic bundle included allocation stacks.

## Secret room and portal

The co-op secrets test assigned `A.seed = 42` before calling the random-seed overload of `startRun()`. Some of the resulting arenas had no clear 15 × 13 m footprint at the planner's 200 deterministic candidate positions. The test now passes seed 42 through the fixed-seed entry point and simulates the first step so the seeded set-piece colliders are present. Independent runs with different cosmetic randomness place the room at the same coordinates. The ordinary host placement already consumes the run seed and the collision map. A crowded map can legitimately omit its room.

With this checkout's postinstall patch, Three generates UUIDs independently of the game's random draws. On this checkout seed 25 already cleared stages 1–3 and died to Omega at 1,028.99 game seconds. I replayed the reported revision (`4e04308`) with that worktree's original UUID allocator to reproduce the reported stage-one King kill at 16.52 boss seconds and the portal stall. The watch-fort is centred at (−4, −22). Its arch at z = −25 is 1.81 m wide and the hero is 0.9 m across. The portal was at (−3.824, −19.494). Full-stick steering with 180 ms of reaction delay carried the hero past the opening on successive turns. Crossing it on foot was possible.

After two seconds approaching a portal the skilled pilot uses quarter stick, keeping its regular reaction time and 10 Hz decisions. The historical run now clears all four stages in 1,085.51 game seconds. The regression uses seed 25's real generated watch-fort, starts the hero moving across its entrance and checks the next stage. Removing the stick-speed change reproduces the failure. The invincible pilot and all damage, spawn and economy tuning are unchanged.

## Difficulty

Both current-branch 40-seed Normal runs used Rookie, seeds 1–40, no pet or season. Both cleared **22/40 loops (55%)**, within Gate 2's 40–60% band. Stage clears were 100%, 92.5%, 87.5% and 55%, median stage 4, mean 948.8 game seconds, zero incomplete runs. Per-seed results matched apart from CPU timings. Reports are `shots/g10-stability-skill-{before,after}.json`.

## Files

- `src/ui/screens.ts` is the shared-file edit. It releases generated shop and relic contents and schedules finite lifetimes for the two shop particle types.
- `src/ui/cinematicsUi.ts`, `src/render/dispose.ts`, `src/world/setPieces.ts`, `src/game/weapons/drones.ts` and `src/game/weapons/weapons3Shared.ts` handle the remaining presentation teardown.
- `src/dev/skillBot.ts`, `tests/secrets.test.ts`, `tests/g10stability.test.ts` and this note cover the portal and seed reproducers and regression evidence.

## Retried runs

An intermediate 30-minute capture, after merchant and renderer cleanup, ran for 1,805 seconds with 55 samples and zero runtime errors. Before the first completed run, stage 2–12 samples stayed around 4,600–4,705 nodes and 534–538 listeners. After retry, the old KO report still occupied 281 elements and the MVP view occupied another 274. The MVP alone held 11 click listeners and 10 mouse-enter listeners. The old clip-card callbacks referenced the prior run's highlights. Entering a new solo, host or client run now clears those generated reports and refreshes their navigation lists. This happens after the player has finished with the report, so the results, death replay and clip controls are accessible until retry. The other two source files for this cleanup are `src/game/systems/runFlow.ts` and `src/game/systems/netClient.ts`.

The stock cold-start detector flagged nodes (4,652 → 5,740), listeners (536 → 590), geometries (285 → 374) and the bounded Echo tape (0 → 512 numbers) on that intermediate build. The first completed run unlocks an Echo encounter with one reusable hero rig. The same capture recorded the invincible pilot stopped at a stage-six portal after its first retry. That observation is separate from the reproduced seed-25 skilled pilot case. [Intermediate capture](../../shots/g10-stability-soak.json)

## Verification

- TypeScript, the production Vite build, all 168 test files and smoke passed. The smoke run exercised both the mortal and invincible bots.
- The secret test passed in 20 independent processes interleaved with 10 processes running the lane regressions. Each process constructed its own game and DOM. [Process results](../../shots/g10-secrets-20.txt)
- The macOS sandbox rejected the standalone Chromium Mach bootstrap. Browser checks used managed headless Playwright on loopback. The soak used the sampler, forced garbage collection and detector from `scripts/soak.mjs`. Each performance scene used the repository's `measureScene` with the default two-second warm-up and five-second measurement.

## Final 30-minute soak

The final development build played two complete runs through the Architect to warm its stage, result and Echo paths. Warm-up took 91 fast-forwards of 90 simulated seconds. The next **1,804 wall seconds** used 59 stock samples, included another stage-12 finish and natural retry, and reached stage 8 of the following run. The detector returned **zero flags and zero runtime errors**. It used the same thresholds and three-sample exclusion as the original soak. [Final sample series](../../shots/g10-stability-soak-final.json) · [Live screen and rig censuses](../../shots/g10-stability-soak-owners.json)

| After warm-up | First-third median | Last-third median |
| --- | ---: | ---: |
| DOM nodes | 4,982 | 5,037 |
| Event listeners | 552 | 554 |
| Renderer geometries | 364 | 383 |
| JS heap, MiB | 63.5 | 65.5 |
| Mean frame interval per sample, ms | 17.39 | 17.36 |
| Mean simulated step per sample, ms | 0.18 | 0.17 |

The DOM/listener peak (6,056 / 591) coincided with an open stage-nine merchant. At the next run's first-stage sample the counts were back to 5,024 / 553 with 335 geometries. The MVP held zero child elements during every inspected fight. The KO screen held 139 elements before retry and 141 after it. Its shared high-score table keeps at most ten entries. Simulated step time and frame intervals stayed level.

## Hardware performance

The stock budget checker passed the complete saved matrix. All 60 standard scenes, both 1080p renderer stress scenes and all four cold-load cases passed on their first measurements. On the Apple M5 Pro Metal renderer the matched 1280×720 high heavy scene stayed at 60.0 fps. Frame interval median/p95 was 16.7/16.7 ms before and 16.7/16.8 ms after. Main callback p95 went from 4.6 to 4.0 ms. The final sample had median 285 enemies and 502 projectiles. Broadband title/fight readiness was 1.12/1.24 s and slow 4G was 9.26/9.66 s. Recheck with `npm run bench:real -- --check --from-report shots/g10-stability-bench-final.json`. [Before](../../shots/g10-stability-bench-before.json) · [Final hardware matrix](../../shots/g10-stability-bench-final.json)

## Browser regression checks

The balance harness exercised Buster/Charge/Bomb, Laser/Well/Meteor, Scatter/Grenade/Blizzard and Rail/Shield/Storm. All four invincible runs reached stage 3. Level, kills, ranks and elapsed time for each of the first two stages were within the repository's existing tolerances. [Per-kit results](../../shots/g10-stability-balance-after.json)

The offline co-op gate exposed two test-fixture races. The original 46-second ping assertion sent the client message in the post-finisher level-up. Both the unchanged branch and the working build missed the portraits. On the working build I captured the send on a level-up screen and receipt on the host's wait screen with `isCombatMode === false` on both. The host correctly ignores that ping. The scenario now sends it at 39 seconds while the boss fight is active. The second race compared the host's initially generated objective with a client reconnect after the vault scenario had deliberately forced a door. The stage-load audit now retains each peer's first load for the same stage and seed. The vault, disconnect, reconnect, snapshots and final party assertions still exercise the later state. Both adjustments are in `scripts/coop-test.mjs`. [Unchanged-branch control](../../shots/g10-stability-coop-before.json)

The final offline WebRTC scenario passed. Both ping portraits appeared, stage-one through stage-three objective captures matched, and spectator, revival, disconnect/rejoin, party restart, return to lobby and kick all worked. The host sent 1,916 snapshots averaging 1,837 bytes, with a maximum of 13,731 bytes and zero over 16 KiB. [Final co-op run](../../shots/g10-stability-coop.json)

A separate `--churn` run restarted on every sample (15 restarts per build, 15 simulated seconds and a three-second sample interval). Over its final ten samples the original had 4,348–4,404 nodes, 539–540 listeners and 88–97 geometries. The fix had 4,189–4,253 nodes, 527–529 listeners and 92–93 geometries. Neither short-restart series triggered a flag. This differs from the continuous soak, which includes deep-stage builds, Echo encounters and completed-run reports. [Before churn](../../shots/g10-stability-churn-before.json) · [After churn](../../shots/g10-stability-churn-after.json)

## Visual checks

Both builds used the same seeded test link, six-second wait and a fresh headless context for each capture. The common query was `?test&god&seed=42&season=off`. The meadow added `&stage=1&biome=meadow&day`, the night scene added `&stage=1&biome=meadow&night` and the boss fight added `&stage=4&bossnow&nointro`. Every query also included `&lang=en` or `&lang=ar`.

| Viewport / language | Meadow | Night | Boss |
| --- | --- | --- | --- |
| 1280×720 / EN | [before](../../shots/g10-stability-before-meadow-en-720.png) · [after](../../shots/g10-stability-after-meadow-en-720.png) | [before](../../shots/g10-stability-before-night-en-720.png) · [after](../../shots/g10-stability-after-night-en-720.png) | [before](../../shots/g10-stability-before-boss-en-720.png) · [after](../../shots/g10-stability-after-boss-en-720.png) |
| 1280×720 / AR | [before](../../shots/g10-stability-before-meadow-ar-720.png) · [after](../../shots/g10-stability-after-meadow-ar-720.png) | [before](../../shots/g10-stability-before-night-ar-720.png) · [after](../../shots/g10-stability-after-night-ar-720.png) | [before](../../shots/g10-stability-before-boss-ar-720.png) · [after](../../shots/g10-stability-after-boss-ar-720.png) |
| 1920×1080 / EN | [before](../../shots/g10-stability-before-meadow-en-1080.png) · [after](../../shots/g10-stability-after-meadow-en-1080.png) | [before](../../shots/g10-stability-before-night-en-1080.png) · [after](../../shots/g10-stability-after-night-en-1080.png) | [before](../../shots/g10-stability-before-boss-en-1080.png) · [after](../../shots/g10-stability-after-boss-en-1080.png) |
| 1920×1080 / AR | [before](../../shots/g10-stability-before-meadow-ar-1080.png) · [after](../../shots/g10-stability-after-meadow-ar-1080.png) | [before](../../shots/g10-stability-before-night-ar-1080.png) · [after](../../shots/g10-stability-after-night-ar-1080.png) | [before](../../shots/g10-stability-before-boss-ar-1080.png) · [after](../../shots/g10-stability-after-boss-ar-1080.png) |

I inspected all twelve before/after pairs. The day and night scenes kept the same lighting, terrain, hero and HUD positions. The Arabic HUD mirrored the English layout at both sizes. Omega's phase bar, warning markers and fight tips appeared in both captures. The open-shop, pinned-jackpot and four-player MVP screens also matched: four live shop offers, 102 active reel cells and a populated MVP report. After closing the merchant, the original still had four hidden buy controls and the fix had zero. [Shop, jackpot and MVP before/after](../../shots/g10-stability-pairs-screens.jpg)

## Residual observation

The separate random stage-six invincible-pilot stall from the intermediate soak did not recur in the final timed run or either of its warm-up runs. The intermediate stock sampler records positions but omits the random run seed, so the exact stage-six layout could not be replayed. The seed-25 test covers the reproduced watch-fort entrance with the skilled pilot. All browser contexts and local QA servers were closed. Changes are uncommitted.

The final checkout repeated the single seed-25 command and all 40 Normal seeds after the report cleanup. Every per-seed gameplay field matched the before capture, including time, cause of death, stage clears and combat outcomes.

## Review follow-ups

Bouncer, discs, fire, katana, mines and missiles now dispose their instanced meshes. The regression constructs all 48 weapon definitions and observes one disposal for each of their 38 instance matrices. It also checks the shared WeaponBatch and all three SetPieceView batches through arena teardown.

Solo and guest restarts hide the result screen before resetting clips and independently clearing the game-over and MVP reports. The tests cover a second death recap, a guest restart from MVP, workbench and relic transitions, and shop particle lifetimes. The offline co-op ping now waits for combat on both peers and resends if either portrait is missed.

Typecheck, all 168 unit test files, smoke and offline co-op passed. The unit runner retried `worldGame.test.ts` successfully in isolation. The co-op command connected to managed Chromium after the sandbox blocked standalone launch. Both peers displayed the ping portrait.

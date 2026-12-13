# G11 determinism follow-up

Built from c0f7e57 on lane/g11-det2 (d759566 plus v3-int). Uncommitted. No tuning changes in this follow-up.

## Decision for PLAN • finding 2

Accept the G11 balance shift. Three UUIDs no longer consume simulation draws. Separately, AI variation now follows per-run spawn order, click kills use the host combat beat within ±90 ms even with audio locked, and weekly runs initialize both RNG streams from the rotation seed. A run can therefore have different enemies, kills, XP, gold and progression at the same seed. No change to damage, spawn rates or the beat window.

The original lane measured scatter stage 2 at 13,816 kills and 17 ranks with stock Three, 12,676 and 22 with patched Three alone, then 16,918 and 21 after G11. In the recorded Normal 40-seed skillbot comparison, full loops rose from 17/40 (42.5%) to 21/40 (52.5%), mean survival went from 948.1 to 945.8 seconds and median stage stayed at 4. These are combined results from [the first lane](g11-determinism.md), not separate estimates for each change. The standard kits do not measure weekly balance. I did not repeat skillbot. The lead owns PLAN and Linux CI (finding 1).

## Review fixes

- **3** • Each timeline slot keeps a grow-only Uint32Array of ordinals alongside its uids, plus the total spawned even when the most recent enemy died. Both visual and full restores put the order back after pool reconstruction. Migration sends the count and row ordinals as unsigned varints in an optional buffer. Its rows match the active, non-hidden filter in packMigEnemies. Consume unknown rows before skipping them. No change to the frequent gameplay snapshots or the v1 enemy record. Older hosts cannot supply the original order, so use packed order starting from one. The migrated AI retains ordinal-based variation, subject to the existing migration limits on AI timers and positions.
- **4** • The tape has its own stream settings view only during synchronous replay callbacks. Ranked start and fair-play checks see the host flag. The player keeps the same preferences object and channel outside callbacks, including on exceptions. Recorded votes stay offline. No channel goes in a tape.
- **5** • Quests retain local midnight, including the title panel. The daily board uses the UTC date for scores. Show UTC and the time until the next reset, rounded up to minutes. Suppress the numeric date while the UTC day is ahead locally. The timer checks that its label is still on the modes screen and refreshes at minute boundaries. English, Arabic, Spanish, French, Brazilian Portuguese, German and Turkish are the seven registered languages. Corrected the Spanish empty-score text.
- **6–9, 11, 13** • Check real style awards on either side of the timing window with no rendering. Read ranked season via its public snapshot. Only test and ci2 links pin the date and clock origin. A live practice seed keeps the current holiday and week. The header records the actual IANA time zone independently of UTC rotations. Cross-profile checks cover fixed fixtures in Tokyo and Honolulu. Separate live-link and rollover tests exercise the unpinned clock. The browser harness constructs the actual Object3D base of the running game's Scene so a stale Vite dependency cannot escape detection through a second import.
- **10, 12** • Removed the skillbot clock self-binding and stale beat comment. It still uses the recorder, including its tape and checksum costs. Boss listings refresh on eligible standard route resets only, never on launch or with fixed codes. The first run uses the local fallback and a late response can populate a subsequent run.

## Files

- src/game/timeline.ts and src/game/streamMode.ts are the actual module locations in this checkout. Also src/game/systems/{hostmig,ci2}.ts, src/game/bossMaker.ts, src/data/{modes,quests}.ts, scripts/{replay,skillbot}.mjs and tests/g11determinism.test.ts.
- Shared changes limited to the daily note and its modes import in src/ui/screens.ts, plus src/i18n/{en,ar,es,fr,pt-BR,de,tr}.ts. No HUD, rendering, model, game class, save or Linux fixture changes.

## Checks and integration

- Node 22.23.3 on macOS. Typecheck, focused g11determinism and i18n, script syntax and diff whitespace checks passed. The first test draft checked the live menu under the fixture clock. Stopped its obsolete automatic retry and fixed the setup by returning to the title before the menu test. The corrected test passed both alone and in the suite.
- TEST_JOBS=2 npm test ran once. **177/178 passed**. hostmig passed on automatic serial retry after a PeerJS constructor error. worldGame failed its demo timing (11.30 ms vs 4 ms) and save equality checks. Timing passed on the automatic retry but save equality still failed. That assertion compares the entire in-memory save and local storage together. [An earlier diagnosis](g4-bosses.md) identified in-memory tips. In this checkout stepDemo sets saveLock.on while skillDash can call teachMovement in src/game/systems/skill.ts and change save.tips without testing the lock. This is a candidate, not a confirmed field diff for this run. Those files and the test are outside this lane. No rerun or test relaxation.
- Smoke ran once and passed, including eleven heroes, training, versus, local co-op and game over. No runtime errors. No separate multiplayer, migration, skillbot or benchmark runs.
- The Mac was under sustained load. Allowed Playwright's default operations up to 120 seconds only under --update. The explicit readiness wait, comparison thresholds and normal check defaults are unchanged.
- The independent visual review log appeared with only a failed reviewer exit, no findings. An independent edit adding nolevel to scripts/agents/showcase.mjs appeared after work began. I left it untouched.

## macOS refresh

npm run balance -- --update ran once and passed. All kits reached stage 3. The browser UUID guard passed on each page. These numbers compare the checked-in G11 baseline against the merged v3 worktree. They include intervening v3 changes. Format is level / kills / ranks / seconds. File is tests/visual/balance.json, tolerance unchanged at 25%.

| Kit | Stage 1 before → after | Stage 2 before → after |
|---|---|---|
| Buster, charge, bomb | 19/5244/12/299 → 19/5236/12/290 | 29/14502/24/561 → 30/14284/21/558 |
| Laser, well, meteor | 18/4823/15/292 → 18/4517/13/287 | 28/13225/25/545 → 27/12195/21/546 |
| Scatter, grenade, blizzard | 19/5823/10/285 → 19/5823/10/285 | 30/16918/21/542 → 30/17438/22/543 |
| Rail, shield, storm | 19/5131/15/299 → 18/4901/14/320 | 27/12510/23/570 → 26/12441/22/590 |

npm run visual -- --update ran once, completed all 20 pages and closed the harness. shots/visual/results.json lists zero failures. All 20 macOS PNGs changed. Before images are at c0f7e57:tests/visual/<name>.png. After images are at tests/visual/<name>.png and shots/visual/<name>.png. I inspected each after image at 960×540. No repeat comparison under the single-run rule. No showcase scores for this correctness lane.

- meadow, dunes, peaks, magma, neon, factory, sky, autumn, aurora • All showed the arena, player, horizon and HUD. Several pink danger rings overlap the player in magma.
- drones, weapons, boss, rex, elites • The drone ring and hit numbers are visible. Weapons caught a gap between volleys. King is visible at left. Rex is partly outside the bottom of the frame and the boss bar covers part of the player. Elites caught the incoming banner.
- shop, levelup, settings, help, arabic-settings, arabic-shop • Loaded menus with text and controls, including the right-to-left layouts. The shop and settings have more content below the visible area at this size, especially the Arabic shop. These fixtures do not show the Daily Challenge screen. Its countdown and score were checked in jsdom.

Linux refresh, integrated multiplayer checks, performance and the separate title-demo issue remain for the lead. All changes remain uncommitted.

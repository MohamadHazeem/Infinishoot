# gp-bosses · 14 December 2026

## Review change 5 · Boss counters open a damage window

The gameplay review's §3 identified three problems with the core encounters. Recoil paid almost a phase of health for solving one puzzle, enrage compounded the penalty for a weak build, and the entrance and phase locks interrupted the fight. This lane implements numbered change **5** and the requested last-act pass. No variants, items, new abilities or difficulty scaling were added.

* The crown, brake post, brood tether and motion scan now open the same 2.4 s stationary target. The boss holds its facing, suspends its arena twist and gains Expose. Each survivor gets ×2 on their own non-fixed damage, including flat Mod bonuses, alongside the usual Expose, crit and core multipliers. With the current 30% Expose, a 100 damage body hit becomes 260. The puzzle itself pays zero damage and awards no fictitious arena credit. Fixed hits such as Nukes retain their own rules.
* A phase gate still absorbs overkill and ends OPEN immediately. Expose uses its usual timer, including any longer right-click application. Neither a normal recovery nor a right-click Expose grants the double multiplier. A freeze pauses the brain but the reward clock keeps ticking. The stage-slot enrage budgets are 60 / 70 / 65 / 85 seconds, repeating every loop with the existing Assist delay.
* Only the four original bosses get the shorter locks. The normal landing is 0.45 s, 0.25 s with cinematics off or skipped. Roars last 1.0 then 0.8 s. The normal invulnerability budget drops from 4.3 to 2.25 simulation seconds, excluding the cinematic itself. The named third-act banner and three notes survive the short roar. Generic final-phase text no longer competes with the named act.
* A cyan flash at the actual shoulder socket, OPEN over the boss and the shield break travel on the effects bus. The boss bar reads OPEN ×2 and a cyan arc around the socket counts down in 24 steps. The arc reuses one mesh. The appended move ID in the existing boss snapshot and the enemy state, facing and timer are enough to restore it mid-window. Host simulation owns the puzzle. Rewind already records the move and timers.
* All four final phases start the puzzle after 0.15 s instead of 0.5 s and cut pauses by another quarter. King chains his three hops into the next pattern sooner, retaining the stage-one single warned shockwave. Rex fits four waves into 1.5 s with 0.4 s spacing. Queen fires five fans in 1.2 s at 0.27 s intervals. Omega's spiral ticks every 0.085 s. Safe gaps, warning lengths, the shrinking duel and the existing killing-blow finisher stay intact.

## Change-by-change measurement

Seed 7, Normal Rookie, seasons off, no pet, no ambient director or XP draft. Run `GP_PROBE=1 npm test -- gpBosses`. A god-mode bot follows the four cues with movement input. It gets the starting clicks at 3 / 5 / 7 / 9 ranks with first evolution on stage 4 and Drones 3 / 4 / 5 / 6. This is a repeatable counter drill, separate from the uncoached mortal sample. The 85 one-second bot calls per fight include hit stop. Times below are game seconds at the end of the last call, including finisher time where applicable. A plus marks a live boss at the cap. Pooled share counts actual HP removed through the gate, including re-damage after Queen heals.

| Revision | King | Rex | Queen | Omega | Counter damage / total | Share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 585ba51, fixed recoil only | 19.34 | 39.34 | 37.89 | 53.62 | 369,747 / 522,337 | 70.8% |
| 1. OPEN, enrage, second roar | 41.82 | 79.41+ | 78.36+ | 78.14+ | 78,567 / 304,552 | 25.8% |
| 2. Landing, first roar and cues | 40.24 | 77.05 | 78.86+ | 77.89+ | 93,234 / 299,204 | 31.2% |
| 3. Final pace and density | 40.94 | 71.97 | 78.18+ | 77.98+ | 91,168 / 310,658 | 29.3% |

The baseline column counts the direct payout alone. The three new rows count all HP lost during OPEN. Fixed counter damage was zero in each. Final shares by boss were 36.3%, 30.8%, 39.0% and 21.5%. The pooled estimate meets 25–40% in this drill. Omega was below it and two fights were incomplete. At the cap Queen had 24,752 HP, Omega 196,200. This deliberately limited kit used to bypass much of their health. It should not stand in for a drafted build or a human playtest.

## Files and tuning

* `src/game/bossesActs.ts` owns counter success, the OPEN check, effects, hint, arc and final music timing. Tune `actTuning.stagger` and `damageMul` here.
* `src/game/bossRules.ts` has `bossRuleTuning.enrageTargets`.
* `src/game/bosses.ts` owns the new move code, recovery, core encounter check, phase clocks and attack timing in `bossTuning`.
* `src/game/systems/bossFight.ts` selects landing, slow motion, skip and banner times.
* **Shared** `src/game/game.ts` extends the BossActs import, composes the counter multiplier at the existing post-Mod non-fixed multiplier binding, and advances the timer before frozen brains skip their tick. The set implementation and all other build code are untouched.
* `tests/gpBosses.test.ts` adds the optional drill and regression coverage for all four counters, team hits and credit, fixed damage, missed and expired windows, thresholds, timing, snapshot reconstruction, effects and finisher credit.
* `notes/lanes/gp-bosses.md` records these decisions. No other shared files or baselines changed.

## Four reference kits

The default sweep includes many unrelated matrices. I selected the four kits from `scripts/replay.mjs` and the fixed-rank boss matrix, one worker and one seed. Command was `npm run sweep -- --jobs=1 --sets=bench --seeds=1 --kits=buster/charge/bomb,laser/well/meteor,scatter/grenade/blizzard,rail/shield/storm --tag=gp-bosses`. It completed 20 samples without errors. Vulnerable seconds exclude entrance and roars. The 300 s cap is per bench attempt.

| Kit | Speed index | King | Rex | Queen | Omega A | Omega B |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Buster / Charge / Bomb | 0.75 | 84.7 | 114.7 | capped | 171.9 | 181.5 |
| Laser / Well / Meteor | 1.04 | 43.5 | 88.0 | 126.5 | 131.0 | 163.6 |
| Scatter / Grenade / Blizzard | 1.11 | 52.0 | 88.2 | 141.1 | 125.0 | 110.7 |
| Rail / Shield / Storm | 1.05 | 42.3 | 76.5 | 107.0 | 132.5 | 183.4 |

**Spread target missed.** The sweep reports 1.48 fastest / slowest against the requested 1.25. All four are inside the script's much wider 0.63–1.60 band. The script excludes Queen from this index because hives can outheal a kit without autos or Mods. These timings isolate the loadout without a draft. The dev pilot does not deliberately solve counters in the sweep. Weapon changes belong to the feel lane. A global HP change would affect all four kits, including their full-run builds. I left boss HP alone and recommend checking the merged Buster on King and Queen first.

## Verification and integration

* `npm run typecheck` and `npm test -- gpBosses` passed. `npm run smoke` passed, including Boss Rush, three local heroes and the mortal run. Runtime checks ran at background priority under the shared machine's CPU budget.
* `TEST_JOBS=1 npm test` passed 185 of 186 files. **Only `tests/g4bosses.test.ts` failed** at line 232. Its expected HP uses removed `actTuning.recoil` and evaluates to NaN. The actual HP stays 2,400 as required. That file is outside this lane. For integration, replace the old crown, post, tether and scan recoil expectations at lines 232–279 with unchanged HP, no arena credit and OPEN. At the second crown, verify phase 1 until a real attack crosses the gate, then assert phase 2 and roar. Keep the original miss, binding, rotation, phrase and mini checks.
* Inspected `shots/gp-bosses/boss-king-1080.png` from `node scripts/agents/showcase.mjs shots/gp-bosses --only boss-king`. The standing player missed the plate, showing the three strike warnings and running enrage clock. The scene did not show OPEN. The new test exercises the hint, effects and mirrored move/time. Live co-op, rendered OPEN and replay playback remain for the lead. The showcase closed its one browser and server.

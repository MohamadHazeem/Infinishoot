# gp-int gameplay integration

**Calibration in progress · 15 Dec, resume 2**. Relaunched only the 20-run Normal pilot on seeds 11–30, with HP growth 1.1, damage growth 0.55 and two workers. Detached driver PID 48810 is recorded in `shots/gp-int/d055.pid`. Check `shots/gp-int/d055.DONE` for completion or failure and paired counts. A missing marker means unverified. Pilot output goes to `normal-d055.log` and `normal-d055.json` in that directory. No automatic tuning or final checks are queued. Review the pilot before spending the final 40-run cohort.

The first driver stopped before sampling when its pre-check timed out. The lead passed `npm test -- g2pressure` separately under load. The failed marker and log are archived as `d055-precheck.DONE` and `d055-precheck-driver.log`. For future pilots, check for a recorded focused pass first, keep slow tests outside the sampling job, archive stale markers and require the exact seed range with zero incomplete runs before accepting results.

## Gameplay review decisions

- **#12**. Loop one excludes champions even at maximum pressure. The first 12% roll is on stage 5. Tests keep the upper boundary exclusive and preserve all legacy wire pairs.
- **#4**. The nemesis test now checks full Fire damage on old and new spawns after two attackers focus Fire for 120 seconds. The scar, name, trait bonus, killer attribution and trophy survive the removal of resistance. The test compares identity across a snapshot and a host change.
- **#2**. Flanks deal full damage. Shock and Explosive consume reserve twice as fast while the protected fraction stays 40%. Sockets, including a remote projectile at its historical position, give ×1.5. The rear vent, shield recharge, fixed hits, ethereal and swarm checks stay in place.
- **#2, rewind and migration**. Keep the exact remaining reserve alongside each reusable game timeline frame, with −1 for untouched and 0 for broken. On playback and full restore, match by UID after enemy reconstruction. The existing migration checkpoint carries sparse pairs of packed row and reserve, including broken plates even when there are no hunts. Its existing spawn hook applies them to new UIDs. Older checkpoints lack wear and start intact. Clients continue receiving broken IDs only. Each snapshot can now repair a previously broken marker after rewind.
- **#1**. The merged Night Raid flash fix held without changes. The integration test counted two alerted enemies on both peers. **#3, #6, #9 and #10** keep their release windows, behaviour ranks, XP, dash and lava rules.

## Balance decision and verification

The December PLAN reports Assist 85%, Normal 43/80 (53.75%) and Hard 32.5%. Earlier matched references in g345-balance are 18/20, 19/40 and 4/20 respectively. These are historical controls. Each separate gameplay lane measured Normal 27/40 (67.5%) before its final edits. Only Normal gets a fresh merged baseline because Hard and Assist are limited to one cohort each.

### Stock Rookie, season off, no pet

| Normal trial | HP growth | Damage growth | Stage clears | Loop clear | Seeds 11–30 |
| --- | ---: | ---: | --- | ---: | ---: |
| Merged baseline | 1.1 | 0.4 | 38/34/33/25 | 25/40 (62.5%) | 13/20 |
| Higher HP | 1.225 | 0.4 | 38/35/33/27 | 27/40 (67.5%) | 14/20 |
| Stopped by lead | 1.4 | 0.4 | 27/25/22/20 | 20/27 (74.1% partial) | incomplete |

Counts come from `shots/gp-int/normal-{1,2}.json` and `normal-3.partial.json`, cross-checked against the logs. The resume brief gave 27/40 for the merged baseline. Its actual log and JSON both show 25/40. Eight of the 15 baseline deaths came in stage 4, two each to Golden King and Omega and one each to ground strike, the ring of fire, veteran Chonk and Slug. No Lava deaths. The veteran Bopper (stage 3) and Golden King shockwave (stage 4) were single deaths in the partial trial.

### Decision for #3, #9 and #10

Restore `directorTuning.hpPerStage` to 1.1. Stronger hits, free passive ranks, the shorter opening dash and the seven-second release stay intact. Baseline winners took a median 404 damage in stage 4 yet ended on 190 HP. Their median Omega time was 22.08 s and the slowest was 44.93 s, well inside the 85 s enrage. More peak spawns fed more upgrades and interruptions in gp-pace's probe. Moving the 48 s elite deadline would affect the guided opening and the director already brings later elites forward for strong teams.

Pilot `directorTuning.dmgPerStage` at 0.55 from 0.4 with the quadratic term held at 0.03. This takes stages 1–4 from ×1/1.43/1.92/2.47 to ×1/1.58/2.22/2.92 before mitigation and hit caps. It touches enemies, bosses and director-scaled hazards across difficulties, co-op and later loops. Check for clustered hazard deaths and excessive early attrition. The g2pressure regression pins the opening, stage 4 life and damage, and stable damage through release. If retuning, update the expected stage 4 multiplier too.

Use `npm run skillbot -- --runs 20 --difficulty normal --seed 11` for the paired pilot. The first and second halves of the baseline cleared 17/20 and 8/20 respectively. The middle 20 give a closer baseline to the full cohort for both completed HP settings. Check stage counts and causes as well as the 9–11/20 pilot target. The pilot alone cannot establish balance. Once selected, confirm on seeds 1–40 Normal (18–22 clears), then 1–20 Hard and Assist, each once. Verify every seed and zero incomplete runs, Assist > Normal > Hard, then full tests, smoke and the specified single-worker seed-4242 four-kit sweep once. Review missing boss times and flagged kits with the lead. No baseline refresh.

### Integration checks and scope

The previous builder passed typecheck and the six focused test files before damage tuning. The plate regression exercises the installed timeline, a recycled slot, hidden row, untouched and broken neighbours, and a PeerJS binarypack round trip into a second Game. The next hit must deal identical damage and finish breaking the plate on both hosts. Live migration, multiplayer stress and replay checks remain with the lead.

Files changed here are `src/game/{armour,director,nemesis,systems/skill}.ts`, `tests/{elites2,g2pressure,g3armour,g4nemesis,gpFeel}.test.ts` and this note. No shared game files, boss scripts, renderer, UI, audio or baselines changed.

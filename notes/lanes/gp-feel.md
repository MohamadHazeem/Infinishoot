# gp-feel gameplay pass

The review numbers below refer to the independent gameplay review of v3-int. Work is uncommitted. No changes to the director, world rules, hero builds, boss scripts, audio, renderer or stored baselines.

## #1 · Give the main gun real impact

The existing combat path already plays a material tick and star on loud impacts and critical hits. Quiet contacts now get a smaller weapon-coloured spark and a pitched tick through the same effects bus. One simulation step of flash accounts for beams hitting before the enemy update and projectiles after it. The existing pose spring snaps back over roughly 40–60 ms according to knockback resistance. Frozen poses, wind-ups and boss roars keep their existing animation priority.

Every weapon has a resolved `killStop`. The Buster requests 10 ms on a surviving target above 40 maximum HP and 0 / 30 / 60 ms on Swarmer / Chonk / elite kills. Primary contact requests range from 8 to 12 ms. Secondaries emphasize the kill. Crit sparks stay distinct. A rolling budget counts whole 60 Hz steps, merges simultaneous weapon impacts by maximum and limits them to seven steps per second (116.7 ms). Scripted boss deaths, player damage and parries keep their own timing. Online, each attacker has a separate budget and only the hitter's picture holds.

Seed 1, Normal Rookie, 30 seconds of mortal `botRun` with the starter kit, before and immediately after #1. Frozen update entries fell from 84 to 6, kills went from 147 to 140, health ended at 100 in both. Mean update times read 21.19 and 25.05 ms under changing shared-machine load. These are wall-clock readings under background throttling and cannot establish a frame-time regression or improvement.

## #2 · Break the plate

The front arc absorbs 40% until its pool runs out. The pool started at 25% of maximum life and ends at 28% after the Normal check. The last hit carries excess through. Wear is based on incoming weapon power times hero damage and guard, before crits, Mods and statuses. Explosive or Shock depletes the pool at twice the rate. Flanks deal ×1 from the start. Rear vents stay ×1.5 even after break. An actual socket hit gets ×1.5 with no stacking. Fixed damage bypasses wear. The host keeps the reserve per pooled enemy and spawn UID. Chips, a cyan contact star and the existing shield-break sound announce the break. A cached bare variant removes the plate marker without changing the roster or enemy ID. Skill snapshots carry broken IDs for late joiners.

The g345 drill is a Laser versus the King with no front plate, so the socket and hit geometry determine its result. The cited opening baseline is 65,159 / 134,441 (48.47%) and the final g345 reference is 65,279 / 134,801 (48.43%). With a ×1.5 socket at offset +0.64 and radius 0.48, I got 64,097 / 102,647 (62.44%), 2,375 / 2,563 hits. The arm cannon is offset 0.38 m. Moving the socket to the cannon-facing shoulder (signed offset −0.68, radius 0.36) lets strafing shots clip the actual reticle. Laser and Rail now include their beam half-width in the intersection. Body damage remains ×1.

Final 40 matched seeds gave 93,170 / 100,783 damage (**92.45%**) and 2,368 / 2,516 hits. This clears 70%. The reduction in the gap is large, so check whether the advantage is still satisfying for a human who intentionally aims at the shoulder. The drill has one boss and one strafe policy and does not measure breaking plates. The final 500 HP plate test separately absorbs 140 points against regular front shots, 70 against counters.

The optional test probe bundles with `npm test -- gpFeel`. Run `GP_AIM=average GP_COUNT=40 node node_modules/.tests/gpFeel.test.mjs` and repeat with `GP_AIM=perfect`. Each arm uses one process, fresh seeded runs 1–40, the existing `measureArmourAim` fixture, `skillRun(12)`, a mortal Rookie and seasons off. Sum the damage across all seeds before dividing. `GP_OPEN=1` runs the short opening probe.

## #6 · Behaviour ranks

The checkout contains 17 selectable items, 12 clicks and five specials. All 51 tracks get behaviour on ranks 2 and 4 (102 ranks). Ranks 1 and 3 keep their numeric deltas. No selectable items are deferred. Hero-exclusive items are outside this loadout list. The optional `TrackRank.fx?: string` names the behaviour. Build evaluation derives flags and parameter changes once per build from the same ranks, so existing build keys and evolution choices still work. English rank text uses the existing level-up card's `localize` boundary.

| Item | Examples |
| --- | --- |
| Buster | Stagger small targets, pierce with every sixth tracer volley, redirect one wing shot after a hit |
| Scatter | Centre slug, alternating chokes, crossing outer pellets |
| Laser | Wide pulses, sweeping side beams, convergence and tip arcs |
| Orb | Pull targets into the field, alternate flight speeds, chain from the nearest |
| Rail | Punch the lead target back, widen alternating shots, detonate at the tip |
| Beam Whip | Hook with forehands, circle on backhands, arc from tip hits |
| Charge | Fire earlier, turn partial shots into lances, burst on half charge |
| Grenade | Scatter fragments, delayed shockwave, short and long satellite drops |
| Well | Sweep the rim, crush at the centre, freeze on closing |
| Shield | Aim reflected bullets, full arc on opening and at low energy |
| Orbital | Snap to a nearby target, drag during lock-on, delayed centre strike |
| Sentry | Piercing bolts, paired bursts and deployment or expiry blasts |
| Bomb | Bomblets, extra close shove, rim slow, Expose |
| Storm | Shove, pin nearby targets, branch to additional enemies |
| Blizzard | Icicle rain, slow after thaw, shatter blasts |
| Meteor | Short-lived craters, freeze on impact and close stagger |
| Black Hole | Tangential pull, Expose, pin or freeze on collapse |

The host resolves shot counters, target selection and crowd control. Existing bullet records carry colour, shape and changed velocity. Laser sends spread and flare, Rail sends the trace width multiplier in the existing width flag slot. Other changes travel through existing weapon, enemy and effects records. Buster spread now uses `ctx.rng`. Prior runs can follow different RNG paths. The stock skilled-bot report only includes aggregate ranks and dashes, so it cannot establish track-pick entropy or the perfect-dash fraction.

## #10 · Dash only

Opening pip time drops from 1.6 to 1.1 s (31.25% shorter) and still reaches 0.7 s at level 20. Full cells are blue, the next pip fills in ten yellow steps, and the count stays visible. The readiness getter stays at 1 while any charge remains. A separate progress getter uses the same predicted and host-corrected timers. No hover or hazard changes.

## Files and integration

- Data in `src/data/{armour,juice,specials,tracks,weapons}.ts`.
- Combat and presentation in `src/game/{armour,juice,juiceCombat,player}.ts` and `src/game/systems/skill.ts`.
- Weapons in `src/game/weapons/{base,buster,charge,grenade,laser,orb,orbital,rail,rankHits,scatter,sentry,shield,well,whip}.ts`.
- Only shared file edited is `src/game/game.ts`. Four additions scope incoming base damage, identify nested kills so the old flat 80 ms elite freeze does not stack, and mark the enemy update step.
- `tests/gpFeel.test.ts` and this note.

## Verification and remaining risks

**Normal difficulty is the main open issue.** Before this lane, `PLAN.md` recorded 43/80 (53.75%) and `g345-balance.md` recorded 19/40 (47.5%). These are historical references. The requested single `npm run skillbot -- --runs 40 --difficulty normal` cohort after #1, #2, #6 and #10 cleared **27/40 (67.5%)**, above 45–55%. Stage clears were 40, 39, 35 and 27. No incomplete runs. Mean game time was 982.1 s. Golden King shockwave accounted for four deaths and Omega for three. The cohort logged 12,698 dashes and 16,037 parries across all starts.

After this measurement I raised `armourTuning.plateLife` from 0.25 to 0.28. This adds 3% of enemy life to the front-facing pool without changing enemy data or side damage. Heavy 4's 90 ms stagger exceeded the 81 ms interval between volleys at Rapid 4. I shortened it to 55 ms to leave movement between shots. Multi 2 brings the wing shots together at 1.8 m instead of 3 m, concentrating the benefit at close range. I kept base shot damage. The fixed-rank boss sweep already showed the starter kit trailing Laser and Rail at all five benchmark loadouts on mean fight time. The sweep bundled before these three tuning changes. Typecheck and the focused test passed again. No second cohort was run, so the adjusted clear rate needs verification after integration.

`npm run smoke` passed with all modes, heroes, local co-op and the mortal game-over path. Its bundle preceded the Night Raid correction.

Typecheck and the focused test passed. The test exercises feedback, rolling budget, front/rear/side damage, breaking-hit carry, counters, pool reuse, the late-join plate snapshot, build keys, click weapon network round trips, Buster tracers and dash refill. The single GPU showcase `boss-king` capture at 1920×1080 shows the lit socket and three clear pips with 72 enemies. No page errors. Browser and server closed.

The single full `npm test` passed 182 of 184 files after automatic retries. `hostmig` passed on its automatic retry. Two files failed.

- `worldEventsGame` exposed a Night Raid issue. Patrol awareness samples the hit flash after the enemy timer ticks. A late shot had already expired by then. I kept that signal through the scan for hidden targets and added a focused regression that hits an unaware enemy and checks the alert spreads to its neighbour. Typecheck and `npm test -- gpFeel` passed after the correction. The original full integration case was not rerun under the one-pass constraint.
- `tests/g3armour.test.ts` explicitly pins ×0.85 flanks, ×1.4 front counters and ×2 cores, including a historical bullet assertion. Updating that test is outside this lane. The new tests check ×1 flanks, double plate wear and ×1.5 sockets.

The plate reserve is host-only and partial wear is not saved in the separate rewind timeline. Check rewind across a partially damaged plate and migration during combat in integration. Replays, co-op stress and baseline refresh are left to the lead.

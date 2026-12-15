# gp-pace · gameplay B

## Decisions for the lead

- **Review #3.** Five 42 s cycles fit the 210 s before the finale. On Normal the first ring is at 27 s. The first elite keeps its 48 s deadline and guided heads-up. Later elites arrive 19 s into each cycle, then the ring at 27 s. High team power can advance those attacks and earn extra pressure in the finale. At 35–42 s the director drops its target to 60% of the capped count, clears its refill budget and sends no new requests. Live enemies, summons and independent stage events can still fight. No despawns or HP changes. The magnet stat gets ×1.8 during release, which also pulls bolts and gears under the existing pickup rules. The final 30 s ramp from ×0.60 to ×1.16 with a ring nine seconds before the boss. Boss refills still use the original quarter target.
- **Review #4.** Removed the damage guard, hit tracking, resistance tiers, warning and network payload. The scar, name, trait, killer attribution, migration and trophy remain. The out-of-lane nemesis HUD still imports the old interface, so `adaptive.ts` supplies empty read-only display data. No family is ever recorded. The old resistance preview is retired.
- **Review #9.** Keep the first four costs low, then add 60 XP per level to the old quadratic, capped at +320. Later stages were already close to ten levels. Halfway through levels 2, 4, 6, 8, 10 and then every fourth level (14, 18, …), a gem can grant each present teammate one extra stat-only rank. Raise the lowest owned rank first, breaking ties in acquisition order. No eligible passive means no free item. Heart Container still offers a choice since it heals on pick. Normal picks, chests and large gem overflow keep their queues. The host uses `applyOffer`, private toast delivery and existing passive/stat snapshots. Existing offer exclusion keys suppress owned stat ranks at gem level-ups without spending banish charges. A director high-water mark prevents rewound XP duplicating a rank. It travels in the primitive migration checkpoint.
- **Review #10, hazards only.** The first grounded contact with an actual pool or volcanic puddle gives an outward shove, a warning sound and a flash in place of the burn. Further ticks still hurt until 1.1 s clear of burn attempts. No blanket invulnerability. Remote players receive the existing shove message. Gold rims use the damage radius inside the irregular art. Cyan underfoot marks hover protection. A white landing ring becomes a red/gold double ring over lava, including slug puddles. This is a projection using heading, burst, slide and current speed with a wall check. Steering, releasing movement, knockback and bounces can change it. The local view uses existing player movement and arena state. Dash tuning and slug damage are unchanged.
- **Review #12.** Six natural rolls and guide entries remain. Shielded is blue, Fast yellow with a trail, Vampiric crimson, Blinking violet, Volatile orange and Splitting green. Retained all 12 wire indices and explicit legacy effects for custom fixtures, snapshots and rewind. Natural champions begin in stage 5. The shooter pool has fans, sniper lines and either bursts on odd stages or spirals on even stages. Returning shooters reserve their sustained pattern. Direct waves share the active sustained pattern. Boss attacks are outside this cap.

## Paired probes

Normal, mortal Rookie, seed 1, season off, 260 requested bot seconds, fresh process. Reproduce with `PACE_SEED=1 npm test -- gpPace`. The initial run used ordinary jsdom HUD measurement. Subsequent probes skip layout-only HUD work as the skillbot does. The #3 and #9 probes predate #10 and #12 and used a 61 s first elite deadline. The final probe includes the restored 48 s deadline and the late passive adjustment.

| Code at probe | Level | Kills | Variance of kills/s | HP taken | Seconds at ≤25% HP | Pauses |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Before | 17 | 3,926 | 272.84 | 64 | 0 | 16 |
| #3 only | 17 | 3,914 | 280.44 | 29 | 0 | 18 |
| Through #9 | 11 | 3,337 | 255.27 | 39 | 0 | 11 |
| Final | 11 | 3,210 | 156.91 | 62 | 0 | 11 |
| Stronger peaks, reverted | 13 | 3,689 | 190.88 | 67 | 0 | 14 |

| Time between pauses | <10 s | 10–<20 s | 20–<30 s | 30–<40 s | ≥40 s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Before | 4 | 8 | 3 | 0 | 0 |
| #3 only | 5 | 10 | 2 | 0 | 0 |
| Through #9 | 3 | 1 | 4 | 2 | 0 |
| Final | 3 | 1 | 4 | 2 | 0 |
| Stronger peaks, reverted | 5 | 3 | 3 | 1 | 1 |

`botRun().pace` samples every 60 input steps, including a final partial second. Damage is actual life lost by the local hero, from MVP counters. Kills are team deltas. `pauses` records run-clock entry into the level-up screen, including treasure hands. Consecutive choices in the same interruption count once. Gaps exclude time to first pause. Variance rose 2.8% for #3 alone, then fell 6.4% below baseline with the XP change. The final run earned ten levels and had 31% fewer interruptions, with early pauses at 31, 34 and 38 s. Live counts dropped from 112 at 120 s to 69 at 130 s and from 207 at 210 s to 104 at 220 s. **Final kill variance missed the target**, down 42.5% against baseline. Raising later peaks from ×1.06 to ×1.16 and the finale from ×1.16 to ×1.26 recovered some variance but raised pauses to 14, including five gaps under 10 s. I reverted that experiment to keep the longer gaps. This probe reflects one kit and seed. Retest pacing with humans and the merged weapon changes.

## Files and tuning

- `src/game/director.ts` and `src/game/systems/director2.ts` own the cycle, spawn cap and gem handling. Tune `directorTuning.ringEvery`, `release`, `releaseTarget`, `releaseMagnet`, `finale`, `finalePeak` and the existing adaptive bonuses.
- `src/game/adaptive.ts`, `src/game/nemesis.ts`, `src/game/firstten.ts`, `src/data/passives.ts`, `src/game/hazards.ts`, `src/game/biomeRules.ts`, `src/game/skillHands.ts` (hover projection only), `src/data/eliteMods.ts`, `src/game/systems/elites2.ts`. Other knobs are `EARLY_XP`, `passiveMilestones`, `hazardTuning.lavaShove` (18), `lavaReset`, elite weights and `elites2Tuning.championStage`.
- The only shared game edit is `xpForLevel` in `src/game/game.ts`. Report fields in `src/dev/bot.ts`, regression tests and optional probe in `tests/gpPace.test.ts`. No opening shop, player tuning, audio, renderer or baseline edits.

## Normal balance and last adjustment

- Prior skilled Normal results were 19/40 (47.5%, `notes/lanes/g345-balance.md`) and 43/80 (53.75%, December PLAN). These are historical controls. The owner allowed a single new sample.
- `npm run skillbot -- --runs 40 --difficulty normal` gave **27/40 clears (67.5%)**. This missed both the 45–55% band and the requested <5 point movement (+20 and +13.75 points respectively). All 40 ran Buster and Charge. Stage clear counts were 39, 32, 30 and 27. Mean run length was 903.3 s. Winners' median end levels were 12, 20, 29 and 38.
- The report has no archetype field for #4. As a rough build breakdown, the first listed auto at the end was Discs for 7/13 clears, Drones 1/6, Tesla 3/4, Aura 2/3 and other weapons 14/14. Fusion changes this slot and longer runs have more chances to fuse. These results cannot estimate the relative strength of starting builds.
- **Lava accounted for 0/13 deaths**. Rex and the Ring of Fire took two each. The other deaths were one each to Burster, Golden King, Golden King shockwave, Prince, Shielder, Sniper, veteran Swarmer, Omega shockwave and Shark. Small sample, with no guarantee of lava exposure on every route.
- The measured version paid a rank every two levels throughout. 23/27 winners had at least one of Armor, Nanobots or Vampire at rank 3 or higher. Longer survival itself earns ranks, so this association cannot isolate the cause. I spaced out free ranks after level 10 to trim that surplus without slowing the opening or adding pauses. By the midpoint of level 38 this cuts possible grants from 19 to 12, before missed milestones. The final clear rate and lava share need the lead's merged sample. The four-kit sweep and full checks also preceded this last adjustment.

## Checks and open issues

- Typecheck and focused `gpPace` passed, including 120 s of pure Fire against a fresh target, two-hero gem progress, rewind, first and repeat lava contact, hover marker instances, champion unlock and shooter patterns.
- `node scripts/agents/showcase.mjs shots/gp-pace --only magma` captured 218 active enemies with zero errors. The fixed scene did not frame a pool boundary or a deliberate hover. No external reviewer was used. Check contrast at a pool in a playtest.
- Full `npm test` left three legacy files failing after runner retries. `elites2` and `g2pressure` expect champions on stage 3. `g4nemesis` imports the deleted damage family helper and expects adaptive resistance. These tests are outside lane ownership. The lead needs to update those expectations for #4 and #12. The first-elite and accelerated-warning checks passed on retry after the timing fix.
- `npm run smoke` passed. At 240 s on Normal, Duelist, Ronin, Tinker and Medic reached level 11, Brawler level 10.
- Used `npm run sweep -- --sets=kits --kits=buster/charge/bomb,laser/well/meteor,scatter/grenade/blizzard,rail/shield/storm --seed0=4242 --seeds=1 --jobs=1 --tag=gp-pace` to keep the shared machine light. Four of four reached stage 5 without errors. Speed indices in that order were 0.75, 0.71, 1.59 and 0.88, within the tool's 0.63–1.60 band. The spread was 2.23× and no Omega time was recorded. This small sweep does not establish 25% baseline parity.
- Local reports are in ignored `shots/gp-pace/` as `skillbot-2026-12-14.json`, `sweep-2026-12-14-gp-pace.json` and its Markdown summary. Co-op, migration, long performance checks and baseline refresh are reserved for the lead.

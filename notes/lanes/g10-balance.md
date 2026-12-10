# Gate 10 difficulty calibration

A clean parry now restores **1 HP instead of 4**, once per press. It still reflects the volley at triple damage and stuns the attacker. In Magma, a regular Lava Slug's puddle deals **8 instead of 12 base DPS**. Those two changes put the skilled Rookie at **24/40 (60%) on unseen Normal seeds**, between Assist at **17/20 (85%)** and Hard at **13/40 (32.5%)**. Stage-four entry is still high at **34/40 (85%)**.

## Method

Base revision `2a3c832` includes the Gates 3–5 balance merge. Each start used the stock Gate 2 mortal Rookie, default clicks and Bomb, no pet, holiday season off, 60 simulation steps per second, 10 decisions per second, 180 ms reaction and 4° aim error. Stage reach counts the actual highest stage entered. A loop clear requires the stage-four boss kill and clear. A portal timeout stays in the denominator.

The sampler ran in a temporary directory because the CLI overwrites its dated JSON between cohorts. After `window.skillRun(2100)` returned, the observer read the final equipment, weapon damage, active path bits, bound rule and fitted recipe. Leading weapon means the equipped weapon with the highest credited damage. Finishing with an item establishes an association with a win. Recipe frequency alone cannot establish the extra damage or survival it caused.

To reproduce the baseline, use revision `2a3c832`, Normal and Hard with `--seed 1 --runs 40`, and Assist with `--seed 1 --runs 20`. The shipped values use the same Assist and Hard starts plus this independent Normal cohort.

```sh
npm run skillbot -- --difficulty normal --runs 40 --seed 81
npm run skillbot -- --difficulty hard --runs 40 --seed 1
npm run skillbot -- --difficulty assist --runs 20 --seed 1
```

## What the earlier gates measured

- Gates 3–5 had already moved merged Normal from 31/40 to 19/40. Storm Drones went from leading seven Rookie wins to zero. That final cohort still cleared the first three stages 40/38/35 times. The curated opening shop stopped selling three complementary Mods for the starting purse. This pass starts with those changes. [Gates 3–5 balance](g345-balance.md)
- The Gate 3 hands study moved stage-three clears from 3/10 before the full movement/parry package to 7/10 with the two-HP version and 9/10 with four HP. The last arm also changed pilot anticipation, so it cannot isolate the heal. Slides occurred on 2,478 of 2,479 dashes, while the hover avoided four additional grounded damage ticks. [Combat hands](g3-hands.md)
- Gate 4 patrols changed clears from 10/50 to 18/50 on paired seeds. A shield-only relief group replaces a ring for a wounded party, can carry a heart, and reserves eight seconds before ordinary reinforcements resume. This makes its relief period a plausible contributor independent of the parry heal. [Squads](g4-squads.md)
- The Gate 5 ration study recorded 10/40 clears with a fixed 40 HP heal and 12/40 with a 40%-of-maximum heal. On this checkout, the eight-run healing trace below recorded only one ration bought on island two (48 HP restored) and none on island three. Rations contributed less mid-loop recovery than hearts or parries in that trace. [Rules and emergency rations](g5-rules.md)
- The Gate 7 biome study found a defensive reward with a measurable effect. Its gold-only vault cleared 6/20 and its vault with Iron Heart cleared 11/20, both reaching stage four 18/20 times. The vertical routes reduced clears from 24/40 to 17/40, while the set-piece and overworld comparisons each held at 10/20. These studies used different parent revisions. Their differences cannot be added together. [Biomes](g7-biomes.md) · [Vertical routes](g7-vertical.md) · [Set pieces](g7-setpieces.md) · [Overworld](g7-overworld.md)
- The rhythm lane's matched first 20 moved from 16 to 13 clears. Its fresh cohort also cleared 13/20. Asymmetric roles had identical solo results. A fresh profile has no Echo recording, Clockwork starts after loop one, and Ascension and Abyss are separate selections. Mastery equips a skin and title. The mastery lane's matched cohort reproduced all 20 outcomes. [Rhythm](g8-rhythm.md) · [Roles](g8-roles.md) · [Echo](g8-echo.md) · [Ascension](g9-ascension.md) · [Mastery](g9-mastery.md)

The earlier 75–85% estimate does not describe this checkout. Its first 40 Normal starts cleared 23 loops (57.5%), but 37 reached stage four. Gate 2's closeout had 14/20 reach stage four and 10/20 clear. [Gate 2 close](g2-close.md)

## Calibration on seeds 1–40

Each row uses the same 40 starts. Only the listed values differ from the merged build. “Reach” and “clear” use all 40, including timeouts. A changed hit or kill can alter later loot, so a stronger enemy does not guarantee fewer clears on matched seeds.

| Trial | Reach S2 / S3 / S4 | Clear loop | Interpretation |
| --- | --- | --- | --- |
| Merged defaults | 39 / 38 / 37 | 23 (57.5%) | Of 16 deaths, 14 happened on the final island. |
| Clean-parry heal 4 → 2 HP | 39 / 36 / 32 | 17 (42.5%) | Seven deaths came on islands two and three, up from two. On the first 12 paired seeds alone, S4 reach fell from 11 to 9 but clears rose from 4 to 5. The larger cohort establishes the direction of the loop result. |
| Clean-parry heal 4 → 1 HP | 38 / 37 / 34 | 12 (30%) | This chiefly made Magma harder. Slugs killed six and Omega killed five. |
| Dunes power-responsive wave share 0.6 → 1.0 | 39 / 39 / 38 | 26 (65%) | Full pressure for a healthy, fast-clearing pilot did not create a meaningful mid-loop check. |
| Hive Queen base life 2,300 → 4,600 | 39 / 38 / 36 | 25 (62.5%) | Queen encounter wins went from 34/34 to 33/34. Median winning fight time went from 14.87 to 18.47 seconds. Doubling life mostly prolonged the fight. |
| Two-HP parry plus Sand Shark landing damage 16 → 24 | 39 / 35 / 31 | 16 (40%) | Hard's baseline had three Sand Shark deaths. Raising its telegraphed landing damage cost one further mid-loop survival relative to the two-HP trial. |
| Two-HP parry plus post-parry protection 0.35 → 0.18 s | 40 / 38 / 33 | 18 (45%) | Shortening the payoff failed to improve the stage curve. |
| Two-HP parry plus Burst Bot shot damage 8 → 14 | 40 / 39 / 33 | 23 (57.5%) | The burst family contributed damage across the first three islands, but raising it produced more clears than the two-HP control. |

The first held-out Normal cohort (41–80, two-HP parry only) cleared **25/40 (62.5%)** and reached stages two, three and four **40/39/39** times. On matched seeds 1–40 Hard cleared 5/40 and reached 35/28/23. Assist cleared all 20 matched starts. The Normal holdout missed the clear band and showed how much variation the first 40 obscured.

To locate the late losses, an observer counted actual HP restored and lost on the first eight matched two-HP starts. Parries restored 497, 544, 271 and 35 HP on islands one through four. Hearts restored 681, 540, 557 and 696. In Magma, lava accounted for 1,169 damage and slugs for 999 out of 2,932. The damage log groups slug contact and puddles under the slug name. Those eight runs reproduced the same outcomes with the observer attached. The two measured pressures justified testing a smaller clean-parry heal alongside less punishing Magma puddles.

In the control, Glass Gale led eight wins and was also equipped in five losses. A fitted frame occurred in 17/23 wins and 13/17 non-clears. Nine wins had no rule, 13 had no completed capstone, and only one win was led by crafted-weapon damage. Those observations give little justification for a general crafting, rule or archetype nerf.

With parry recovery at one HP, lowering base Lava Slug puddle DPS from 12 to 8 moved the matched cohort from 12/40 clears to **19/40 (47.5%)**. The same 38/37/34 starts reached the next three islands, which is expected because ordinary Lava Slugs first appear in Magma. The veteran derives its DPS by rounding the base times 1.6, so the same edit moved it from 19 to 13. Slug contact damage, spill width, swell warning, dash hover and all stage and team multipliers use their original values.

Shortening patrol relief from eight seconds to five on top of those two changes yielded 39/38/35 stage reaches and **26/40 clears (65%)**. The selection rule required at least three additional mid-loop losses and a 40–60% clear rate on seeds 1–40. This trial missed both. The two-value build went to the next unused validation range, **81–120**, with the original eight-second relief.

The baseline median finishing team levels on islands one through three were 19, 28 and 37. Extending stamina training from level 20 to 36 kept the 1.6-second opening recharge and the 0.7-second trained recharge. It yielded 39/37/34 stage reaches and 25/40 clears (62.5%) on seeds 1–40. The same 34 reached Magma, so the original progression remains.

The Gate 4 Field Commander carries the wounded-party heart. An additional matched check raised only the commander's life from 76 to 228. Reaches were 39/37/35 and clears 23/40. Requiring more damage for the crown failed to create a mid-loop check and would prolong that encounter.

The following additional matched trials start from the one-HP parry and eight-DPS slug. Counts again use seeds 1–40.

| Additional trial | Reached S2 / S3 / S4 | Cleared loop | Decision |
| --- | --- | --- | --- |
| Gate 3 elite pool radius 2 → 3 m on islands two and three | 38 / 37 / 35 | 22/40 | A wider marked pool sent one more pilot to Magma. |
| Gate 3 slide duration 0.24 → 0.12 s | 40 / 35 / 32 | 21/40 | Two fewer Magma entrants did not justify shortening every player's slide. |
| Extra damage after a perfect dash or parry lasts 1 s instead of 3 s | 40 / 37 / 37 | 26/40 | The damage-buff reduction increased clears. |
| Gate 4 commander's guaranteed heart removed, chest retained | 39 / 38 / 35 | 20/40 | Reverting this part of the patrol reward in the temporary simulation did not lower stage-four entry. The shipping reward stays intact. |

Weakening unfinished crafts also failed to shift the curve appreciably. Reducing bare-frame power from 15% to 8% and one-part power from 46% to 24%, while retaining full recipe damage, gave 38/35/33 reaches and 17/40 clears. On paired starts, six wins became losses and four losses became wins. The fitted-recipe rates below do not justify a broad crafting reduction.

Rampage Rex provided a separate check on stage two. The two-value build beat him in 36/37 matched Normal encounters, with a median successful fight of 21.36 s. Hard beat him in 23/31 (25.68 s). Giving only Rex the base life and contact-hit ratios between Hard and Normal (2,700 → 4,320 HP and 25 → 31 contact damage) reduced his matched wins to 34/37 and increased median winning time to 33.09 s. Reaches were 38/35/32, but 26/40 cleared the loop. The extra twelve seconds of boss endurance missed both the calibration band and the mid-loop selection threshold.

A final sensitivity check reduced the same parry heal from 1 to 0.5 HP in the temporary sampler, leaving puddle damage at 8. On seeds 1–40, 40/39/38 reached the next three islands and 23/40 cleared. Four more pilots reached Magma than on the one-HP build. The one-HP value remains.

## Mortal results and winning equipment

| Build | Difficulty | Seeds | Reached S1 / S2 / S3 / S4 | Loop clears | Leading fatal hits | Timed-out seed and stage |
| --- | --- | --- | --- | --- | --- | --- |
| Before | Assist | 1–20 | 20 / 20 / 19 / 18 | 17/20 (85.0%) | Golden King ×1, duel ring ×1 | 12 (portal, S3) |
| Before | Normal | 1–40 | 40 / 39 / 38 / 37 | 23/40 (57.5%) | slug ×3, duel ring ×3, lava ×2, omega ×2, Golden King shockwave ×2 | 25 (portal, S1) |
| Before | Hard | 1–40 | 40 / 40 / 29 / 27 | 10/40 (25.0%) | rex ×4, omega ×4, shark ×3, slug ×3, duel ring ×2 | 21 (portal, S2) |
| After | Assist | 1–20 | 20 / 20 / 20 / 20 | 17/20 (85.0%) | lava ×1, omega ×1, duel ring ×1 | — |
| After, paired | Normal | 1–40 | 40 / 38 / 37 / 34 | 19/40 (47.5%) | Golden King ×4, Omega ×4, lava ×3, duel ring ×2 | 14 (portal, S1) |
| After, unseen | Normal | 81–120 | 40 / 40 / 38 / 34 | 24/40 (60.0%) | lava ×3, duel ring ×3, Golden King shockwave ×3, ground strike ×2, rex ×2 | — |
| After | Hard | 1–40 | 40 / 34 / 24 / 21 | 13/40 (32.5%) | rex ×5, duel ring ×5, omega ×4, king ×2, zippy ×2 | — |

| Winning runs | Leading weapons by credited damage | Completed capstones | Most frequent bound rules | Fitted frames and leading recipe |
| --- | --- | --- | --- | --- |
| Before Assist | buster ×11, Glass Gale ×2, lightning ×2, prism ×1 | none ×6, gunslinger ×5, demolitionist ×4, gunslinger + demolitionist ×2 | none ×7, kiln ×2, steady ×2, capacitor ×2 | 10/17. beam/fire/split ×2 |
| Before Normal | Glass Gale ×8, buster ×4, lightning ×4, hornet grid ×2 | none ×13, demolitionist ×5, gunslinger ×4, gunslinger + demolitionist ×1 | none ×9, steady ×3, redline ×3, finish ×1 | 17/23. lobber/frost/pierce ×2 |
| Before Hard | buster ×3, lightning ×2, charge ×2, hornet grid ×1 | none ×6, demolitionist ×2, gunslinger ×2 | none ×6, longshot ×1, capacitor ×1, fieldkit ×1 | 6/10. orbiter/fire/bounce ×1 |
| After Assist | buster ×11, Glass Gale ×2, lightning ×2, storm drones ×1 | none ×7, gunslinger ×5, demolitionist ×4, gunslinger + demolitionist ×1 | none ×5, fieldkit ×2, finish ×2, capacitor ×2 | 11/17. lobber/chain/split ×1 |
| After Normal | buster ×8, storm drones ×4, charge ×3, Glass Gale ×3 | none ×10, gunslinger + demolitionist ×6, demolitionist ×5, gunslinger ×3 | none ×10, opener ×2, kiln ×2, relay ×1 | 14/24. lobber/frost/split ×1 |
| After Hard | buster ×4, charge ×3, storm drones ×3, lightning ×2 | none ×4, gunslinger ×4, demolitionist ×3, gunslinger + demolitionist ×2 | none ×6, lockon ×1, quarry ×1, loaded ×1 | 10/13. field/fire/pierce ×1 |

The independent Normal clears came on seeds 82, 86, 88, 89, 90, 91, 92, 93, 94, 95, 97, 98, 100, 101, 102, 104, 105, 106, 107, 108, 111, 112, 113, 118.

Every sample began with an empty mastery cabinet. Mastery rewards are cosmetic. The lane test also starts the same seed with a returning Rookie wearing an earned title and Buster skin and checks the starting stats, health, stamina, gold, weapons, capstones and rule against a fresh start. Entries in the winning-equipment table are counts, with ties listed in seed order.

The frozen two-value build cleared 19/40 on the calibration seeds and 24/40 on unseen seeds, or 43/80 (53.75%) together. The release decision uses the independent result. Both cohorts sent 34/40 to stage four, down from 37/40 on the matched baseline. This is still higher than Gate 2's 14/20 and the requested roughly half. On unseen seeds 24 of the 34 Magma entrants cleared (70.6%), almost exactly Gate 2's 10 of 14 (71.4%). The remaining difference is how many make it through the middle islands. The guaranteed wounded-party heart and vault reward are implemented outside the lane's exported tuning objects. The eight-second patrol relief, the boss tells, dodge windows, director curves and team scaling keep the original values.

## Headless visual checks

Each capture used the production preview, seed 42, season off, god mode and a six-second wait. The meadow forces the existing parry lesson. The night and Omega scenes exercise the combat HUD. Append `&lang=en` or `&lang=ar` to each link.

- Meadow lesson `?test&seed=42&god&season=off&stage=1&biome=meadow&day&tip=parry&tipnow`
- Dunes at night `?test&seed=42&god&season=off&stage=2&biome=dunes&night`
- Omega `?test&seed=42&god&season=off&stage=4&bossnow&nointro`

| Scene | Language | Viewport | PNG pair |
| --- | --- | --- | --- |
| meadow | en | 1280x720 | [before](../../shots/g10-balance-before-meadow-en-1280x720.png) / [after](../../shots/g10-balance-after-meadow-en-1280x720.png) |
| meadow | en | 1920x1080 | [before](../../shots/g10-balance-before-meadow-en-1920x1080.png) / [after](../../shots/g10-balance-after-meadow-en-1920x1080.png) |
| meadow | ar | 1280x720 | [before](../../shots/g10-balance-before-meadow-ar-1280x720.png) / [after](../../shots/g10-balance-after-meadow-ar-1280x720.png) |
| meadow | ar | 1920x1080 | [before](../../shots/g10-balance-before-meadow-ar-1920x1080.png) / [after](../../shots/g10-balance-after-meadow-ar-1920x1080.png) |
| night | en | 1280x720 | [before](../../shots/g10-balance-before-night-en-1280x720.png) / [after](../../shots/g10-balance-after-night-en-1280x720.png) |
| night | en | 1920x1080 | [before](../../shots/g10-balance-before-night-en-1920x1080.png) / [after](../../shots/g10-balance-after-night-en-1920x1080.png) |
| night | ar | 1280x720 | [before](../../shots/g10-balance-before-night-ar-1280x720.png) / [after](../../shots/g10-balance-after-night-ar-1280x720.png) |
| night | ar | 1920x1080 | [before](../../shots/g10-balance-before-night-ar-1920x1080.png) / [after](../../shots/g10-balance-after-night-ar-1920x1080.png) |
| boss | en | 1280x720 | [before](../../shots/g10-balance-before-boss-en-1280x720.png) / [after](../../shots/g10-balance-after-boss-en-1280x720.png) |
| boss | en | 1920x1080 | [before](../../shots/g10-balance-before-boss-en-1920x1080.png) / [after](../../shots/g10-balance-after-boss-en-1920x1080.png) |
| boss | ar | 1280x720 | [before](../../shots/g10-balance-before-boss-ar-1280x720.png) / [after](../../shots/g10-balance-after-boss-ar-1280x720.png) |
| boss | ar | 1920x1080 | [before](../../shots/g10-balance-before-boss-ar-1920x1080.png) / [after](../../shots/g10-balance-after-boss-ar-1920x1080.png) |

All 24 PNGs were opened for inspection. The meadow lesson shows 4 HP before and 1 HP after in English and Arabic. The lesson, health bar, minimap and control prompts fit both viewports. Dunes night lighting and Omega's arena markings remain visible in both languages. HUD messages and combat positions vary slightly with the screenshot frame. The Arabic `hands.parry` template renders the correct 1 with the plural noun `نقاط`. A singular form belongs to the polish lane's catalog work.

## Regression checks

| Command | Result |
| --- | --- |
| `npm run typecheck` | Passed. |
| `npx vite build` | Passed with Vite's existing large-chunk notice. |
| `npm test` | Passed all 165 files, including the new mastery, parry/Tithe and regular/veteran slug coverage. |
| `npm run smoke` | Passed. |
| `npm run coop -- --offline` | Passed with real local WebRTC. 1,920 snapshots averaged 1,905 bytes and peaked at 14,862. |
| `npm run balance` | Failed the two recorded expectations below. All four invincible kits completed both stages. |
| `npm run sweep` | Passed all 1,125 scenarios with zero runner errors. This includes 38 team, 30 Ascension, eight three-loop, five raid and 105 trial scenarios. The complete report is in the temporary measurement directory under `notes/balance/sweep-2026-12-10.json`. |
| `npm run shot` | Passed all 24 captures. |

The last recorded reference comes from the Gates 3–5 calibration, revision `2fdc641`. The unchanged merged source at `2a3c832` and this lane both reported **11** Buster ranks on stage one against a recorded **7**, and **13,816** Scatter/Grenade/Blizzard kills on stage two against **11,029**. Neither outlying expectation moved with these edits. Laser/Well/Meteor's in-tolerance stage-two result differed by 24 kills and one second between the two runs. The invincible pilot called `window.botRun(10, true)` throughout. No balance expectations or visual baselines were updated.

The shell could not launch Chromium directly because macOS denied Mach-port registration. Playwright launched the runner's own headless-shell executable with SwiftShader, then the stock replay script connected to it over CDP. Both revisions reproduced the same two failures on SwiftShader and on Metal.

## Frame delivery

Headless Chromium 159 used the Apple M5 Pro Metal GPU. The same production-build matrix covered 60 viewport/preset/scene combinations, two 1080p lighting stress cases and four cold-load cases. Each scene had a two-second warmup and a five-second measurement. The original production build was preserved before editing either value. Its first full matrix flagged simulation p95 in the throttled 720p team scene and frame delivery in WebGPU lights (57.4 FPS). Both passed on a single isolated repeat. The tuned build passed the complete stock `npm run bench:real -- --check` matrix on its first full run. The native Metal browser was supplied with the harness's `--cdp` option.

| Preset and scene | Before FPS | After FPS | Before frame p95 / p99 (ms) | After frame p95 / p99 (ms) | CPU p95 before → after (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 720p High heavy | 60.0 | 60.0 | 16.7 / 16.8 | 16.7 / 16.8 | 4.3 → 3.4 |
| 1080p High heavy | 60.0 | 60.0 | 16.8 / 16.8 | 16.8 / 16.8 | 4.2 → 3.8 |
| 1080p High double | 60.0 | 60.0 | 16.7 / 16.8 | 16.8 / 16.8 | 4.3 → 3.8 |
| 1080p High boss | 60.0 | 60.0 | 16.7 / 16.8 | 16.7 / 16.8 | 3.0 → 2.4 |
| 1080p High night | 60.0 | 60.0 | 16.8 / 16.8 | 16.7 / 16.8 | 4.4 → 3.7 |
| 1080p Low double, 4× CPU throttle | 59.6 | 59.8 | 16.7 / 16.8 | 16.7 / 16.8 | 14.5 → 14.3 |
| 1080p High WebGPU lights | 60.0 | 60.0 | 16.8 / 16.8 | 16.8 / 16.8 | 5.5 → 6.3 |

On the tuned build the 1080p High double scene had median populations of 347 enemies and 1,008 projectiles. The median frame was 16.7 ms. Broadband title/fight readiness measured 1.09/1.22 s. Small CPU differences on a shared machine carry little weight for two scalar gameplay edits.

## Files and handoff

- `src/game/skillHands.ts` changes only `handsTuning.parryHeal`.
- `src/data/enemies.ts` changes only `ENEMIES.slug.ooze.dps`. The veteran derives its value from the same definition.
- `tests/g10balance.test.ts` exercises equal fresh/returning starts, a three-shot parry with and without Tithe, and the regular and veteran slug spill after its windup.
- `notes/lanes/g10-balance.md` holds the measurements and decisions.

The host grants the parry heal and applies burn ticks. Guests still render puddles from synced slug state. No shared core, UI, catalog, save, network or visual-baseline files were edited. Simulation and benchmark JSONs are held outside the worktree in `/private/tmp/g10-balance-yayttj0y`. The tier tables and test links above are sufficient to repeat the release checks. All changes are uncommitted.

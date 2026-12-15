# v3r6-boss · 15 December 2026

Gameplay lane C, boss fights. It resumes `lane/gp-bosses` (WIP commit 7f0eb63, notes kept in
`notes/lanes/gp-bosses.md`) and adds Part 2: the boss as a set piece (research idea 13 and signature
moment 3 in `.agent-logs/research-wow.log`). Review numbers refer to `.agent-logs/review-gameplay.log`.

## Part 1 · Review change 5 and §3 on bosses

Kept the counter and final-phase changes from 7f0eb63. The new landing replaces the earlier intro timing.

- **Change 5. Counters open a damage window.** A solved crown, brake post, brood tether or
  motion scan now staggers the boss for 2.4 s (`actTuning.stagger`) as an OPEN window: ×2 damage taken
  (`actTuning.damageMul`, composed at the post-Mod multiplier in `Game.setsDamageMul`) plus Expose. The puzzle
  itself pays nothing. The old payout was 22% / 28% of max life (review §3, `bossesActs.ts:13, 124`).
- **Enrage 15 s later on stages 1-2** (`bossRuleTuning.enrageTargets` 45/55 → 60/70; 65/85 unchanged).
- **Second roar 0.8 s** (`bossTuning.lastRoar`), the first roar 1.0 s for the four core bosses, landing idle 0.45 s.
  This covers review §3 "the boss can't be hurt for long stretches".
- **OPEN reads clearly** on every machine. A cyan star at the socket, an OPEN number, the shield-break sound
  (effects bus), an OPEN ×2 hint and a 24-step countdown arc at the weak point. The arc is derived from the
  synced move id `open`.
- **Climax** (brief item 3): the last phase of King, Rex, Queen and Omega starts its puzzle after 0.15 s and cuts
  its pauses by another quarter. It also packs denser patterns (Rex 4 waves in 1.5 s, Queen 5 fans in 1.2 s,
  Omega's spiral every 0.085 s) and ends in the existing finisher.

Fixed on resume: `tests/g4bosses.test.ts` still asserted the removed fixed recoil (`actTuning.recoil` → NaN).
Its four counter checks now assert unchanged HP, no arena credit, `move === 'open'` and that a real hit, not the
puzzle, crosses the phase gate. That file is outside the lane's list, but the brief changed what it tests.

## Part 2: the boss as a set piece (new, `src/game/bossSkyDrop.ts`)

### 4. Sky-drop entrance
- At **3 s** left on the stage timer (`skyDropTuning.lead`), the host picks the landing spot. It uses the seeded
  `ringPoint` (9–12 m), so runs stay deterministic. A dark shadow grows there on every machine
  (synced as `bx.sd`). The landing hit is queued as an ordinary **ground strike** (`g.strikes` + `vfx.zone`):
  the standard red danger zone, the usual i-frames and hit cap, and the skilled bot reads it like any other strike.
- Cloud shadows speed up and thicken, motes and grass blow harder (the mood below winds up with the countdown).
- At 0:00 the boss spawns **22 m above the shadow** (moved onto it if the spot is still open) and falls in
  0.35 s with an accelerating curve. Touchdown brings a crater scar, two shockwave rings, debris and smoke, a
  shake, a short flash (not with REDUCE FLASHING) and a lightning flash in the sky. Cover (`smashCover`) and toys
  within reach break (1.8 radii for cover, 3 for toys), barrels ignite, and nearby enemies are thrown clear (knockback only, no kills).
  The strike hits heroes within 1.3 boss radii for 16 × the stage damage multiplier.
- A **0.6 s comic splash card** shows on every machine at touchdown (`src/ui/bossSplash.ts`): a slanted ink band
  in the boss colour with its name and title. It never holds the world, any press hides it, it's skipped with
  BOSS INTROS or CINEMATICS off and static with reduced motion. With BOSS INTROS off the old WARNING banner shows.
- **No dead idle.** A dropping boss no longer plays the 2.2 s close-up, which froze the solo world
  (`SceneBossIntro.hold`). It acts 0.45 s after landing, or 0.8 s for non-core bosses. Without the timer
  (Boss Rush, Gauntlet, `&bossnow`) the shadow still shows for 0.9 s (`shortLead`).
- Droppers: every stage boss except the Titan (it rises from the ground), the Architect and hidden bosses
  (`skyDrops`). Mini-bosses keep their own warning and landing.

### 5. Phase weather escalation
A local mood 0..1 eases toward a target. The target comes from the shadow countdown (up to 0.7), then boss
phase 1/2/3 → 0.35/0.65/1, and falls back to 0 after the kill. It drives:
- `skyMood` (new knobs in `src/render/sky.ts`): cloud scroll ×4, cloud-shadow strength ×1.7, coverage +0.1,
  sun shafts ×2.2 at mood 1;
- `Ambience.storm`: motes blow ×2.6 and run 60% thicker (capped by the pool), flower tufts sway ×2.5;
- `grassTuning.wind` ×2.8;
- a lightning flash (`Ambience.stormFlash`, any weather) at every phase break and at touchdown, and every 5-9 s in
  phase 3. Reduced flashing caps lightning and reduced motion disables it. Both turn off the added storm motion.
The phase break already had the flash, shake, roar and banner, and the music hook (`music.setBossPhase`) is
unchanged. All of this comes from the synced boss phase. The biome keeps its native motes, rain or embers.

### 6. Kill-cam
- The existing finisher lasts 1.55 s (previously 2.1), followed by up to 0.30 s of hit stop and a
  1.08 s cascade. The nominal combined budget is 2.93 s. The six blasts rise from the death position,
  use fixed golden-angle offsets and go through the effects bus. A single comic impact frame follows
  the graphics pass at 0.78 s and the next 0.30 s ease back to full speed.
- The host uses the existing slow-motion step. The boss snapshot carries elapsed time and speed in
  `bx.kc`. Clients scale local movement and effects and catch a peak crossed between snapshots.
  The corpse event starts the existing camera move. The synced clock controls its progress and release.
  A new run clears the clock, splash, shadow and mood.
- Host Space, Enter, mouse or pad presses after 0.25 s skip the cascade through recorded input.
  Earlier clicks are discarded. A skip clears the camera and prevents a delayed peak on peers.
  Turning off SLOW MOTION keeps speed at 1. Reduced motion or flashing on the host uses 0.35×.
  Each viewer suppresses the new zoom and impact frame locally with reduced motion or flashing.
- Rewards still spawn at the existing authoritative death step in `systems/statuses.ts`, outside this lane.
  They remain available through the cascade. Delaying the actual owned chests or payouts until the peak
  would require changing that path. The boss body is already flung when the blasts begin.

## Tuning knobs
- `skyDropTuning` (lead 3, shortLead 0.9, fall 0.35, height 22, hitRadius 1.3, pushRadius 3, damage 16, push 18,
  landIdle 0.45, otherIdle 0.8), `killCamTuning` (scale 0.15, calmScale 0.35, pops 6, first 0.06, every 0.11,
  peak 0.78, release 0.3, minSkip 0.25), `moodTuning` (phase moods, drop 0.7, rate 1.1, bolt 5-9 s, knob reach).
- `splashTuning` (length 0.6, out 0.12, minSkip 0.1) in `src/ui/bossSplash.ts`.
- Part 1 knobs: `actTuning.stagger` / `damageMul`, `bossRuleTuning.enrageTargets`, `bossTuning.roar/lastRoar/coreIntro`.

## Measurements
| Check | Before | Current evidence |
| --- | --- | --- |
| Damage share in the seed-7 counter drill | 70.8% from fixed recoil | 29.3% during OPEN at 7f0eb63, zero fixed damage. King 36.3%, Rex 30.8%, Queen 39.0%, Omega 21.5%. Queen and Omega reached the drill cap. |
| Boss wins per encounter | g4-bosses reported 5/5, 5/5, 4/4, 2/2 | No comparable fresh sample. |
| Normal clear rate | Review §3 reports 47.5–53.75% | Unverified. The Dec 14 skillbot artifact requested 40 runs but summarizes only three. The wrap-up batch excludes another skillbot run. |
| Four-kit spread | Earlier fixed-rank bench at 7f0eb63 was 1.48× against a 1.25× target | Current one-seed kits sweep pending. Different protocols, keep the results separate. |

See `gp-bosses.md` for the prior drill, limits and bench times. No HP compensation or loadout changes.
The current checks are detached under `shots/v3r6-boss/`. Read `focused.status` for typecheck and
the lane test, then `final.status` and `final.done` for the sequential full tests, smoke and four-kit
sweep (seed 4242, one job, tag v3r6-boss). Logs are `typecheck.log`, `focused.log`, `test.log`,
`smoke.log` and `sweep.log`. A done marker means finished, check each exit code.

### Visual review

Inspected the previous builder's before/after King frames at 1080 and 720. The earlier shot showed the
three strike zones, the later shot shows the cyan plate and its instruction with the boss and hero visible.
These are different instants. Neither verifies a solved OPEN. Inspected the original sequence's late
shadow and splash at 720. The crowd obscures the floor, the nameplate is legible. The original sequence
finished with no page errors, but frame 7 still showed phase 1 and frames 9–11 showed phase 2 at 1×.
Direct HP edits bypassed the gates. Do not count these as kill-cam frames.

The one long-window retry uses the ignored lane fixture `capture.mjs`, with a smaller crowd and
`Game.damage` at all three phase gates. It checks 0.15× and recovery to 1× and closes the browser and
server in finally. Check `retry.done`, `retry.status`, `retry.launch2` and `retry/log.txt` before using
the images. The first shell launcher was interrupted before saving a frame. The detached retry uses
a separate session. No verified kill-cam image at handoff.

## Files
- New: `src/game/bossSkyDrop.ts`, `src/ui/bossSplash.ts`, `tests/v3r6-boss.test.ts`, `notes/lanes/v3r6-boss.md`.
- Owned: `src/game/systems/bossFight.ts` (drop in `startBossIntro`, host step, `bx.sd`/`bx.kc`, render hook, no
  close-up for droppers on clients, `bossKillCamStep`), `src/game/ambience.ts` (`storm`, `stormFlash`),
  `tests/gpBosses.test.ts` (intro timing now includes the drop). Part 1 files are as in gp-bosses.
- Shared, small additive edits:
  - `src/game/game.ts` resets presentation with clearWorld, scales clientUpdate during the cascade and adds field `slowMoScale = 0.35`; the slow-motion step multiplies by it; `bossKillCamStep` runs
    before `updateBossBoom` (and replaces it while it plays). From gp-bosses: the counter multiplier in
    `setsDamageMul` and the frozen-boss timer line.
  - `src/game/systems/render.ts`: the two hard-coded 0.35 slow factors read `slowMoScale`; `preRenderSkyDrop`
    before the enemies draw (clients: a falling boss's height, which the 1-byte `hopY` can't carry);
    `lateSkyDropFx` after `updateGraphics` (impact frame).
  - `src/render/sky.ts`: `skyMood` knobs (wind, cloud, cut, shafts) read in four places; defaults keep the look.
  - `tests/g4bosses.test.ts`: counter expectations updated (see Part 1).
  - `src/game/cameraRig.ts` adds syncKillCam for progress and skip without resetting team framing.
- `src/game/finisher.ts` shortens the full finisher.
- Inherited out-of-lane edits to `tests/g4bosses.test.ts` and `tests/g6cinematic.test.ts` update obsolete
  recoil and frozen-intro assumptions. Left those edits in place. No settings, biomeLook or baseline edits.

## Unfinished or risky
- Read the detached results before merging. Current balance, live co-op, migration and playback checks
  are unverified. The lead owns integration checks. The previous spread miss remains a risk.
- The splash never pauses play. Landing damage is a telegraphed strike. Timed Titan stages use the
  stage boss selector to avoid warning for a drop that will never happen.
- Permanent checks in `tests/v3r6-boss.test.ts` cover the duration budget, landing, client fall,
  snapshot speed and skipped snapshots, a single impact, early and valid skip input, reduced flashing,
  SLOW MOTION off and world reset. For capture QA require phase 3 before the lethal hit, a dead boss
  at 0.15× in the cascade, normal speed afterwards and an empty page-error list.

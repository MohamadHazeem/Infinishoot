# Lane v3r6-fever: FEVER BREAK and the jackpot chest reveal

Built from research-wow.log ideas **#11** ("FEVER BREAK!", the 12-second climax) and **#14** (toy-capsule jackpot chests and the evolution fanfare), signature moment 2. This lane also takes a first step on review-gameplay.log change **#11** ("Fewer active buttons: combo cash-in fires on its own at the combo thresholds"): the combo's 500 / 750 / ... climax now fires FEVER on its own. "What to cut: the manual cash-in button" is **not** done: the button stays untouched until the owner decides.

## What changed and why

### FEVER BREAK (about 12 s, solo and co-op)
- **Trigger.** FEVER is built on the existing style meter and combo power-ups, with no new parallel meter. It starts when any living hero reaches style rank SS (`feverTuning.rank` 5) or when the team combo reaches 500, 750, ... It replaces OVERDRIVE: `RunEvents.onFever` takes the step, and if FEVER can't start now, the step stays owed and is retried. Without the hook (for example in other tests), OVERDRIVE runs exactly as before.
- **Rules.**
  - It keeps OVERDRIVE's numbers: x2 team damage through `runEvents.damageMul` (`feverT`).
  - It is a team event, one at a time, on the host's timer.
  - When it ends, the starter's style meter is spent down to rank A (`spendTo` 3), then a 20 s cooldown runs.
- **The playable reward.**
  - **Bonus stars:**
    - Gold stars fall from the sky near a random living hero. They come every 0.75 s, at most 8 at once, are placed with the seeded `g.rng`, and are clamped inside the arena.
    - A star can be popped by touch, by a player bullet, or by firing with the aim ray across it (12 m reach).
    - Each pop gives an XP gem (2% of the next level, at least 3 XP), 250 x stage score, and a 15% chance of a coin. The pops climb a pentatonic run.
  - **Vortex.** Every XP gem on the field flies in (`pickups.vacuum`, the existing API), and a three-arm mote vortex spins around the hero for the first 2.5 s.
- **The release.** FEVER ends with a golden blast around every hero (6 m, 90 x `gpPower`, source 'fever' / "Fever Release"). Enemy bullets within 6 m are cleared, and you get rings, a shake and a boom-and-sparkle cue.
- **The world transform (presentation only, every machine):**
  - **Grade and sky.**
    - The time of day's grade target is mixed toward an iridescent gold grade (the lift drifts between rose and cyan).
    - A gold surge flashes in at the start and at the release.
    - Sun, sky and fog lerp toward gold.
    - This uses only the existing `postfx` target and `retroGlobals` uniforms. There are no new render targets.
  - **Speed lines.** Light speed lines rise at the frame edges, with a clear circle around the hero. They reuse the graphics lane's `uSpeed` / `uSpeedCenter` and give way to a dash's own lines.
  - **Biome confetti.** Meadow petals, dune glitter, peak snow, rising magma embers, neon, factory, sky, candy, and rising ruins bubbles.
  - **Meter and music.** The style meter turns into a gold FEVER panel whose bar is the timer. The music lifts through one hook (`music.setFever`): four-on-the-floor kicks, hats and snares, plus brass doubling the lead.
- **Readability.**
  - The grade lifts highlights and saturation but keeps blue gain at 0.88, so magenta enemy bullets stay magenta. In the stage 4 magma crowd shot, the pink bullets still read clearly.
  - Confetti and the vortex are small additive specks below bullet size.
  - Stars only appear on the ground layer, with a landing ring.

### Jackpot chest reveal (#14)
- **When it plays.** Every chest open plays a short reveal in the world on every machine (`vfx.cine('fvchest')` plus `evo:jackpot.<tier>`):
  - map chests, coloured by what was found (gold finds play the coin version)
  - elite chests (rare)
  - champion and owned boss chests (legendary)
  - evolutions (the evo tier, over the hero)
- **What it shows.**
  - A light pillar in the rarity colour.
  - A toy capsule rises, wobbles and pops at 0.42 s.
  - Orbs roll out, bounce, then home to the hero, and coins spray.
  - Legendary and evolution add a 14-ray sunburst and a IV-V-I fanfare over a rising chord.
  - It lasts 1.4-2.2 s by tier.
- **It never blocks.** It is pure presentation: no pause, no menu, and play carries on through it, so there is nothing to skip. Fights are interrupted no more than today. The cinematics lane's existing evolution cutscene and beam are left alone, so `evo` has no pillar of its own.

## Decisions (nobody could be asked)
1. **FEVER replaces OVERDRIVE.** It keeps the x2 damage and stretches it from 8 s to 12 s, the review's "keep the reward". OVERDRIVE's own path remains for code with no FEVER hook.
2. **Any hero at SS starts it for the team.** In co-op a toast names who hit SS. One FEVER at a time; the cooldown keeps it a climax, not a state.
3. **The manual cash-in button stays and works as before** (tested), pending the owner.
4. **Stars are rewards, not obligations.** Ignoring them costs nothing. They give XP and score, rarely a coin, and never power directly.
5. **Online.**
   - FEVER rides the gameplay lane's existing team field as `gpw.fv` = [seconds left, starter, count, (id, x, z, age) per star], so netHost/netClient need no changes.
   - Clients run the timer and star ages locally between snapshots, and keep their star objects across snapshots.
   - Cosmetic effects go through `game.vfx`, and sounds reuse the `evo:` effects-bus name (no sfx.ts change).
6. **Map chest rarity is read without touching statuses.ts.** `FeverSys.openChest` briefly shadows `hero.chestItem` to catch the roll, then deletes the shadow (tested).
7. **Accessibility.**
   - reduceFlash halves the grade and drops the surge and the speed lines.
   - reduceMotion drops the shimmer and the speed lines.
   - REDUCE SCREEN EFFECTS counts as both.
   - The CSS bar blink is off under `.reduce-flash`.
   - The confetti count scales with `renderQuality.particles`, and the calm flag thins it. On LOW, `glow` 0 means no speed lines.

## Tuning knobs
- `feverTuning` (src/game/style.ts), with defaults:
  - `duration` 12, `rank` 5, `spendTo` 3, `cooldown` 20
  - stars: `starFirst` .5, `starEvery` .75, `starMax` 8, `starFall` .9, `starLife` 5, `starNear` 4, `starFar` 9, `starRadius` 1, `aimReach` 12, `starTouch` 1.3
  - rewards: `starXp` .02, `starXpMin` 3, `starScore` 250, `starGold` .15
  - `releaseRadius` 6, `releaseDmg` 90, `vortex` 2.5, `enabled`
- `feverLookTuning` (src/game/systems/fever.ts): `grade` 1, `sun` .38, `sky` .4, `fog` .55, `lines` .4, `linesClear` .46, `surge` .55. The gold grade itself is `FEVER_GRADE` in the same file.
- `revealTuning` (src/game/chests.ts): per-tier `len`, `orbs`, `coins`, `pillar`, plus `popAt`, `rise`.
- `momentTuning` (src/audio/evoLayers.ts): `fever`, `jackpot` loudness.

## Look and sound iterations (shots in shots/v3r6-fever/)
- **iter1.** Confetti, stars and the reveal all worked, but:
  - The grade read only mildly gold (and not at all on magma).
  - The FEVER meter was a small faint label.
  - The chest pillars went white.
- **iter2.**
  - Grade: gain 1.12 to 1.16, saturation 1.34 to 1.40, lift up.
  - Sky: sun .30 to .38, sky .28 to .40, fog .50 to .55.
  - Speed lines .32 to .40.
  - Meter: a gold panel with an orange frame.
  - Checked the dense stage 4 magma fight (130 enemies plus lightning, missiles and drones): enemy bullets and tells stay readable.
- **iter3.** A bigger FEVER label (a higher-specificity selector over v3Theme), and the pillar keeps its rarity hue (white mix 35% to 10%). Peaks confetti (snow) checked.
- **iter4.** The pillar is a tinted glass column (normal blending): additive light whitened on sand and snow. The rare pillar now reads blue, the legendary one gold.
- **Sound.**
  - The chest chord waits 0.38 s so it lands after the chest's own opening jingle instead of on top of it.
  - Star pops climb a pentatonic run (chained pops sound like a scale).
  - The release is a boom, a falling sparkle and a ringing chord; the music hook's brass stops with it.
- Before and after for the standard scenes: shots/v3r6-fever/before/ and after/ (weapons-fx, meadow-crowd). They don't trigger FEVER and look unchanged.

## Measurements
RESULTS_PLACEHOLDER

## Files
- **New:**
  - src/game/fever.ts (pure rules)
  - src/game/systems/fever.ts (Game glue, look, net, chest reveals)
  - src/render/feverView.ts (stars, halo, landing ring, confetti and vortex, 4 instanced draws)
  - tests/v3r6-fever.test.ts
  - notes/lanes/v3r6-fever.md
- **Owned, edited:**
  - src/game/style.ts: `feverTuning`, `StyleMeter.spendTo`
  - src/game/runEvents.ts: `feverT`, `onFever`, OVERDRIVE handoff
  - src/game/systems/gameplay.ts:
    - `feverStep` in updateGameplay
    - `fv` in gameplayNet / applyGameplayNet
    - `renderFever` in renderGameplay
  - src/game/chests.ts: `ChestReveals`, `revealTuning`
  - src/audio/evoLayers.ts: `playMoment`, FEVER and jackpot cues
  - src/ui/styleMeter.ts: `feverHud`, the gold FEVER panel
- **Shared, small additive edits:**
  - src/game/game.ts:
    - import `FeverSys`
    - `openChest = FeverSys.openChest` (wraps statuses' openChest)
    - the collect wrapper calls `FeverSys.chestPickupReveal` for chest pickups
    - the vfx `cine` target routes kinds starting with 'fv' to `FeverSys.feverCine`
  - src/game/systems/render.ts: `feverLook(this, frameDt)` after `updateSky`, `feverPost(this)` after `updateGraphics`
  - src/audio/music.ts (the one hook): `setFever(on)` plus one call in `playStep` (`playFever`: drums and brass while on; not in the jukebox, title or bar-scored tracks)
  - src/dev/testLinks.ts: `&fever` test link (`?test&fever`)

## Unfinished or risky
- **Balance.** x2 damage now lasts 12 s instead of 8 s and can also start from SS style, so it comes more often than OVERDRIVE did. See the skill bot numbers above. If it pushes the Normal clear rate up, the knobs are `feverTuning.duration` and `cooldown`.
- **Stars can land over walls or props.** They hover and can still be popped by aim or bullets.
- **Magnet edge case.** A Magnet picked up during FEVER loses its vacuum at the release if the vacuum was off before FEVER.
- **Pitch.** Star pops and chest chords are in C pentatonic and don't follow the stage key change (music.ts exposes no key and only one hook was allowed). They are short bells, so the clash is mild.
- **Replay and visual baselines.** Replays and visual baselines that reach SS or combo 500 will differ, and the lead refreshes them. The balance-sweep baseline may shift for the same reason.
- **Owner decisions.** Cutting the manual cash-in button (review "What to cut") and the rest of review change #11 (rewind on Assist only, passive overload) remain owner decisions.
- **Not checked.** Not played by a person, and no real co-op session (coop scripts weren't allowed). The net round trip is unit-tested.

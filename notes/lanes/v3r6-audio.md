# v3r6-audio: combat that sounds like music, and hits that land

Round 6 audio lane (research idea #6 plus impact weight, NORTH-STAR pillar 7). Built from lane/snd-music. Presentation only: nothing here touches gameplay state, the seeded RNG or the network; the existing calls drive local playback.

The first measured iteration already included all six features. Later iterations compare mixes and cannot isolate each feature. The wrap-up uses the four combat scenes under high machine load. Co-op parity was not independently verified.

## What changed

1. **Live harmony API (src/audio/music.ts, one read-only method).** `music.harmony()` returns the key (MIDI root, transposition included), the scale, the bar's chord degree, the tempo and the seconds to the next sixteenth *as heard now* (it counts back the steps the scheduler queued ahead). It returns null with no song, a stinger or a stopped clock. It writes nothing to the music, and it reuses one result object, so a call allocates nothing. src/game/timeAudio.ts registers it with `setHarmonySource()` so that src/audio/harmony.ts never imports the music; tests and the title screen run on a C-major fallback.
2. **Gem harp (harmony.ts `GemHarp`, sfx `gem()`).** XP pickups climb the current scale (pentatonic-safe notes from C4, about an octave and a third, then rocking over the top three). Pickups under 45 ms apart merge, which makes the run climb further. Seven pickups inside 0.26 s, from a magnet vacuum or a dense trail, become one two-octave glissando (at most one every 0.5 s). A run of 4+ notes resolves on a tonic chime 0.26 s after the last pickup, checked once per frame in `sfx.listener()`. Voices are capped by the budget. Tonal layers thin out between 10 and 25 voices and drop to 35% while a telegraph sounds.
3. **Chord-locked sweeteners (harmony.ts `playSweet`, sfx `sweeten()`).** Crits ring a bell walking up the bar's chord (it resets after 0.6 s). The 12/25 streak chimes, multi-kills (6 kills in 0.3 s strum the chord, quantized to the next sixteenth when it is within 0.14 s, at most every 2.4 s), parries and perfect dashes each get a short tonal layer under the impact. Level-up, evolution, chest, combo, jingle and coin fanfares run up the live chord, and recorded fanfares are pitch-shifted onto it (`tuneRatio`). Every tonal partial is kept out of the 1.7–3 kHz band the telegraphs own (`glint`, `clearRatio`): the recorded crit and streak bell, which ring on C7 inside that band, are lifted onto a chord tone above it.
4. **Impact weight (src/audio/foley.ts).** The hero's gun gets a short air snap over its report (close only), and distant reports are mostly tail. Hard hits (`heavyHit`, weight = damage / 25, 1..3) get a dry smack, a deepening body, a tail and, from weight 2, a sub thump. The charge shot gets a release crack, a whomp below 40 Hz and an air tail. Blasts get a crack, a pressure wave and staggered debris; next to the listener they add a chest thump, and far away they arrive slightly late as a longer rumble. Deaths are sorted by body weight (families.ts `deathWeight`): light pop, medium crunch and thud, heavy fall with debris; elites and mini-bosses get `bigDeath`. **One accent at a time:** a hard hit or blast within 0.2 s / 0.16 s of a full one plays as a follow-up at 78% with no crack and no sub thump, unless it is clearly heavier, so dense fights keep a pulse instead of a rumble. A close accent opens a 60 ms pocket in the score (110 ms at 74% for weight 2+).
5. **Foley (foley.ts `step`, `casing`).** Footsteps per surface (grass, stone, metal, wood, sand, snow; from the biome's room and ground, with belts as metal) layer a synthesized heel and surface answer under the recorded step where one exists. Shell casings from the hero's own gun land about 0.2 s after the shot and bounce on the surface underfoot. They are a whisper (0.034), at most one every 0.4 s, and stay out when more than 16 voices play.
6. **Slow-motion dive (sfx `dive()`, `resurface()`, master.ts `diveTuning`, `RoomSend.swell`).** Bullet time (timeAudio.ts), hit-stops of 0.18 s or more and boss or mini-boss kills sweep the effects-and-music low-pass down to 520 Hz with a resonant peak (Q 5). The mix sags 4.5% in pitch through a growing delay (capped at 90 ms, then the pitch settles while the filter stays down), and the room's reverb swells. Everything restores over 0.5 s, and the boss finisher opens it early for the last blast. Telegraphs and menus stay outside the dive. Shorter hit-stops keep a light dip (900 Hz).
7. **Telegraph protection (mix.ts `threatHush`, `hushGain`).** For 0.45 s after a telegraph starts, new swarm detail (hits, deaths, small blasts and their weight layers) comes in at 70%, and sounds already ringing are left alone, so nothing pumps.
8. **Swarm pressure counts only real voices (mix.ts `lightVoice`, `VoiceBudget.dense`).** Casings, steps, the harp and the sweeteners hold voices but no longer count as swarm density in `impactGain`, so a quiet layer can never thin the hard hits it sits under.

## Measurement and iteration

Recorder: `node scripts/agents/listen.mjs <dir> --only ...` (snd-listen), plus the new **scripts/agents/listen-weight.mjs**, which reads the WAV and capture sidecar without a browser. For each hit, blast, charge and big death it measures how far the hit rises out of the 250 ms before it, broadband (8 ms window) and below 120 Hz (50 ms window). It also measures the telegraph-band share and lift, and counts every new cue. listen.mjs gained two probe scenes, `boss-kill` and `parry`, which run only when named with `--only`. Its capture events now also log each voice's final synth gain and the busy and dense voice counts it met; the extra fields don't affect the report.

Passes (clips in shots/v3r6-audio/<pass>/, report.md and weight.json where measured):

| Pass | Change | Finding |
|---|---|---|
| before | snd-music state | hard hits rise 6–8 dB (isolated), blasts 4–9 dB |
| pass1 | all six steps in | hits and blasts lost 1–3 dB, mostly below 120 Hz: the gun's per-shot low punch (7 shots a second) raised the low bed |
| pass2 | punch made close-only, boss-kill probe | peaks still 1–1.4 dB under the original with the bed unchanged |
| pass3 | punch removed, follow-ups 0.62 → 0.78, sharper accent smack, 60 ms score pocket, casings every 0.4 s | Meadow hit rise back within 0.3 dB, all four warning medians above lane baseline, Meadow low band down 2.67 dB |
| pass4 | gain/voice logging | the hit synth plays at full gain (median 1.06 in meadow), so voice pressure was not the cause; the hits that ride on blasts lost their low body to the blast's distance lag (up to 90 ms, outside the frame its flash lands in) |
| after | `blastLag` 0.09 → 0.025 s, `dense` voice count | see below |

### Measured before the warning revision

[Before](../../shots/v3r6-audio/before/report.md) → [after impact tuning](../../shots/v3r6-audio/after/report.md). The recorder rejected King at 894 updates, below the 1,056 minimum. Its row uses [pass 3](../../shots/v3r6-audio/pass3/report.md) as an intermediate comparison. All eight listed takes had zero clipped samples and zero music drops. Hit and blast pairs give broadband / below 120 Hz rise in dB.

| Scene | LUFS | dBTP | Hit rise | Blast rise | Threat median dB | snd-listen target | Below −6 dB |
|---|---|---|---|---|---|---|---|
| meadow-fight | −15.8 → −15.8 | −1.8 → −1.8 | 7.26/10.19 → 7.71/11.20 | 6.71/7.62 → 6.67/10.64 | −3.73 → −0.83 | +1.84 | 12.5% → 12.5% |
| magma-fight | −16.0 → −16.5 | −1.8 → −1.8 | 6.01/7.17 → 7.00/6.70 | 6.29/6.23 → 7.61/6.94 | +0.54 → −1.07 | +2.40 | 13.04% → 14.81% |
| boss-king (pass 3 only) | −15.8 → −15.9 | −1.9 → −1.8 | 7.21/6.25 → 5.79/3.97 | 5.00/3.25 → 5.98/5.63 | +3.63 → +4.47 | −0.53 | 0% → 0% |
| weapons-fx | −14.9 → −15.9 | −1.8 → −1.8 | 4.62/3.73 → 5.03/5.07 | 4.31/3.52 → 5.35/4.04 | −1.25 → −1.86 | −3.93 | 0% → 25% |

Weapons still had the least separation. Its sub-120 Hz power moved from 29.48% to 28.95%, with limiter activity down from 5.11% to 3.35%. Meadow reached 13% limiter activity, up from 6.66%. Magma lost 2.01 seconds of simulation and Weapons lost 2.53 seconds. Their largest analyser gaps were 1.11 and 1.48 seconds. The masking estimates depend on when each attack was sampled.

**Warning revision in src/audio/threats.ts and sfx.ts.** Meadow and Magma missed the snd-listen reference by 2.67 and 3.47 dB. In Magma the sniper median was −1.84 dB and mortar −1.07 dB. Weapons had three low charger readings out of twelve. Sniper pips now decay over 85 ms instead of 45 ms at the same 90 ms spacing. The mortar keeps its immediate whistle and the second tone crests 65 ms later. Charger and leap upper accents rose about 1.5 dB. No extra oscillators or global gain changes. New tests cover pip spacing, onset, duration and mortar separation.

**Provisional pillar 7 estimates** based on the measurements above and code review, before remeasuring warnings. No listening panel or independent score. The lower criterion sets the scene score.

| Scene | Impact weight | Sound design | Scene score |
|---|---|---|---|
| meadow-fight | 6.5 → 7.5 | 6 → 7 | 6 → 7 |
| magma-fight | 6 → 7 | 6 → 6.5 | 6 → 6.5 |
| boss-king (pass 3) | 6.5 → 6.5 | 6.5 → 7 | 6.5 → 6.5 |
| weapons-fx | 5.5 → 6.5 | 6 → 6 | 5.5 → 6 |

No image changes or screenshot scores. Round 4 M1, M2 and MINOR 1–9 concern visual work outside this lane. The audio work addresses the audibility side of the wind-up problem.

## Knobs

- `weightTuning` (src/audio/foley.ts): gun snap, charge crack and whomp, blast lag and thump, sub threshold and level, accent gaps and follow-up level, casing level, gap and busy limit, step levels.
- `harmonyTuning` (src/audio/harmony.ts): harp window, gap, range and level; glissando trigger, length and level; chime; threat duck; crowd thinning; sweetener level (0 turns every chord-locked layer off); crit reset; multi-kill strum; quantize.
- `diveTuning` (src/audio/master.ts): threshold, floor, sweep, restore, resonance, pitch drop, delay cap, boss and mini-boss hold, finisher, reverb swell, thump, light dip.
- `deathTuning` (src/audio/families.ts): weight-class sizes and layer level. `threatHush` (src/audio/mix.ts): level and hold.

## Files

Owned: src/audio/harmony.ts (new), foley.ts, families.ts, sfx.ts, mix.ts, master.ts, ambienceAudio.ts (passes the biome to the reverb for the step surface), voices.ts (crit lifted out of the threat band, sweetener, dense count), src/game/timeAudio.ts (registers the harmony source; bullet time dives), tests/v3r6-audio.test.ts (new), scripts/agents/listen-weight.mjs (new), scripts/agents/listen.mjs (two probe scenes, gain and voice fields in the capture).
Music: src/audio/music.ts gained only the read-only `harmony()` method and its reused result object.
Shared files (game.ts, settings.ts): no edits. The harp rides the existing `gem` sound call, and no new hook is needed in pickups.ts or ui.

## Checks

- The earlier handoff reported passing typecheck and 593 focused checks. Its full run was interrupted at one hour.
- The wrap-up passed git diff --check and node --check for listen.mjs and listen-weight.mjs. After the warning edits a detached job runs capture, weight analysis, typecheck, the focused test, TEST_JOBS=2 npm test and npm run smoke in order without a shell timeout. See [STATUS](../../shots/v3r6-audio/STATUS). Exit markers are final.done, weight.done, typecheck.done, focused.done, unit.done and smoke.done in shots/v3r6-audio. The aggregate marker is wrap.done.
- **Repeatable mix check**. Run node scripts/agents/listen.mjs shots/v3r6-audio/final --only boss-king,weapons-fx,magma-fight,meadow-fight and node scripts/agents/listen-weight.mjs shots/v3r6-audio/final. The recorder runs listen-report.mjs on success. Require four validated captures, −17 to −15 LUFS inclusive (the generic report allows ±2), ≤ −1 dBTP, zero clipped samples, zero music drops and a threat median at least as high as the reference column for each scene. Check individual cues too. Magma reference medians in dB are charger −2.02, sniper +4.25, mortar +4.16 and leap +2.91. Flag more than 0%, 6.06%, 0% and 16.67% of attacks below −6 dB in table order. Report timing gaps over 250 ms and missing cues.

## Unfinished or risky

Final measurements and test results are pending the detached run. Keep the earlier takes separate from [final](../../shots/v3r6-audio/final/). King pass 3 predates the blast-delay change. Check the revised beep and whistle for harshness, masked warnings, hit contrast and pitch recovery by ear. No 8/10 or final mastering pass is established. The lead owns performance and co-op checks. The recorder and weight script came from earlier attempts outside the listed audio source ownership. All changes remain uncommitted.

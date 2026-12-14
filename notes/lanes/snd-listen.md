# Round 4 · snd-listen

Pillar 7, sound with weight. This is the lane decision log. The independent round 3 review assigned M1–M5 and m1–m8 to the visual lanes. None is a sound defect. Its observation that some showcases don't contain real fights applies here. The tool checks the captured game state, including actual damage from **both** lightning and missiles.

## Reproduce and listen

From this worktree on the shared Mac, use Node 22, the existing Playwright Chromium install and Homebrew FFmpeg. Run one command at a time.

```sh
node scripts/agents/listen.mjs shots/snd-listen/new
node scripts/agents/listen.mjs shots/snd-listen/spot --only weapons-fx,boss-king --seconds 25
node scripts/agents/listen-report.mjs shots/snd-listen/new
```

The recorder generates both reports on success. The third command rebuilds them from the WAVs and capture JSON without launching Chromium. Use a fresh directory for a new run. The report scans all WAVs in that directory. Short probes below 15 seconds skip the full scene assertions. Use 20–30 seconds for review.

- [Original report](../../shots/snd-listen/before/report.md) and [revised report](../../shots/snd-listen/after/report.md). Both link to each 48 kHz stereo float WAV and 192 kbps MP3. Use the WAV for metering. There is no normalization after playback. For the clearest comparison start with [weapons before](../../shots/snd-listen/before/weapons-fx.mp3) and [after](../../shots/snd-listen/after/weapons-fx.mp3), then [King before](../../shots/snd-listen/before/boss-king.mp3) and [after](../../shots/snd-listen/after/boss-king.mp3).
- Each scene gets a fresh page and default faders, master 0.6, music 0.7 and SFX 1. One Vite server on loopback, one headless Chromium with Metal, no default mute switch. The recorder dispatches the game's unlock gesture and waits for the true-peak worklet and recordings. It taps the same post-limiter output as the speakers into a MediaStreamAudioDestinationNode. MediaRecorder uses lossless WebM PCM here. The script labels the Opus fallback in the capture file. No mic or loopback device. Pages close between scenes and the browser and server close in finally blocks.
- The test links use seed 42, LOW, god mode and no level-up interruptions. The real dev bot supplies input through the normal update callback. The audio clock paces the 60 Hz simulation and 30 Hz Game.render calls, without submitting unused draws. The title uses the game's title mode and fixed titleRemix seed. A title menu layered over a test run would play biome music. The title's attract mode suppresses combat sounds by design.
- Meadow and Magma use sustained crowds with snipers. Magma also has chargers. Weapons starts with 66 targets and replenishes 52 swarmers and three chargers. King includes his full entrance, then requests the existing phase fixture at 42% of the clip. Level-up opens via debug XP at 30% and the bot picks at 67%. Shop opens at 30% with real buy-button clicks. Stage clear uses the existing clear timer at 45%, then the bot continues through shopping. Seeds constrain the simulation. Playback variation, voice availability, fixture timing, wall timers and scheduling keep these from being sample-identical takes.

## What the meters measure

The source of record is the stereo WAV. FFmpeg ebur128 with true peak gives integrated BS.1770 LUFS, LRA and dBTP. Crest uses the largest absolute sample divided by stereo RMS. Clipping counts channel samples reaching full scale. A parallel observer compares the fader delayed by PeakGuard's own lookahead to the post-guard output. It counts stereo frames with more than 0.1 dB gain reduction, including release, ignoring near-silence below −100 dBFS. This is independent of clipping and glue compression. The meter publishes every 2,048 frames, so the boundary is approximate. Stereo crossover powers are integrated in one-second windows below 120 Hz, 120–500 Hz, 500 Hz–4 kHz and above 4 kHz. See report.json for absolute band levels and the raw capture JSON for timed events, tracks and frame telemetry.

A separate mono analyser samples the post-sidechain score, dry Buster, dry threat and remaining dry FX. The hero's w:shoot tap follows both synth and sample routes. For each onset, compare its strongest 500 Hz–4 kHz frame within 105 ms for Buster or 320 ms for warnings against the summed competing mid-band powers. The −6 dB threshold is a review heuristic. Simultaneous sounds on a bus, warning-associated recorded layers, pan, spatial hearing, speech, reverberation and downstream filters complicate the result. A family roar on the FX bus can reinforce a warning while the meter counts it as competition. Inspect the worst timestamps and listen. No claim of psychoacoustic transparency or physical speaker/headphone audition.

Voice figures use existing FX leases and scheduled music slots, including lookahead. Simultaneous peak uses paired observations, not the sum of separate maxima. The room, ambience, continuous hum and oscillator count are outside this budget. Musical build uses the estimated post-duck dry score RMS after the first second so extra explosions cannot impersonate a musical lift. The first second, gate, transitions and short sample duration all matter when comparing ranges.

## Measurements and mix changes

1. **Windup masking.** Every charger onset in the original weapons clip fell more than 6 dB below the competing midrange. The median was −12.55 dB, despite the separate threat bus. King's warning had a +41.8 dB median over the already ducked score but only −6.53 dB over the other buses. Further blanket music ducking would miss the problem. In sfx.ts the charger keeps its immediate 180–900 Hz growl. Its second oscillator now sweeps a softer-edged triangle from 760 to 2,350 Hz and peaks at 75 ms. King's simultaneous family roar already supplies the low layer. His sawtooth rises 285–720 Hz with a 44 ms attack. Neither adds a voice or a node.
2. **Dense transient overlap.** Weapons had 43.65% of its energy below 120 Hz and the limiter was active on 22.86% of frames versus 7.26% in Meadow. Of 31 separated near-ceiling bursts, 29 impact onsets occurred within the surrounding −90 to +40 ms windows, often with a material hit and a death. This is correlation. I tested the effect of changing those layers directly. The existing voice budget drives impactGain in mix.ts, from unity at ten active leases to a 0.42 floor on the low thump and 0.72 on material detail, small explosions and ordinary deaths at 25. Tune soundTuning.overlapStart, overlapFull, thumpFloor and detailFloor. Sfx applies the trim at cue creation, voices.ts covers the additional recorded material path. The crit accent, large bomb, player attacks, warnings, boss death and speech keep their gain. No new frame work, changes to cooldowns, or global fader ride.
3. **Boss escalation.** The original King's music bed averaged 0.26 dB below the title, and only gained 0.55 dB between sections with music phase 1 and 2. The live arrangement now gives the existing drum accents and call and response a larger step than the bass on phase boundaries. The pad stays level. See bossMixTuning in music/arranger.ts and the existing bar scheduler in music.ts. This also applies to other live boss scores. No additional notes, pitch changes, clock, key, jukebox or cue edits. The render system supplies phase 2 only below 50% for King. That legacy threshold differs from the actual 66% and 33% changes. The script reports both timelines. Aligning them for host and clients requires a change beyond this lane.

### Three passes on the weakest mix

| Weapons take | Median charger dB | Below −6 dB | Limiter active | Kills |
|---|---:|---:|---:|---:|
| Original | −12.55 | 12/12 | 22.86% | 665 |
| [Windups](../../shots/snd-listen/01-windups/report.md) | −4.08 | 1/12 | 21.20% | 609 |
| [Impact overlap](../../shots/snd-listen/02-impact/report.md) | −0.96 | 1/11 | 6.64% | 647 |
| [Recorded hit path included](../../shots/snd-listen/after/report.md) | −3.93 | 2/12 | 7.74% | 647 |

The last two passes both landed 2,573 lightning damage and 1,668 missile damage. The second measured better on charger margin. The third retains more primary margin (+1.03 vs +0.64 dB) and applies the same pressure rule across the recorded and synthesized material layers. The spread matters more than sub-decibel differences. In the third take check 7.36 s and 8.94 s by ear. A gap in analyser sampling coincided with the first warning.

### Final readings and conservative pillar 7 scores

The scores below estimate technical mix quality from measured output, dynamic contrast, masking risk and confidence in the take. They are provisional. They cannot establish an 8/10 listening score. The NORTH-STAR screenshot rubric contains no acoustic score. I give no extra visual credit for a mix change.

| Scene | LUFS before → after | Limited frames before → after | Sound estimate | Remaining limit |
|---|---:|---:|---:|---|
| title | −20.7 → −21.0 | 0 → 0% | 6 → 6 | Same musical arrangement. The restrained top end needs a speaker check. |
| meadow-fight | −15.6 → −15.9 | 7.26 → 7.41% | 6 → 6 | Sniper and Buster medians clear. Range is still narrow at 1.2 LU. |
| magma-fight | −15.3 → −15.6 | 7.10 → 3.04% | 5 → 6 | Two low sniper readings, 2.44 s and 13.99 s. |
| boss-king | −16.0 → −16.0 | 4.12 → 1.48% | 5 → 7 | Phase contrast improves, score still reacts late. |
| weapons-fx | −14.5 → −15.0 | 22.86 → 7.74% | 4 → 6 | Two low warning frames and a dense, steady bed. |
| level-up | −18.6 → −18.4 | 4.04 → 3.17% | 5 → 5 | The fight-to-menu contrast is clear. Scheduling gaps reduce confidence. |
| shop | −18.9 → −18.7 | 3.47 → 2.08% | 6 → 6 | The purchase chimes still need a listening check. |
| stage-clear | −17.6 → −17.2 | 2.93 → 2.44% | 6 → 6 | Victory and the next biome both play. Different shop durations in these takes. |

All 16 WAVs measured zero clipped samples. True peaks were −1.8 dBTP except the quieter title (−9.3 → −9.1). King phase lift went from +0.55 to +2.49 dB, and title-to-King score change from −0.26 to +1.73 dB. Boss warning median rose from −6.53 to −0.53 dB. In weapons, sub-120 Hz power share fell from 43.65% to 29.37% and the crest factor grew from 14.98 to 15.91 dB. Peak limiter reduction also deepened from 2.41 to 3.66 dB on the loudest instant. That clip has fewer limited frames overall, though a single peak can still lean hard on the guard.

Magma was rechecked twice. The [first take](../../shots/snd-listen/03-overlap/report.md) slipped 3.29 seconds under load and its single leap was 17 dB down. The [next take](../../shots/snd-listen/recheck/report.md) sampled another weak leap at −9.02 dB. I kept the immediate spring and changed its second oscillator to a 620–1,620 Hz triangle peaking at 56 ms in threats.ts. In the final take all three leap attacks cleared the threshold, median +2.91 dB. Magma was the only fixture to report leap cues. Its remaining two low warnings were snipers, with a positive margin against music.

## Evidence limits and scope

- The Mac was heavily loaded. The report flags audio-clock gaps between observations longer than 250 ms. An observation gap is not necessarily silent PCM. In the final gameplay clips the largest gaps are 0.33–0.52 s. Level-up and the stage transition had longer gaps. The original level-up had a 4.28 s sampling gap. The initial harness caught up from stalls. Later captures cap catch-up at 250 ms like the normal loop and skip HUD rasterization. The first level-up and clear attempts stalled and were retried. The final clear and Magma retries used a 44.1 kHz device clock, converted to 48 kHz by FFmpeg. Most other captures used 48 kHz throughout. The timing of the FFT read was refined to follow the render callback in the final retries.
- Original captures that also tapped w:buster include arena turrets. The report excludes overlapping turret windows from those primary measurements. Later captures tap w:shoot alone. The original title metadata records the idle game seed 0. The score itself uses the same fixed title seed 1 on both runs. Startup sample readiness was hardened from core plus a delay to checking for the last prioritized missile recording. Other optional files may still load during play. For critical comparisons, repeat on an idle machine.
- I inspected [before](../../shots/snd-listen/before/weapons-fx-720.png) and [after](../../shots/snd-listen/after/weapons-fx-720.png) at 1280×720 using only the authorized showcase script. Both had 146 firing ticks, 56 kills and 20 enemies remaining. The files are byte-identical. My visual scores for the pair in NORTH-STAR order are 6, 5.5, 6, 6, 6, 5, 5, 5, minimum **5 → 5**. The arc is visible but pastel bursts obscure targets and the corner prompts compete with combat. No other screenshot content is affected.
- Files touched are scripts/agents/listen.mjs, scripts/agents/listen-report.mjs, src/audio/master.ts (dev-only observer), src/audio/mix.ts, src/audio/sfx.ts, src/audio/threats.ts, src/audio/voices.ts, src/audio/music.ts, src/audio/music/arranger.ts, tests/sndListen.test.ts and this note. Ignored artifacts are under shots/snd-listen. No shared edits. No new dependencies, gameplay state, RNG, hearing, packet, text, asset, GPU or render changes. Audio uses existing local buses and synchronized events. Local audio clocks, budgets and listener distances can differ. No new production per-frame work, nodes or oscillator budget. The lead owns benchmarks and co-op gates.

## Verification

- `npm run typecheck` passed. [Log](../../shots/snd-listen/typecheck.log)
- `npm test -- sndListen` passed during development. The final leap regression also passed in the full suite.
- `TEST_JOBS=2 npm test` ran once and passed all 184 files. [Log](../../shots/snd-listen/unit.log)
- `npm run smoke` ran once and passed with no runtime errors. [Log](../../shots/snd-listen/smoke.log)
- `git diff --check` and syntax checks for both scripts passed. Each of the 16 before/after WAV headers confirmed two channels, 48 kHz and 32 bits. All 16 MP3s were checked frame by frame for MPEG-1 Layer III, 192 kbps, 48 kHz, stereo, file boundaries and matching duration within 80 ms. Early FFmpeg runs warned about nonmonotonic input timestamps. The recorder now derives output times from sample count. All 16 sidecars reported zero dropped music voices.
- Both approved showcase runs reported zero errors. No servers or browsers left running. The generated clips and reports remain in the worktree under ignored shots/. Copy those directories before removing the worktree. Everything remains uncommitted.

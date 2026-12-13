# InfiniShoot v3 audio

**[Play the 64-second comparison](../../shots/v3-audio/comparison.wav)**. Each pair plays the original first, then v3 eight seconds later. Meadow starts at 0:00, Frost at 0:16, Omega at 0:32 and combat at 0:48. Every cut measures −21.0 LUFS after a constant gain adjustment and short edge fades. [Timing, gains and peaks](../../shots/v3-audio/comparison.json) are available for each edit. Only this listening reel has matched levels.

Start with [combat](../../shots/v3-audio/combat.wav), [Meadow](../../shots/v3-audio/meadow.wav), [Frost](../../shots/v3-audio/frost.wav) and [Omega](../../shots/v3-audio/omega.wav). The montage opens with UI and robot sounds. Listen for the change of surface from shield through stone at 4–6 s, the stereo explosions around 9 s, a boss slam at 10.55 s and a bomb at 12.2 s. The full set and measurements are under `shots/v3-audio/` (local, ignored).

## Decisions and tuning

- Keep the hook singable over the action. I wrote four-bar melodies and chord cycles for all nine main islands plus King Bopper, Rex, Queen, Cake and Kraken. Meadow skips up into a long syncopated note, Dunes leans into a half-step, Frost suspends the raised fourth, Magma plays 3+3+2, Neon comes in off the beat, Factory trades octaves, Sky climbs in long phrases, Candy bounces in short pairs, and Ruins leaves long rests for reflections. See `music/themes.ts` for notes in scale degrees and the bass patterns. The existing title cell, its remix, the victory quote, Omega's inversion and the other authored boss and seasonal tunes keep their identity with new instrumentation.
- The audio clock still owns the grid. A four-bar opening leads into a 48-bar cycle with verse responses, choruses, a spare bridge, a whole-tone lift and turnaround. The opening plays once. Intensity shapes instrumentation and the chorus entry. Boss phases add key changes, harmony, denser arpeggios and octave pulses on bar boundaries. The game still controls the conductor, duel, tension, style, weapon stems and band. Timing drifts by at most 6 ms from a hash of seed and step before instrument-specific offsets. The kick and gameplay beat stay on the grid.
- `music/synth.ts` sets harmonic tables, pitch attacks, delayed vibrato, swept filters, detuning, FM ratios and damping. A kick with a falling pitch, two snare resonances and wires, tom, hats and crash are synthesized to six short buffers once per synth. The pad uses close inversions, a separate seventh and an 18.7 ms stereo double. The lead gets dark delays at three and five sixteenths. There is no backing track. `VOLUME` and `PAN` in `music.ts` set layer balances, and `musicTuning` sets lookahead, fades and kick ducking.
- `sfx.ts` routes effects, ambience, speech, music, UI and priority warnings. Music loses 1.4 dB at 2.25 kHz and the voice bus gains presence around 2.4 kHz. UI and warnings avoid speech ducking and the hit-stop filter. An independent event envelope takes music to 45% for a slam, 68% for a parry or hurt, and 84% for a nearby explosion, with 14 ms attack and 92 ms release time constant. A small event cannot overwrite a stronger hold. Speech has its own envelope. The optional dramatic silences retain the existing 18 ms ramps.
- `master.ts` exposes `mixTuning`. The master rolls off below 26 Hz, cuts 1.3 dB at 320 Hz and shelves up 1 dB at 8.4 kHz. Drive 2.1, music trim 1.35, glue threshold −16 dB, 2.1 to 1, 22 ms attack and 160 ms release. The user fader follows the compressor. The stereo-linked AudioWorklet detects true peaks with a 4×, 32-tap windowed sinc interpolator, 2 ms lookahead plus 32 samples of detector margin, −1.8 dBTP ceiling and 85 ms release. A rolling maximum lets a loud transient clear even under sustained overload. The original oversampled soft limiter covers module loading and unsupported hosts. That fallback has no true-peak guarantee.
- `space.ts` holds 11 space and texture presets. Stereo impulses combine five early reflections with a damped diffuse field. Short dry sand (190 ms) contrasts with the ice shelf (1.62 s) and ruins (1.92 s). Two convolution returns crossfade as arenas change. The send rolls off below 185 Hz with music sent at 42% of the effect send. Procedural stereo beds at 12 kHz layer insects, wind, ice, vents, machinery and other sparse local sounds under the recordings. The 7.768 s loops and impulses are cached on first use.
- `foley.ts` groups attacks, body and delayed detail on one synth voice and spatial route per event. Existing recordings and evolution accents layer on top. Explosions add a sub sweep and staggered fragments. Metal, stone, flesh, slime and shield have distinct synthesized impacts even when the recording is unavailable. Six enemy families have calls and death gestures. UI motion gets a quiet felt click, while confirmations and purchases ring in glass. The original distance rolloff, stereo/HRTF routes, priority, swarm thinning and team mix remain in force.

## Integration

Two small shared edits. In `src/game/game.ts` the existing corpse callback also passes the mirrored enemy definition, position and scale to `sfx.corpse`. In `src/game/systems/render.ts` the arena music ID is copied to the soundscape before `updateSound`. This separates Factory, Candy and Ruins from the islands sharing their recordings even during boss music. Both changes include one import each. No new net messages, simulation writes, spawns, collision edits, gameplay hearing values, seeded gameplay draws, settings or player-visible text. The listener and voice availability are local. A death without a corpse event retains its original sound and gets no extra family accent.

Other files touched under `src/audio/` are `ambienceAudio.ts`, `families.ts`, `foley.ts`, `loudness.ts`, `master.ts`, `music.ts`, `music/arranger.ts`, `music/composition.ts`, `music/drums.ts`, `music/synth.ts`, `music/themes.ts`, `peak.worklet.js`, `sfx.ts`, `space.ts`, `uiKit.ts` and `voices.ts`. Tools and tests are `scripts/audio/loudness.mjs`, `scripts/audio/showcase.mjs` and `tests/v3audio.test.ts`, plus this note. No new dependencies or sample assets.

## Evidence

Run `node scripts/audio/showcase.mjs` from the root with Chromium and FFmpeg installed. Optional track IDs select individual WAVs. The full run also writes `shots/v3-audio/levels.json`. Chromium OfflineAudioContext renders the real buses and limiter, stereo 48 kHz float, seed 42, master 0.6, music 0.7, intensity requested at 0.87. The scheduler advances at 50 ms intervals. Excerpts enter at the verse, allow eight bars and a release, or twelve bars with phase requests every four bars for bosses. Victory is the complete two-bar cue. Combat adds the ambient bed, recordings and scripted spatial effects. These are raw outputs with no normalization after rendering. FFmpeg's EBU R128 meter reports integrated LUFS and true peak in dBTP.

| WAV | Seconds | LUFS | dBTP | Peak music voices |
|---|---:|---:|---:|---:|
| [meadow.wav](../../shots/v3-audio/meadow.wav) | 16.9 | -19.7 | -8.2 | 21 |
| [dunes.wav](../../shots/v3-audio/dunes.wav) | 19.0 | -19.5 | -7.9 | 21 |
| [frost.wav](../../shots/v3-audio/frost.wav) | 17.9 | -20.1 | -6.9 | 19 |
| [magma.wav](../../shots/v3-audio/magma.wav) | 15.6 | -19.8 | -5.2 | 22 |
| [neon.wav](../../shots/v3-audio/neon.wav) | 17.3 | -19.9 | -7.6 | 21 |
| [factory.wav](../../shots/v3-audio/factory.wav) | 16.0 | -19.6 | -6.7 | 23 |
| [sky.wav](../../shots/v3-audio/sky.wav) | 16.4 | -19.8 | -8.0 | 22 |
| [candy.wav](../../shots/v3-audio/candy.wav) | 16.4 | -19.5 | -8.2 | 20 |
| [ruins.wav](../../shots/v3-audio/ruins.wav) | 19.6 | -19.8 | -8.5 | 21 |
| [halloween.wav](../../shots/v3-audio/halloween.wav) | 18.4 | -19.8 | -9.0 | 19 |
| [boss.wav](../../shots/v3-audio/boss.wav) | 20.8 | -19.8 | -6.7 | 26 |
| [omega.wav](../../shots/v3-audio/omega.wav) | 19.0 | -19.6 | -6.5 | 29 |
| [title.wav](../../shots/v3-audio/title.wav) | 20.3 | -19.8 | -9.4 | 19 |
| [titleRemix.wav](../../shots/v3-audio/titleRemix.wav) | 19.0 | -19.9 | -8.6 | 21 |
| [victory.wav](../../shots/v3-audio/victory.wav) | 5.5 | -20.3 | -7.8 | 14 |
| [combat.wav](../../shots/v3-audio/combat.wav) | 16.9 | -18.4 | -5.6 | 21 |

The nine main island excerpts span 0.6 LU. Repeating the render reproduced all levels to meter precision. A stalled large stdin pipe on macOS led me to use temporary float PCM files for the FFmpeg handoff. The tool removes them on exit.

Two extra scenarios are reproducible with `node scripts/audio/showcase.mjs adaptive overload`. The [bar log](../../shots/v3-audio/extended.json) lists clock time, track, bar, section, phase and energy.

- [Adaptive run](../../shots/v3-audio/adaptive.wav) plays continuously for 130 s with changing intensity, band, style and weapon stems. The quiet opening measures −22.6 LUFS. The bridge at 1:07.54 leads to the full band at 1:15.04 (−19.1 LUFS), then the turnaround at 1:30.04. The verse returns at 1:37.54. King Bopper enters at 1:45.04, changes phases at 1:51.36 and 1:57.67 and hands off to victory at 2:03.99. FFmpeg detected no internal silences longer than 50 ms at −65 dB. Overall −19.7 LUFS, −5.7 dBTP, peak 54 music voices.
- **Lower playback volume before opening [overload.wav](../../shots/v3-audio/overload.wav).** This deliberately extreme 19 s limiter test runs the main faders at unity, all band instruments, four evolved stems, Omega, the combat montage and repeated simultaneous effects at centre. It reached 32 FX and 59 music voices. Measured −10.3 LUFS and −1.8 dBTP. No music voices dropped on either render.

I rendered [the original audio](../../shots/v3-audio/before-audio/levels.json) separately by serving the audio modules at `5faa3cc` from memory. I used the original unlock method and skipped the new death accents. The faders, seed, schedule and clips were the same. The old island music measured −35.7 to −35.1 LUFS and combat −31.5 LUFS. **The upgrade raises playback level substantially at existing settings.** The master fader still applies the saved preference. On the new exports, channel correlation is 0.930 to 0.966. Averaging left and right into mono loses at most 0.16 dB of RMS level against the mean stereo power. The mix is centre-heavy by design. [Stereo measurements](../../shots/v3-audio/stereo.json) include the balance and crest factor of every file.

Run `node scripts/audio/loudness.mjs --synth --report shots/v3-audio/audit-final.json` to measure raw inputs. Add `--write` to regenerate the three correction tables. I raised the pre-bus score target from −28 to −24 LUFS and measured the verse onward without intro bleed. I checked all 303 recordings, 410 synth variants and 30 arrangements. Every table value matched the independent rerun, including the grouped voice trims. This audit measures signals before the user faders and master processing. Its targets differ from the final output levels above.

**Stress checks.** The live 48 kHz Chromium test at 1080p HIGH ran Omega, swarm 150, all band instruments, drones, missiles, lightning and fire. Over 180 frames with repeated slams and nine room changes it reached 32 of 32 FX slots and 39 of 96 music slots with zero music drops and no browser errors. Cold room setup averaged 4.94 ms, maximum 9.2 ms on this run. The headphone path still caps HRTF at 12. The full arrangement stress test peaked at 76 music voices. Eight players with the full band, Omega duel and SS rank reached 90 of 96. Neither test dropped a music voice. The offline montage used only seven FX slots at peak.

An interrupted exponential duck release in Chromium could produce one zero sample. Anchoring the new ramp to the current value restored the live floor to 0.45. The separate linear adaptive silence keeps its original hold. Unit tests exercise inter-sample overloads and stereo linking at 44.1, 48 and 96 kHz plus release under sustained overload. The worklet also loaded from Vite's production build. I could inspect PCM, meters and browser behavior here, but could not audition through speakers or headphones. I have no verified listening score. Check bass translation, repeated high-rate hits, dialogue masking and stereo-to-mono balance on physical hardware. Packaged Electron and mobile CPU costs remain unmeasured.

## Verification and performance

- `npm run typecheck` passed. `npx vite build` [passed](../../shots/v3-audio/build.log) with the large chunk warning for rankedSeasons.
- `TEST_JOBS=4 npm test` [passed all 170 files](../../shots/v3-audio/tests.log). worldGame and sound2Game passed on the runner's isolated retry. `npm run smoke` [passed](../../shots/v3-audio/smoke.log) with no runtime errors. The separate audio and music suite passed too.
- `npm run bench:real -- --check` used the full production Chromium matrix on M5 Pro with Metal. Both builds were tested again with no other work from this lane running, reusing the corresponding production output. Reports include all 62 scenes and the load checks. Times below are milliseconds. The two rightmost columns show p95 simulation cost for the LOW four-player scene under 4× CPU throttling, with a 12 ms ceiling.

| Run | Failed scenes | 1080p HIGH heavy fps | Frame p95 | GPU p95 | CPU p95 | 720p team | 1080p team |
|---|---:|---:|---:|---:|---:|---:|---:|
| [Original](../../shots/v3-audio/bench-before.md) | 9 | 60.0 | 16.70 | 4.00 | 5.00 | 22.0 | 24.5 |
| [Original retry](../../shots/v3-audio/bench-before-alone.md) | 26 | 49.7 | 16.80 | 9.74 | 6.40 | 20.4 | 19.5 |
| [Audio](../../shots/v3-audio/bench-after.md) | 4 | 60.0 | 16.80 | 5.71 | 4.70 | 14.7 | 12.3 |
| [Audio retry](../../shots/v3-audio/bench-after-retry.md) | 4 | 50.4 | 33.40 | 3.44 | 6.10 | 12.8 | 14.0 |
| [Final fresh build](../../shots/v3-audio/bench-after-quiet.md) | 5 | 60.0 | 16.70 | 2.26 | 3.90 | 12.6 | 12.8 |

**Performance gate still fails.** On the first audio run all 1080p HIGH cases held 60 fps. The two 1× misses were 720p LOW team and shadows boss. On retry those passed and 1080p MEDIUM night and HIGH heavy missed. Both throttled team cases missed on all five runs. Other builds and benchmarks were active on this shared computer. GPU stalls varied considerably, reaching 195.33 ms p95 on the original 1080p HIGH double retry. This variation makes attribution uncertain. The benchmark links do not unlock audio, so use the live check above for evidence about the sound graph. I left simulation, renderer and performance thresholds unchanged.

I waited nine minutes for a quieter window before the final fresh build. Three other benchmarks were still active when it began. All 1080p HIGH scenes held 60 fps, including both lighting backends. At 720p, MEDIUM team and shadows team hit GPU p95 of 51.82 and 64.87 ms. The other misses were 4× LOW double at 720p (simulation p95 13.7 ms) and the two 4× LOW team rows above. A run on an idle reference machine remains outstanding.

## Screenshot review

The comparisons use the NORTH-STAR links with audio enabled, seed 42 and god mode in fight scenes, six seconds of wall time, Chromium on Metal. I captured the original production build before editing. The initial title shots showed the first-launch consent prompt. I retook the title from the preserved original build and the new build after declining telemetry in each temporary profile. The title demo is live. Gameplay captures can differ by a few frames, including banners, camera shake, scores, hit flashes or letterboxing. The audio lane changes no drawing or layout. I reviewed all 32 full-size pairs and see no visual improvement to credit here. The 8/10 visual target remains open for the visual lanes.

Each row gives the weakest score across both sizes and presets, with component scores in NORTH-STAR order (depth, light, material, colour, character, effects, HUD, sales appeal). Files are under `shots/v3-audio/compare-<scene>-<width>-<quality>.png`, original on left. Links follow 1080p HIGH, 1080p LOW, 720p HIGH, 720p LOW.

| Scene | Before → after | Components | Limiting observation | Pairs |
|---|---|---|---|---|
| meadow-crowd | 2 → 2 | 2 2 2 4 2 3 4 2 | Grass squares dominate and enemies merge around the hero. | [1920H](../../shots/v3-audio/compare-meadow-crowd-1920-high.png) · [1920L](../../shots/v3-audio/compare-meadow-crowd-1920-low.png) · [1280H](../../shots/v3-audio/compare-meadow-crowd-1280-high.png) · [1280L](../../shots/v3-audio/compare-meadow-crowd-1280-low.png) |
| boss-king | 2 → 2 | 2 3 2 4 3 4 2 3 | Tip covers the boss. Close-call bars can hide controls. | [1920H](../../shots/v3-audio/compare-boss-king-1920-high.png) · [1920L](../../shots/v3-audio/compare-boss-king-1920-low.png) · [1280H](../../shots/v3-audio/compare-boss-king-1280-high.png) · [1280L](../../shots/v3-audio/compare-boss-king-1280-low.png) |
| night-neon | 1 → 1 | 2 2 2 4 1 3 3 2 | Exclamation marks replace silhouettes against dark blue tiles. | [1920H](../../shots/v3-audio/compare-night-neon-1920-high.png) · [1920L](../../shots/v3-audio/compare-night-neon-1920-low.png) · [1280H](../../shots/v3-audio/compare-night-neon-1280-high.png) · [1280L](../../shots/v3-audio/compare-night-neon-1280-low.png) |
| magma | 2 → 2 | 2 2 2 3 2 2 3 2 | Red warnings stack over a nearly invisible hero. Lava has little glow. | [1920H](../../shots/v3-audio/compare-magma-1920-high.png) · [1920L](../../shots/v3-audio/compare-magma-1920-low.png) · [1280H](../../shots/v3-audio/compare-magma-1280-high.png) · [1280L](../../shots/v3-audio/compare-magma-1280-low.png) |
| peaks-snow | 2 → 2 | 2 3 2 4 2 3 3 3 | The light pool helps, but the crowd washes out inside it. | [1920H](../../shots/v3-audio/compare-peaks-snow-1920-high.png) · [1920L](../../shots/v3-audio/compare-peaks-snow-1920-low.png) · [1280H](../../shots/v3-audio/compare-peaks-snow-1280-high.png) · [1280L](../../shots/v3-audio/compare-peaks-snow-1280-low.png) |
| sky-fortress | 2 → 2 | 2 2 3 4 2 3 3 2 | Broad plank and brick fields give no sense of altitude. | [1920H](../../shots/v3-audio/compare-sky-fortress-1920-high.png) · [1920L](../../shots/v3-audio/compare-sky-fortress-1920-low.png) · [1280H](../../shots/v3-audio/compare-sky-fortress-1280-high.png) · [1280L](../../shots/v3-audio/compare-sky-fortress-1280-low.png) |
| weapons-fx | 2 → 2 | 2 2 2 4 4 3 3 3 | Lightning reads in HIGH. Many impacts are at the edges or gone by capture. | [1920H](../../shots/v3-audio/compare-weapons-fx-1920-high.png) · [1920L](../../shots/v3-audio/compare-weapons-fx-1920-low.png) · [1280H](../../shots/v3-audio/compare-weapons-fx-1280-high.png) · [1280L](../../shots/v3-audio/compare-weapons-fx-1280-low.png) |
| title | 3 → 3 | 4 3 3 4 3 4 5 3 | Clear primary button, tiny credits and heavy dithering over the demo. | [1920H](../../shots/v3-audio/compare-title-1920-high.png) · [1920L](../../shots/v3-audio/compare-title-1920-low.png) · [1280H](../../shots/v3-audio/compare-title-1280-high.png) · [1280L](../../shots/v3-audio/compare-title-1280-low.png) |

## Recording requests for the lead

Highest value first. Generate a single isolated close-miked mono take for each, dry with a clean attack and natural decay. Leave the sub bass, pitch melody and room to the engine. Avoid narration, music, ambience and long baked-in echoes. These are proposed layers for a later session. No generation service was used.

| Cue | Seconds | Prompt |
|---|---:|---|
| Buster | 0.24 | A thumb-sized ceramic piston releases a compressed puff, followed by a tiny hollow latch tick. Crisp, friendly, makes a good fast repeated sound. |
| Scatter | 0.42 | A handful of hard wooden beads hits a stretched drum skin almost together. A loose metal buckle snaps shut just after. |
| Heavy explosion | 1.35 | Large hollow stage prop bursts apart with a low papery whump, then separate chunks of clay and grit skip along a stone floor. |
| Metal impact | 0.28 | A heavy coin strikes a curved enamel shell, a brief denting clunk and two related bright partials damped by felt. |
| Slime impact | 0.29 | A rubber bladder of thick custard pinches inward with suction, then pops a single small air bubble. Playful, compact. |
| Stone impact | 0.32 | A chalk tile cracks sharply. A little dusty gravel scatters and settles very close to the microphone. |
| Shield block | 0.39 | A thick crystal bowl tapped with a rubber ball, clean rising shimmer, immediately hand-muted on the rim. |
| Boss slam | 0.81 | A heavy padded carnival mascot lands on a sprung wooden platform. Two boards flex and a loose brass crown rattles once. |
| Lightning | 0.34 | Three tiny electrical arcs travel across a porcelain insulator. A sharp snap dissolves into a dry sputtering fizz. |
| Missile launch | 0.52 | A toy air valve opens with a rubber pop, then a short rushing jet changes pitch and thins out fast. |
| Robot defeat | 0.54 | Small clockwork motor spins down unevenly. Its cover falls off and wobbles once on a hard desk. |
| Frog defeat | 0.45 | One surprised throaty cartoon frog gulp sliding downward into a soft cheek puff, no words. |
| Ghost defeat | 0.83 | Breath across the neck of a large bottle, wavering and thinning into a gentle airy sigh. Intimate, slightly eerie. |
| Ice burst | 0.63 | A thin sheet of ice bends, flashes into fine cracks and falls as a few bright tinkling fragments. |
| Menu confirm | 0.18 | A single damped mechanical key press with a tiny glass bead hitting the case on rebound. Precise, soft, luxurious. |

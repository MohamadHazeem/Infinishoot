# Round 6 soundtrack and world audio

## Handoff on 15 December

**Verification pending.** Worktree base c593a6e. All changes are uncommitted. The shared Mac reached a one-minute load average above 100. The first title recording stalled beyond three minutes and I closed its browser. The remaining checks are queued in a detached process under the owner's long-job rule. See [STATUS](../../shots/snd-music-world/STATUS) and the individual logs under `shots/snd-music-world/`. The final `done` contains the queue exit code. Zero means the scripted checks completed successfully. A nonzero exit needs inspection, including clock gap warnings. The listening review is still required in either case.

## Decisions

- **#4** The solo carrier gets a quiet second player on the right, nine milliseconds late with a five-cent pitch spread. It shares the note's envelope, filter and retirement. The brass, reed and flute use short filtered breath from the existing noise buffer. Extended harmonic tables, earlier pluck detail and a higher filter floor keep the initial attack separate from the sustain. The pad recedes. Title Remix opens to 2400 Hz and the shop to 2200 Hz. The level-up low-pass moves from 900 to 2400 Hz at a 0.58 menu multiplier. The separate tension and talkover paths remain.
- The kit still costs one scheduled source per hit. A 3.86 kHz beater precedes a shorter 55 Hz kick, the snare pairs a 201 Hz membrane with the wire attack, and the metal layer uses 6.87 and 9.16 kHz carriers with filtered noise. Look in `musicTuning`, `drumSamples` and the song styles. No edits to bus gain, generated loudness tables, guard, voice priority, or playback limits.
- **#8** Pocket Change uses a swung B–D–G pickup in G major. The tine plays I–vi–ii–V. A plucked reply over IV–iii–ii–V starts about 9.23 seconds into the music. One kick per bar leaves space for purchases. The bass walks above the sub register with an octave skip. The shop has its own eight-bar form independent of pressure, build, style and band, and lifts a whole tone late in the long loop.
- Shared `ambienceAudio.ts` only changes levels. Field, air and rain have separate targets. The normalized field recording rises from 0.57 to 1.28 times the existing user setting in open combat, about +7 dB. It steps down at 48 and 80 enemies to avoid chasing individual kills. At the default 0.45 this predicts about −34.8 LUFS at the field source before SFX routing, versus −41.8 previously. Quiet menus stay near the previous level. The room generator replaces swept sine chirps with short bursts of noise through a damped resonator and reduces high frequency damping in meadow, sky and candy. Existing sample files, cache sizes, fades and wet levels stay intact.
- **#9** Quantize 35–42 second breaks to the nearest bar. The band, weapon stems, style, bass and kit sit out under a solo and light pad. Two toms and four rising snare notes lead into a crash and a high-energy return bar. The final 30 seconds stay continuous. The first tempo sweep caught a half-bar rounding error at 132/140 BPM. A small tolerance now breaks ties consistently. The six-tempo test checks every break.
- The full band and weapon parts thin at high enemy counts, pull back for the boss call, and come forward with a doubled reed answer on the hero's turn. The two phase steps strengthen rhythm and harmony. Keep the highest phase reported within the frame because the HP estimate can lag, reset the latch on a new requested encounter or seed, and distinguish conductor substitution from a new fight. No change to beat timing, gameplay, seeded game draws or network state. The existing crowd-only guest clock still cannot infer a late joiner's exact stage position.
- No graphics or UI changes, screenshot scores or new image paths. The evidence here is audio. No new runtime dependencies, downloads, GPU resources or stage-owned caches. The additional solo nodes and breath leases need the full stress check. The lead retains the performance gate.

## Evidence and absolute clip scores

Baseline scores are from the independent listening review. I reused the corresponding raw captures from `snd-music/shots/snd-music/resume` and regenerated [the reference report](../../shots/snd-music-world/reference/report.md). The reviewed score is the lowest listening criterion. I could measure audio but have no direct headphone audition in this session. No inferred score from spectra alone.

| Scene | Before | After | Check on the final recording |
| --- | ---: | --- | --- |
| title | 5.0 | pending | Check first note, kit entrance, flute, stereo image and mono compatibility. |
| meadow-fight | 4.0 | pending | Check wind and the opening melody under repeated firing. |
| magma-fight | 4.0 | pending | Listen for separate lava bubbles and the octave figure in lulls. |
| boss-king | 4.5 | pending | Check all three phase levels and the answer after the voice duck. |
| weapons-fx | 2.5 | pending | Listen through the entire 35–42 s drop and the 42–49 s return. |
| level-up | 4.5 | pending | Check 9–14 s for upper detail and absence of electronic crickets. |
| shop | 5.0 | pending | Check B after four bars, purchase space, bass at 17–19 s and bird repetition. |
| stage-clear | 3.0 | pending | Check brass pickup, shop entry and no departing island reprise. |

- First [weapons pass](../../shots/snd-music-world/01-kit/report.md) measured −15.5 LUFS, −1.8 dBTP, zero clipped samples and zero score drops, peak 26 score leases. The keyed music tap was −28.52 dBFS versus −28.78 previously. The capture had a clock gap and 6.21% limited frames. It does not establish audibility. Bus balance, speech masking, warning margins and limiting remain cross-lane integration concerns.
- The subsequent passes address dense stems and phrasing, then the return and encounter boundaries. The [52 s take](../../shots/snd-music-world/02-release/report.md) and [eight final takes](../../shots/snd-music-world/after/report.md) are queued on the final working tree. The intermediate arrangements have no separate recordings. Three independently measured retunes and a new complete before set remain outstanding.
- Initial typecheck and both focused tests passed after the timing fix. Final changes to conductor identity, shop attack and octave placement, and the extra graph tests are included in the queued run. Check `typecheck.log`, `full.log` (TEST_JOBS=2), `smoke.log`, `dry1.log`, `long.log`, `final.log` and `audit.log`. The offline probe uses 20 s at seed 42 from bar four, with existing track correction and no master. Each array is stereo RMS dBFS, side fraction dB, sample peak dBFS and drops. It predates the last shop bass change. Verify −24 ± 1 dBFS independently of the live keyed music meter. Do not adjust bus gain here.
- Preserve the regression gates on future passes. Require zero score drops and clipping, title ≥3% above 4 kHz and <48% at 120–500 Hz, both menu windows ≥2% and <60%, King P3 minus P1 ≥2.5 dB, and the long take's rest clearly below both neighbours. Review clipped measurement windows, clock gaps, full mixes and instrument isolation with an independent listener after integration. A pass of the numerical checks alone cannot certify 8/10.

## Files

`src/audio/music.ts`, `src/audio/music/{arranger,composition,drums,pressure,refrains,synth,themes}.ts`, `src/audio/{ambienceAudio,space,stems,instruments,musicDuel}.ts`, `tests/sndMusic.test.ts`, `tests/snd-music-world.test.ts`, and this note. No pre-existing harmony or FEVER additions were present in this checkout. Retain those hooks when integrating.

### First dry measurement and final balance pass

The first offline render completed with zero drops for 13 scores. Title Remix was −24.95 dBFS, frost −24.47, King P1 −25.74, meadow −25.51, magma −26.51, neon −26.77 and shop −28.18. See [dry1.log](../../shots/snd-music-world/dry1.log) for all 13. This missed calibration. I raised only the soloist and kit in the undershooting island arrangements through `islandMixTuning`, with no boost in a release. Frost stays unchanged. I brought up the shop's two players and brushed kit, with smaller changes to its bass and pad, and lifted only the hat on Title Remix. King's later phases already lift, so I left its phase table alone. The post-pass dry level has **not** been measured. Recheck all tracks against −24 ± 1 dBFS before accepting calibration. Retain the current bus gain for that test.

Queue PID 91964. Typecheck passed before the last balance pass. The full suite started at about the same time as that pass. Recheck typecheck and the two focused tests on the final files during integration. The live takes in the queue should include the last changes. The offline result is a baseline for that pass, not a post-pass validation.

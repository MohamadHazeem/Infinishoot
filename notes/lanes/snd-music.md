# Round 5 · snd-music

## Listening baseline

Pillar 7 concerns the soundtrack. Round 4 M1, M2 and MINOR 1–9 are visual findings. MINOR 1 concerns drawing a glyph. None warrants a sound change.

I decoded all eight MP3s from the adjacent snd-listen worktree's shots/snd-listen/after directory, examined dominant pitch in 100 ms windows against the score and compared four-second dry score levels with the WAV report and phase events. The session omitted the audio item on playback. These are signal and composition assessments. I cannot certify by-ear quality or score a headphone audition.

- **Title**. The D–D–E–G cell is worth keeping. A 650 ms fade swallows its first attack. At 4–8 s the lead jumps up and down by almost an octave inside one gesture. The remix adds seven degrees after step 32 and playback drops twelve semitones for degrees above 11. The peaks near 660, 1,050 and 1,180 Hz in the MP3 fit this. The title settles heavily into 120–500 Hz (61% overall).
- **Meadow and Magma**. Springboard's anticipated high C and Forge's hammered octave have character, but the second bar loses the syncopations in the light intro. The same four chords and top line normally return after 7.5 and 6.86 s. A chorus can change the backing without changing a single lead note. The gallop hat fires all 16 steps. The arp advances two places per attack through a four-place cycle, so it misses half its pattern.
- **Build and weapons**. Meadow and Magma gain about 5 dB from the first four seconds to seconds 8–12, then sit within 1 dB of that level for the next two windows. A saturated crowd can hold the layers open. Weapons has a 1.3 LU range. Its charger only clears the rest by −3.93 dB median, yet clears music by 11.37 dB. Protect the warning band and avoid broad gain increases.
- **King**. In the reference, game P2 starts at 9.493 s, P3 at 11.760 s, score P2 at 12.923 s and score P3 never starts. The per-frame health estimate overwrites actual phase notifications from renderBossFight. A duel can start on an answer with an empty call buffer.
- **Menus and clear**. Level-up and shop already provide a useful dynamic rest. Clear waits from 10.670 to 12.228 s to change track. The fanfare repeats a tonic under both bars, with the first two notes under the crossfade. Portal flow briefly schedules the outgoing Meadow before Dunes.

My [baseline](../../shots/snd-music/before/report.md) reproduces the missed King phase. Game 2 and 3 at 10.120 and 12.709 s, score 2 only at 13.667 s. The weak mix is weapons-fx. Three of twelve charger attacks are below −6 dB. Median margins are −3.89 against everything and +7.39 against music. The first level-up recording was short (21.59 of 22 s) and failed duration validation. I retained it under before/short and recorded a validated 20 s replacement. All other baseline clips target 22 s.

## Score book

The first phrase introduces the A hook over a sparse band. A starts with the full rhythm at bar 4 and B gets a different tune, progression and player at bar 8. Each row gives the zero-based scale degrees of the opening gesture and the chord roots of A → B. The notes are original. The stage key still follows stageTranspose. A remix sharing a music ID uses its island's score in the new stage key.

| Track | A gesture | A → B | Sound and phrasing |
|---|---|---|---|
| Meadow | 2 2 4 7 | 0 5 3 4 → 3 0 1 4 | Reed skips up to an anticipated high C in stage one. Flute descends in answer. |
| Dunes | 4 2 1 0 | 0 1 6 0 → 3 6 1 0 | Plucked half-step turn over a shuffled break. Reed leans on the flat second. |
| Frost | 7 4 2 / 3 | 0 1 5 4 → 1 2 5 0 | Electric tine leaves room around the raised fourth. Flute stretches out in half time. |
| Magma | 0 0 7 4 | 0 2 3 6 → 3 0 6 4 | Brass 3+3+2 hammers climb by octaves. Pulse answers with a held note and three short blows. |
| Neon | 7 8 9 / 5 | 5 6 0 2 → 3 5 2 6 | Pulse pickups slip behind the kick. The tine expands the upward leap. |
| Factory | 0 7 4 2 0 | 0 3 6 0 → 6 3 0 4 | One-step mallet octave flips upside down. Organ winds the figure back. |
| Sky | 3 4 5 7 | 3 0 6 3 → 0 6 3 0 | Dotted brass launch and mirrored descent. Reed holds the high landing. |
| Candy | 4 2 4 7 9 | 0 2 5 3 → 5 1 4 0 | Tine skips on short offbeats. Mallet turns the line downward. |
| Ruins | 0 4 2 | 0 3 1 0 → 6 3 4 0 | Flute arcs across beat three. Slower sinking tine response. |
| Haunted | 7 6 7 4 2 | 0 5 1 4 → 3 1 4 0 | Organ neighbour figure. Pluck reverses its direction in harmonic minor. |
| Title | 4 4 5 7 | 0 6 3 4 → 3 0 1 4 | Brass states the hero call without the register split. After Hours answers with flute. |

The first movement has breakdowns at bars 20 and 36, a build at 28 and a whole-tone lift at 40. The next two change that order. The 144 bars after the opening last longer than 240 seconds at the fastest biome tempo. Vary the second and fourth bar cadences on returns, rotate answering players, flip tom fills, free up alternate hats and advance the arpeggio by attacks. The bridge still uses the local song seed. In the tests I compare consecutive pairs of complete four-bar phrases, ignoring the opening and partial last phrase. A recognizable hook is supposed to return. Passing that test cannot prove that no listener will perceive repetition.

## Following the fight

- I used the 42 s cycle and 7 s release specified by the adjacent gp-pace lane's notes. That lane's director changes aren't in this worktree. In music/pressure.ts, scoreTuning puts the crest at 27 s and the release at 35–42 s. In each rest, the hat, snare, flourish and counter stop, bass recedes and the seeded player and pad carry the harmony. The last 30 s build through turnaround, refrain and a key lift for the last nine seconds. All changes commit on downbeats. No tempo, reward clock, game update, hearing, packet or gameplay RNG edits.
- updateSound publishes the enemy count as sfx.crowd on every render, before updateMusic adds it to normalized director time. scoreSeconds removes that count and offset to recover the stage fraction. When the input clips at 1 or only the crowd contribution is present, the score follows unpaused frame time until it can observe progress again. This estimate can drift under slow motion, hit stop, a late join into a full crowd, a rewind or a custom-length stage. Normal time is 240 s. A future renderer change could supply director.time and duration directly and remove the inference. No renderer edit in this lane.
- renderBossFight reports the real boss phase once per change on the host and clients. Keep the highest phase until zero or exit from the encounter, since updateMusic sends the older HP estimate immediately afterward. Keep the phase gains, add a downbeat accent on each change, open the hats, bring in harmony and add the last syncopated octave in the gaps. The duel counts from its own first bar, even when joining halfway through the song. The answer no longer schedules a silent lead and counter. The Architect has its own falling reply to Omega's opening rhythm. Maestro and DJ retain their tempo clocks.
- musicTuning.pickup brings title, victory and boss attacks in over 70 ms. Outgoing tails retain their original disposal deadlines. Victory still waits for the downbeat and plays once. The lower brass and bell quote the title over a suspended dominant, with a four-stroke roll into the spread tonic. I kept the existing shop and level-up handoff rules. A very short shop can finish under the fanfare. The 15 December pass addresses the brief return to the outgoing biome.

## Iteration evidence

1. [Form](../../shots/snd-music/01-form/report.md). Title and weapons. The early King probe stalled at 944 of the required 960 updates and was rejected. The new title registers −21 LUFS. Weapons charger median rose to +14.26 dB against music, −3.81 against everything, two of twelve below threshold. At 3.669 s the attack measurement is exceptionally low. This run has clock gaps.
2. [Pressure](../../shots/snd-music/02-pressure/report.md). Weapons charger medians +17.73 / −1.77 dB, two of twelve flagged. At 17.347 s the warning reads −27.46 dBFS in the midrange, score −32.26 and remaining dry FX −19.76. King now reaches phases 2 and 3 at 11.936 and 13.717 s following the game at 11.139 and 12.464 s. P1 / P2 / P3 score RMS −27.89 / −30.69 / −25.43 dBFS. The middle phase overlaps the voice duck, so the key and orchestration step up but measured level dips. Combined late lift +1.98 dB. Stage clear leads to victory in 0.29 s here. Adding the releases initially repeated an eight-bar passage in Factory, Sky and Candy. I extended the cadence changes into generated sections and verified all ten again.
3. [Space](../../shots/snd-music/03-space/report.md). The arpeggiator leaves the lead and counter attacks free, the counter plays alternating offbeats and longer harmonies, and the lead stays in register through phase lifts. The 52 s weapons take reaches 1,553 kills. Body of the peak at 36–42 s of recording time averages about −27.5 dBFS on the dry score, release at 42–48 s about −34.2, return at 48–51 s −29.8. These are recording times. The fixture advances 2,912 ticks and the director loses time to hit stops. Buster +15.90 and charger +11.73 dB over music, two of eighteen charger starts below threshold against all buses. Gameplay −15.2 LUFS and −1.8 dBTP.
4. [14 December](../../shots/snd-music/after/report.md). The same arrangement in the shorter comparison fixtures. King enters P2 / P3 at 9.520 / 11.765 s and music at 9.765 / 12.939 s. Score levels −27.24 / −28.52 / −24.55 dBFS. Five of five windups clear the full-mix threshold. In weapons the Buster margin over music is +15.11 dB and charger +16.37. One charger at 17.707 s is −7.00 dB against all other dry buses but +18.34 against music. The Buster observation at 19.307 s is low even against the score. The mix lane should check this timestamp and the timing of the w:shoot attack tap in dense volleys. No global gain changes here. Takes differ in timing and combat, so small changes in margins are not strong evidence.

## 14 December comparison before the pause

These are composition and mix estimates anchored to the independent review's conservative scale. They give no points to the visuals. The recorder exposes Meadow, Magma and King directly, a fragment of Dunes during clear, and four menu or transition scenarios. Other music has scheduler coverage only. I cannot claim an 8 by ear.

| Scene | LUFS before → after | Music estimate | Remaining issue |
|---|---|---|---|
| title | −21.1 → −20.7 | 5 → 7 | Clearer register and a second theme. Needs speaker audition. |
| meadow-fight | −16.2 → −16.7 | 5 → 6.5 | More range, 1.5 → 2.4 LU. Two sniper flags. |
| magma-fight | −15.9 → −16.9 | 5 → 6 | More range, 1.7 → 3.4 LU. Leap and charger risk, slow capture. |
| boss-king | −16.4 → −15.9 | 5 → 7 | Correct phase 3, combined late score lift +1.96 dB. Short phase 2 still ducked. |
| weapons-fx | −15.3 → −15.1 | 4.5 → 6 | Charger risk 25 → 8.33%, limiter 6.97 → 3.49%. Narrow overall dynamics, 1.1 LU. |
| level-up | −18.4 → −18.6 | 5 → 5.5 | Better surrounding melody. Existing muffled menu bed. |
| shop | −19.2 → −19.5 | 5.5 → 5.5 | Existing shop cue. A short shop can be skipped. |
| stage-clear | −17.6 → −17.2 | 5 → 6.5 | Victory segment −31.58 → −30.85 dBFS, still downbeat-quantized. |

All eight final takes have zero clips and zero music drops, −1.8 dBTP except title at −9.0. Every take has gaps in meter observations above 250 ms. The largest final gap is 1.16 s. Magma lost 3.89 simulation seconds. Shop and level-up stalled on the first final attempt, then passed at 27 s. Other final targets were 22 s. As in snd-listen, mono midrange competition is a screening measure. The post-duck music estimate excludes master processing and other layers.

Buster median margin over music in King / Meadow / Magma / weapons is +12.76 / +13.64 / +11.36 / +15.11 dB. I also took the loudest residual dry FX frame 5–105 ms after each hit or hit:* onset, then subtracted the same frame's music midrange. Median margin before → after was +13.4 → +12.0 / +13.0 → +13.4 / +13.9 → +14.5 / +13.6 → +14.9 dB. This includes simultaneous effects. Isolated hit stems would require another tap in the recorder.

For the impact lane, the short Meadow take's snipers at 16.219 and 19.200 s read −7.10 and −6.02 dB against all competitors but +13.65 and +13.11 against music. The short Magma take's leap at 16.765, charger at 9.653 and mortar at 20.480 s all miss the full-mix threshold despite margins over music above 13 dB. Recheck simultaneous hits and deaths before increasing music ducking.

## Scope and budgets

- Audio edits only in src/audio/music.ts, src/audio/music/arranger.ts, composition.ts, themes.ts, synth.ts, new refrains.ts and pressure.ts in that directory. Regression coverage in tests/sndMusic.test.ts plus this note. No shared, gameplay, renderer, master, samples, voices, stem, translation or dependency edits. The recorder and its reports are unchanged. Ignored evidence under shots/snd-music/ lives in this worktree.
- Existing oscillator graph, carrier table cache, voice cap of 96, retirement and disconnection paths. No new per-frame allocations or GPU resources. New song lookups are prepared when the track starts. Existing local weapon stems, duel, style, tension and band stay on their buses. The 240 s synthetic runs cover five releases and the final lift on all ten tracks, peak 20–23 slots without weapon stems. The eight 14 December fixtures peak at 28 with loadouts. The largest four-minute lead test peak before spacing was 26. Different takes can have more overlapping slots in individual scenes. This shows headroom, not a CPU benchmark. The lead owns the performance and co-op gates.
- The art is outside this lane. I checked [King before](../../shots/snd-music/before/boss-king-720.png) and [King after](../../shots/snd-music/after/boss-king-720.png) at native 1280×720 using only showcase. Both reported zero errors, 278 ticks, 277 firing ticks, 68 enemies, three bullets and three kills. HUD animation scale differs slightly. I still lose the hero under the overlapping red circles and a tree hides part of the King. Scores in NORTH-STAR order for both are 6.5, 6.5, 6.5, 6, 4.5, 5, 5.5, 6. Minimum **4.5 → 4.5**. No other scene's visuals changed.


## 15 December · resume from 3f2510e

The 14 December full test log cuts off before the summary. It records a themed-chords assertion and a constructor error in a network test. The WIP already excludes the original jukebox title from the new B progression. The live screen selects titleRemix. Keep the original title test and the separate remit of each cut.

The review of the scheduler found three gaps in the earlier pass.

- The guest snapshot carries time left to the HUD separately. The music input can be just 0.12 plus crowd/140. Subtracting the crowd in this case pinned the inferred director time at zero. Coast on unpaused dt for that input too. A later positive time sample anchors it again. This is a local musical estimate, with no way to recover an exact late-join time from a crowd count alone. A regression exercises both playing and paused states.
- Removing attacks under the lead still advanced the pitch pattern through the holes. Each track now counts actual arp attacks. The ten four-minute scheduler tests verify every arpeggio pitch against its active chord. A second check exercises the portal handoff. When the same stage and seed come back with the menu intensity during the shop or victory tail, keep the shop until the new stage is available. The new stage can still enter during its fade.
- The first four bars of every boss score retain its hook. Bars seven and eight of each eight-bar group now answer the opening pair over the original changes. The generated bridge and turnaround keep their own harmony. These replies replace lead notes, using the existing phase modulation, tempo, counter, duel and effects buses. Every reply gets a distinctness, note-length and strong-beat test. The King test also checks actual scheduled onsets.

| Boss | Second ending |
|---|---|
| King | Bounces up through the triad and anticipates the last high tonic. |
| Rex | Long descending calls cut by short repeated notes. |
| Queen | Fluttering lower neighbours resolve to a sustained third. |
| Omega and Architect | The same four attacks climb in Omega and descend in Architect. |
| Glitch DJ | Stuttered sixteenth-note doubles frame the kick. |
| Boxer | Pairs of quick punches followed by a longer third attack. |
| Gale | A dotted descent turns into a held octave pickup. |
| Cake | Short skips climb back to the high tonic. |
| Kraken | Two slow swells with a single passing note. |
| Raid | The opening repeated note moves from the sixth to the second. |
| Pumpking | Long organ notes creep up and wind down. |
| Maestro | Four descending beats answered by an ascending broken chord. |

No new files beyond the WIP list. Resume edits are limited to music.ts, music/pressure.ts, music/refrains.ts, tests/sndMusic.test.ts and this log. The absolute visual review remains unchanged. I reopened both King frames at native size. The hero is still hard to distinguish in the overlapping warning circles. The after clip set below supersedes the 14 December sound figures for review.

### Fresh combat measurements

- [King](../../shots/snd-music/resume/boss-king.mp3) has game phases at 9.307 and 11.547 s. The music follows at 9.541 and 12.725 s. P1, P2 and P3 dry levels are −27.16, −28.82 and −24.65 dBFS. Combined late lift is 1.77 dB. The short P2 contains two bossPhase ducks, one at each end. The score averages −33.7 dBFS at 9.5–10.0 s and −38.7 at 11.5–12.0 s. I kept room for the voice and warning. The key, hat and harmony move up in P2, but a separate loudness increase there remains unproven. All 5 windups clear the threshold.
- [Weapons](../../shots/snd-music/resume/weapons-fx.mp3) has 669 kills. Two of twelve charger onsets at 14.240 and 17.504 s fall about 7.1 dB below all competitors, yet clear music alone by 14.83 and 13.84 dB. Median over music goes from +7.39 to +15.00 dB. The impact lane should inspect dry overlap there. Limiting rises slightly from 6.97% to 7.40% of frames. The new take is 0.5 LU louder.
- [Magma](../../shots/snd-music/resume/magma-fight.mp3) has a single low warning. The 21.941 s sniper has less than 60 ms of its 320 ms measurement window left at the cut. The last two threat readings are still rising. I retained the flag in the report. All 8 chargers, 3 mortars and the leap clear the screen.
- All three combat takes above use PCM with no slipped simulation time and a peak observation gap of 170 ms or less. The median Buster / hit margin over music in King, Magma and weapons is +12.67 / +13.8, +10.88 / +15.5 and +15.73 / +17.8 dB. The hit proxy uses the residual dry bus as above, here taking the upper middle sample for even counts. No isolated hit channel is available.
- [Meadow](../../shots/snd-music/resume/meadow-fight.mp3) has one low sniper among eight. At 10.576 s, the warning clears music by 4.20 dB but trails all dry competitors by 12.47 dB. A hit, death and Buster fire occur within the same 100 ms. [Title](../../shots/snd-music/resume/title.mp3) progresses through a sparse statement, full band and flute refrain. Nominal sections from 0.5–8.57, 8.57–17.14 and 17.14–22 s measure −31.17, −27.43 and −26.45 dBFS on the dry score. The live King average is 2.12 dB above the title.
- Across the four combat clips, comparing each measured attack with the score alone flags one Buster at 12.443 s in Magma (−6.17 dB) and zero hostile attacks below −6 dB. The same check flags nine Buster attacks in the original takes. The comparison uses 5–105 ms after fire, 5–320 ms after a warning and the 500 Hz to 4 kHz power at the strongest observed attack. The final sniper is truncated. Timing and overlap vary between takes. These are signal estimates. The audio tool omitted playback again, so no listening certification.

### Regression checklist

1. Run the focused sndMusic suite with both the literal seed 42 and the per-stage seed from the render caller. Check all ten A and B themes, the original jukebox title, the 13 boss replies and the victory quote covered by soundlane. Confirm five drops and a final lift, distinct consecutive eight-bar lead pairs and no lost voices. The [focused result](../../shots/snd-music/resume-focused-final.log) passed all 20 four-minute runs at 20–23 peak slots, plus the King phase gains before ducking, portal fade and guest fallback.
2. Use the recorder on all eight fixtures. Verify WAV and MP3 stereo rates, durations and codec, zero clipping and score drops, the combat loudness window and peak ceiling. Inspect each low warning and its margin over music separately. Flag any partial measurement window at the clip edge. Compare hit windows using the remaining dry FX bus, and flag low Buster starts against music alone. Keep the phase timeline and the post-duck levels together.
3. For a full listening review, use the 52 s weapons take for the release and return and the fresh King take for the voice overlap. Check that a short shop never restarts the departing island. For co-op, the lead should compare a full-length guest session with the host, then join late and check the transition to boss phase 3. The renderer would need to provide the mirrored clock for sample-independent late-join alignment.

### 15 December comparison and remaining limits

The [fresh report](../../shots/snd-music/resume/report.md) and [raw measurements](../../shots/snd-music/resume/report.json) cover all eight re-recorded scenes. Compare with the [original baseline](../../shots/snd-music/before/report.md). Listen generated the reports automatically and listen-report rebuilt the final set from WAV. All 16 before and fresh WAV/MP3 pairs checked as 48 kHz stereo, float32 WAV and 192 kbps MP3 with durations within 90 ms of the WAV reading. No clips or dropped score voices. Fresh takes peak at 30 music slots. All fresh true peaks are −1.8 dBTP except title at −9.0. Only title has a meter gap over 250 ms, with 0.34 s maximum and 0.05 s lost. Combat and title target 22 s, menu and clear captures target 24 s. Provisional pillar 7 estimates follow the same conservative scale as above.

| Scene | LUFS before → fresh | Score before → fresh | Evidence and limit |
|---|---|---|---|
| [Title](../../shots/snd-music/resume/title.mp3) | −21.1 → −20.7 | 5 → 7 | Clear progression in dry energy, no listening confirmation. |
| [Meadow](../../shots/snd-music/resume/meadow-fight.mp3) | −16.2 → −15.8 | 5 → 6.5 | Buster and hit median over music +14.75 and +15.3 dB. Only 1.3 LU range in this short take. |
| [Magma](../../shots/snd-music/resume/magma-fight.mp3) | −15.9 → −15.6 | 5 → 6 | Hammer rhythm opens up. Low Buster at 12.443 s, 1.2 LU range. |
| [King](../../shots/snd-music/resume/boss-king.mp3) | −16.4 → −15.7 | 5 → 7 | Both phase changes and the new answer play. Voice overlap reduces P2. |
| [Weapons](../../shots/snd-music/resume/weapons-fx.mp3) | −15.3 → −14.8 | 4.5 → 6 | More margin over music. Dense effects still limit contrast. |
| [Level-up](../../shots/snd-music/resume/level-up.mp3) | −18.4 → −17.6 | 5 → 5.5 | Same island plays through the 7.28–16.15 s break. Limiting reaches 8.92% in this take. |
| [Shop](../../shots/snd-music/resume/shop.mp3) | −19.2 → −18.9 | 5.5 → 5.5 | All three buys captured. Existing cue, no new shop theme. |
| [Stage clear](../../shots/snd-music/resume/stage-clear.mp3) | −17.6 → −16.9 | 5 → 7 | Victory at 11.083 s, shop at 14.709 and Dunes at 17.205. No Meadow reprise. Victory averages −30.49 dBFS versus −31.58 before. |

### Verification status at handoff

Typecheck, the focused test and git diff --check against the lane base passed. All three recorder processes closed their browsers and servers. The shared Mac rule puts the long final checks in a detached sequence, one TEST_JOBS=2 npm test followed by one npm run smoke. At handoff the suite and smoke results are pending. The sequence appends the outcome below and writes [resume-checks.done](../../shots/snd-music/resume-checks.done) when both finish. The per-command exit markers share the log stems, with .done in place of .log. Logs are [typecheck](../../shots/snd-music/resume-typecheck.log), [full suite](../../shots/snd-music/resume-unit.log) and [smoke](../../shots/snd-music/resume-smoke.log). Keep the worktree in place until the marker exists. No commit, push, merge, deployment or lead-only gates.

### Completed check results

- Typecheck passed.
- Full two-worker unit suite passed.
- Smoke passed.

    All 186 test file(s) passed

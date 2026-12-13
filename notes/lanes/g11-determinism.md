# G11 determinism · 2026-12-12

Players get the same rotation for a given UTC day and the same style timing with music muted or enabled. Host decisions stay fixed through a run and travel with the replay. No permanent power, damage, telegraph, difficulty tuning, save format or co-op protocol changes.

## Reproduction and decisions

On macOS, changing only Three r186's UUID implementation reproduced both reported scatter results. Stock Three uses four global Math.random draws per UUID. During setup those came from the recorder's simulation stream. Before step one, initialRandom was 4115487054 with stock Three and 3016147598 with the project's Web Crypto patch. Stage 2 was respectively 17 ranks / 13,816 kills and 22 / 12,676. The small throttled profile also got 22 with the patch. This identifies the source of the split. A stale Vite prebundle or installation predating the hook would explain the original machine difference. I couldn't verify the original cache.

- Vite now runs the existing idempotent Three postinstall hook and excludes Three from dependency optimization. The lockfile cache key misses postinstall source edits. The regression checks UUID uniqueness and zero simulation draws.
- Enemy behavior uses per-run spawn order. Global generation IDs remain for hit tracking and caches. An earlier run could previously change AI within 11 seconds. Arc decoration and shatter debris use separate cosmetic randomness.
- Style kills use the host's simulation beat with the existing ±90 ms window. Render-sampled audio beats could change XP and gold. Other rhythm systems already advance with simulation time.
- Gate 2 crowd scaling measures team performance and field room from simulation state (including active count / target alive). No hardware-based crowd cap was needed. AUTO quality, core count, renderer, DPR and effect budgets stay on the presentation side. Synchronous bots use 16:9 and restore the camera. Live auto-play is unchanged. The Node skilled bot installs the browser recorder's clock and RNG isolation.
- Live starts capture one date. Daily rollover is UTC. Weekly, Abyss, ranked, holiday and speedrun selection share the start calendar. Both RNG streams use the derived rotation seed. Test, seed and ci2 links pin 2026-12-01 00:00 UTC (season 1, no holiday) and clock origin zero. Explicit dates and season overrides remain available. Localized formatting and cosmetic profile dates do not decide combat.
- Seeded test-link setup gets a separate RNG. Base timers and animation controls including circle use simulation steps. The weekly boss list is frozen at start with local fallback. Late results affect future starts. Fixtures use an empty list. Replays capture the host's boss codes, season, streaming state and applied votes by step, with no chat identity or channel. Playback and fixtures ignore live votes.

## Results

Compared against af026ff on Apple M5 Pro, Node 22.23.3. Resumed with a clean tracked tree and prior probes in ignored shots/. Balance values are level / kills / ranks / elapsed seconds, rounded, with stage 1 then stage 2.

| Kit | Old Mac baseline | Clean patched Three before gameplay fixes | After |
|---|---|---|---|
| buster, charge, bomb | 18/4240/11/310 → 27/12444/21/564 | 18/4383/9/300 → 28/12647/21/559 | 19/5244/12/299 → 29/14502/24/561 |
| laser, well, meteor | 19/5702/12/298 → 28/14991/25/565 | 18/4703/12/298 → 27/12810/21/561 | 18/4823/15/292 → 28/13225/25/545 |
| scatter, grenade, blizzard | 19/5256/10/291 → 28/13816/17/545 | 17/4348/12/289 → 27/12676/22/555 | 19/5823/10/285 → 30/16918/21/542 |
| rail, shield, storm | 19/5144/13/295 → 28/14235/23/577 | 19/5221/13/298 → 28/14342/23/572 | 19/5131/15/299 → 27/12510/23/570 |

- `npm run balance` passed. Default and `TZ=UTC LANG=C LC_ALL=C` matched every field. A separate Chromium probe with the latter environment, software rendering (--disable-gpu, SwiftShader), 640×480, DPR 2, ar-SA, 2 cores, 2× CPU throttle and Potato matched both scatter stages. Updated all four balance fixtures for the intentional RNG and style changes. The new results passed the original 25% tolerance even before refreshing.
- `npm run skillbot -- --runs 40` passed twice with SKILLBOT_JOBS=6, Normal seeds 1–40, Rookie, no pet, season off, 2100 s cap. Stage clear percentages changed from 97.5 / 97.5 / 85 / 42.5 to 95 / 90 / 87.5 / 52.5. Full loops rose from 17 to 21 of 40, inside the 40–60% target. Mean survival 948.1 → 945.8 s, median stage 4 both times, no incomplete runs. UTC/C repeat matched per seed except profiling times. See shots/g11-skill-{before,after,repeat40}.json.
- `npm run replay -- --record shots/g11-solo.isr --seconds 360 --prelude` and `npm run replay -- shots/g11-solo.isr` passed. Repeated with g11-host.isr, 60 s and --host. Solo 21,600 steps changed from 5,412 kills / 10 ranks / hash 262134542 to 5,333 / 11 / 2854832454. Host 3,600 steps changed from 434 / 2 / 1816655213 to 403 / 3 / 2383530898. Same-build checkpoints and final hashes verified again on playback.
- `npm run typecheck`, `npx vite build` (chunk size warning), `npm test` (170 passed, worldGame title demo passed on isolated retry), `npm run smoke` and `npm run coop -- --offline` passed. Co-op sent 1,916 snapshots, none over 16 KB. The spectator check used much of the time budget and optional scenarios did not all run.
- `npm run bench:real -- --check` passed 62/62 on full retry after six failures under shared load. All 48 unthrottled WebGL2 cases ran at 60 fps, worst frame p95/p99 16.8/16.8 ms, worst CPU p95 5.2 ms. Twelve 4× LOW cases reached at least 49.8 fps, worst p95/p99 33.4/33.4 ms. Lights ran at 60.0/59.8 fps on WebGL2/WebGPU. Reports in shots/g11-real and shots/g11-recheck.

Matched headless Metal samples used the real scene harness at 1920×1080 HIGH, 2 s warmup and 5 s measurement. Before covered these two scenes only. Shared load limits speed comparisons.

| Scene | Before fps · frame p95/p99 ms · CPU p95 ms | After |
|---|---|---|
| heavy | 53.6 · 16.8/83.3 · 6.8 | 60.0 · 16.7/16.8 · 3.9 |
| double | 60.0 · 16.7/16.8 · 5.6 | 60.0 · 16.7/16.8 · 3.9 |

## Visual verification

`npm run visual` passed 20/20 on repeat. Inspected old, clean and new images. Refreshed only these seven Mac PNGs in tests/visual. UUID draws changed spawn positions and telegraphs. Seeded swarm setup also changes drones and weapons. The seven refreshed scenes repeated at 0.000%, worst remaining scene elites 0.308%, threshold unchanged at 1%.

| Scene | Clean before vs old Mac | After vs old Mac |
|---|---|---|
| dunes | 5.585% | 5.575% |
| peaks | 16.973% | 16.963% |
| magma | 23.035% | 23.026% |
| drones | 18.675% | 23.653% |
| weapons | 19.107% | 6.137% |
| boss | 17.521% | 17.511% |
| rex | 9.504% | 9.494% |

Inspected the following pairs under shots/ at 1280×720 and 1920×1080, English and Arabic. Before used HEAD source supplied in memory to Vite. Headless preview ran 360 updates at 1/60, rendering every tenth. Use `?test&bench&circle&ci2&seed=42&season=off&god&quality=high&aim=0.7,0.7&stage=1&day&lang=en`. Substitute `stage=2&night` or `stage=4&bossnow&nointro` and `lang=ar`. After, score / active enemies matched across all four profiles per scene (300/18, 1055/85, 337/117). Before, night differed at 1920 English (280/84 vs 360/86). No UI changes. An existing long Arabic vault toast briefly overlaps the player in the 720p meadow.

| Before | After |
|---|---|
| `g11-before-meadow-en-1280.png` | `g11-after-meadow-en-1280.png` |
| `g11-before-meadow-en-1920.png` | `g11-after-meadow-en-1920.png` |
| `g11-before-meadow-ar-1280.png` | `g11-after-meadow-ar-1280.png` |
| `g11-before-meadow-ar-1920.png` | `g11-after-meadow-ar-1920.png` |
| `g11-before-night-en-1280.png` | `g11-after-night-en-1280.png` |
| `g11-before-night-en-1920.png` | `g11-after-night-en-1920.png` |
| `g11-before-night-ar-1280.png` | `g11-after-night-ar-1280.png` |
| `g11-before-night-ar-1920.png` | `g11-after-night-ar-1920.png` |
| `g11-before-boss-en-1280.png` | `g11-after-boss-en-1280.png` |
| `g11-before-boss-en-1920.png` | `g11-after-boss-en-1920.png` |
| `g11-before-boss-ar-1280.png` | `g11-after-boss-ar-1280.png` |
| `g11-before-boss-ar-1920.png` | `g11-after-boss-ar-1920.png` |

## Files and remaining risks

- Shared edit only in `src/dev/testLinks.ts` to delegate setup and pass timers into animation controls. New `src/dev/fixture.ts` and `tests/g11determinism.test.ts`. The latter checks a real 12 s scatter run and per-second checksums, cross-profile playback, calendars, votes, UUIDs and timers. GPU-free jsdom varies 2/24 cores, clock increments of 52/1 ms, Honolulu/Tokyo, Arabic/English, dates, resolution, DPR, quality, renderer preference, RNG and audio.
- Other edits in `vite.config.ts`, `scripts/skillbot.mjs`, `src/data/modes.ts`, `src/dev/bot.ts`, `src/game/{biome3Brain,bossMaker,enemies,mastery,seasons2,speedrun,streamMode}.ts`, `src/game/systems/{ci2,director2,meta,runFlow,skill,sky,sound2,stealth}.ts`, `src/render/shatter.ts`, `tests/visual/balance.json`, the seven Mac PNGs above and this note.
- Native Linux CI remains for the lead. Linux baselines untouched. Check drones and weapons in particular. No live service testing or deployment. Earlier tapes may diverge across the scoring and RNG change. Separate feature-specific QA helpers may still schedule delayed UI actions on wall time. The deterministic timer coverage applies to the base seeded links and animation controls.

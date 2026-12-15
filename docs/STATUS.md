# Where InfiniShoot stands (updated 2026-12-15, shift running until Thu 17 Dec 17:00 +03)

## Current shift: 15 Dec 13:15 -> Thu 17 Dec 17:00 (+03)
Owner's ask: "making the game just better in all aspects but special focus on the graphics, gameplay, sound system, visuals, effects... anything that could be seen with eyes, impress me please, research some ideas and get inspired, we need something impressive please and out of the box." Low, steady pace: 2-3 lanes, 10-20% of the Mac (`scripts/agents/lite.sh`, `scripts/agents/budget.sh`; sampler log .agent-logs/budget.log until Thu 17:00). Scope: graphics, 3D, gameplay, sound only.

Running at the start of the shift (lead's files in the git-ignored .agent-logs/):
- `research-wow` (design pool, read-only): ranked "wow" ideas with sources, three signature moments and a three-day lane plan. Report = .agent-logs/research-wow.log. Next: turn its top ideas into lane briefs in .agent-logs/briefs/ and run them in order.
- `gp-int` (branch lane/gp-int = v3-int + lane/gp-pace + lane/gp-feel): update the four legacy tests, Normal back to 45-55% skilled-bot clears, plate wear across rewind and host migration. Next: review, merge into v3-int.
- `snd-music` (branch lane/snd-music, resumed from its WIP commit): biome motifs and song form, music that follows the pressure cycles. Next: review, merge.

Queue after those (2-3 at a time): `gp-bosses` (resume from its WIP commit on lane/gp-bosses, brief gp-bosses.md); `v3r5-fx` (effects/HUD round 5, brief v3r5-fx.md, after gp-int merges); the research lanes; a listening review by Gemini (brief review-sound.md) then mix/impact sound lanes; after merges: full tests and smoke once, `node scripts/agents/showcase.mjs shots/v3-rN` (1080 + 720), an independent re-score by a non-GPT model family, then a release PR v3-int -> main (CI needs new Linux visual and balance baselines from the run's artifacts: look at every image, wrap balance as {tolerance, runs}).

How to check state without waiting inside a session: `ls -t .agent-logs/*.done`, `ps -axo pid,etime,command | grep "delegate.sh build"`, `tail -2 .agent-logs/budget.log`; wait only with `~/.claude/tools/wait-delegate.sh --timeout N <log>` as a background task. Lane brief rules: _common-gp.md (gameplay) and _common-v3r5.md (look/sound); lanes run only the small kit sweep and one 40-run skillbot.

## State at the 14 Dec pause (still accurate unless the shift section says otherwise)

Roadmap: docs/ROADMAP.md. Gate lane briefs: docs/parallel-builds/gates/. v3 north star, lane contract and round-1 briefs: docs/parallel-builds/v3/.

## Scope (owner, 13 Dec 2026)
Only graphics, 3D, gameplay and the sound system. Languages, mobile, console, launch and online services are out of scope; new strings are English only (missing translations fall back to English and only warn in tests).

## Branches (all on GitHub)
- `main` = `v3-int`: Gates 1-10, v3 rounds 1-5 lighting, the sound recorder and first mix fixes, determinism (PR #11, merged 2026-12-14; GitHub Pages redeployed).
- Committed, not merged (each lane branch's last commit says whether it was finished or paused):
  - `lane/gp-pace` (finished): pressure cycles with releases, no adaptive resistance, fewer bigger level-ups, readable lava, six elite modifiers. Normal skilled-bot clear rose to 67.5% (target 45-55%) and the legacy tests elites2, g2pressure and g4nemesis need updating.
  - `lane/gp-feel` (paused, WIP): hit impact and kill-stops, breakable armour, rank behaviours (`fx` on track ranks), faster first dash.
  - `lane/gp-bosses` (paused, WIP): counters open a damage window instead of fixed damage, less boss dead time, final-phase climax.
  - `lane/snd-music` (paused, WIP): per-biome motifs and form, music that follows the pressure cycles.

## Scores (independent reviewer, another model family, absolute 0-10 per scene)
Round 3: 2.5-4.5. Round 4: 4.5-5. Round 5 (lighting only so far) not scored. Gameplay review (2026-12-14): feel 6, enemies 6, bosses 7, builds 5, pacing 5, bloat 3.

## Resume order
1. Finish and review the paused lanes (restart each from its branch with its brief in .agent-logs/briefs/, or review the WIP diff directly).
2. Balance lane on gp-int = v3-int + gp-pace + gp-feel: fix the three legacy tests, bring Normal back to 45-55% (skillbot 40 runs), then merge.
3. Round 5 effects/HUD lane (brief v3r5-fx.md), then re-capture (`node scripts/agents/showcase.mjs shots/v3-r5`) and an independent re-score.
4. Sound: a listening review by Gemini (brief review-sound.md; the clips are in the snd-listen worktree's shots/), then mix and impact lanes.
5. The owner's open decision: whether to cut and merge the overlapping systems the gameplay review flagged (crafting, mutations, last stand, rewind outside Assist, the cash-in button, the opening shop; fold rule cards, capstones, curses with pacts, and the four event systems).

## Known open items
- After `git pull` on a machine with existing node_modules, run `npm install` (or `npm run postinstall`): a guarded postinstall patch makes Three.js UUIDs use Web Crypto so model construction never consumes the seeded Math.random stream.
- The balance check (`npm run balance`) keeps a Linux baseline in tests/visual/linux/balance.json next to the macOS one in tests/visual/balance.json, like the visual baselines; both are refreshed from a run on that platform (CI artifact `balance-replay` for Linux).
- Worktree checks that use the Vite dev server (`npm run visual`, `npm run shot`) need a real `node_modules` copy in the worktree (`cp -Rc`); a symlink makes Vite refuse the font files.
- The skilled bot reaches stage 4 on Normal in most runs (loop clears are on target); tune the early stages from real playtest data.
- Tests that fail only on an overloaded machine: host migration, the title-demo save test (`worldGame`).
- Launch items only the owner can do: docs/LAUNCH.md (Steam app and store page, Next Fest, Discord, code-signing certificates).

## Running the lanes (light on the shared Mac)
`scripts/agents/lane.sh <lane> <kind> <base-branch>` makes a worktree in `.agent-logs/wt/<lane>` and runs the brief through `~/.claude/tools/delegate.sh` (the owner's agent router, outside this repo); at most `MAX_LANES` (default 2) run at once, at background priority. Set `COMMON=<shared brief>`. Heavy checks run through `scripts/agents/lite.sh <command>` (efficiency cores, low priority, two test workers); `scripts/agents/budget.sh` shows the share of the Mac in use. Screenshots: `node scripts/agents/showcase.mjs <outDir> [--size WxH] [--only a,b]` (one GPU browser, Metal). `scripts/agents/gate.sh` runs every release check (heavy: only when the Mac is free).

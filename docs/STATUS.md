# Where InfiniShoot stands (updated 2026-12-13, paused)

Roadmap: docs/ROADMAP.md. Gate lane briefs: docs/parallel-builds/gates/. v3 north star, lane contract and round-1 briefs: docs/parallel-builds/v3/.

## Branches (all on GitHub)
- `main`: Gates 1-7 (PR #5-#8). PR #10 (`v3-int` -> `main`) carries Gates 8-10 (PR #9's branch `gates8910`) plus the v3 visual and audio leap; auto-merge is on, so it lands once CI is green and GitHub Pages redeploys the web build.
- `v3-int`: integration branch. Contains `gates8910`, the seven v3 round-1 lanes (render, terrain, props, characters, vfx, audio, ui) and the two round-2 lanes (`lane/v3r2-look`, `lane/v3r2-hud`), plus merge fixes.
- `lane/g11-determinism`: built and pushed, not merged; its review by another model family is still outstanding.

## v3 visual leap: state on 2026-12-13
- Showcase scenes (NORTH-STAR.md) scored 2-4/10 after round 1; the round-2 lanes measured 4-6/10 (HUD 7.5-8). Target 8+ on every scene, scored by a different model family on an absolute scale.
- Open after round 2 (lane notes notes/lanes/v3r2-look.md and v3r2-hud.md): small enemies still overlap into one mass around the hero; several hostile warning rings and beams compete with the hero on bright ground; lighting scores 5 in every scene; weapon effects read weakly in stills; a bright pool near the snow shop; pale stains under pickups; a dense combo panel; the boss objective can cover the crown; card stats small at couch distance.
- Hero detail is now chosen once per run (no rebuild when quality changes mid-run); a co-op drop-in keeps the detail picked at the start.

## Next steps
1. Independent re-score of the merged round 2 (`node scripts/agents/showcase.mjs shots/v3-r2`, 1080 and 720, then a review by a model family other than the author's; Codex wrote round 2).
2. Round 3 on the lowest criteria (lighting, crowd readability, effects hierarchy, hostile cue weight), two lanes at a time.
3. Review and merge `lane/g11-determinism`; then the Linux and macOS baselines (visual and balance) come from one run each.
4. Redeploy the Worker from `main`: `CI=1 npm run server:deploy` (routes for boss maker, community goals, hardcore, speedrun, replay scores, Abyss, ranked seasons).
5. Owner-only launch steps in docs/LAUNCH.md; real playtests; a native-speaker pass on Spanish and Brazilian Portuguese; re-capture the trailer masters.

## Known open items
- After `git pull` on a machine with existing node_modules, run `npm install` (or `npm run postinstall`): a guarded postinstall patch makes Three.js UUIDs use Web Crypto so model construction never consumes the seeded Math.random stream.
- The balance check (`npm run balance`) keeps a Linux baseline in tests/visual/linux/balance.json next to the macOS one in tests/visual/balance.json, like the visual baselines; both are refreshed from a run on that platform (CI artifact `balance-replay` for Linux).
- The macOS visual baselines (tests/visual/*.png) predate the v3 look; refresh them (`npm run visual -- --update`, then look at every image) before relying on a local visual run.
- Worktree checks that use the Vite dev server (`npm run visual`, `npm run shot`) need a real `node_modules` copy in the worktree (`cp -Rc`); a symlink makes Vite refuse the font files.
- The skilled bot reaches stage 4 on Normal in most runs (loop clears are on target); tune the early stages from real playtest data.
- Tests that fail only on an overloaded machine: host migration, the title-demo save test (`worldGame`).
- Launch items only the owner can do: docs/LAUNCH.md (Steam app and store page, Next Fest, Discord, code-signing certificates).

## Running the lanes (light on the shared Mac)
`scripts/agents/lane.sh <lane> <kind> <base-branch>` makes a worktree in `.agent-logs/wt/<lane>` and runs the brief through `~/.claude/tools/delegate.sh` (the owner's agent router, outside this repo); at most `MAX_LANES` (default 2) run at once, at background priority. Set `COMMON=<shared brief>`. Heavy checks run through `scripts/agents/lite.sh <command>` (efficiency cores, low priority, two test workers); `scripts/agents/budget.sh` shows the share of the Mac in use. Screenshots: `node scripts/agents/showcase.mjs <outDir> [--size WxH] [--only a,b]` (one GPU browser, Metal). `scripts/agents/gate.sh` runs every release check (heavy: only when the Mac is free).

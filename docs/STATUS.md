# Where InfiniShoot stands (updated 2026-12-13 evening, working until Thu 17 Dec)

Roadmap: docs/ROADMAP.md. Gate lane briefs: docs/parallel-builds/gates/. v3 north star, lane contract and round-1 briefs: docs/parallel-builds/v3/.

## Branches (all on GitHub)
- `main`: Gates 1-10 and v3 rounds 1-2 (PR #10, merged 2026-12-13; GitHub Pages and the Worker redeployed).
- `v3-int`: integration branch = main + v3 round 3 (`lane/v3r3-light`, `lane/v3r3-fx`).
- Ready to merge into `v3-int`: `lane/g11-det2` (the determinism lane plus its review fixes; shifts the balance numbers on purpose, see notes/lanes/g11-det2.md) and `lane/g11-lang` (native-quality Spanish and Brazilian Portuguese pass).

## v3 visual leap: state on 2026-12-13
- Round 3 lanes self-scored 6-8 per scene (lighting) and 6-7 (effects and readability); an independent re-score by another model family follows the round-3 screenshots (`shots/v3-r3`).
- Still open after round 3 (lane notes notes/lanes/v3r3-light.md and v3r3-fx.md): dense magma and snow scenes where hostile rings and beams cross the hero, the snow stage reads dark and blue, the title scene, LOW performance not re-measured, level-up card fit not checked by eye.

## Next steps
1. Merge `lane/g11-det2` and `lane/g11-lang` into `v3-int`; run typecheck, tests and smoke once; refresh the macOS visual baselines for the round-3 look (`npm run visual -- --update`, look at every image).
2. Independent re-score of round 3 (brief .agent-logs/briefs/review-v3r3-visual.md, AUTHOR=gpt), then round 4 on the lowest criteria, two lanes at a time.
3. PR `v3-int` -> `main`: CI needs new Linux visual and balance baselines from the run's artifacts (`visual-diffs`, `balance-replay` into tests/visual/linux/); look at them before committing.
4. Owner-only launch steps in docs/LAUNCH.md; real playtests; re-capture the trailer masters.

## Known open items
- After `git pull` on a machine with existing node_modules, run `npm install` (or `npm run postinstall`): a guarded postinstall patch makes Three.js UUIDs use Web Crypto so model construction never consumes the seeded Math.random stream.
- The balance check (`npm run balance`) keeps a Linux baseline in tests/visual/linux/balance.json next to the macOS one in tests/visual/balance.json, like the visual baselines; both are refreshed from a run on that platform (CI artifact `balance-replay` for Linux).
- Worktree checks that use the Vite dev server (`npm run visual`, `npm run shot`) need a real `node_modules` copy in the worktree (`cp -Rc`); a symlink makes Vite refuse the font files.
- The skilled bot reaches stage 4 on Normal in most runs (loop clears are on target); tune the early stages from real playtest data.
- Tests that fail only on an overloaded machine: host migration, the title-demo save test (`worldGame`).
- Launch items only the owner can do: docs/LAUNCH.md (Steam app and store page, Next Fest, Discord, code-signing certificates).

## Running the lanes (light on the shared Mac)
`scripts/agents/lane.sh <lane> <kind> <base-branch>` makes a worktree in `.agent-logs/wt/<lane>` and runs the brief through `~/.claude/tools/delegate.sh` (the owner's agent router, outside this repo); at most `MAX_LANES` (default 2) run at once, at background priority. Set `COMMON=<shared brief>`. Heavy checks run through `scripts/agents/lite.sh <command>` (efficiency cores, low priority, two test workers); `scripts/agents/budget.sh` shows the share of the Mac in use. Screenshots: `node scripts/agents/showcase.mjs <outDir> [--size WxH] [--only a,b]` (one GPU browser, Metal). `scripts/agents/gate.sh` runs every release check (heavy: only when the Mac is free).

# Where the 10 gates stand (updated 2026-12-10)

Roadmap: docs/ROADMAP.md. Lane briefs (one per piece of work, plus the shared `_common*.md`): docs/parallel-builds/gates/.

## Branches (all on GitHub)
`main` <- `gates345` <- `gates67` <- `gates8910`; each later branch already contains the earlier ones.

| Gate | State |
|---|---|
| 1-5 | Merged to `main` (PR #5, #6, #7). Online server deployed from `main` (Gates 3-5 added no server changes). |
| 6, 7 | `gates67`, complete: `g6-models` merged 2026-12-10 (art bible, 11 heroes with painted faces, 12 refreshed enemies, procedural animation; reviewed twice by Codex). |
| 8, 9 | Built on `gates8910`. |
| 10 | On `gates8910`: `g10-launch`, `g10-trailer` (capture rig fixed after review; the 2.1 GB picture masters on the owner's Mac were captured before the one-step-per-frame fix, so re-capture before editing the trailer) and `g10-polish` (seven languages re-translated and re-checked, subtitles, colour-blind presets, fire remapping) merged. Running: `g10-balance` (final difficulty pass) and `g10-stability` (soak growth, flaky secrets test, seed-25 portal stall). |

Skilled bot on the merged `gates8910` (before the balance lane): Normal clears 23/40 loops (57.5%), inside the 40-60% target.

## Next steps
1. Review and merge `lane/g10-balance` and `lane/g10-stability` into `gates8910`.
2. `scripts/agents/gate.sh` on `gates8910` on an idle machine (`bench:real` must pass all 62 rows in one sweep), refresh visual baselines (macOS here, Linux from the CI artifact `visual-diffs`).
3. PR `gates67` -> `main`, then PR `gates8910` -> `main`; then one server redeploy from `main` (`CI=1 npm run server:deploy`: new routes for boss maker, community goals, hardcore, speedrun, replay scores, Abyss, ranked seasons).
4. A native-speaker pass on Spanish and Brazilian Portuguese (sampled error rate 5-9% before the last 64 fixes).

## Known open items
- After `git pull` on a machine with existing node_modules, run `npm install` (or `npm run postinstall`): a guarded postinstall patch makes Three.js UUIDs use Web Crypto so model construction never consumes the seeded Math.random stream.
- tests/secrets.test.ts occasionally fails beside other tests and passes alone (lane g10-stability is fixing it).
- Gate targets that need real players (first-time clear rate, "deaths feel fair", build diversity, playtime, Ascension reach) come from playtest telemetry.
- Tests that fail only on an overloaded machine: host migration, the title-demo save test.
- Launch items only the owner can do: docs/LAUNCH.md (Steam app and store page, Next Fest, Discord, code-signing certificates).

## Running the lanes
`scripts/agents/lane.sh <lane> <kind> <base-branch>` makes a worktree in `.agent-logs/wt/<lane>` and runs the brief through `~/.claude/tools/delegate.sh` (the owner's agent router, outside this repo). Set `COMMON=<shared brief>` (for a paused lane use the `*r.md` variant, which tells it to continue from its WIP commit). `scripts/agents/wait-lanes.sh <lanes...>` returns when one finishes. `scripts/agents/gate.sh` runs every release check.

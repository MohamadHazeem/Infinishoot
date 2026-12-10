# Where the 10 gates stand (updated 2026-12-10)

Roadmap: docs/ROADMAP.md. Lane briefs (one per piece of work, plus the shared `_common*.md`): docs/parallel-builds/gates/.

## Branches (all on GitHub)
`main` <- `gates345` <- `gates67` <- `gates8910`; each later branch already contains the earlier ones.

| Gate | State |
|---|---|
| 1, 2 | Merged to `main` (PR #5, PR #6). Online server deployed from `main`. |
| 3-5 | `gates345`, PR #7: screenshots reviewed and Linux baselines taken from CI on 2026-12-10; auto-merge on, merges when CI passes. |
| 6 | Built on `gates67`. `g6-models` (art bible, model refresh, procedural animation) running on Gemini since 2026-12-10, worktree `.agent-logs/wt/g6-models`. |
| 7 | Built on `gates67`. |
| 8, 9 | Built on `gates8910`. |
| 10 | `g10-launch` merged. `lane/g10-trailer` (capture rig, press kit, 30 press stills) under independent review; its 2.1 GB of picture masters exist only in `.agent-logs/wt/g10-trailer/shots/g10-trailer/frames` on the owner's Mac (re-run the capture scripts elsewhere). `g10-polish` and `g10-balance` running on Codex since 2026-12-10. |

Found on 2026-12-10: `gates67` and `gates8910` were missing the tail of `gates345` (the Gates 3-5 balance pass, readability fixes, PLAN.md, baselines). Both now contain it (merge commits ec22b67 and aa14302); the Gate 6 perf toast change gave way to the Gates 3-5 toast behaviour. The earlier "Normal 75-85%" figure on `gates8910` predates that merge.

## Next steps
1. When PR #7 merges: merge `main` into `gates67` and `gates8910`.
2. Review and merge `lane/g6-models` into `gates67`, then `gates67` into `gates8910`.
3. Review and merge `lane/g10-trailer`, `lane/g10-polish` and `lane/g10-balance` into `gates8910`.
4. `scripts/agents/gate.sh` on `gates8910`, refresh visual baselines (macOS here, Linux from the CI artifact `visual-diffs`).
5. PRs for `gates67` and `gates8910`, then one server redeploy from `main` (`CI=1 npm run server:deploy`: new routes for boss maker, community goals, hardcore, speedrun, replay scores, Abyss, ranked seasons).

## Known open items
- Gate targets that need real players (first-time clear rate, "deaths feel fair", build diversity, playtime, Ascension reach) come from playtest telemetry.
- Tests that fail only on an overloaded machine: host migration, the title-demo save test.
- Launch items only the owner can do: docs/LAUNCH.md (Steam app and store page, Next Fest, Discord, code-signing certificates).

## Running the lanes
`scripts/agents/lane.sh <lane> <kind> <base-branch>` makes a worktree in `.agent-logs/wt/<lane>` and runs the brief through `~/.claude/tools/delegate.sh` (the owner's agent router, outside this repo). Set `COMMON=<shared brief>` (for a paused lane use the `*r.md` variant, which tells it to continue from its WIP commit). `scripts/agents/wait-lanes.sh <lanes...>` returns when one finishes. `scripts/agents/gate.sh` runs every release check.

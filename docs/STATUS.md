# Where the 10 gates stand (updated 2026-12-10, evening)

Roadmap: docs/ROADMAP.md. Lane briefs (one per piece of work, plus the shared `_common*.md`): docs/parallel-builds/gates/.

## Branches (all on GitHub)
`main` <- `gates345` <- `gates67` <- `gates8910`; each later branch already contains the earlier ones.

| Gate | State |
|---|---|
| 1-7 | Merged to `main` (PR #5, #6, #7, #8). Online server deployed from `main` before Gates 8-10 (Gates 3-7 added no server routes). |
| 8-10 | `gates8910`, PR #9 open: every lane merged and reviewed; `scripts/agents/gate.sh` passes except the visual check, whose macOS baselines are refreshed; Linux baselines come from PR #9's CI artifact `visual-diffs`. |

## Next steps
1. Take PR #9's Linux visual baselines (review them), push, let it merge.
2. Redeploy the Worker from `main`: `CI=1 npm run server:deploy` (routes for boss maker, community goals, hardcore, speedrun, replay scores, Abyss, ranked seasons).
3. Owner-only launch steps in docs/LAUNCH.md (Steam app and store page, Next Fest, Discord, code-signing certificates).
4. Real playtests (telemetry is live), a native-speaker pass on Spanish and Brazilian Portuguese, re-capture the trailer masters (`node scripts/capture/capture.mjs`) before editing the trailer.

## Known open items
- After `git pull` on a machine with existing node_modules, run `npm install` (or `npm run postinstall`): a guarded postinstall patch makes Three.js UUIDs use Web Crypto so model construction never consumes the seeded Math.random stream.
- Worktree checks that use the Vite dev server (`npm run visual`, `npm run shot`) need a real `node_modules` copy in the worktree (`cp -Rc`); a symlink makes Vite refuse the font files.
- The skilled bot reaches stage 4 on Normal in most runs (loop clears are on target); tune the early stages from real playtest data.
- Gate targets that need real players (first-time clear rate, "deaths feel fair", build diversity, playtime, Ascension reach) come from playtest telemetry.
- Tests that fail only on an overloaded machine: host migration, the title-demo save test.
- Launch items only the owner can do: docs/LAUNCH.md (Steam app and store page, Next Fest, Discord, code-signing certificates).

## Running the lanes
`scripts/agents/lane.sh <lane> <kind> <base-branch>` makes a worktree in `.agent-logs/wt/<lane>` and runs the brief through `~/.claude/tools/delegate.sh` (the owner's agent router, outside this repo). Set `COMMON=<shared brief>` (for a paused lane use the `*r.md` variant, which tells it to continue from its WIP commit). `scripts/agents/wait-lanes.sh <lanes...>` returns when one finishes. `scripts/agents/gate.sh` runs every release check.

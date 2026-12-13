#!/bin/bash
# lane.sh <lane> <kind> [base-branch]
# One builder per lane in its own git worktree (.agent-logs/wt/<lane>, branch lane/<lane>), briefed from
# .agent-logs/briefs/_common.md + <lane>.md, logging to .agent-logs/<lane>.log. The job is routed by the shared
# ~/.claude/tools/delegate.sh (kind: code | build | design | ui | local | verify | review; it picks the pool,
# model and speed tier). Everything under .agent-logs/ is git-ignored.
# Remove with: git worktree remove .agent-logs/wt/<lane> && git branch -d lane/<lane>
set -e
# Codex lanes here run outside the Codex sandbox (user approved for 3D lanes, 5 Dec 2026): inside it macOS blocks
# Chromium/Chrome for Testing, every screenshot, bench or co-op run crashes it, and each crash puts a
# "quit unexpectedly" dialog on the owner's screen (about 10 a minute with six lanes, 12 Dec 2026).
export CODEX_UNSANDBOXED=${CODEX_UNSANDBOXED:-1}
# The owner's Mac is shared with other projects (user, 13 Dec 2026): at most MAX_LANES lanes at once (default 2), each
# under a background QoS clamp with small worker pools (see lite.sh); scripts/agents/budget.sh shows the share used.
export TEST_JOBS=${TEST_JOBS:-2} SKILLBOT_JOBS=${SKILLBOT_JOBS:-2} UV_THREADPOOL_SIZE=${UV_THREADPOOL_SIZE:-2}
# ROOT is the main checkout (also when this script runs from a worktree), so lanes and briefs live in one place.
L=$1; K=$2; ROOT="$(cd "$(dirname "$0")" && cd "$(dirname "$(git rev-parse --git-common-dir)")" && pwd)"; BASE=${3:-$(git -C "$ROOT" branch --show-current)}
WT="$ROOT/.agent-logs/wt/$L"
cd "$ROOT"
live=0; for f in .agent-logs/*.pid; do [ -f "$f" ] && ps -o command= -p "$(cat "$f")" 2>/dev/null | grep -q delegate.sh && live=$((live + 1)); done
[ "$live" -lt "${MAX_LANES:-2}" ] || { echo "refused: $live lanes already running (MAX_LANES=${MAX_LANES:-2})"; exit 3; }
[ -d "$WT" ] || { git worktree add -q "$WT" -b "lane/$L" "$BASE"; cp -Rc node_modules "$WT/node_modules"; }
B=.agent-logs/briefs; [ -f "$B/$L.md" ] || B=docs/parallel-builds/gates  # committed copies on a fresh machine
{ sed "s/<LANE>/$L/g" "$B/${COMMON:-_common.md}"; echo; cat "$B/$L.md"; } > "$WT/.lane-brief.md"
nohup taskpolicy -c background nice -n 10 perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV' "$HOME/.claude/tools/delegate.sh" "$K" "$WT" "$WT/.lane-brief.md" "$ROOT/.agent-logs/$L.log" --add-dir "$ROOT/.git" \
  > "$ROOT/.agent-logs/$L.delegate.log" 2>&1 &
echo "$!" > "$ROOT/.agent-logs/$L.pid"
echo "launched $L ($K) pid $! in $WT"

#!/bin/bash
# lite.sh <command...>: run a job politely so the owner's other work keeps the Mac (user, 13 Dec 2026: stay within
# 10-20% of the machine, two or three lanes at a time). Background QoS clamp (efficiency cores, throttled disk I/O;
# every child inherits it), lowest CPU priority and small worker pools. The PID is recorded for budget.sh.
COMMON="$(git -C "$(dirname "$0")" rev-parse --git-common-dir)"; ROOT="$(cd "$(dirname "$0")" && cd "$(dirname "$COMMON")" && pwd)"
export TEST_JOBS=${TEST_JOBS:-2} SKILLBOT_JOBS=${SKILLBOT_JOBS:-2} UV_THREADPOOL_SIZE=${UV_THREADPOOL_SIZE:-2}
mkdir -p "$ROOT/.agent-logs" && echo $$ >> "$ROOT/.agent-logs/lite.pids"
exec taskpolicy -c background nice -n 15 "$@"

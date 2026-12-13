#!/bin/bash
# budget.sh: share of the Mac used right now by lite.sh jobs and lanes (and everything they started), plus the load.
COMMON="$(git -C "$(dirname "$0")" rev-parse --git-common-dir)"; ROOT="$(cd "$(dirname "$0")" && cd "$(dirname "$COMMON")" && pwd)"
F="$ROOT/.agent-logs/lite.pids"; [ -f "$F" ] && { for p in $(sort -u "$F"); do kill -0 "$p" 2>/dev/null && echo "$p"; done > "$F.tmp"; mv "$F.tmp" "$F"; }
roots=$(cat "$F" "$ROOT"/.agent-logs/*.pid 2>/dev/null | sort -u | tr '\n' ' ')
ps -Ao pid=,ppid=,pcpu=,rss= | awk -v roots="$roots" -v n="$(sysctl -n hw.ncpu)" '
  BEGIN { k = split(roots, r, " "); for (i = 1; i <= k; i++) mine[r[i]] = 1 }
  { pid[NR] = $1; pp[$1] = $2; cpu[$1] = $3; rss[$1] = $4 }
  END { for (i = 1; i <= NR; i++) { p = pid[i]; q = p; while (q > 1) { if (q in mine) { c += cpu[p]; m += rss[p]; j++; break } q = pp[q] } }
        printf "InfiniShoot jobs: %.0f%% CPU = %.1f%% of the Mac (%d cores), %d processes, %.1f GB\n", c, c / n, n, j, m / 1048576 }'
echo "machine load: $(sysctl -n vm.loadavg)"

#!/bin/sh
# Stand-in for the AI GPU lock (INF-38: AI ticket 19 is not built yet): an atomic mkdir in the runtime dir.
# It excludes other roadmap runs that use this hook, nothing else; the operator keeps other GPU jobs off.
# Only the run that holds the lock can release it.
# Usage: gpu-lock.sh acquire|release <run-id>
set -eu
lock="${XDG_RUNTIME_DIR:-/tmp}/roadmap-gpu.lock"
case "$1" in
  acquire) mkdir "$lock" 2>/dev/null || { echo "GPU lock held: $(cat "$lock/owner" 2>/dev/null)" >&2; exit 1; }; echo "$2" > "$lock/owner"; echo "acquired $lock for $2" ;;
  release)
    [ -d "$lock" ] || { echo "GPU lock not held" >&2; exit 1; }
    owner=$(cat "$lock/owner" 2>/dev/null || true)
    [ "$owner" = "$2" ] || { echo "GPU lock held by '$owner', not $2: not released" >&2; exit 1; }
    rm -f "$lock/owner"; rmdir "$lock"; echo "released $lock" ;;
  *) echo "usage: gpu-lock.sh acquire|release <run-id>" >&2; exit 2 ;;
esac

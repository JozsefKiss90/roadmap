#!/bin/sh
# Stand-in for the AI GPU lock (INF-38: AI ticket 19 is not built yet): an atomic mkdir in the runtime dir.
# It excludes other roadmap runs that use this hook, nothing else; the operator keeps other GPU jobs off.
# Usage: gpu-lock.sh acquire|release <run-id>
set -eu
lock="${XDG_RUNTIME_DIR:-/tmp}/roadmap-gpu.lock"
case "$1" in
  acquire) mkdir "$lock" 2>/dev/null || { echo "GPU lock held: $(cat "$lock/owner" 2>/dev/null)" >&2; exit 1; }; echo "$2 $$" > "$lock/owner"; echo "acquired $lock for $2" ;;
  release) rm -rf "$lock"; echo "released $lock" ;;
  *) echo "usage: gpu-lock.sh acquire|release <run-id>" >&2; exit 2 ;;
esac

#!/usr/bin/env bash
# PRACTICAL FEASIBILITY PROBE (programme reset 2026-12-14). Not a formal measurement: no KEEP follows from it.
# One run of one task under one practical profile, then the sandboxed evaluation, capture and the run record.
#   TO/practical/probe.sh <profile-dir> <task-id> <run-id> [full]     (full: all gates, G-H5 included)
# Runs without Claude. Appends one line to ~/.local/state/token-optimisation/practical/probes.tsv.
set -uo pipefail
cd "$(dirname "$0")/../.."
profile=$1 task=$2 id=$3 gates=TO/jarvis/gate-checks.practical.json
[[ ${4:-} == full ]] && gates=TO/jarvis/gate-checks.json
state=$HOME/.local/state/token-optimisation
runs=$state/runs out=$state/practical
mkdir -p "$out"
export LLAMA_API_KEY=$(cat "$HOME/.config/llama/api-key")
ak() { node --experimental-strip-types --disable-warning=ExperimentalWarning agentkit/src/cli.ts "$@"; }
log() { echo "$(date -Is) $*" | tee -a "$out/machine-time.log"; }
log "start $id ($profile, $task)"
ak run task --config "$profile/runner.json" --task "TO/jarvis/tasks/$task.json" --arm "$profile/arm.json" --run-id "$id" --experiment practical-2026-12-14 --cache-mode session_switch > "$out/$id.run.log" 2>&1
log "agent end $id exit $?"
ak eval --task "TO/jarvis/tasks/$task.json" --run "$runs/$id" --policy .scratch/token-optimisation/isolation/workstation-policy.json \
  --fixtures-repo ../roadmap-fixtures --fixtures-ref token-optimisation/fixtures --gate-checks "$gates" > "$out/$id.eval.log" 2>&1
log "eval end $id exit $?"
ak collect capture "$runs/$id" --config "$profile/collect.json" > "$out/$id.capture.log" 2>&1
ak collect rebuild "$runs/$id/raw" --out "$runs/$id/run.json" >> "$out/$id.capture.log" 2>&1
python3 TO/practical/summary.py "$runs/$id" "$profile" | tee -a "$out/probes.tsv"
log "done $id"

#!/usr/bin/env bash
# PRACTICAL SPRINT queue: runs "profile task run-id [full]" lines from a file, one at a time, without Claude.
# Before each run it waits while a desktop browser or Playwright process is running (the AI GPU lock would
# refuse), and it stops when the sprint deadline (epoch seconds in $out/deadline) is less than
# $MIN_LEFT seconds away (default 2400), so the six-hour ceiling holds.
set -uo pipefail
cd "$(dirname "$0")/../.."
out=$HOME/.local/state/token-optimisation/practical
deadline=$(cat "$out/deadline")
while read -r profile task id full; do
  [[ -z ${profile:-} || $profile == \#* ]] && continue
  while pgrep -x firefox >/dev/null || pgrep -x chrome >/dev/null || pgrep -f chrome-headless >/dev/null; do
    [[ -f $out/waiting ]] || { echo "$(date -Is) waiting: a browser is running" >> "$out/machine-time.log"; touch "$out/waiting"; }
    sleep 20
  done
  rm -f "$out/waiting"
  left=$(( deadline - $(date +%s) ))
  (( left < ${MIN_LEFT:-2400} )) && { echo "$(date -Is) budget: $left s left, $id not started" | tee -a "$out/machine-time.log"; exit 3; }
  TO/practical/probe.sh "$profile" "$task" "$id" $full
done < "$1"

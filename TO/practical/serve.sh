#!/usr/bin/env bash
# PRACTICAL SPRINT: serve Qwen3.8 for probes through the llama-qwen38 user unit (the token ledger reads that
# unit's journal), with optional extra llama-server arguments as a RUNTIME drop-in under
# $XDG_RUNTIME_DIR/systemd/user (gone at reboot or with --reset). No file in ~/AI or ~/.config changes.
#   TO/practical/serve.sh [extra llama-server args...]     start or restart with these args (none: stock)
#   TO/practical/serve.sh --reset                          remove the drop-in and stop the unit
set -euo pipefail
out=$HOME/.local/state/token-optimisation/practical
dir=${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/systemd/user/llama-qwen38.service.d
systemctl --user stop llama-qwen38-p 2>/dev/null || true
systemctl --user stop llama-qwen38 2>/dev/null || true
rm -f "$dir/practical-probe.conf"
if [[ ${1:-} == --reset ]]; then systemctl --user daemon-reload; echo "$(date -Is) serving reset" >> "$out/machine-time.log"; exit 0; fi
if (( $# > 0 )); then
  mkdir -p "$dir"
  printf '[Service]\nExecStart=\nExecStart=%s %s %s\n' "$HOME/AI/tools/llama-launch.sh" "$HOME/AI/profiles/local-qwen38.env" "$*" > "$dir/practical-probe.conf"
fi
systemctl --user daemon-reload
systemctl --user start llama-qwen38
echo "$(date -Is) serving variant on llama-qwen38: [${*:-stock}] $(systemctl --user show -p ExecStart llama-qwen38 | grep -o 'argv\[\]=[^;]*')" >> "$out/machine-time.log"
"$HOME/AI/tools/llama-health.sh" "$HOME/AI/profiles/local-qwen38.env" 300

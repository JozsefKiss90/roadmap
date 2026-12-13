#!/usr/bin/env bash
# PRACTICAL SPRINT: (re)start the probe serving unit llama-qwen38-p with the AI launcher and the
# local-qwen38 profile, plus extra llama-server arguments (the serving variable of a probe). No file in ~/AI changes.
#   TO/practical/serve.sh [extra llama-server args...]
set -euo pipefail
out=$HOME/.local/state/token-optimisation/practical
systemctl --user stop llama-qwen38-p 2>/dev/null || true
for i in $(seq 30); do systemctl --user is-active -q llama-qwen38-p || break; sleep 1; done
systemd-run --user --unit=llama-qwen38-p --collect "$HOME/AI/tools/llama-launch.sh" "$HOME/AI/profiles/local-qwen38.env" "$@"
echo "$(date -Is) serving variant: [${*:-stock}]" >> "$out/machine-time.log"
"$HOME/AI/tools/llama-health.sh" "$HOME/AI/profiles/local-qwen38.env" 300

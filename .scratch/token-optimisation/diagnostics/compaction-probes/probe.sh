#!/bin/sh
# Generic probe runner for the OpenCode 2.4.5 compaction probes. CPU only: OpenCode talks to stub2.py on loopback.
# A private HOME and XDG_* tree is created under runs/<name>/home, so no global OpenCode config or data is touched.
#
# Usage: probe.sh <name> <port> <script.json> <config-patch.json|-> <timeout-seconds> <prompt> [serial] [second prompt]
#   <config-patch.json>  JSON merged over the CFG-E0 copy (top-level keys replaced; "_model_limit" patches the
#                        model's limit, "_model" patches the model entry, "_provider_settings" the provider settings).
#   serial               the literal word "serial" makes the stub single-slot.
#   second prompt        if given, a second `opencode run --session <id>` turn is sent in the same session.
# Output: runs/<name>/{requests.jsonl,events.jsonl,transcript.jsonl,opencode.stderr,db.json,summary.txt,config.json}
set -eu
here=$(cd "$(dirname "$0")" && pwd)
name=$1; port=$2; script=$3; patch=$4; tmo=$5; prompt=$6; serial=${7:-}; prompt2=${8:-}
E0=${E0_CONFIG:-$HOME/Code/roadmap/TO/profiles/E0/home/.config/opencode/opencode.json}
OC=${OPENCODE_BIN:-$HOME/.opencode/bin/opencode}
out="$here/runs/$name"
rm -rf "$out"; mkdir -p "$out/home/.config/opencode" "$out/work"
python3 - "$E0" "$out/home/.config/opencode/opencode.json" "$port" "$patch" <<'PY'
import json, sys
cfg = json.load(open(sys.argv[1]))
prov = cfg["providers"]["local-qwen38"]
prov["settings"]["baseURL"] = f"http://127.0.0.1:{sys.argv[3]}/v1"
cfg["permissions"].append({"action": "shell", "resource": "seq *", "effect": "allow"})
if sys.argv[4] != "-":
    patch = json.load(open(sys.argv[4]))
    model = prov["models"]["qwen38-27b"]
    model["limit"].update(patch.pop("_model_limit", {}))
    model.update(patch.pop("_model", {}))
    prov["settings"].update(patch.pop("_provider_settings", {}))
    prov["models"].update(patch.pop("_provider_models", {}))
    for k, v in patch.pop("_providers", {}).items():
        cfg["providers"][k] = v
    cfg.update(patch)
json.dump(cfg, open(sys.argv[2], "w"), indent=2)
PY
cp "$out/home/.config/opencode/opencode.json" "$out/config.json"
cp "$script" "$out/script.json"
# work tree: 40 files of ~8,000 characters (about 2,000 tokens) each, with a distinct marker per file
python3 - "$out/work" <<'PY'
import sys
for i in range(1, 41):
    with open(f"{sys.argv[1]}/f{i:02d}.txt", "w") as fh:
        fh.write(f"FILE-MARKER-{i:02d}\n" + "".join(f"f{i:02d} line {j:04d} lorem ipsum dolor sit amet consectetur\n" for j in range(1, 161)))
PY
printf '%s\n' "PROBE-AGENTS-MD-MARKER: always answer tersely." > "$out/work/AGENTS.md"
if [ -n "${PROBE_STATE0:-}" ]; then printf '%s\n' "$PROBE_STATE0" > "$out/work/STATE.md"; fi   # optional pre-existing STATE.md
: > "$out/requests.jsonl"; : > "$out/events.jsonl"
python3 "$here/stub2.py" --port "$port" --log "$out/requests.jsonl" --events "$out/events.jsonl" --script "$script" ${serial:+--serial} 2> "$out/stub.stderr" &
stub=$!
trap 'kill "$stub" 2>/dev/null || true' EXIT
sleep 1
cd "$out/work" && git init -q
h="$out/home"
run() {
  env -i HOME="$h" PATH="$(dirname "$OC"):/usr/bin:/bin" XDG_CONFIG_HOME="$h/.config" XDG_DATA_HOME="$h/.local/share" \
    XDG_CACHE_HOME="$h/.cache" XDG_STATE_HOME="$h/.local/state" LLAMA_API_KEY=stub \
    OPENCODE_DISABLE_MODELS_FETCH=1 OPENCODE_DISABLE_AUTOUPDATE=1 ${PROBE_ENV:-} \
    timeout "$tmo" "$OC" run --standalone --archived --format json ${LOGFLAGS---print-logs --log-level ${LOGLEVEL:-debug}} "$@"
}
date +%s.%N > "$out/t_start"
run --title "probe-$name" "$prompt" > "$out/transcript.jsonl" 2> "$out/opencode.stderr" || echo "exit=$?" > "$out/exit1"
date +%s.%N > "$out/t_end1"
if [ -n "$prompt2" ]; then
  sid=$(python3 -c "import json,sys; print(json.loads(open(sys.argv[1]).readline())['sessionID'])" "$out/transcript.jsonl")
  run --session "$sid" "$prompt2" > "$out/transcript2.jsonl" 2> "$out/opencode2.stderr" || echo "exit=$?" > "$out/exit2"
  date +%s.%N > "$out/t_end2"
fi
sleep 1
kill "$stub" 2>/dev/null || true
python3 "$here/dbdump.py" "$out" > "$out/summary.txt" 2>&1 || true
cat "$out/summary.txt"

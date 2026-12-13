#!/bin/sh
# Q1: which compaction keys does the binary accept? Each candidate block is merged into a copy of CFG-E0 in a private
# HOME and read back with `opencode debug config --standalone` (no model request is made).
# Output: config-validation/results.txt (the committed copy is config-validation-results.txt)
cd "$(dirname "$0")"; here=$(pwd)
OC=${OPENCODE_BIN:-$HOME/.opencode/bin/opencode}
E0=${E0_CONFIG:-$HOME/Code/roadmap/TO/profiles/E0/home/.config/opencode/opencode.json}
h="$here/config-validation/home"; rm -rf "$here/config-validation"; mkdir -p "$h/.config/opencode" "$here/config-validation/work"
cd "$here/config-validation/work" && git init -q
t() {
  python3 -c 'import json,sys; c=json.load(open(sys.argv[1])); c.update(json.loads(sys.argv[3])); json.dump(c,open(sys.argv[2],"w"))' "$E0" "$h/.config/opencode/opencode.json" "$1"
  env -i HOME="$h" PATH="$(dirname "$OC"):/usr/bin:/bin" XDG_CONFIG_HOME="$h/.config" XDG_DATA_HOME="$h/.local/share" XDG_CACHE_HOME="$h/.cache" \
    XDG_STATE_HOME="$h/.local/state" LLAMA_API_KEY=stub OPENCODE_DISABLE_MODELS_FETCH=1 OPENCODE_DISABLE_AUTOUPDATE=1 \
    timeout 60 "$OC" debug config --standalone > "$here/config-validation/out.json" 2> "$here/config-validation/err.txt"; rc=$?
  python3 - "$1" "$rc" "$here/config-validation" <<'PY' | tee -a "$here/config-validation/results.txt"
import json, sys
d = sys.argv[3]; raw = open(d + "/out.json").read(); err = open(d + "/err.txt").read().strip()
try:
    docs = [x for x in json.loads(raw) if x.get("type") == "document"]
    res = {k: docs[0]["info"].get(k, "(key absent)") for k in json.loads(sys.argv[1])} if docs else "(no document entry)"
except ValueError:
    res = "(not JSON) " + raw[:200]
print(f"INPUT  {sys.argv[1]}\nPARSED {json.dumps(res)}   exit={sys.argv[2]} stderr={err[:200]!r}\n")
PY
}
t '{"compaction":{"auto":false,"background":false,"buffer":"20%","keep":{"tokens":1000}}}'
t '{"compaction":{"buffer":12000}}'
t '{"compaction":{"auto":false,"buffer":"100%"}}'
t '{"compaction":{"auto":"off","background":false}}'
t '{"compaction":{"background":false,"keep":{"tokens":"many"}}}'
t '{"compaction":{"auto":false,"prune":true}}'
t '{"compaction":{"auto":false,"tail_turns":3}}'
t '{"compaction":{"reserved":10000}}'
t '{"compaction":{"preserve_recent_tokens":1234}}'
t '{"compaction":{"auto":false,"model":"local-qwen38/qwen38-27b","prompt":"x","threshold":0.5,"bogus":1}}'
t '{"agents":{"compaction":{"model":"local-qwen38/qwen38-27b","system":"x","request":{"headers":{"x-a":"1"},"body":{"max_tokens":5}},"steps":1}}}'
t '{"agents":{"compaction":{"maxTokens":5,"prompt":"x","reasoningEffort":"low","temperature":0.1}}}'
rm -rf "$h" "$here/config-validation/work" "$here/config-validation/out.json" "$here/config-validation/err.txt"

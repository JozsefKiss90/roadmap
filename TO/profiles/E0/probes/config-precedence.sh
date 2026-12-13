#!/bin/sh
# OCO-06 / C-4: which file wins when opencode.json and opencode.jsonc coexist in one config folder?
# Offline (`opencode debug`, no model): both files define a provider model's name and an agent called
# `shared` with different descriptions, and each defines an agent of its own. Output: <out>/sources.json
# (`opencode debug config`), <out>/agents.json (`opencode debug agents`), <out>/verdict.json.
# Usage: config-precedence.sh <out-dir>
set -eu
out=$(mkdir -p "$1" && cd "$1" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/cfg/opencode" "$tmp/work"
for v in json jsonc; do
  cat > "$tmp/cfg/opencode/opencode.$v" <<JSON
{ "\$schema": "https://opencode.ai/config.json",
  "agents": { "only-$v": { "description": "only in opencode.$v", "mode": "primary", "prompt": "x" },
              "shared": { "description": "shared, from opencode.$v", "mode": "primary", "prompt": "x" } } }
JSON
done
cd "$tmp/work"
run() { env -i HOME="$tmp" PATH="$PATH" XDG_CONFIG_HOME="$tmp/cfg" XDG_DATA_HOME="$tmp/data" XDG_CACHE_HOME="$tmp/cache" XDG_STATE_HOME="$tmp/state" timeout 60 opencode "$@" --standalone; }
run debug config > "$out/sources.json"
run debug agents > "$out/agents.json"
python3 - "$out" "$tmp" <<'PY'
import json, sys
out, tmp = sys.argv[1], sys.argv[2]
sources = json.load(open(f"{out}/sources.json"))
agents = json.load(open(f"{out}/agents.json"))
by = {a.get("id") or a.get("name"): a for a in (agents if isinstance(agents, list) else agents.get("agents", []))}
v = {
    "load_order": [s["path"].replace(tmp, "<tmp>") for s in sources if s.get("type") == "document"],
    "only_json_present": "only-json" in by,
    "only_jsonc_present": "only-jsonc" in by,
    "shared_description": by.get("shared", {}).get("description"),
}
v["answer"] = ("both files are loaded and merged, opencode.json first and then opencode.jsonc; on a key both set, "
               "opencode.jsonc wins") if v["only_json_present"] and v["only_jsonc_present"] and v["shared_description"] == "shared, from opencode.jsonc" else "UNEXPECTED: see agents.json"
json.dump(v, open(f"{out}/verdict.json", "w"), indent=2)
print(json.dumps(v, indent=2))
PY

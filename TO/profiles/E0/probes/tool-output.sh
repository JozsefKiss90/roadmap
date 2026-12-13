#!/bin/sh
# OCO-06 / research.md §5 Q2: is `tool_output.max_*` applied before the model sees a tool result, or only
# when it is stored? E0's config, pointed at the scripted stub (no model, no GPU), with a cap of 100
# lines / 4096 bytes added. The stub asks for one shell call printing 5,000 lines, then logs what
# OpenCode sends back. Output: <out>/requests.jsonl (every request as sent), <out>/transcript.jsonl
# (`opencode run --format json`, the stored parts), <out>/verdict.json.
# Usage: tool-output.sh <out-dir> [port]
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=$(mkdir -p "$1" && cd "$1" && pwd)
port=${2:-18182}
tmp=$(mktemp -d)
trap 'kill "$stub" 2>/dev/null || true; rm -rf "$tmp"' EXIT
mkdir -p "$tmp/home/.config/opencode" "$tmp/work"
python3 - "$here/../home/.config/opencode/opencode.json" "$tmp/home/.config/opencode/opencode.json" "$port" <<'PY'
import json, sys
cfg = json.load(open(sys.argv[1]))
cfg["providers"]["local-qwen38"]["settings"]["baseURL"] = f"http://127.0.0.1:{sys.argv[3]}/v1"
cfg["tool_output"] = {"max_lines": 100, "max_bytes": 4096}
cfg["permissions"].append({"action": "shell", "resource": "seq *", "effect": "allow"})
json.dump(cfg, open(sys.argv[2], "w"), indent=2)
PY
printf '%s\n' '[{"tool": "shell", "args": {"command": "seq 1 5000", "description": "Print 5000 lines"}}, {"text": "done"}]' > "$tmp/script.json"
: > "$out/requests.jsonl"
python3 "$here/stub_openai.py" --port "$port" --log "$out/requests.jsonl" --script "$tmp/script.json" &
stub=$!
sleep 1
cd "$tmp/work" && git init -q
env -i HOME="$tmp/home" PATH="$PATH" XDG_CONFIG_HOME="$tmp/home/.config" XDG_DATA_HOME="$tmp/home/.local/share" \
  XDG_CACHE_HOME="$tmp/home/.cache" XDG_STATE_HOME="$tmp/home/.local/state" LLAMA_API_KEY=stub \
  timeout 120 opencode run --standalone --archived --format json --title tool-output-probe "Run the command seq 1 5000." \
  > "$out/transcript.jsonl" 2> "$out/opencode.stderr" || true
python3 - "$out" <<'PY'
import json, sys
out = sys.argv[1]
reqs = [json.loads(l) for l in open(f"{out}/requests.jsonl") if l.strip()]
chat = [r for r in reqs if r.get("tools")]
tool_msgs = [m for r in chat for m in r.get("messages", []) if m.get("role") == "tool"]
def text(m):
    c = m.get("content")
    return c if isinstance(c, str) else "".join(p.get("text", "") for p in c or [] if isinstance(p, dict))
seen = text(tool_msgs[-1]) if tool_msgs else None
stored = None
for l in open(f"{out}/transcript.jsonl"):
    try: e = json.loads(l)
    except ValueError: continue
    part = e.get("part") or {}
    if part.get("type") == "tool" and part.get("state", {}).get("output") is not None:
        stored = part["state"]["output"]
full = "".join(f"{i}\n" for i in range(1, 5001))
v = {
    "cap": {"max_lines": 100, "max_bytes": 4096},
    "full_output": {"lines": 5000, "bytes": len(full)},
    "chat_requests": len(chat),
    "tools_offered": sorted(t.get("function", {}).get("name") for t in chat[0]["tools"]) if chat else [],
    "model_saw": None if seen is None else {"lines": seen.count("\n") + 1, "bytes": len(seen.encode()), "has_line_5000": "\n5000" in seen, "tail": seen[-300:]},
    "stored": None if stored is None else {"lines": stored.count("\n") + 1, "bytes": len(stored.encode()), "has_line_5000": "\n5000" in stored},
}
json.dump(v, open(f"{out}/verdict.json", "w"), indent=2)
print(json.dumps(v, indent=2))
PY

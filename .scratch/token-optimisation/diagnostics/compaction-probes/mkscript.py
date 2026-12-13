"""Write a stub script: read files f01..fNN one per chat step, then a final text. Usage: mkscript.py <n_files> [json-extra]
json-extra is merged over the default: {"chat_extra": {...per chat entry...}, "summary": [...], "final": "text", "per_step": 1}"""
import json, sys
n = int(sys.argv[1]); x = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
per = x.get("per_step", 1)
chat = []
i = 1
while i <= n:
    e = {"tools": [{"tool": "read", "args": {"path": f"f{j:02d}.txt"}} for j in range(i, min(n, i + per - 1) + 1)]}
    e.update(x.get("chat_extra", {})); e.update(x.get("chat_at", {}).get(str(len(chat) + 1), {}))
    chat.append(e); i += per
chat.append({"text": x.get("final", "PROBE-FINAL-ANSWER")})
print(json.dumps({"chat": chat, "summary": x.get("summary", [{}]), "other": [{"text": "probe title"}]}, indent=1))

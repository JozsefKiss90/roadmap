"""Show the messages of one logged request. Usage: showreq.py <run-dir> <n> [chars]"""
import json, sys
n = int(sys.argv[2]); lim = int(sys.argv[3]) if len(sys.argv) > 3 else 400
for l in open(f"{sys.argv[1]}/requests.jsonl"):
    r = json.loads(l)
    if r["n"] != n: continue
    b = r["body"]
    print({k: v for k, v in b.items() if k not in ("messages", "tools")}, "tools:", len(b.get("tools") or []))
    for i, m in enumerate(b["messages"]):
        c = m.get("content"); c = c if isinstance(c, str) else json.dumps(c)
        tc = [t["function"]["name"] + t["function"]["arguments"] for t in m.get("tool_calls", [])]
        head = c if len(c) <= lim else c[:lim // 2] + f" ...[{len(c)} chars]... " + c[-lim // 2:]
        print(f"[{i}] {m['role']} chars={len(c)} {tc if tc else ''}\n    " + head.replace("\n", "\n    "))

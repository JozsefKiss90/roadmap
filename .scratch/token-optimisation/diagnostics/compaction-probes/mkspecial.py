"""Stub scripts that mkscript.py cannot express. Usage: mkspecial.py <fell-behind|tail-too-long|statefile|statefile2>"""
import json, sys
name = sys.argv[1]
def rd(i, **kw):
    e = {"tool": "read", "args": {"path": f"f{i:02d}.txt"}}; e.update(kw); return e
def u(n): return {"prompt_tokens": n, "completion_tokens": 27}
if name in ("fell-behind", "tail-too-long", "fell-behind-inflight"):
    # CFG-E0 limits unchanged; reported usage is scripted; assistant replies 4..8 carry 40,000 characters of text each
    chat = [rd(1), rd(2, usage=u(30000)), rd(3, usage=u(56000))]
    big = [60000, 64000, 68000, 72000, 76000]
    if name == "tail-too-long": big[-1] = 110000
    for j, n in enumerate(big):
        chat.append(rd(4 + j, usage=u(n), text=f"BIG-ASSISTANT-TEXT-{4 + j} " + "x" * 40000))
    if name in ("fell-behind", "fell-behind-inflight"):
        chat += [rd(9, usage=u(100000)), rd(10, usage=u(110000))]
    chat += [rd(11), rd(12), {"text": "PROBE-FINAL-ANSWER"}]
elif name in ("statefile2", "statefile3"):
    # the agent rewrites AGENTS.md, an instruction file that already exists when the session starts
    def wr(m): return {"tool": "write", "args": {"path": "AGENTS.md", "content": f"PROBE-AGENTS-MD-MARKER: always answer tersely.\n{m}: task state written by the agent\n"}}
    chat = [wr("STATE-MARKER-A"), rd(1), rd(2), rd(3), wr("STATE-MARKER-B"), rd(4), rd(5), rd(6), rd(7), rd(8), rd(9), {"text": "PROBE-FINAL-ANSWER"}]
elif name in ("statefile", "statefile-slow"):
    def wr(m): return {"tool": "write", "args": {"path": "STATE.md", "content": f"{m}: task state written by the agent\n"}}
    chat = [wr("STATE-MARKER-A"), rd(1), rd(2), rd(3), wr("STATE-MARKER-B"), rd(4), rd(5), rd(6), rd(7), rd(8), rd(9), {"text": "PROBE-FINAL-ANSWER"}]
else:
    sys.exit("unknown")
if name in ("statefile3", "statefile-slow"):   # same as statefile2, but every reply is 1.5 s late so that the file watcher can fire between steps
    for e in chat: e["delay_headers"] = 1.5
summary = [{"delay_body": 60}, {}] if name == "fell-behind-inflight" else [{}]   # first summary still streaming when it is replaced
print(json.dumps({"chat": chat, "summary": summary, "other": [{"text": "t"}]}))

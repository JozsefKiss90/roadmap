"""Summarise one probe run: the stub's request/event log and what OpenCode stored in its SQLite database.
Usage: dbdump.py <run-dir> [--full]"""
import glob, json, sqlite3, sys
out = sys.argv[1]
full = "--full" in sys.argv
def short(s, n=220):
    s = s if isinstance(s, str) else json.dumps(s)
    return s if full or len(s) <= n else s[:n] + f"...[{len(s)} chars]"
ev = [json.loads(l) for l in open(f"{out}/events.jsonl") if l.strip()]
reqs = [json.loads(l) for l in open(f"{out}/requests.jsonl") if l.strip()]
byn = {}
for e in ev:
    byn.setdefault(e["n"], {})[e["event"]] = e
print("== stub requests (t = seconds since stub start)")
print(" (path/model shown when not /v1/chat/completions + local-qwen38)")
print(" n kind     k  arrive  slot    headers done    closed  est_prompt msgs tools max_tok usage(prompt/compl) finish")
for n in sorted(byn):
    d = byn[n]; a = d.get("arrive", {})
    def t(k): return f"{d[k]['t']:7.2f}" if k in d else "      -"
    u = d.get("done", {}).get("usage") or {}
    cl = d.get("client_closed")
    print(f"{n:2d} {a.get('kind',''):8s} {a.get('k',0):2d} {t('arrive')} {t('slot')} {t('headers')} {t('done')} {t('client_closed')} "
          f"{a.get('est_prompt',0):9d} {a.get('n_messages',0):4d} {a.get('n_tools',0):5d} {str(a.get('max_tokens')):>7s} "
          f"{u.get('prompt_tokens','-')}/{u.get('completion_tokens','-')} {d.get('done',{}).get('finish', d.get('done',{}).get('status',''))}"
          + (f"  CLIENT-CLOSED({cl.get('phase')})" if cl else "")
          + (f"  path={a.get('path')} model={a.get('model')}" if (a.get('path'), a.get('model')) != ("/v1/chat/completions", "local-qwen38") else ""))
t0wall = ev[0]["wall"] - ev[0]["t"] if ev else 0
for db in glob.glob(f"{out}/home/.local/share/opencode/**/opencode.db", recursive=True):
    c = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    print("== session_message rows (t = seconds since stub start, from time_created)")
    parts = {}
    for mid, ordinal, typ, call, data in c.execute("select message_id, ordinal, type, call_id, data from session_part order by message_id, ordinal"):
        parts.setdefault(mid, []).append((ordinal, typ, call, data))
    for mid, typ, seq, tc, tu, data in c.execute("select id, type, seq, time_created, time_updated, data from session_message order by seq"):
        d = json.loads(data)
        tok = d.get("tokens")
        extra = ""
        if typ == "assistant":
            extra = f"finish={d.get('finish')} tokens={json.dumps(tok)} model={d.get('model',{}).get('id')} agent={d.get('agent')}" + (f" error={short(d.get('error'))}" if d.get("error") else "")
        elif typ == "user":
            extra = "text=" + short(d.get("text", ""), 80)
        else:
            extra = short({k: v for k, v in d.items() if k != "time"}, 700)
        print(f"seq={seq:3d} t={tc/1000 - t0wall:7.2f} {mid[-8:]} {typ:10s} {extra}")
        for ordinal, ptyp, call, pdata in parts.get(mid, []):
            pd = json.loads(pdata)
            if ptyp == "tool":
                st = pd.get("state", pd)
                o = st.get("output") if isinstance(st, dict) else None
                desc = f"{pd.get('tool') or pd.get('name')} status={st.get('status') if isinstance(st, dict) else ''} input={short(st.get('input') if isinstance(st, dict) else '', 80)} output_chars={len(o) if isinstance(o, str) else (len(json.dumps(o)) if o is not None else None)} keys={sorted(pd.keys())}"
            else:
                desc = short(pd, 160)
            print(f"        part {ordinal} {ptyp:10s} {desc}")
    for r in c.execute("select tokens_input, tokens_output, tokens_reasoning, idle_outcome from session_v2"):
        print(f"== session_v2 totals: tokens_input={r[0]} tokens_output={r[1]} tokens_reasoning={r[2]} idle_outcome={r[3]}")
    chat_in = sum((byn[n].get("done", {}).get("usage") or {}).get("prompt_tokens", 0) for n in byn if byn[n].get("arrive", {}).get("kind") == "chat")
    summ_in = sum((byn[n].get("done", {}).get("usage") or {}).get("prompt_tokens", 0) for n in byn if byn[n].get("arrive", {}).get("kind") == "summary")
    print(f"   stub side: chat prompt tokens served={chat_in} summary prompt tokens served={summ_in} sum={chat_in + summ_in}")
    print("== other tables with rows")
    for (name,) in c.execute("select name from sqlite_master where type='table'"):
        n = c.execute(f'select count(*) from "{name}"').fetchone()[0]
        if n and name not in ("migration",): print(f"   {name}: {n}")

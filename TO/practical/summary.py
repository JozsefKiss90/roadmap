#!/usr/bin/env python3
"""One TSV line per practical probe run: id, profile, task, outcome, gates, M04 wall s, M06 generated,
M10 input (prompt_total), M08 evaluated, M13 compaction, M16 requests, M17 tool calls, M22 intervention."""
import json, os, sys
run, profile = sys.argv[1], os.path.basename(sys.argv[2].rstrip('/'))
r = json.load(open(os.path.join(run, 'run.json')))
m = r.get('measurements', {})
v = lambda k: m.get(k, {}).get('value')
try:
    e = json.load(open(os.path.join(run, 'raw', 'eval.json')))
    gates = ' '.join(f"{g}:{x['result']}" for g, x in sorted(e.get('gates', {}).items()))
except Exception as ex:
    gates = f'no eval.json ({ex.__class__.__name__})'
o = r.get('outcome', {})
print('\t'.join(str(x) for x in [os.path.basename(run), profile, (r.get('pins') or {}).get('task_id', '?'), o.get('status'), v('M01'), gates,
      v('M04'), v('M06'), v('M10'), v('M08'), v('M13'), v('M16'), v('M17'), v('M22'), (o.get('failure_reason') or '')[:160]]))

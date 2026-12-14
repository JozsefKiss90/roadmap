#!/usr/bin/env python3
"""Backfill for practical runs served by the transient unit llama-qwen38-p, whose journal the token ledger
does not read: the AI ledger's own parser over that unit's journal, between the run's start and agent-end
lines in machine-time.log. Prints run-id, requests, generated, prompt_total, evaluated, agent seconds."""
import json, os, subprocess, sys, tempfile
from datetime import datetime
rid = sys.argv[1]
out = os.path.expanduser('~/.local/state/token-optimisation/practical')
lines = open(f'{out}/machine-time.log').read().splitlines()
start = next(l.split()[0] for l in lines if l.endswith(f'start {rid}') or f'start {rid} (' in l)
end = next(l.split()[0] for l in lines if f'agent end {rid} ' in l)
j = subprocess.run(['journalctl', '--user', '-u', 'llama-qwen38-p', '--no-pager', '-o', 'short-iso-precise', '--since', start.replace('T', ' ')[:19], '--until', end.replace('T', ' ')[:19]], capture_output=True, text=True).stdout
with tempfile.NamedTemporaryFile('w', suffix='.log', delete=False) as f: f.write(j)
rows = [json.loads(x) for x in subprocess.run([sys.executable, os.path.expanduser('~/AI/tools/token-ledger.py'), '--json', '--from-file', f.name, '--service', 'llama-qwen38'], capture_output=True, text=True).stdout.splitlines() if x.strip()]
os.unlink(f.name)
s = lambda k: sum(int(r.get(k) or 0) for r in rows)
secs = (datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds()
print('\t'.join(map(str, [rid, 'backfill(journal llama-qwen38-p)', len(rows), s('generated'), s('prompt_total'), s('evaluated'), secs])))

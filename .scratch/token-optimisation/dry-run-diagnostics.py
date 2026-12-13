#!/usr/bin/env python3
"""Dry-run diagnostics (ticket 19 review, 2026-12-13): the numbers in dry-run-diagnostics.md.

Read-only over the raw evidence of the four dry runs (ledger rows in raw/capture.json, the OpenCode
run database, raw/runner.json). Prints counts and durations only: no prompt, reasoning or tool text.
Token counts use the model's own tokenizer on the CPU (vocabulary only), as hooks/tokenize.sh does.

    python3 dry-run-diagnostics.py [RUNS_DIR]      # default: the runner's runs_dir

A token-count cache is kept beside the runs (dry-run-diagnostics.tokcache.json in RUNS_DIR).
"""
import sqlite3, json, datetime, hashlib, os, subprocess, sys, collections, re

RUNS_DIR = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/.local/state/token-optimisation/runs')
RUNS = ['dry-run-H01-E0-r1', 'dry-run-H08-E0-r1', 'dry-run-N02-E0-r1', 'dry-run-N07-E0-r1']
CACHE_PATH = os.path.join(RUNS_DIR, 'dry-run-diagnostics.tokcache.json')
TOKENIZE = os.path.expanduser('~/AI/runtimes/llama.cpp/b13070/llama-tokenize')
MODEL = os.path.expanduser('~/AI/models/unsloth/Qwen3.8-27B-GGUF/Qwen3.8-27B-UD-Q4_K_M.gguf')
try:
    CACHE = json.load(open(CACHE_PATH))
except Exception:
    CACHE = {}


def ntok(text):
    if not text:
        return 0
    h = hashlib.sha256(text.encode()).hexdigest()
    if h not in CACHE:
        out = subprocess.run([TOKENIZE, '-m', MODEL, '--stdin', '--ids', '--log-disable'], input=text.encode(),
                             capture_output=True, check=True).stdout.decode().strip()
        CACHE[h] = len(json.loads(out)) if out else 0
    return CACHE[h]


def ts(iso):
    return datetime.datetime.fromisoformat(iso.replace('Z', '+00:00')).timestamp()


def part_text(content):
    """Text of a tool part's content list."""
    out = []
    for c in content or []:
        if isinstance(c, dict):
            for k in ('text', 'content', 'output'):
                if isinstance(c.get(k), str):
                    out.append(c[k])
        elif isinstance(c, str):
            out.append(c)
    return '\n'.join(out)


def union_len(iv):
    iv = sorted(i for i in iv if i[1] > i[0])
    tot = 0
    cur = None
    for a, b in iv:
        if cur is None or a > cur[1]:
            if cur:
                tot += cur[1] - cur[0]
            cur = [a, b]
        else:
            cur[1] = max(cur[1], b)
    if cur:
        tot += cur[1] - cur[0]
    return tot


def classify(start, end, layers):
    """Partition [start,end] by priority: layers is a list of (name, intervals), first wins."""
    pts = {start, end}
    for _, iv in layers:
        for a, b in iv:
            pts.add(min(max(a, start), end))
            pts.add(min(max(b, start), end))
    pts = sorted(pts)
    out = collections.OrderedDict((n, 0.0) for n, _ in layers)
    out['unattributed'] = 0.0
    idx = [(n, sorted(iv)) for n, iv in layers]
    for a, b in zip(pts, pts[1:]):
        mid = (a + b) / 2
        for n, iv in idx:
            if any(x <= mid < y for x, y in iv):
                out[n] += b - a
                break
        else:
            out['unattributed'] += b - a
    return out


def bucket(depth):
    return '0-16K' if depth < 16000 else '16-48K' if depth < 48000 else '48-96K' if depth < 96000 else '>96K'


def analyse(run):
    raw = f'{RUNS_DIR}/{run}/raw'
    cap = json.load(open(f'{raw}/capture.json'))
    runner = json.load(open(f'{raw}/runner.json'))
    rows = cap['ledger']['rows']
    start, end = ts(runner['started_at']), ts(runner['ended_at'])
    db = sqlite3.connect(f'file:{raw}/opencode.db?mode=ro', uri=True)
    msgs = [dict(id=i, type=t, seq=s, d=json.loads(d)) for i, t, s, d in
            db.execute('select id,type,seq,data from session_message order by seq')]
    parts = [dict(mid=m, ordinal=o, type=t, d=json.loads(d)) for m, o, t, d in
             db.execute('select message_id,ordinal,type,data from session_part order by message_id,ordinal')]
    R = dict(run=run, wall=end - start)

    # --- match ledger rows to DB messages by token counts
    tokmsgs = [m for m in msgs if m['d'].get('tokens')]
    used = set()
    for r in rows:
        r['t_end'] = ts(r['time'])
        r['msg'] = None
        for m in tokmsgs:
            if m['id'] in used:
                continue
            tk = m['d']['tokens']
            tin = tk['input'] + tk['cache']['read'] + tk['cache'].get('write', 0)
            if abs(tin - r['prompt_total']) <= 2 and tk['output'] == r['generated']:
                r['msg'] = m
                used.add(m['id'])
                break
    unmatched_rows = [r for r in rows if r['msg'] is None]
    unmatched_msgs = [m for m in tokmsgs if m['id'] not in used]
    # second pass: nearest in time among unmatched
    for r in list(unmatched_rows):
        best = None
        for m in unmatched_msgs:
            tm = m['d']['time']
            tc = (tm.get('completed') or tm.get('created')) / 1000
            if abs(tc - r['t_end']) < 5 and (best is None or abs(tc - r['t_end']) < best[0]):
                best = (abs(tc - r['t_end']), m)
        if best:
            r['msg'] = best[1]
            r['loose'] = True
            unmatched_msgs.remove(best[1])
            unmatched_rows.remove(r)
    R['ledger_rows'] = len(rows)
    R['db_token_msgs'] = len(tokmsgs)
    R['missing'] = []
    for r in unmatched_rows:
        i = rows.index(r)
        prev = rows[i - 1] if i else None
        nxt = rows[i + 1] if i + 1 < len(rows) else None
        # what DB messages were created inside the request's server interval
        a, b = r['t_end'] - r['decode_s'] - r['prefill_s'], r['t_end']
        inside = [(m['type'], m['seq'], round(m['d']['time']['created'] / 1000 - a, 1)) for m in msgs
                  if a - 2 <= m['d']['time']['created'] / 1000 <= b + 2]
        R['missing'].append(dict(index=i, of=len(rows), time=r['time'], prompt_total=r['prompt_total'], evaluated=r['evaluated'],
                                 generated=r['generated'], prefill_s=r['prefill_s'], decode_s=r['decode_s'],
                                 prev=(prev and (prev['prompt_total'], prev['generated'], prev['msg'] and prev['msg']['type'])),
                                 next=(nxt and (nxt['prompt_total'], nxt['generated'], nxt['msg'] and nxt['msg']['type'], round(nxt['t_end'] - nxt['decode_s'] - nxt['prefill_s'] - b, 2))),
                                 db_msgs_created_in_interval=inside,
                                 secs_before_run_end=round(end - b, 1)))
    R['db_msgs_without_ledger'] = [(m['type'], m['seq'], m['d']['tokens'], m['d'].get('finish')) for m in unmatched_msgs]

    # --- intervals
    decode_iv, prefill_iv, comp_iv, missing_iv = [], [], [], []
    for r in rows:
        d0, d1 = r['t_end'] - r['decode_s'], r['t_end']
        p0 = d0 - r['prefill_s']
        if r['msg'] is None:
            missing_iv += [(p0, d1)]
        elif r['msg']['type'] == 'compaction':
            comp_iv += [(p0, d1)]
        else:
            decode_iv.append((d0, d1))
            prefill_iv.append((p0, d0))
    tool_iv = []
    for p in parts:
        if p['type'] == 'tool':
            tm = p['d'].get('time', {})
            if tm.get('ran') and tm.get('completed'):
                tool_iv.append((tm['ran'] / 1000, tm['completed'] / 1000))
    msg_iv = []
    for m in msgs:
        if m['type'] == 'assistant':
            tm = m['d']['time']
            msg_iv.append((tm['created'] / 1000, (tm.get('completed') or tm['created']) / 1000))
    first_user = min(m['d']['time']['created'] for m in msgs if m['type'] == 'user') / 1000
    last_activity = max([r['t_end'] for r in rows] + [b for _, b in tool_iv] + [b for _, b in msg_iv])
    timeout_at = start + 1e9
    mt = re.search(r'timeout after (\d+) s', (runner.get('outcome') or {}).get('failure_reason') or '')
    if mt:
        timeout_at = start + int(mt.group(1))
    layers = [
        ('decode (attributed requests)', decode_iv),
        ('prompt evaluation (attributed requests)', prefill_iv),
        ('compaction requests (prefill + decode)', comp_iv),
        ('server requests with no OpenCode message', missing_iv),
        ('tool execution', tool_iv),
        ('startup (run start to first user message)', [(start, first_user)]),
        ('cancellation and cleanup (timeout to run end)', [(min(timeout_at, end), end)]),
        ('model-request overhead (inside an assistant message, server idle)', msg_iv),
        ('agent exit and teardown (last activity to run end)', [(last_activity, min(timeout_at, end))] if not mt else []),
    ]
    R['time'] = classify(start, end, layers)
    R['time_raw_sums'] = dict(prefill_s=round(sum(r['prefill_s'] for r in rows), 2), decode_s=round(sum(r['decode_s'] for r in rows), 2),
                              tool_s=round(sum(b - a for a, b in tool_iv), 2), tool_union_s=round(union_len(tool_iv), 2),
                              server_union_s=round(union_len([(r['t_end'] - r['decode_s'] - r['prefill_s'], r['t_end']) for r in rows]), 2),
                              tool_server_overlap_s=round(union_len(tool_iv) + union_len(decode_iv + prefill_iv + comp_iv + missing_iv)
                                                          - union_len(tool_iv + decode_iv + prefill_iv + comp_iv + missing_iv), 2),
                              in_flight_at_cancel_s=round(min(timeout_at, end) - max(r['t_end'] for r in rows), 1) if mt else None)
    R['compaction'] = [dict(time=r['time'], prompt_total=r['prompt_total'], generated=r['generated'], prefill_s=r['prefill_s'], decode_s=r['decode_s'],
                            reason=r['msg']['d'].get('reason'), status=r['msg']['d'].get('status'), summary_tokens=ntok(r['msg']['d'].get('summary') or ''),
                            next_prompt=(rows[rows.index(r) + 1]['prompt_total'] if rows.index(r) + 1 < len(rows) else None),
                            next_evaluated=(rows[rows.index(r) + 1]['evaluated'] if rows.index(r) + 1 < len(rows) else None))
                       for r in rows if r['msg'] and r['msg']['type'] == 'compaction']
    # evaluator timing from file mtimes (not recorded by the evaluator itself)
    try:
        R['eval_mtime_span_s'] = round(os.path.getmtime(f'{raw}/eval.json') - end, 1)
    except Exception:
        R['eval_mtime_span_s'] = None

    # --- per request table: reasoning, output, tools
    by_msg = collections.defaultdict(list)
    for p in parts:
        by_msg[p['mid']].append(p)
    req = []
    for r in rows:
        m = r['msg']
        e = dict(time=r['time'][11:19], depth=r['prompt_total'], evaluated=r['evaluated'], reused=r['reused'], gen=r['generated'],
                 prefill_s=r['prefill_s'], decode_s=r['decode_s'], tps=r['decode_tps'], kind=(m['type'] if m else 'MISSING'))
        if m and m['type'] == 'assistant':
            ps = by_msg[m['id']]
            rs = [p for p in ps if p['type'] == 'reasoning']
            tl = [p for p in ps if p['type'] == 'tool']
            e['reasoning'] = sum(ntok(p['d'].get('text') or '') for p in rs)
            e['text'] = sum(ntok(c.get('text') or '') for c in (m['d'].get('content') or []) if isinstance(c, dict))
            e['finish'] = m['d'].get('finish')
            e['tools'] = [(p['d'].get('name'), p['d'].get('state', {}).get('status')) for p in tl]
            e['tool_out'] = sum(ntok(part_text(p['d'].get('state', {}).get('content'))) for p in tl)
            e['tool_in_chars'] = sum(len(json.dumps(p['d'].get('state', {}).get('input'))) for p in tl)
            e['rtext'] = '\n'.join(p['d'].get('text') or '' for p in rs)
            e['overhead_s'] = round((m['d']['time'].get('completed', 0) - m['d']['time']['created']) / 1000 - r['prefill_s'] - r['decode_s']
                                    - sum((p['d']['time'].get('completed', 0) - p['d']['time'].get('ran', 0)) / 1000 for p in tl if p['d'].get('time', {}).get('ran')), 2)
        req.append(e)
    R['req'] = req
    R['part_types'] = collections.Counter(p['type'] for p in parts)
    R['msg_types'] = collections.Counter(m['type'] for m in msgs)
    R['parts'] = parts
    R['msgs'] = msgs
    R['rows'] = rows
    R['cap'] = cap
    return R


import statistics


def main():
    tot = collections.Counter()
    agg_bucket = collections.defaultdict(lambda: [0, 0.0, 0, 0.0])
    for run in RUNS:
        R = analyse(run); task = run.split('-')[2]
        rows, req, parts, msgs = R['rows'], R['req'], R['parts'], R['msgs']
        wall = R['wall']
        print(f'\n===== {task} wall {wall:.1f}')
        for k, v in R['time'].items(): print(f'  {k:68s} {v:9.1f}  {100*v/wall:5.1f}%')
        print('  raw', R['time_raw_sums'])
        print('  ledger requests with no OpenCode message:', json.dumps(R['missing']))
        for k, v in R['time'].items(): tot[k] += v
        tot['wall'] += wall
        dec = sum(r['decode_s'] for r in rows); pre = sum(r['prefill_s'] for r in rows)
        tot['decode_s'] += dec; tot['prefill_s'] += pre
        print(f'  decode {dec:.1f}s {100*dec/wall:.1f}%  prefill {pre:.1f}s {100*pre/wall:.1f}%  server {100*(dec+pre)/wall:.1f}%')
        # compaction messages: created time vs generation time
        for m in msgs:
            if m['type'] in ('compaction', 'synthetic'):
                print('  ', m['type'], 'seq', m['seq'], 'created', datetime.datetime.fromtimestamp(m['d']['time']['created']/1000).strftime('%H:%M:%S'), 'keys', sorted(m['d'].keys()))
        # summarisation-shaped requests
        summ = [e for e in req if e['kind'] in ('compaction', 'MISSING')]
        s_dec = sum(e['decode_s'] + e['prefill_s'] for e in summ); s_gen = sum(e['gen'] for e in summ)
        tot['summ_s'] += s_dec; tot['summ_gen'] += s_gen
        print(f'  summarisation requests {len(summ)}: {s_dec:.1f}s {100*s_dec/wall:.1f}% of wall, generated {s_gen}; summary tokens kept {[c["summary_tokens"] for c in R["compaction"]]}')
        # finish=length
        ln = [e for e in req if e.get('finish') == 'length']
        print('  finish=length:', [(e['time'], e['depth'], e['gen'], e['decode_s']) for e in ln])
        # reasoning concentration
        A = [e for e in req if e['kind'] == 'assistant']
        rs = sorted((e['reasoning'] for e in A), reverse=True); RS = sum(rs); G = sum(e['gen'] for e in A)
        tot['reasoning'] += RS; tot['gen_assistant'] += G; tot['gen_all'] += sum(e['gen'] for e in req)
        print(f'  assistant requests {len(A)}: generated {G}, reasoning {RS} ({100*RS/G:.1f}% of assistant output; {100*RS/sum(e["gen"] for e in req):.1f}% of all generated)')
        print(f'  reasoning concentration: top1 {100*rs[0]/RS:.1f}% top3 {100*sum(rs[:3])/RS:.1f}% top5 {100*sum(rs[:5])/RS:.1f}%; median/request {statistics.median(rs)}; requests >1000: {sum(r>1000 for r in rs)} hold {100*sum(r for r in rs if r>1000)/RS:.1f}%; >4000: {sum(r>4000 for r in rs)} hold {100*sum(r for r in rs if r>4000)/RS:.1f}%')
        nonr = G - RS
        print(f'  non-reasoning output (tool-call args + text): {nonr} ({100*nonr/G:.1f}%)')
        # decode time of reasoning-heavy requests
        big = [e for e in A if e['reasoning'] > 4000]
        print(f'  requests with >4000 reasoning tokens: {len(big)}, decode {sum(e["decode_s"] for e in big):.0f}s = {100*sum(e["decode_s"] for e in big)/wall:.1f}% of wall; depths {[e["depth"] for e in big]}')
        # context growth sources between applications
        growth = collections.Counter()
        for i in range(len(req) - 1):
            a, b = req[i], req[i + 1]
            if a['kind'] != 'assistant' or b['kind'] != 'assistant': continue
            d = b['depth'] - a['depth']
            if d < 0: growth['_collapses'] += 1; growth['_collapsed_tokens'] += -d; continue
            growth['total'] += d; growth['reasoning'] += a['reasoning']; growth['tool_output'] += a['tool_out']; growth['other_generated'] += a['gen'] - a['reasoning']
        growth['framing_residual'] = growth['total'] - growth['reasoning'] - growth['tool_output'] - growth['other_generated']
        print('  context growth (consecutive assistant requests):', dict(growth))
        for k in ('total', 'reasoning', 'tool_output', 'other_generated', 'framing_residual'): tot['g_' + k] += growth[k]
        # tools
        tools = [p for p in parts if p['type'] == 'tool']
        by = collections.defaultdict(lambda: [0, 0, 0])
        fails = collections.Counter()
        reads = collections.defaultdict(list)
        for p in tools:
            st = p['d'].get('state', {}); name = p['d'].get('name')
            t = ntok(part_text(st.get('content')))
            by[name][0] += 1; by[name][1] += t
            if st.get('status') != 'completed':
                by[name][2] += 1
                fails[(name, (st.get('error') or {}).get('type'))] += 1
            if name == 'read':
                inp = st.get('input') or {}
                key = (inp.get('path') or inp.get('filePath') or '').split('/workspace/')[-1]
                reads[key].append((t, json.dumps({k: v for k, v in inp.items() if k not in ('path', 'filePath')})))
        print('  tools name:[calls, output tokens, failed]', dict(by))
        print('  failures', dict(fails))
        nread = sum(len(v) for v in reads.values()); tread = sum(t for v in reads.values() for t, _ in v)
        rep = {k: v for k, v in reads.items() if len(v) > 1}
        rep_tok = sum(sum(t for t, _ in v) - max(t for t, _ in v) for v in rep.values())
        exact = 0; exact_tok = 0
        for k, v in reads.items():
            c = collections.Counter(a for _, a in v)
            for a, n in c.items():
                if n > 1:
                    exact += n - 1; exact_tok += sum(t for t, aa in v if aa == a) * (n - 1) // n
        print(f'  reads {nread} over {len(reads)} distinct files, {tread} tokens; files read more than once {len(rep)}; tokens beyond the largest read of each file {rep_tok} ({100*rep_tok/max(tread,1):.1f}%); identical repeat reads (same path+range) {exact}, ~{exact_tok} tokens')
        print('  most re-read:', sorted(((len(v), sum(t for t, _ in v)) for k, v in reads.items()), reverse=True)[:5])
        tot['read_tok'] += tread; tot['read_rep_tok'] += rep_tok; tot['read_exact_tok'] += exact_tok
        # identical repeat reads, and whether an applied compaction lies between the two reads
        A2 = [r for r in rows if r['msg'] and r['msg']['type'] == 'assistant']
        collapses = [b['t_end'] - b['decode_s'] - b['prefill_s'] for a, b in zip(A2, A2[1:]) if b['prompt_total'] < a['prompt_total'] - 20000]
        last = {}; same = same_tok = across = across_tok = 0
        for p in sorted((p for p in tools if p['d'].get('name') == 'read'), key=lambda p: p['d']['time']['created']):
            st = p['d'].get('state', {}); when = p['d']['time']['created'] / 1000
            key = json.dumps(st.get('input') or {}, sort_keys=True); t = ntok(part_text(st.get('content')))
            if key in last:
                same += 1; same_tok += t
                if any(last[key] < c < when for c in collapses): across += 1; across_tok += t
            last[key] = when
        print(f'  applied compactions {len(collapses)}; identical repeat reads {same} ({same_tok} tokens), of which after an applied compaction since the previous identical read {across} ({across_tok} tokens)')
        tot['read_identical_tok'] += same_tok; tot['read_identical_after_compaction_tok'] += across_tok
        # largest single tool outputs
        big_out = sorted(((ntok(part_text(p['d'].get('state', {}).get('content'))), p['d'].get('name')) for p in tools), reverse=True)[:5]
        print('  largest tool outputs', big_out, ' truncated flags', collections.Counter(str(p['d'].get('state', {}).get('metadata', {}).get('truncated')) for p in tools))
        # text parts
        print('  text parts tokens', sum(ntok(p['d'].get('text') or '') for p in parts if p['type'] == 'text'))
        # depth buckets
        for e in req:
            b = bucket(e['depth']); agg_bucket[b][0] += e['gen']; agg_bucket[b][1] += e['decode_s']; agg_bucket[b][2] += e['evaluated']; agg_bucket[b][3] += e['prefill_s']
        # edits
        print('  mutating tool calls:', collections.Counter(p['d'].get('name') for p in tools if p['d'].get('name') in ('edit', 'write', 'patch', 'multiedit', 'apply_patch')))
    print('\n===== AGGREGATE')
    w = tot['wall']
    seconds = [k for k in tot if not k.startswith(('summ_gen', 'reasoning', 'gen_', 'g_', 'read_'))]
    for k in seconds: print(f'  {k:68s} {tot[k]:12.1f} s {100*tot[k]/w:6.2f}% of wall')
    for k in tot:
        if k not in seconds: print(f'  {k:68s} {tot[k]:12.0f} tokens')
    print('depth buckets: gen, decode_s, t/s | evaluated, prefill_s, t/s')
    for b in ('0-16K', '16-48K', '48-96K', '>96K'):
        g, d, ev, p = agg_bucket[b]; print(f'  {b:7s} {g:7d} {d:8.1f} {g/d:6.2f} | {ev:7d} {p:7.1f} {ev/p:7.1f}')
    json.dump(CACHE, open(CACHE_PATH, 'w'))


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Dry-run diagnostics (tickets 19 and 49): the numbers in dry-run-diagnostics.md.

Read-only over the raw evidence of the four dry runs (ledger rows in raw/capture.json, the OpenCode
run database, raw/runner.json). Prints counts, durations, program names and class names only: no
prompt, reasoning, tool output or command argument is printed or written.
Token counts use the model's own tokenizer on the CPU (vocabulary only), as hooks/tokenize.sh does.

    python3 dry-run-diagnostics.py [RUNS_DIR] [--write]

RUNS_DIR defaults to the runner's runs_dir. A token-count cache is kept beside the runs
(dry-run-diagnostics.tokcache.json in RUNS_DIR). --write also writes diagnostics/reasoning-first-pass.json
and diagnostics/review-sample.json (request indices, token counts and class names only).

The reasoning classes follow diagnostics/reasoning-rubric.md, version 1. The task evidence reads the
task definitions (TO/jarvis/tasks), the reference commits of this repository and, when the folder
exists, the solution patches of the fixtures checkout (JQS_FIXTURES, default ~/Code/roadmap-fixtures).
"""
import sqlite3, json, datetime, hashlib, os, subprocess, sys, collections, re, random, shlex, statistics

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
WRITE = '--write' in sys.argv[1:]
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
OUT_DIR = os.path.join(HERE, 'diagnostics')
FIXTURES = os.environ.get('JQS_FIXTURES', os.path.expanduser('~/Code/roadmap-fixtures'))
RUNS_DIR = ARGS[0] if ARGS else os.path.expanduser('~/.local/state/token-optimisation/runs')
RUNS = ['dry-run-H01-E0-r1', 'dry-run-H08-E0-r1', 'dry-run-N02-E0-r1', 'dry-run-N07-E0-r1']
CACHE_PATH = os.path.join(RUNS_DIR, 'dry-run-diagnostics.tokcache.json')
TOKENIZE = os.path.expanduser('~/AI/runtimes/llama.cpp/b13070/llama-tokenize')
MODEL = os.path.expanduser('~/AI/models/unsloth/Qwen3.8-27B-GGUF/Qwen3.8-27B-UD-Q4_K_M.gguf')
try:
    CACHE = json.load(open(CACHE_PATH))
except Exception:
    CACHE = {}

# --- the rubric's constants (diagnostics/reasoning-rubric.md, version 1)
RUBRIC_VERSION = 1
THRESHOLD = 200
COLLAPSE = 20000
DUPLICATE = 0.5
SEED = 20261213
PER_STRATUM = 2
CLASSES = ['necessary planning', 'productive diagnosis', 'repeated reasoning', 'redundant exploration', 'unsuccessful repair', 'unclassifiable']
BELOW = 'below the assessment threshold'
CHANGING = {'edit', 'write', 'patch', 'multiedit', 'apply_patch'}
CHECKS = ('node --test', 'npm test', 'npm run', 'npx tsc', 'npx vitest', 'npx tsx')
SUBCOMMAND = {'git', 'npm', 'npx', 'node'}
# What a toolchain command's output shows, by fixed patterns; the first that matches names the outcome. No output text is kept.
TOOLCHAIN = re.compile(r'^(timeout )?(npm|npx|node|vitest|tsc|playwright)\b')
OUTCOMES = [
    ('package fetch failed', r'ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNREFUSED|ENETUNREACH|registry\.npmjs|network request|npm (ERR!|error) (code|network)'),
    ('a module, command or file was not found', r'Cannot find (module|package)|ERR_MODULE_NOT_FOUND|MODULE_NOT_FOUND|command not found|could not determine executable|not the tsc command|: not found|Missing script|No such file or directory'),
    ('type errors reported', r'error TS\d+'),
    ('test results reported', r'^# (pass|fail) \d+|Tests?\s+\d+ (passed|failed)|\d+ (passed|failed)'),
]
DEPENDENCIES = '.scratch/jarvis-network-panel-design/prototype/node_modules'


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


def segments(command):
    """The command's segments (split at && || ; | &) as token lists. Quoted text stays one token."""
    try:
        lx = shlex.shlex(command, posix=True, punctuation_chars=True)
        lx.whitespace_split = True
        toks = list(lx)
    except ValueError:
        return None
    segs = [[]]
    for t in toks:
        if t in ('&&', '||', ';', '|', '&'):
            segs.append([])
        else:
            segs[-1].append(t)
    return [g for g in segs if g]


def segment_head(toks):
    """A program name, with its subcommand or first flag for git, npm, npx and node. Never an argument."""
    out, i = [], 0
    if os.path.basename(toks[0]) == 'timeout' and len(toks) > 2:
        out.append('timeout')
        i = 2
    prog = os.path.basename(toks[i])
    if not re.match(r'^[a-z0-9_.-]+$', prog):
        return ' '.join(out + ['<other>'])
    out.append(prog)
    rest = toks[i + 1:]
    if prog in SUBCOMMAND and rest and re.match(r'^(-{1,2}[A-Za-z][A-Za-z-]*|[a-z][a-z-]*)$', rest[0]):
        out.append(rest[0])
    return ' '.join(out)


def call_facts(part):
    """What the rubric and the rejection table need from one tool call. No argument text is kept."""
    d = part['d']
    st = d.get('state', {})
    inp = st.get('input') or {}
    name = d.get('name')
    heads = []
    if isinstance(inp.get('command'), str):
        segs = segments(inp['command'])
        heads = ['<unparsed>'] if segs is None else [segment_head(g) for g in segs]
    target = None
    if name in CHANGING or name == 'read':
        path = inp.get('path') or inp.get('filePath') or ''
        target = 'workspace' if '/workspace/' in path or not path.startswith('/') else 'tmp' if path.startswith('/tmp') else 'outside'
    tm = d.get('time', {})
    output = part_text(st.get('content')) + json.dumps(st.get('error') or '')
    outcome = next((n for n, rx in OUTCOMES if re.search(rx, output, re.M)), 'none of the patterns')
    return dict(outcome=outcome, seconds=round(((tm.get('completed') or 0) - (tm.get('ran') or tm.get('created') or 0)) / 1000, 1), name=name, key=hashlib.sha256((str(name) + json.dumps(inp, sort_keys=True)).encode()).hexdigest(),
                done=st.get('status') == 'completed', error=(st.get('error') or {}).get('type'), heads=heads, target=target,
                check=any(h.replace('timeout ', '').startswith(CHECKS) for h in heads), created=(tm.get('created') or 0) / 1000,
                out_tokens=ntok(part_text(st.get('content'))))


def shingles(text):
    words = re.findall(r'\w+', text.lower())
    return {' '.join(words[i:i + 5]) for i in range(max(0, len(words) - 4))}


def classify_reasoning(req):
    """The rubric, applied in order. One entry per assistant request that has reasoning."""
    A = [e for e in req if e['kind'] == 'assistant']
    seen, earlier, out, collapses = {}, [], [], []
    for i, e in enumerate(A):
        calls = e['calls']
        prev = A[i - 1] if i else None
        collapsed = bool(prev) and e['depth'] < prev['depth'] - COLLAPSE
        if collapsed:
            collapses.append(i)
        new = any(c['done'] and c['key'] not in seen for c in calls)
        repeats = [c for c in calls if c['key'] in seen]
        changing = any(c['done'] and c['name'] in CHANGING for c in calls)
        check = any(c['done'] and c['check'] for c in calls)
        failed = any(not c['done'] for c in calls)
        prev_failed = bool(prev) and any(not c['done'] for c in prev['calls'])
        prev_check = bool(prev) and any(c['done'] and c['check'] for c in prev['calls'])
        r = e['reasoning']
        cls, forced = None, None
        if 0 < r <= THRESHOLD:
            cls = BELOW
        elif r > THRESHOLD:
            sh = shingles(e['rtext'])
            if any(sh and old and len(sh & old) / len(sh | old) >= DUPLICATE for old in earlier):
                cls = 'repeated reasoning'
            elif prev_failed and failed:
                cls = 'unsuccessful repair'
            elif (prev_failed or prev_check) and (changing or check or new):
                cls = 'productive diagnosis'
            elif calls and not changing and not check and len(repeats) == len(calls):
                cls = 'redundant exploration'
                forced = all(any(seen[c['key']] < k <= i for k in collapses) for c in repeats)
            elif changing or check or new or ((i == 0 or collapsed) and calls):
                cls = 'necessary planning'
            else:
                cls = 'unclassifiable'
            earlier.append(sh)
        for c in calls:
            seen[c['key']] = i
        if cls:
            out.append(dict(request=e['index'], reasoning=r, cls=cls, forced=forced, finish=e.get('finish'), calls=len(calls),
                            decode_s=e['decode_s'] * r / e['gen'] if e['gen'] else 0.0))
    return out


def draw_sample(first_pass):
    """The second-pass sample: seeded, stratified by run and by reasoning-token tercile within the run."""
    rng = random.Random(SEED)
    strata = []
    for task, entries in first_pass.items():
        assessed = sorted((x for x in entries if x['cls'] != BELOW), key=lambda x: (x['reasoning'], x['request']))
        n = len(assessed)
        cuts = [0, (n + 2) // 3, (2 * n + 2) // 3, n]
        for t in range(3):
            group = assessed[cuts[t]:cuts[t + 1]]
            drawn = sorted(x['request'] for x in rng.sample(group, min(PER_STRATUM, len(group))))
            strata.append(dict(run=task, tercile=t + 1, population=len(group),
                               reasoning_range=[group[0]['reasoning'], group[-1]['reasoning']] if group else None, drawn=drawn))
    return dict(seed=SEED, per_stratum=PER_STRATUM, rubric_version=RUBRIC_VERSION, strata=strata)


def agreement(first_pass, second):
    """Raw agreement, Cohen's kappa and token-weighted agreement between the two passes."""
    pairs = []
    for task, answers in (second.get('classes') or {}).items():
        by = {x['request']: x for x in first_pass.get(task, [])}
        for request, cls in answers.items():
            x = by.get(int(request))
            if x and x['cls'] != BELOW:
                pairs.append((task, int(request), x['cls'], cls, x['reasoning']))
    n = len(pairs)
    if not n:
        return None
    same = sum(a == b for _, _, a, b, _ in pairs)
    po = same / n
    pe = sum((sum(a == c for _, _, a, _, _ in pairs) / n) * (sum(b == c for _, _, _, b, _ in pairs) / n) for c in CLASSES)
    tokens = sum(t for *_, t in pairs)
    return dict(n=n, raw=po, kappa=(po - pe) / (1 - pe) if pe < 1 else None,
                token_weighted=sum(t for _, _, a, b, t in pairs if a == b) / tokens if tokens else None,
                disagreements=[(task, request, a, b) for task, request, a, b, _ in pairs if a != b])


# The rejection table (owner decision 4). The first rule that matches any segment of the call is its class.
# basis "observed": the rule rests on a fact this script checks. "inferred": it rests on the call's position.
REJECTION_RULES = [
    (r'^git (add|commit|update-index|write-tree)$', 'contradictory task instructions', 'observed',
     'the task asks for a commit and CFG-E0 allows neither git add nor git commit'),
    (r'^(timeout )?npm (install|i|ci)$', 'invalid benchmark environment', 'observed',
     'the workspace had no dependencies: the preparation of JQS-08 did not run; installing stays denied (TOK-SEC-05)'),
    (r'^git (branch|stash|tag|reflog)$', 'agent misunderstanding', 'observed',
     'the workspace is a one-commit clone: one branch, no tag, no stash'),
    (r'^sed$', 'unnecessary', 'observed', 'the read tool returns the same lines'),
    (r'^which$', 'unnecessary', 'observed', 'the compiler is reached through npx tsc, which is allowed'),
]
AFTER_FAILED_FETCH = ('invalid benchmark environment', 'inferred',
                      'follows a compile call that could not fetch a compiler, in a workspace with no dependencies; its purpose is not read')
IN_COMMIT_SEQUENCE = ('contradictory task instructions', 'inferred',
                      'lies inside the sequence of commit attempts; its purpose is not read')


def classify_rejections(req):
    """Every failed call of the run with its class under owner decision 4."""
    failed = [(e, c) for e in req if e['kind'] == 'assistant' for c in e['calls'] if not c['done']]
    out = []
    for e, c in failed:
        hit = next(((cls, basis, why, pattern) for pattern, cls, basis, why in REJECTION_RULES
                    if any(re.match(pattern, h) for h in c['heads'])), None)
        out.append(dict(request=e['index'], created=c['created'], tool=c['name'], error=c['error'], heads=c['heads'], target=c['target'],
                        cls=hit[0] if hit else None, basis=hit[1] if hit else None, why=hit[2] if hit else None))
    commits = [x['created'] for x in out if x['cls'] == 'contradictory task instructions']
    fetches = [c['created'] for e in req if e['kind'] == 'assistant' for c in e['calls'] if c['outcome'] == 'package fetch failed']
    for x in out:
        if 'which' in x['heads'] and fetches and min(fetches) <= x['created']:
            x['cls'], x['basis'], x['why'] = AFTER_FAILED_FETCH
        if x['cls'] is None and commits and min(commits) <= x['created']:
            x['cls'], x['basis'], x['why'] = IN_COMMIT_SEQUENCE
        elif x['cls'] is None:
            x['cls'], x['basis'], x['why'] = 'not classified', None, 'no rule matches'
    return out


def git(*args, cwd=REPO):
    r = subprocess.run(['git', '-C', cwd, *args], capture_output=True)
    return r.stdout.decode(errors='replace') if r.returncode == 0 else None


def diff_size(text):
    """Counts over the text-file stanzas of a diff. A commit message or a binary stanza is not counted."""
    stanzas = re.split(r'^(?=diff --git )', text, flags=re.M)[1:]
    textual = [st for st in stanzas if not re.search(r'^(Binary files |GIT binary patch)', st, re.M)]
    added, removed, changed = 0, 0, []
    for st in textual:
        body = st[st.index('\n@@'):] if '\n@@' in st else ''
        for line in body.splitlines():
            if line.startswith('+'):
                added += 1; changed.append(line[1:])
            elif line.startswith('-') and line != '-- ':
                removed += 1; changed.append(line[1:])
    return dict(files=len(textual), binary=len(stanzas) - len(textual), added=added, removed=removed,
                tokens=ntok(''.join(textual)), changed_tokens=ntok('\n'.join(changed)))


def task_evidence(task):
    """The task's definition and the size of its reference change."""
    d = json.load(open(os.path.join(REPO, 'TO/jarvis/tasks', task + '.json')))
    out = dict(envelope_s=d['resource_envelope']['wall_clock_seconds'], timeout_s=d['timeout'],
               expected_context=d['expected_context'].get('approx_tokens'), scope=len(d['allowed_mutation_scope']),
               commit_required=any('commit' in a['text'].lower() for a in d['acceptance_criteria']), reference=None)
    if d.get('reference_commit'):
        text = git('show', '--format=', d['reference_commit'])
        out['reference'] = text and dict(source='commit ' + d['reference_commit'][:7], **diff_size(text))
    else:
        patch = os.path.join(FIXTURES, 'fixtures/solutions', task + '.patch')
        if os.path.exists(patch):
            out['reference'] = dict(source='solution patch', **diff_size(open(patch, errors='replace').read()))
    return out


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
    R = dict(run=run, wall=end - start, raw=raw, start=start, end=end)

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
        e = dict(index=rows.index(r), t_end=r['t_end'], time=r['time'][11:19], depth=r['prompt_total'], evaluated=r['evaluated'], reused=r['reused'], gen=r['generated'],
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
            e['calls'] = [call_facts(p) for p in sorted(tl, key=lambda p: p['ordinal'])]
            e['mid'] = m['id']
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


def pct(values, q):
    v = sorted(values)
    return v[min(len(v) - 1, int(q * len(v)))] if v else 0


def ticket49(ALL):
    """Ticket 49: the reasoning classes, the second-pass sample, the rejected operations, the task evidence
    and the distributions behind the E8r and E8o candidate values."""
    # ----- reasoning function
    print(f'\n===== REASONING FUNCTION (rubric version {RUBRIC_VERSION}; assessed over {THRESHOLD} reasoning tokens)')
    first = collections.OrderedDict((task, classify_reasoning(R['req'])) for task, R in ALL.items())
    total = collections.defaultdict(lambda: [0, 0, 0.0])
    grand = 0
    for task, entries in first.items():
        A = [e for e in ALL[task]['req'] if e['kind'] == 'assistant']
        m07 = sum(e['reasoning'] for e in A)
        grand += m07
        print(f'  {task}: M07 {m07}; assistant requests {len(A)}, with reasoning {len(entries)}, assessed {sum(x["cls"] != BELOW for x in entries)}')
        for cls in CLASSES + [BELOW]:
            xs = [x for x in entries if x['cls'] == cls]
            tok, dec = sum(x['reasoning'] for x in xs), sum(x['decode_s'] for x in xs)
            total[cls][0] += len(xs); total[cls][1] += tok; total[cls][2] += dec
            print(f'    {cls:32s} requests {len(xs):3d}  tokens {tok:6d} ({100 * tok / m07:5.1f}%)  reasoning decode {dec:7.1f} s'
                  f'  largest {max([x["reasoning"] for x in xs], default=0):5d}  in requests over 4,000: {sum(x["reasoning"] for x in xs if x["reasoning"] > 4000)}')
        assert sum(x['reasoning'] for x in entries) == m07, 'the rows do not sum to M07'
        red = [x for x in entries if x['cls'] == 'redundant exploration']
        print(f'    redundant exploration, a compaction applied since every earlier identical call: {sum(x["forced"] for x in red)} requests, '
              f'{sum(x["reasoning"] for x in red if x["forced"])} tokens; none applied: {sum(not x["forced"] for x in red)} requests, {sum(x["reasoning"] for x in red if not x["forced"])} tokens')
        print(f'    unclassifiable requests that made no call: {sum(x["cls"] == "unclassifiable" and not x["calls"] for x in entries)}; '
              f'stopped at the output cap: {sum(x["cls"] == "unclassifiable" and x["finish"] == "length" for x in entries)}')
    print(f'  all four: M07 {grand}')
    for cls in CLASSES + [BELOW]:
        n, tok, dec = total[cls]
        print(f'    {cls:32s} requests {n:3d}  tokens {tok:6d} ({100 * tok / grand:5.1f}%)  reasoning decode {dec:7.1f} s')
    summ = sum(e['gen'] for R in ALL.values() for e in R['req'] if e['kind'] in ('compaction', 'MISSING'))
    gen_all = sum(e['gen'] for R in ALL.values() for e in R['req'])
    print(f'  summary requests store no reasoning: {summ} generated tokens ({100 * summ / gen_all:.1f}% of all generated), unclassifiable and not estimated')

    # ----- the second-pass sample and the agreement
    sample = draw_sample(first)
    print(f'\n===== SECOND-PASS SAMPLE (seed {SEED}, {PER_STRATUM} per stratum)')
    for st in sample['strata']:
        print(f'  {st["run"]} tercile {st["tercile"]}: population {st["population"]}, reasoning {st["reasoning_range"]}, drawn requests {st["drawn"]}')
    drawn = sum(len(st['drawn']) for st in sample['strata'])
    drawn_tokens = sum(x['reasoning'] for task, entries in first.items() for x in entries
                       if any(st['run'] == task and x['request'] in st['drawn'] for st in sample['strata']))
    assessed_tokens = sum(x['reasoning'] for entries in first.values() for x in entries if x['cls'] != BELOW)
    print(f'  drawn {drawn} of {sum(st["population"] for st in sample["strata"])} assessed requests; {drawn_tokens} of {assessed_tokens} assessed tokens')
    second_path = os.environ.get('REVIEW_SECOND_PASS', os.path.join(OUT_DIR, 'review-second-pass.json'))
    if os.path.exists(second_path):
        second = json.load(open(second_path))
        ag = agreement(first, second)
        if ag:
            print(f'  second pass by {second.get("reviewer")}: {ag["n"]} requests; raw agreement {ag["raw"]:.3f}; Cohen kappa '
                  f'{"n/a" if ag["kappa"] is None else format(ag["kappa"], ".3f")}; token-weighted agreement {ag["token_weighted"]:.3f}')
            for task, request, a, b in ag['disagreements']:
                kept = (second.get('resolutions') or {}).get(task, {}).get(str(request))
                print(f'    disagreement {task} request {request}: first pass "{a}", second pass "{b}", kept {json.dumps(kept)}')
    else:
        print('  second pass: NOT AVAILABLE (no diagnostics/review-second-pass.json). Agreement is not reported.')
    if WRITE:
        os.makedirs(OUT_DIR, exist_ok=True)
        json.dump(dict(rubric_version=RUBRIC_VERSION, threshold=THRESHOLD,
                       runs={task: [dict(request=x['request'], reasoning=x['reasoning'], **{'class': x['cls']}) for x in entries] for task, entries in first.items()}),
                  open(os.path.join(OUT_DIR, 'reasoning-first-pass.json'), 'w'), indent=1)
        json.dump(sample, open(os.path.join(OUT_DIR, 'review-sample.json'), 'w'), indent=1)
        print('  wrote diagnostics/reasoning-first-pass.json and diagnostics/review-sample.json')

    # ----- repeated calls, before and after an applied compaction
    print('\n===== REPEATED CALLS (a completed call whose name and input appeared earlier in the run)')
    for task, R in ALL.items():
        A = [e for e in R['req'] if e['kind'] == 'assistant']
        seen, collapses = {}, []
        c = collections.Counter()
        for i, e in enumerate(A):
            if i and e['depth'] < A[i - 1]['depth'] - COLLAPSE:
                collapses.append(i)
            for call in e['calls']:
                if call['done'] and call['key'] in seen:
                    when = 'after' if any(seen[call['key']] < k <= i for k in collapses) else 'no'
                    kind = 'read' if call['name'] == 'read' else 'other'
                    c[kind, when, 'calls'] += 1; c[kind, when, 'tokens'] += call['out_tokens']
            for call in e['calls']:
                if call['done']:
                    seen[call['key']] = i
        print(f'  {task}: applied compactions {len(collapses)}; repeat reads after one {c["read", "after", "calls"]} ({c["read", "after", "tokens"]} tokens), '
              f'with none between {c["read", "no", "calls"]} ({c["read", "no", "tokens"]} tokens); other repeat calls after one {c["other", "after", "calls"]} '
              f'({c["other", "after", "tokens"]} tokens), with none between {c["other", "no", "calls"]} ({c["other", "no", "tokens"]} tokens)')

    # ----- rejected operations (owner decision 4)
    print('\n===== REJECTED OPERATIONS (every failed tool call; program names only)')
    by_class = collections.Counter()
    for task, R in ALL.items():
        rej = classify_rejections(R['req'])
        ws = os.path.join(os.path.dirname(R['raw']), 'workspace')
        facts = 'workspace gone'
        if os.path.isdir(ws):
            count = lambda *a: len([l for l in (git(*a, cwd=ws) or '').splitlines() if l.strip()])
            facts = (f'commits {(git("rev-list", "--count", "HEAD", cwd=ws) or "?").strip()}, branches {count("branch", "-a")}, tags {count("tag")}, '
                     f'stashes {count("stash", "list")}')
        print(f'  {task}: {len(rej)} failed calls; workspace: {facts}')
        for x in rej:
            by_class[x['cls'], x['basis']] += 1
            what = ' && '.join(x['heads']) if x['heads'] else f'{x["tool"]} to {x["target"]}'
            print(f'    request {x["request"]:3d} {x["tool"]:6s} {x["error"]}: {what}  ->  {x["cls"]} ({x["basis"]}): {x["why"]}')
        contradictory = [x['created'] for x in rej if x['cls'] == 'contradictory task instructions']
        if contradictory:
            last = max(e['t_end'] for e in R['req'])
            print(f'    from the first of these to the last model request: {last - min(contradictory):.0f} s of {R["wall"]:.0f} s')
    for (cls, basis), n in sorted(by_class.items(), key=lambda kv: -kv[1]):
        print(f'  {cls} ({basis}): {n}')
    assert not any(cls == 'not classified' for cls, _ in by_class), 'a rejection has no class'

    # ----- dependencies at the agent's start (JQS-08) and what the toolchain commands met
    print('\n===== DEPENDENCIES IN THE WORKSPACE (JQS-08) AND TOOLCHAIN CALLS (program names, state and outcome class only)')
    for task, R in ALL.items():
        base = json.load(open(os.path.join(R['raw'], 'base-manifest.json')))['files']
        in_base = sum('node_modules/' in f['path'] for f in base)
        folder = os.path.join(os.path.dirname(R['raw']), 'workspace', DEPENDENCIES)
        made = 'no dependency folder now'
        if os.path.isdir(folder):
            first = min(os.stat(os.path.join(folder, k)).st_mtime for k in os.listdir(folder))
            made = f'the dependency folder\'s oldest entry is {first - R["end"]:+.0f} s from the run\'s end'
        calls = [(e['index'], c) for e in R['req'] if e['kind'] == 'assistant' for c in e['calls'] if any(TOOLCHAIN.match(h) for h in c['heads'])]
        print(f'  {task}: base snapshot {len(base)} files, {in_base} under node_modules; {made}; toolchain calls {len(calls)}')
        for index, c in calls:
            state = 'completed' if c['done'] else c['error'] or 'not completed'
            print(f'    request {index:3d} {" && ".join(h for h in c["heads"] if TOOLCHAIN.match(h))}: {state}, {c["seconds"]} s, {c["outcome"]}{", a check call" if c["check"] else ""}')

    # ----- task evidence
    print('\n===== TASK EVIDENCE')
    for task, R in ALL.items():
        ev = task_evidence(task)
        A = [e for e in R['req'] if e['kind'] == 'assistant']
        rate = sum(e['gen'] for e in R['req']) / sum(e['decode_s'] for e in R['req'])
        read = sum(c['out_tokens'] for e in A for c in e['calls'] if c['name'] == 'read')
        ref = ev['reference']
        print(f'  {task}: envelope {ev["envelope_s"]} s, timeout {ev["timeout_s"]} s, scope {ev["scope"]} paths, commit required {ev["commit_required"]}; '
              f'expected context {ev["expected_context"]} tokens, the run read {read} ({read / ev["expected_context"]:.1f}x)')
        if ref:
            share = sum(e['reasoning'] for e in A) / sum(e['gen'] for e in A)
            cap = ev['envelope_s'] * rate
            print(f'    reference ({ref["source"]}): {ref["files"]} text files, +{ref["added"]} -{ref["removed"]} lines, {ref["binary"]} binary files; '
                  f'diff {ref["tokens"]} tokens, changed lines {ref["changed_tokens"]} tokens')
            print(f'    the envelope at this run\'s decode rate ({rate:.1f} t/s) is {cap:.0f} generated tokens: {cap / ref["tokens"]:.1f}x the diff, '
                  f'{cap / max(ref["changed_tokens"], 1):.0f}x the changed lines; at this run\'s reasoning share ({100 * share:.1f}%) '
                  f'{cap * (1 - share):.0f} tokens of it are not reasoning: {cap * (1 - share) / ref["tokens"]:.2f}x the diff, {cap * (1 - share) / max(ref["changed_tokens"], 1):.1f}x the changed lines')
        else:
            print('    reference: unavailable (no reference commit and no solution patch found)')

    # ----- distributions behind the E8r and E8o candidate values
    print('\n===== REASONING AND OUTPUT PER REQUEST (evidence for the E8r and E8o candidate values)')
    every = [e for R in ALL.values() for e in R['req'] if e['kind'] == 'assistant']
    for label, A in [(task, [e for e in R['req'] if e['kind'] == 'assistant']) for task, R in ALL.items()] + [('all four', every)]:
        rs = [e['reasoning'] for e in A]; gs = [e['gen'] for e in A]; os_ = [e['gen'] - e['reasoning'] for e in A]
        print(f'  {label}: reasoning per request p50 {pct(rs, .5)} p75 {pct(rs, .75)} p90 {pct(rs, .9)} p95 {pct(rs, .95)} max {max(rs)}; '
              f'generated per request p50 {pct(gs, .5)} p90 {pct(gs, .9)} max {max(gs)}; other output per request p50 {pct(os_, .5)} p95 {pct(os_, .95)} max {max(os_)}')
    m07 = sum(e['reasoning'] for e in every)
    for cap in (512, 1024, 2048, 4096, 8192):
        over = [e for e in every if e['reasoning'] > cap]
        cut = sum(e['reasoning'] - cap for e in over)
        dec = sum(e['decode_s'] * (e['reasoning'] - cap) / e['gen'] for e in over)
        print(f'  reasoning above {cap:5d} per request: {len(over):3d} requests, {cut:6d} tokens ({100 * cut / m07:4.1f}% of M07), {dec:6.0f} s of decode')
    acting = [e for e in every if any(c['done'] and (c['name'] in CHANGING or c['check']) for c in e['calls'])]
    print(f'  requests that made a changing or a check call: {len(acting)}; their reasoning: {sorted(e["reasoning"] for e in acting)}')
    summaries = sorted(e['gen'] for R in ALL.values() for e in R['req'] if e['kind'] in ('compaction', 'MISSING'))
    print(f'  summary requests generated: {summaries}')
    for cap in (2048, 4096, 8192, 12288):
        over = [e for e in every if e['gen'] > cap]
        print(f'  output cap {cap:5d}: assistant requests over it {len(over):3d} (of which other output alone exceeds it: {sum(e["gen"] - e["reasoning"] > cap for e in every)}); '
              f'summary requests over it {sum(g > cap for g in summaries)} of {len(summaries)}')
    print(f'  requests stopped at the output cap (finish length): {[(e["gen"], e["reasoning"]) for e in every if e.get("finish") == "length"]}')


def main():
    tot = collections.Counter()
    agg_bucket = collections.defaultdict(lambda: [0, 0.0, 0, 0.0])
    ALL = collections.OrderedDict()
    for run in RUNS:
        R = analyse(run); task = run.split('-')[2]
        ALL[task] = R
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
    ticket49(ALL)
    json.dump(CACHE, open(CACHE_PATH, 'w'))


if __name__ == '__main__':
    main()

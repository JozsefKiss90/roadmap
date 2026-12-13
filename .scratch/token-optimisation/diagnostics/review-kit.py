#!/usr/bin/env python3
"""Second-pass review kit for the reasoning-function rubric (ticket 49).

Run it on the machine that holds the dry-run evidence. It shows each sampled request on the terminal
and asks for its class. It never shows the first-pass class. What it writes holds request indices,
class names and reason codes only: no reasoning, prompt or tool text.

    python3 diagnostics/review-kit.py [RUNS_DIR] [--reviewer NAME]      # the blind second pass
    python3 diagnostics/review-kit.py [RUNS_DIR] --resolve              # afterwards: settle the disagreements

Answers are saved after each request to diagnostics/review-second-pass.json (or REVIEW_SECOND_PASS), so
a pass can be stopped and continued. Read diagnostics/reasoning-rubric.md first. When the pass is
complete, `python3 dry-run-diagnostics.py` reports the agreement.
"""
import importlib.util, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[1:]
RESOLVE = '--resolve' in argv
REVIEWER = argv[argv.index('--reviewer') + 1] if '--reviewer' in argv else 'owner'
positional = [a for i, a in enumerate(argv) if not a.startswith('--') and (i == 0 or argv[i - 1] != '--reviewer')]
sys.argv = [sys.argv[0]] + positional[:1]

spec = importlib.util.spec_from_file_location('diagnostics', os.path.join(os.path.dirname(HERE), 'dry-run-diagnostics.py'))
D = importlib.util.module_from_spec(spec)
spec.loader.exec_module(D)

OUT = os.environ.get('REVIEW_SECOND_PASS', os.path.join(HERE, 'review-second-pass.json'))
REASONS = {
    'a': 'the first-pass rule fits the text',
    'b': 'the rule misreads this request',
    'c': 'the rubric is ambiguous here',
    'd': 'the second pass was mistaken',
}


def ask(prompt, allowed):
    while True:
        answer = input(prompt).strip().lower()
        if answer in allowed:
            return answer
        print(f'  one of: {", ".join(allowed)}')


def show(task, R, request):
    """Print one request for the reviewer: where it stands, what came before, its reasoning, its calls."""
    A = [e for e in R['req'] if e['kind'] == 'assistant']
    i = next(k for k, e in enumerate(A) if e['index'] == request)
    e, prev = A[i], A[i - 1] if i else None
    inputs = {}
    for p in R['parts']:
        if p['type'] == 'tool':
            inputs.setdefault(p['mid'], []).append(p)
    ordered = lambda mid: [p['d'] for p in sorted(inputs.get(mid, []), key=lambda p: p['ordinal'])]
    seen = {c['key'] for earlier in A[:i] for c in earlier['calls']}
    print('\n' + '=' * 100)
    print(f'{task}, request {request}: {e["reasoning"]} reasoning tokens, prompt {e["depth"]} tokens')
    if i == 0:
        print('This is the first request of the run.')
    elif e['depth'] < prev['depth'] - D.COLLAPSE:
        print('A compaction was applied just before this request.')
    if prev:
        print('\n--- the request before it called:')
        for d in ordered(prev['mid']):
            state = d.get('state', {})
            print(f'  {d.get("name")} [{state.get("status")}] {json.dumps(state.get("input"))[:400]}')
    print('\n--- reasoning:')
    print(e['rtext'])
    print('\n--- it then called:')
    calls = ordered(e['mid'])
    for d, c in zip(calls, e['calls']):
        state = d.get('state', {})
        print(f'  {d.get("name")} [{state.get("status")}] {"(same call made earlier in the run) " if c["key"] in seen else ""}{json.dumps(state.get("input"))[:400]}')
    if not calls:
        print(f'  nothing (finish: {e.get("finish")})')


def choose_class(prompt='class'):
    for n, cls in enumerate(D.CLASSES, 1):
        print(f'  {n}. {cls}')
    return D.CLASSES[int(ask(f'{prompt} [1-{len(D.CLASSES)}]: ', [str(n) for n in range(1, len(D.CLASSES) + 1)])) - 1]


def main():
    sample = json.load(open(os.path.join(HERE, 'review-sample.json')))
    state = json.load(open(OUT)) if os.path.exists(OUT) else dict(reviewer=REVIEWER, rubric_version=sample['rubric_version'], seed=sample['seed'], classes={}, resolutions={})
    runs = {run.split('-')[2]: D.analyse(run) for run in D.RUNS}
    if not RESOLVE:
        todo = [(st['run'], request) for st in sample['strata'] for request in st['drawn'] if str(request) not in state['classes'].get(st['run'], {})]
        print(f'{len(todo)} requests to review. The classes are those of diagnostics/reasoning-rubric.md.')
        for n, (task, request) in enumerate(todo, 1):
            show(task, runs[task], request)
            print(f'\n({n} of {len(todo)})')
            state['classes'].setdefault(task, {})[str(request)] = choose_class()
            json.dump(state, open(OUT, 'w'), indent=1)
        print(f'\nDone. Answers are in {OUT}.')
    else:
        first = {task: D.classify_reasoning(R['req']) for task, R in runs.items()}
        result = D.agreement(first, state)
        if not result:
            print('No second pass to resolve yet.')
            return
        for task, request, a, b in result['disagreements']:
            if str(request) in state.get('resolutions', {}).get(task, {}):
                continue
            show(task, runs[task], request)
            print(f'\nfirst pass: {a}\nsecond pass: {b}')
            kept = choose_class('class to keep')
            for code, text in REASONS.items():
                print(f'  {code}. {text}')
            reason = ask('why [a-d]: ', list(REASONS))
            state.setdefault('resolutions', {}).setdefault(task, {})[str(request)] = dict(kept=kept, reason=REASONS[reason])
            json.dump(state, open(OUT, 'w'), indent=1)
        print('Every disagreement has a kept class and a reason.')
    json.dump(D.CACHE, open(D.CACHE_PATH, 'w'))


if __name__ == '__main__':
    main()

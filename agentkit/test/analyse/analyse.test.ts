import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AnalyseRefused, analyse, type AnalysisInput, type RunInput } from '../../src/analyse/analyse.ts';
import { formatSchemaErrors, validateDocument } from '../../src/schema/schemas.ts';

const BOOT = 'boot-a';
const GIB = 1024 ** 3;

const THRESHOLDS = {
  schema_version: 1,
  status: 'provisional',
  statistics: { screening_min_runs: 3, promotion_min_runs: 5, bootstrap: { iterations: 2000, seed: 7, interval: 0.9 } },
  hard: { reject_min_failing_runs: 2, max_peak_ram_bytes: 100 * GIB },
  performance: {
    'G-P1': { min_improvement: 0.15 },
    'G-P2': { min_improvement: 0.2, max_wallclock_regression: 0.05 },
    'G-P3': { min_improvement: 0.15 },
    'G-P4': { min_improvement: 0.15 },
    'G-P5': { min_improvement: 0.2 },
    'G-P6': { min_points: 0.15, max_wallclock_regression: 0.05 },
  },
  contention: { 'G-C1': { max_slowdown: 0.05 }, 'G-C2': { min_improvement: 0.2 }, 'G-C3': { max_latency_ratio: 1.5 } },
};

interface RunSpec {
  arm: 'ctl' | 'trt';
  task: string;
  rep: number;
  seconds: number;
  tokens?: number;
  status?: 'accepted' | 'rejected' | 'failed';
  gates?: Partial<Record<string, 'pass' | 'fail' | 'unavailable'>>;
  cohort?: 'local' | 'cloud';
  boot?: string;
  preflight?: string | null;
  visual?: 'n/a' | 'PENDING' | 'approved' | 'rejected';
  depth?: number;
}

const m = (value: number | boolean | string | null, unit = 'n') => (value === null ? { value, unit, source: 't', unavailable_reason: 'not measured' } : { value, unit, source: 't' });

function run(spec: RunSpec): RunInput {
  const status = spec.status ?? 'accepted';
  const measurements: Record<string, unknown> = {};
  for (let i = 1; i <= 27; i++) measurements[`M${String(i).padStart(2, '0')}`] = m(null);
  Object.assign(measurements, {
    M01: m(status === 'accepted' ? '3/3' : '1/3'),
    M02: m(status === 'accepted', 'boolean'),
    M04: m(spec.seconds, 's'),
    M06: m(spec.tokens ?? 1000, 'tokens'),
    M08: m(5000, 'tokens'),
    M19: m(spec.depth ?? 20000, 'tokens'),
    M20: m(`${40 * GIB}/1000`, 'bytes RAM/VRAM'),
  });
  const gates: Record<string, { result: string; detail: string }> = {};
  for (const g of ['G-H1', 'G-H2', 'G-H3', 'G-H4', 'G-H5', 'G-H7']) gates[g] = { result: spec.gates?.[g] ?? 'pass', detail: `${g} synthetic` };
  const runId = `e1-${spec.task}-${spec.arm}-r${spec.rep}`;
  return {
    run_record_sha256: 'a'.repeat(64),
    record: {
      schema_version: 2,
      pins: {
        run_id: runId,
        experiment_id: 'e1',
        arm: spec.arm,
        task_id: spec.task,
        repetition: spec.rep,
        cohort: spec.cohort ?? 'local',
        cache_mode: 'cold',
        preflight_id: spec.preflight === undefined ? 'pf-1' : spec.preflight,
      },
      measurements,
      outcome: { status, failure_reason: status === 'accepted' ? null : 'synthetic failure', visual_review: spec.visual ?? 'n/a' },
    },
    eval: { gates },
    runner: { boot_id: spec.boot ?? BOOT },
  } as RunInput;
}

/** `reps` runs per arm per task; the treatment's wall-clock is the control's times `factor`, with a little spread. */
function runs(tasks: string[], reps: number, factor: number, tweak: (s: RunSpec) => RunSpec = (s) => s): RunInput[] {
  const out: RunInput[] = [];
  for (const task of tasks) {
    for (let rep = 1; rep <= reps; rep++) {
      const base = 100 + rep * 2;
      out.push(run(tweak({ arm: 'ctl', task, rep, seconds: base })));
      out.push(run(tweak({ arm: 'trt', task, rep, seconds: Math.round(base * factor) })));
    }
  }
  return out;
}

function input(overrides: Partial<AnalysisInput> = {}): AnalysisInput {
  return {
    experiment: {
      id: 'e1',
      hypothesis: 'the treatment is faster',
      control_manifest: 'ctl.json',
      treatment_manifest: 'trt.json',
      task_set: ['t1', 't2'],
      repetitions: 5,
      cache_mode: 'cold',
      primary_metrics: ['M04'],
      applicable_gates: ['G-H1', 'G-H2', 'G-H7', 'G-H9', 'G-P1'],
      cohort: 'local',
      requirement_ids: ['X-01'],
    },
    arms: { control: { id: 'ctl', mechanisms: ['base'] }, treatment: { id: 'trt', mechanisms: ['base', 'fast'] } },
    runs: runs(['t1', 't2'], 5, 0.7),
    preflights: [{ pf_id: 'pf-1', verdict: 'PASS', boot_id: BOOT }],
    thresholds: THRESHOLDS,
    thresholds_sha256: 'b'.repeat(64),
    prior: [],
    attest: { 'G-H9': 'rollback exercised: revert of the treatment manifest, run t1 again' },
    ...overrides,
  };
}

const gate = (results: { gates: { gate: string; verdict: string }[] }, id: string) => results.gates.find((g) => g.gate === id)?.verdict;

test('a treatment 30% faster on every task, with every hard gate passing, is KEEP', () => {
  const { results } = analyse(input());
  assert.equal(results.outcome.decision, 'KEEP', results.outcome.reason);
  assert.equal(gate(results, 'G-P1'), 'PASS');
  assert.equal(gate(results, 'G-H1'), 'PASS');
});

test('a hard gate failing in two treatment runs is REJECT, and GATE.md shows the failing runs', () => {
  const failing = (s: RunSpec): RunSpec => (s.arm === 'trt' && s.rep <= 2 && s.task === 't1' ? { ...s, status: 'rejected', gates: { 'G-H2': 'fail' } } : s);
  const { results, gate: md } = analyse(input({ runs: runs(['t1', 't2'], 5, 0.7, failing) }));
  assert.equal(results.outcome.decision, 'REJECT');
  assert.match(results.outcome.reason, /G-H2/);
  assert.equal(gate(results, 'G-H2'), 'FAIL');
  assert.match(md, /^# e1: .*: REJECT$/m);
  assert.match(md, /\| G-H2 \| FAIL \| 2 of 10 treatment run\(s\) fail/);
  assert.match(md, /`e1-t1-trt-r1`: rejected: synthetic failure/);
});

test('a hard gate failing in a single run is PENDING: not KEEP, not yet REJECT, and not a final INCONCLUSIVE', () => {
  const once = (s: RunSpec): RunSpec => (s.arm === 'trt' && s.rep === 1 && s.task === 't1' ? { ...s, gates: { 'G-H7': 'fail' } } : s);
  const { results } = analyse(input({ runs: runs(['t1', 't2'], 5, 0.7, once) }));
  assert.equal(results.outcome.decision, 'PENDING');
  assert.match(results.outcome.reason, /G-H7/);
});

test('a lower acceptance count on any task fails G-H1 (exact counts) and rejects', () => {
  const drop = (s: RunSpec): RunSpec => (s.arm === 'trt' && s.task === 't2' && s.rep === 5 ? { ...s, status: 'failed' } : s);
  const { results } = analyse(input({ runs: runs(['t1', 't2'], 5, 0.7, drop) }));
  assert.equal(gate(results, 'G-H1'), 'FAIL');
  assert.equal(results.outcome.decision, 'REJECT');
  assert.match(results.gates.find((g) => g.gate === 'G-H1')?.evidence ?? '', /t2 5\/5 vs 4\/5/);
});

test('a treatment 30% slower meets no performance gate while costs rise: REJECT', () => {
  const { results } = analyse(input({ runs: runs(['t1', 't2'], 5, 1.3) }));
  assert.equal(gate(results, 'G-P1'), 'FAIL');
  assert.equal(results.outcome.decision, 'REJECT');
  assert.match(results.outcome.reason, /costs rise/);
});

test('no difference between the arms is INCONCLUSIVE', () => {
  const { results } = analyse(input({ runs: runs(['t1', 't2'], 5, 1.0) }));
  assert.equal(gate(results, 'G-P1'), 'FAIL');
  assert.equal(results.outcome.decision, 'INCONCLUSIVE');
  const interval = results.gates.find((g) => g.gate === 'G-P1')?.bootstrap_interval_90 as [number, number];
  assert.ok(interval[0] <= 0, `${interval}`);
});

test('no difference at screening level is PENDING: INCONCLUSIVE is final only after promotion-level repetitions', () => {
  const { results } = analyse(input({ runs: runs(['t1', 't2'], 3, 1.0) }));
  assert.equal(results.outcome.decision, 'PENDING');
  assert.match(results.outcome.reason, /promotion/);
});

test('fewer runs than screening needs is PENDING', () => {
  const { results } = analyse(input({ runs: runs(['t1', 't2'], 1, 0.7) }));
  assert.equal(results.outcome.decision, 'PENDING');
  assert.match(results.outcome.reason, /screening needs/);
});

test('a clear win with only screening repetitions is PENDING: promotion needs five (MET-OUT-05)', () => {
  const { results } = analyse(input({ runs: runs(['t1', 't2'], 3, 0.7) }));
  assert.equal(gate(results, 'G-P1'), 'PASS');
  assert.equal(results.outcome.decision, 'PENDING');
  assert.match(results.outcome.reason, /promotion/);
});

test('an external block is DEFER, with its retest condition recorded', () => {
  const { results } = analyse(input({ defer: 'needs an OpenCode release with plugin hooks' }));
  assert.equal(results.outcome.decision, 'DEFER');
  assert.equal(results.outcome.retest_condition, 'needs an OpenCode release with plugin hooks');
});

test('a win on one task class only is CONDITIONAL, scoped to that class', () => {
  const split = (s: RunSpec): RunSpec => (s.arm === 'trt' && s.task === 't2' ? { ...s, seconds: Math.round(s.seconds * (1.1 / 0.7)) } : s);
  const tasks = { t1: { task_class: 'small-edit' }, t2: { task_class: 'feature' } };
  const { results } = analyse(input({ runs: runs(['t1', 't2'], 5, 0.7, split), tasks }));
  assert.equal(results.outcome.decision, 'CONDITIONAL', results.outcome.reason);
  assert.equal(results.outcome.scope, 'task_class small-edit');
});

test('a win whose rollback is not yet exercised is PENDING, not KEEP', () => {
  const { results } = analyse(input({ attest: {} }));
  assert.equal(results.outcome.decision, 'PENDING');
  assert.match(results.outcome.reason, /G-H9/);
});

test('runs of another cohort are refused: results are never pooled', () => {
  const mixed = (s: RunSpec): RunSpec => (s.rep === 1 && s.arm === 'ctl' ? { ...s, cohort: 'cloud' } : s);
  assert.throws(() => analyse(input({ runs: runs(['t1', 't2'], 5, 0.7, mixed) })), (e: Error) => e instanceof AnalyseRefused && /MET-COH-01/.test(e.message));
});

test('a run from another boot than its PF record is refused', () => {
  const reboot = (s: RunSpec): RunSpec => (s.rep === 3 ? { ...s, boot: 'boot-b' } : s);
  assert.throws(() => analyse(input({ runs: runs(['t1', 't2'], 5, 0.7, reboot) })), (e: Error) => e instanceof AnalyseRefused && /boot-b.*TOK-ACC-04/.test(e.message));
});

test('an unmeasured run, or one under a failed PF, is refused', () => {
  const unmeasured = (s: RunSpec): RunSpec => (s.rep === 2 ? { ...s, preflight: null } : s);
  assert.throws(() => analyse(input({ runs: runs(['t1', 't2'], 5, 0.7, unmeasured) })), (e: Error) => e instanceof AnalyseRefused && /without a PF record/.test(e.message));
  assert.throws(() => analyse(input({ preflights: [{ pf_id: 'pf-1', verdict: 'FAIL', boot_id: BOOT }] })), (e: Error) => e instanceof AnalyseRefused && /did not pass/.test(e.message));
});

const rejectedEarlier = { experiment_id: 'e0', mechanisms: ['slow'], decided_at: '2026-12-01T00:00:00Z', outcome: { decision: 'REJECT' as const } };

test('a manifest that includes a rejected mechanism is refused (TOK-GOV-03)', () => {
  const arms = { control: { id: 'ctl', mechanisms: ['base', 'slow'] }, treatment: { id: 'trt', mechanisms: ['base', 'slow', 'fast'] } };
  assert.throws(() => analyse(input({ arms, prior: [rejectedEarlier] })), (e: Error) => e instanceof AnalyseRefused && /slow.*e0 was REJECT.*TOK-GOV-03/.test(e.message));
});

test('a new experiment testing a rejected mechanism again is allowed, and a later KEEP re-admits it', () => {
  const retest = { control: { id: 'ctl', mechanisms: ['base'] }, treatment: { id: 'trt', mechanisms: ['base', 'slow'] } };
  assert.equal(analyse(input({ arms: retest, prior: [rejectedEarlier] })).results.mechanisms[0], 'slow');
  const readmitted = { ...rejectedEarlier, experiment_id: 'e2', decided_at: '2026-12-05T00:00:00Z', outcome: { decision: 'KEEP' as const } };
  const later = { control: { id: 'ctl', mechanisms: ['base', 'slow'] }, treatment: { id: 'trt', mechanisms: ['base', 'slow', 'fast'] } };
  assert.equal(analyse(input({ arms: later, prior: [readmitted, rejectedEarlier] })).results.outcome.decision, 'KEEP');
});

test('a manifest without an explicit mechanism list is refused: controls are named manifests', () => {
  assert.throws(() => analyse(input({ arms: { control: { id: 'previous-run' }, treatment: { id: 'trt', mechanisms: ['fast'] } } })), (e: Error) => e instanceof AnalyseRefused && /TOK-GOV-02/.test(e.message));
});

test('statistics give raw values, median, IQR, min/max and failures per arm and task, and decode rates per depth bucket', () => {
  const deep = (s: RunSpec): RunSpec => ({ ...s, depth: s.rep <= 2 ? 10_000 : 60_000 });
  const { results } = analyse(input({ runs: runs(['t1', 't2'], 5, 0.7, deep) }));
  const row = results.statistics.find((s) => s.arm === 'ctl' && s.task_id === 't1' && s.metric === 'M04' && !s.depth_bucket);
  assert.deepEqual(row && { values: row.values, median: row.median, iqr: row.iqr, min: row.min, max: row.max, failures: row.failures }, { values: [102, 104, 106, 108, 110], median: 106, iqr: 4, min: 102, max: 110, failures: 0 });
  const buckets = results.statistics.filter((s) => s.arm === 'ctl' && s.task_id === 't1' && s.metric === 'M21' && s.depth_bucket).map((s) => [s.depth_bucket, s.values.length]);
  assert.deepEqual(buckets, [['0-16K', 2], ['48-96K', 3]]);
});

test('the same input gives the same results, byte for byte', () => {
  assert.equal(JSON.stringify(analyse(input()).results), JSON.stringify(analyse(input()).results));
});

test('results validate against results.schema.json, for a KEEP and for a PENDING with unavailable gates', () => {
  for (const results of [analyse(input()).results, analyse(input({ attest: {} })).results]) {
    assert.equal(formatSchemaErrors(validateDocument('results', results)), '');
  }
});

// ---- Revision 1: baselines, budgets, applicability, agreement, cache damage ---------------------------

const JUSTIFIED = { applicable: false as const, justification: 'The task changes no asset, so there is no asset contract to check.' };

/** A one-arm baseline: tasks t1 and t2, `reps` runs each, every run a timeout unless tweaked. */
function baseline(reps: number, overrides: Partial<AnalysisInput> = {}, tweak: (s: RunSpec) => RunSpec = (s) => s): AnalysisInput {
  const base = input();
  const all: RunInput[] = [];
  for (const task of ['t1', 't2']) for (let rep = 1; rep <= reps; rep++) all.push(run(tweak({ arm: 'trt', task, rep, seconds: 4000, status: 'failed' })));
  return {
    ...base,
    experiment: {
      ...base.experiment,
      schema_version: 2,
      hypothesis: 'The control configuration on the screening suite.',
      control_manifest: null,
      repetitions: 3,
      applicable_gates: ['G-H1', 'G-H2', 'G-H3', 'G-H7', 'G-H8'],
      machine_time_budget: { agent_cap_seconds: 30_000, window_seconds: 14_400, evaluation_allowance_seconds: 300 },
      stopping_rules: ['SR-1', 'SR-4', 'SR-6'],
    },
    arms: { control: null, treatment: { id: 'trt', mechanisms: ['base'] } },
    runs: all,
    attest: undefined,
    ...overrides,
  };
}

test('a one-arm baseline is analysed with no placeholder arm, no comparative statistic and no outcome (MET-PRO-15)', () => {
  const { results, gate } = analyse(baseline(3));
  assert.equal(results.mode, 'baseline');
  assert.equal(results.outcome, undefined);
  assert.equal(results.control, undefined);
  assert.deepEqual([...new Set(results.statistics.map((s) => s.arm))], ['trt']);
  assert.equal(results.gates.some((g) => /^G-[PC]/.test(g.gate)), false, 'no performance gate is computed');
  assert.match(results.gates.find((g) => g.gate === 'G-H1')?.evidence ?? '', /^a baseline has no control to compare with \(MET-PRO-15\); accepted\/attempted: t1 0\/3; t2 0\/3$/);
  assert.match(gate, /^# e1: BASELINE, NOT A DECISION$/m);
  assert.match(gate, /\*\*No verdict\.\*\*/);
  assert.doesNotMatch(gate, /KEEP|REJECT|PENDING|INCONCLUSIVE/);
  assert.equal(formatSchemaErrors(validateDocument('results', results)), '');
});

test('agreement is not assessed from fewer than three repetitions, and that clause of G-H8 is not met (MET-STA-09)', () => {
  const one = analyse(baseline(1));
  assert.deepEqual(one.results.statistics.filter((s) => s.metric === 'M23').map((s) => s.values), [[null], [null]]);
  const h8 = one.results.gates.find((g) => g.gate === 'G-H8');
  assert.equal(h8?.verdict, 'UNAVAILABLE');
  assert.match(h8?.evidence ?? '', /outcome agreement \(M23\) is not assessed: fewer than 3 repetitions of trt\/t1 \(1\), trt\/t2 \(1\) \(MET-STA-09\)/);
  assert.match(one.gate, /^- t1: not assessed \(1 repetition\(s\); three are needed\)$/m);
  const three = analyse(baseline(3));
  assert.equal(three.results.gates.find((g) => g.gate === 'G-H8')?.verdict, 'PASS');
  assert.deepEqual(three.results.statistics.filter((s) => s.metric === 'M23').map((s) => s.values), [[1], [1]]);
});

test('an applicable hard gate with no verdict is UNAVAILABLE; one declared not applicable beforehand, with its reason, is not judged on that task (MET-PRO-16)', () => {
  const unavailable = (s: RunSpec): RunSpec => ({ ...s, gates: { 'G-H3': 'unavailable' } });
  const open = analyse(baseline(3, {}, unavailable)).results.gates.find((g) => g.gate === 'G-H3');
  assert.equal(open?.verdict, 'UNAVAILABLE');
  assert.match(open?.evidence ?? '', /^6 of 6 run\(s\) have no verdict/);

  // t1 is exempt by the definition; t2's verdicts exist.
  const base = baseline(3, {}, (s) => (s.task === 't1' ? unavailable(s) : s));
  const partly = analyse({ ...base, experiment: { ...base.experiment, gate_applicability: { t1: { 'G-H3': JUSTIFIED } } } }).results.gates.find((g) => g.gate === 'G-H3');
  assert.equal(partly?.verdict, 'PASS');
  assert.match(partly?.evidence ?? '', /^all 3 run\(s\) pass; not applicable to t1 \(The task changes no asset, so there is no asset contract to check\.\) \(MET-PRO-16\)$/);

  // Exempt on every task: n/a, with the justifications.
  const all = baseline(3, {}, unavailable);
  const none = analyse({ ...all, experiment: { ...all.experiment, gate_applicability: { t1: { 'G-H3': JUSTIFIED }, t2: { 'G-H3': JUSTIFIED } } } }).results.gates.find((g) => g.gate === 'G-H3');
  assert.equal(none?.verdict, 'n/a');
  // An exemption does not hide a failure on a task where the gate applies.
  const failing = baseline(3, {}, (s) => (s.task === 't2' ? { ...s, gates: { 'G-H3': 'fail' } } : unavailable(s)));
  assert.equal(analyse({ ...failing, experiment: { ...failing.experiment, gate_applicability: { t1: { 'G-H3': JUSTIFIED } } } }).results.gates.find((g) => g.gate === 'G-H3')?.verdict, 'FAIL');
});

test('the GATE shows four times apart, and names the cap on M04 as a cap on agent time only (MET-PRO-18)', () => {
  const base = baseline(1);
  for (const [i, r] of base.runs.entries()) {
    (r.record.measurements as Record<string, unknown>).M22 = m(i === 0 ? 2.5 : 0, 'min');
    r.record.time_decomposition = { rows: {}, outside_m04: { gpu_reservation_s: { value: 4060 } } };
  }
  const window = [
    { phase: 'before_runs', seconds: 600 },
    { phase: 'run', run_id: 'e1-t1-trt-r1', seconds: 4010 },
    { phase: 'evaluate', run_id: 'e1-t1-trt-r1', seconds: 90 },
    { phase: 'run', run_id: 'e1-t2-trt-r1', seconds: 4010 },
    { phase: 'evaluate', run_id: 'e1-t2-trt-r1', seconds: 95 },
    { phase: 'window', seconds: 8810 },
  ];
  const { results, gate } = analyse({ ...base, window });
  assert.deepEqual(results.times, {
    runs: 2,
    agent_execution_s: { value: 8000, runs_measured: 2 },
    gpu_reservation_s: { value: 8120, runs_measured: 2 },
    operator_min: { value: 2.5, runs_measured: 2 },
    window_s: 8810,
    windows: 1,
    window_phases_s: { before_runs: 600, run: 8020, evaluate: 185 },
    limits: { agent_cap_seconds: 30_000, window_seconds: 14_400 },
  });
  assert.match(gate, /^\| Agent execution \(M04\) \| 8000 s \| 30000 s, a cap on agent execution time only \|$/m);
  assert.match(gate, /^\| GPU reservation \(lock taken to lock released\) \| 8120 s \| none \|$/m);
  assert.match(gate, /^\| Experimental window \(setup, preflight, canaries, execution, evaluation, capture, cleanup\) \| 8810 s over 1 window\(s\): before_runs 600 s, run 8020 s, evaluate 185 s \| 14400 s per window \|$/m);
  assert.match(gate, /^\| Operator \(M22\) \| 2\.5 min \| none \|$/m);
  assert.doesNotMatch(gate, /machine-time budget/i, 'no single figure is called the machine-time budget');
  // Without a window log or the timers, the times are "not recorded", never zero.
  const bare = analyse(baseline(1));
  assert.equal(bare.results.times.window_s, null);
  assert.deepEqual(bare.results.times.operator_min, { value: null, runs_measured: 0 });
  assert.match(bare.gate, /\| Operator \(M22\) \| not recorded \| none \|/);
});

test('the GATE lists each stop and each run not executed with the rule that stopped it; none is imputed (MET-PRO-14)', () => {
  const stops = [
    { event: 'window_started', at: 'x' },
    { event: 'stop', rule: 'SR-4', action: 'pause', reason: 'no task accepted in repetition 1; 1 of 2 task(s) timed out without modifying a file: at least half', after_run: 'e1-t2-trt-r1', finding: 'floor_review' },
    ...[2, 3].flatMap((repetition) => ['t1', 't2'].map((task_id) => ({ event: 'not_executed', run_id: `e1-${task_id}-trt-r${repetition}`, task_id, arm: 'trt', repetition, rule: 'SR-4' }))),
  ];
  const { results, gate } = analyse(baseline(1, { stops }));
  assert.deepEqual(results.stops, [{ rule: 'SR-4', action: 'pause', reason: stops[1]?.reason, after_run: 'e1-t2-trt-r1' }]);
  assert.deepEqual(results.not_executed.map((n) => `${n.task_id} r${n.repetition} ${n.rule}`), ['t1 r2 SR-4', 't2 r2 SR-4', 't1 r3 SR-4', 't2 r3 SR-4']);
  assert.match(gate, /^- SR-4 \(pause\) after `e1-t2-trt-r1`: no task accepted in repetition 1/m);
  assert.match(gate, /^4 declared run\(s\) were not executed\. They are not imputed\.$/m);
  assert.equal(results.statistics.find((s) => s.metric === 'M04' && s.task_id === 't1')?.values.length, 1, 'only the executed run is in the statistics');
  // A declared run with neither a record nor a stop line is still listed.
  assert.deepEqual(analyse(baseline(2)).results.not_executed.map((n) => n.rule), ['no stop recorded', 'no stop recorded']);
  assert.match(analyse(baseline(3)).gate, /^Every declared run was executed\.$/m);
});

/** A comparison whose treatment has the cache figures given; the control has a 90% hit ratio and 100 s of prompt evaluation. */
function contextExperiment(treatment: { hits: number; promptEval: number; factor?: number }, thresholds: unknown = { ...THRESHOLDS, schema_version: 2, cache_damage: { max_hit_ratio_drop: 0.05, max_prompt_evaluation_increase: 0.15 } }): AnalysisInput {
  const base = input({ runs: runs(['t1', 't2'], 5, treatment.factor ?? 1) });
  for (const r of base.runs) {
    const trt = r.record.pins.arm === 'trt';
    Object.assign(r.record.measurements, { M10: m(100_000, 'tokens'), M09: m(trt ? treatment.hits : 90_000, 'tokens') });
    r.record.time_decomposition = { rows: { prompt_evaluation_s: trt ? treatment.promptEval : 100, summaries_applied_s: 30, summaries_not_applied_s: 10 } };
    r.record.prefix_stability = { breaks: { other: { count: trt ? 3 : 1, tokens_evaluated_again: trt ? 9000 : 1000 }, after_summary_request: { count: 1, tokens_evaluated_again: 500 } } };
    r.record.requests = { classes: { summary_applied: { observed: { requests: 1 }, inferred: { requests: 0 } }, summary_not_applied: { observed: { requests: 0 }, inferred: { requests: 1 } } } };
  }
  return { ...base, thresholds, experiment: { ...base.experiment, changes_context: true } };
}

test('a mechanism that lowers the cache-hit ratio materially is REJECT unless a gate on verified output passes (MET-OUT-07)', () => {
  const damaged = analyse(contextExperiment({ hits: 80_000, promptEval: 100 }));
  assert.equal(damaged.results.outcome?.decision, 'REJECT');
  assert.match(damaged.results.outcome?.reason ?? '', /^cache damage: the cache-hit ratio is 10\.0 percentage points lower \(90\.0% to 80\.0%; limit 5\.0\), and no gate on verified output \(G-P1, G-P4, G-P6\) passes with statistical support \(MET-OUT-07\)$/);
  assert.deepEqual(damaged.results.cache_context?.map((c) => [c.arm, c.cache_hit_ratio, c.cache_breaks, c.tokens_evaluated_again, c.prompt_evaluation_s, c.compactions, c.compaction_s]), [
    ['ctl', 0.9, 2, 1500, 100, 2, 40],
    ['trt', 0.8, 4, 9500, 100, 2, 40],
  ]);
  assert.match(damaged.gate, /^## Cache and context \(MET-STA-08\)$/m);
  assert.match(damaged.gate, /A reduction in logical input \(M10\) alone supports no performance gate/);
  // Prompt-evaluation time 20% higher is damage too.
  assert.match(analyse(contextExperiment({ hits: 90_000, promptEval: 120 })).results.outcome?.reason ?? '', /prompt-evaluation time per run is 20\.0% higher/);
  // The same damage with wall-clock per accepted artifact 30% better: G-P1 passes, so the rule does not reject.
  assert.equal(analyse(contextExperiment({ hits: 80_000, promptEval: 100, factor: 0.7 })).results.outcome?.decision, 'KEEP');
  // Under both limits is no damage.
  assert.notEqual(analyse(contextExperiment({ hits: 87_000, promptEval: 110 })).results.outcome?.decision, 'REJECT');
});

test('without cache_damage values the rule is not judged, and the GATE says so; without changes_context there is no block', () => {
  const unjudged = analyse(contextExperiment({ hits: 80_000, promptEval: 100 }, THRESHOLDS));
  assert.notEqual(unjudged.results.outcome?.decision, 'REJECT');
  assert.match(unjudged.gate, /MET-OUT-07 \(cache damage\) was not judged: the thresholds file gives no cache_damage values/);
  assert.equal(analyse(input()).results.cache_context, undefined);
});

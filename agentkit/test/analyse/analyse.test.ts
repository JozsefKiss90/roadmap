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

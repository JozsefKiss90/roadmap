/**
 * `agentkit analyse` (T-MET-5): an experiment's run records → results.json and GATE.md.
 *
 * Pure: `analyse()` takes everything already read (see `load.ts`) and applies the rules mechanically.
 *
 * - MET-STA-02: per arm, task and metric, the raw values, median, IQR, min/max and failures.
 * - MET-STA-03: a performance gate passes only when the median effect meets its threshold **and** the
 *   paired bootstrap 90% interval of the effect excludes zero.
 * - MET-STA-04: correctness as exact accepted/attempted counts per arm and task (G-H1).
 * - MET-STA-05: rate metrics also reported per context-depth bucket.
 * - MET-OUT-01…06: the outcome, with negative results in the same detail as positive ones.
 * - MET-COH-01, TOK-ACC-04, TOK-GOV-02/03: refusals, raised as AnalyseRefused before anything is judged.
 */
import { median, pairedBootstrap, summarise } from './stats.ts';
import { THRESHOLDS_SCHEMA, type Thresholds } from './thresholds.ts';
import { validate } from '../schema/validate.ts';
import { formatSchemaErrors } from '../schema/schemas.ts';

/** The input cannot be analysed as it stands: nothing is judged and nothing is written. */
export class AnalyseRefused extends Error {}

type Status = 'accepted' | 'rejected' | 'failed' | 'timeout' | 'infra_failure' | 'invalid';
type Verdict = 'PASS' | 'FAIL' | 'UNAVAILABLE' | 'n/a';
export type Decision = 'KEEP' | 'REJECT' | 'DEFER' | 'CONDITIONAL' | 'INCONCLUSIVE' | 'PENDING';

interface Measurement {
  value: number | boolean | string | null;
  unit?: string;
  unavailable_reason?: string;
}

/** One run as analysis sees it: its run.json, its raw/eval.json gate inputs and its raw/runner.json. */
export interface RunInput {
  record: {
    pins: {
      run_id: string;
      experiment_id: string;
      arm: string;
      task_id: string;
      repetition: number;
      cohort: 'local' | 'cloud';
      preflight_id: string | null;
    };
    measurements: Record<string, Measurement>;
    outcome: { status: Status; failure_reason: string | null; visual_review: 'n/a' | 'PENDING' | 'approved' | 'rejected' };
  };
  /** raw/eval.json: the per-run gate inputs (G-H1…H5, G-H7). Missing when the run was never evaluated. */
  eval?: { gates: Record<string, { result: 'pass' | 'fail' | 'unavailable'; detail: string }> };
  /** raw/runner.json: the boot the run ran in, and when it ended. */
  runner: { boot_id?: string; ended_at?: string };
  run_record_sha256: string;
}

export interface Experiment {
  id: string;
  hypothesis: string;
  control_manifest: string;
  treatment_manifest: string;
  task_set: string[];
  repetitions: number;
  cache_mode: string;
  primary_metrics: string[];
  applicable_gates: string[];
  cohort: 'local' | 'cloud';
  requirement_ids: string[];
}

/** An arm manifest's identity: its id and the mechanisms it lists explicitly (TOK-GOV-02). */
export interface ArmIdentity {
  id: string;
  mechanisms?: string[];
}

/** A PF record, as much as admission to analysis needs. */
export interface Preflight {
  pf_id: string;
  verdict: string;
  boot_id: string;
}

/** An earlier experiment's results.json, for TOK-GOV-03. */
export interface PriorResult {
  experiment_id: string;
  mechanisms?: string[];
  decided_at?: string;
  outcome: { decision: Decision };
}

/** A task's class and whether it needs human review: for CONDITIONAL scopes and G-H11. */
export interface TaskInfo {
  task_class?: string;
  human_review?: { required: boolean };
}

export interface AnalysisInput {
  experiment: Experiment;
  arms: { control: ArmIdentity; treatment: ArmIdentity };
  runs: RunInput[];
  preflights: Preflight[];
  thresholds: unknown;
  thresholds_sha256: string;
  prior: PriorResult[];
  tasks?: Record<string, TaskInfo>;
  /** Evidence for the gates no run record can show (G-H9 rollback, G-H10 tool compatibility). */
  attest?: Record<string, string>;
  /** MET-OUT-03: the external condition that blocks the mechanism, and so the condition to retest. */
  defer?: string;
}

export interface GateResult {
  gate: string;
  verdict: Verdict;
  evidence: string;
  bootstrap_interval_90?: [number, number];
  /** Internal: whether a FAIL is reproducible (MET-OUT-02). Not written to results.json. */
  reproducible?: boolean;
  /** Internal: the median effect of a performance gate, signed so that positive is better. */
  effect?: number | null;
}

export interface StatisticsRow {
  arm: string;
  task_id: string;
  metric: string;
  values: (number | null)[];
  median: number | null;
  iqr: number | null;
  min: number | null;
  max: number | null;
  failures: number;
  depth_bucket?: string;
}

export interface Results {
  schema_version: 2;
  experiment_id: string;
  cohort: 'local' | 'cloud';
  control: string;
  treatment: string;
  mechanisms: string[];
  decided_at?: string;
  runs: { run_id: string; arm: string; task_id: string; status: Status; run_record_sha256: string }[];
  statistics: StatisticsRow[];
  gates: { gate: string; verdict: Verdict; evidence: string; bootstrap_interval_90?: [number, number] }[];
  outcome: { decision: Decision; reason: string; scope?: string; retest_condition?: string };
  thresholds_sha256: string;
}

const HARD_GATES = ['G-H1', 'G-H2', 'G-H3', 'G-H4', 'G-H5', 'G-H6', 'G-H7', 'G-H8', 'G-H9', 'G-H10', 'G-H11'];
const PERFORMANCE_GATES = ['G-P1', 'G-P2', 'G-P3', 'G-P4', 'G-P5', 'G-P6', 'G-C1', 'G-C2', 'G-C3'];
const EVAL_GATES = ['G-H2', 'G-H3', 'G-H4', 'G-H5', 'G-H7'];
/** Metrics compared within depth buckets (MET-STA-05): decode rate. Depth is M19, peak context. */
const RATE_METRICS = ['M21'];
export const DEPTH_BUCKETS = [
  { name: '0-16K', below: 16_000 },
  { name: '16-48K', below: 48_000 },
  { name: '48-96K', below: 96_000 },
  { name: '>96K', below: Infinity },
] as const;
const METRICS = Array.from({ length: 27 }, (_, i) => `M${String(i + 1).padStart(2, '0')}`);
/** A run that did not produce an accepted artifact: counted in MET-STA-02 failures, and its cost still counts per accepted artifact. */
const FAILED = (s: Status) => s !== 'accepted';

/**
 * A measurement as one number: booleans as 1/0, `a/b` counts (M01) as a ratio, and the first
 * component of the other compound values (M14 input tokens, M17 calls, M20 RAM, M21 decode t/s).
 */
export function numeric(metric: string, m: Measurement | undefined): number | null {
  if (m === undefined || m.value === null) return null;
  if (typeof m.value === 'number') return m.value;
  if (typeof m.value === 'boolean') return m.value ? 1 : 0;
  const parts = m.value.split('/').map((p) => (p.trim() === '' || Number.isNaN(Number(p)) ? null : Number(p)));
  if (metric === 'M01') return parts[0] != null && parts[1] ? parts[0] / parts[1] : null;
  return parts[0] ?? null;
}

const value = (run: RunInput, metric: string) => numeric(metric, run.record.measurements[metric]);
const bucketOf = (depth: number | null) => (depth === null ? null : (DEPTH_BUCKETS.find((b) => depth < b.below)?.name ?? null));
const fmt = (x: number | null | undefined, digits = 3) => (x == null ? '—' : Number.isFinite(x) ? String(Number(x.toFixed(digits))) : String(x));
const pct = (x: number | null | undefined) => (x == null ? '—' : Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : String(x));

function checkThresholds(thresholds: unknown): Thresholds {
  const errors = validate(THRESHOLDS_SCHEMA, thresholds);
  if (errors.length > 0) throw new AnalyseRefused(`the thresholds file is invalid: ${formatSchemaErrors(errors)}`);
  return thresholds as Thresholds;
}

/** MET-COH-01, TOK-ACC-04, the experiment's own arms and tasks: refuse anything that would mix or misattribute runs. */
function admit(input: AnalysisInput): void {
  const { experiment, arms } = input;
  if (input.runs.length === 0) throw new AnalyseRefused(`experiment ${experiment.id} has no runs`);
  const armIds = [arms.control.id, arms.treatment.id];
  const cohorts = new Set(input.runs.map((r) => r.record.pins.cohort));
  if (cohorts.size > 1 || !cohorts.has(experiment.cohort)) {
    throw new AnalyseRefused(`runs of cohorts ${[...cohorts].join(', ')} in a ${experiment.cohort} experiment: results are never pooled across cohorts (MET-COH-01)`);
  }
  const pfs = new Map(input.preflights.map((p) => [p.pf_id, p]));
  for (const run of input.runs) {
    const { pins } = run.record;
    if (pins.experiment_id !== experiment.id) throw new AnalyseRefused(`run ${pins.run_id} belongs to experiment ${pins.experiment_id}, not ${experiment.id}`);
    if (!armIds.includes(pins.arm)) throw new AnalyseRefused(`run ${pins.run_id} is of arm ${pins.arm}, which is neither ${armIds.join(' nor ')}`);
    if (!experiment.task_set.includes(pins.task_id)) throw new AnalyseRefused(`run ${pins.run_id} is of task ${pins.task_id}, outside the task set`);
    // TOK-ACC-04: every run passed PF, and in the same boot as that PF.
    if (pins.preflight_id === null) throw new AnalyseRefused(`run ${pins.run_id} ran without a PF record (unmeasured): it cannot be analysed (TOK-ACC-04)`);
    const pf = pfs.get(pins.preflight_id);
    if (pf === undefined) throw new AnalyseRefused(`run ${pins.run_id} names PF ${pins.preflight_id}, which was not found (TOK-ACC-04)`);
    if (pf.verdict !== 'PASS') throw new AnalyseRefused(`run ${pins.run_id} ran under PF ${pf.pf_id}, which did not pass (TOK-ACC-04)`);
    if (run.runner.boot_id === undefined) throw new AnalyseRefused(`run ${pins.run_id} does not record its boot id, so the PF boot cannot be checked (TOK-ACC-04)`);
    if (run.runner.boot_id !== pf.boot_id) throw new AnalyseRefused(`run ${pins.run_id} ran in boot ${run.runner.boot_id}, PF ${pf.pf_id} in boot ${pf.boot_id} (TOK-ACC-04)`);
  }
}

/** The mechanisms the experiment tests: those the treatment lists and the control does not. */
function mechanismsUnderTest(arms: AnalysisInput['arms']): string[] {
  for (const arm of [arms.control, arms.treatment]) {
    if (!Array.isArray(arm.mechanisms)) throw new AnalyseRefused(`manifest ${arm.id} does not list its mechanisms: controls and treatments are named manifests with explicit mechanisms (TOK-GOV-02)`);
  }
  if (arms.control.id === arms.treatment.id) throw new AnalyseRefused(`both arms are ${arms.control.id}`);
  return (arms.treatment.mechanisms as string[]).filter((m) => !(arms.control.mechanisms as string[]).includes(m));
}

/**
 * TOK-GOV-03: a mechanism whose latest outcome is REJECT, DEFER or INCONCLUSIVE may appear in a
 * manifest only as the mechanism a new experiment tests (that experiment re-admits it or not).
 */
function checkManifests(input: AnalysisInput, underTest: string[]): void {
  const latest = new Map<string, PriorResult>();
  const ordered = [...input.prior].sort((a, b) => (a.decided_at ?? '').localeCompare(b.decided_at ?? ''));
  for (const result of ordered) {
    if (result.experiment_id === input.experiment.id) continue;
    for (const mechanism of result.mechanisms ?? []) latest.set(mechanism, result);
  }
  for (const arm of [input.arms.control, input.arms.treatment]) {
    for (const mechanism of arm.mechanisms ?? []) {
      if (arm === input.arms.treatment && underTest.includes(mechanism)) continue;
      const prior = latest.get(mechanism);
      if (prior && ['REJECT', 'DEFER', 'INCONCLUSIVE'].includes(prior.outcome.decision)) {
        throw new AnalyseRefused(`manifest ${arm.id} includes ${mechanism}, whose outcome in ${prior.experiment_id} was ${prior.outcome.decision}; only a new experiment testing it can re-admit it (TOK-GOV-03)`);
      }
    }
  }
}

function group(runs: RunInput[]) {
  const cells = new Map<string, RunInput[]>();
  for (const run of runs) {
    const key = `${run.record.pins.arm}\u0000${run.record.pins.task_id}`;
    cells.set(key, [...(cells.get(key) ?? []), run]);
  }
  return (arm: string, task: string) => cells.get(`${arm}\u0000${task}`) ?? [];
}

/** M23: the share of a cell's runs that share its most common status. */
function agreement(runs: RunInput[]): number | null {
  if (runs.length === 0) return null;
  const counts = new Map<Status, number>();
  for (const r of runs) counts.set(r.record.outcome.status, (counts.get(r.record.outcome.status) ?? 0) + 1);
  return Math.max(...counts.values()) / runs.length;
}

function statistics(input: AnalysisInput, cell: ReturnType<typeof group>): StatisticsRow[] {
  const rows: StatisticsRow[] = [];
  for (const arm of [input.arms.control.id, input.arms.treatment.id]) {
    for (const task of input.experiment.task_set) {
      const runs = cell(arm, task);
      const failures = runs.filter((r) => FAILED(r.record.outcome.status)).length;
      for (const metric of METRICS) {
        const values = metric === 'M23' ? [agreement(runs)] : runs.map((r) => value(r, metric));
        rows.push({ arm, task_id: task, metric, values, ...summarise(values), failures });
        if (!RATE_METRICS.includes(metric)) continue;
        for (const bucket of DEPTH_BUCKETS) {
          const inBucket = runs.filter((r) => bucketOf(value(r, 'M19')) === bucket.name);
          if (inBucket.length === 0) continue;
          const bucketValues = inBucket.map((r) => value(r, metric));
          rows.push({ arm, task_id: task, metric, values: bucketValues, ...summarise(bucketValues), failures: inBucket.filter((r) => FAILED(r.record.outcome.status)).length, depth_bucket: bucket.name });
        }
      }
    }
  }
  return rows;
}

// ---- performance gates -------------------------------------------------------------------------

/** A cell statistic: a number per arm and task; Infinity when an arm accepted nothing; null when unmeasured. */
type CellStat = (runs: RunInput[]) => number | null;

const accepted = (runs: RunInput[]) => runs.filter((r) => r.record.outcome.status === 'accepted').length;
function total(runs: RunInput[], metric: string): number | null {
  let sum = 0;
  for (const r of runs) {
    const v = value(r, metric);
    if (v === null) return null;
    sum += v;
  }
  return sum;
}
/** Failure-aware cost per accepted artifact: every run's cost, divided by the accepted runs. */
const perAccepted = (metric: string): CellStat => (runs) => {
  const sum = total(runs, metric);
  if (sum === null) return null;
  const n = accepted(runs);
  return n === 0 ? Infinity : sum / n;
};
const perHour: CellStat = (runs) => {
  const seconds = total(runs, 'M04');
  return seconds === null || seconds === 0 ? null : accepted(runs) / (seconds / 3600);
};
const share = (metric: string): CellStat => (runs) => {
  const values = runs.map((r) => value(r, metric));
  return values.some((v) => v === null) || values.length === 0 ? null : (values as number[]).reduce((a, b) => a + b, 0) / values.length;
};
const cellMedian = (metric: string): CellStat => (runs) => {
  const values = runs.map((r) => value(r, metric));
  return values.some((v) => v === null) ? null : median(values as number[]);
};

interface PerformanceRule {
  stat: CellStat;
  better: 'lower' | 'higher';
  /** relative: (control − treatment) / control, signed so positive is better; absolute: treatment − control. */
  scale: 'relative' | 'absolute';
  what: string;
}

const RULES: Record<string, PerformanceRule> = {
  'G-P1': { stat: perAccepted('M04'), better: 'lower', scale: 'relative', what: 'wall-clock seconds per accepted artifact (M04, failure-aware)' },
  'G-P2': { stat: perAccepted('M06'), better: 'lower', scale: 'relative', what: 'generated tokens per accepted artifact (M06)' },
  'G-P3': { stat: perAccepted('M08'), better: 'lower', scale: 'relative', what: 'uncached input tokens per accepted artifact (M08)' },
  'G-P4': { stat: perHour, better: 'higher', scale: 'relative', what: 'accepted artifacts per execution hour (M04)' },
  'G-P5': { stat: perAccepted('M22'), better: 'lower', scale: 'relative', what: 'operator minutes per accepted artifact (M22)' },
  'G-P6': { stat: share('M15'), better: 'higher', scale: 'absolute', what: 'first-pass correctness share (M15)' },
  'G-C2': { stat: perHour, better: 'higher', scale: 'relative', what: 'system-wide accepted artifacts per execution hour (M04)' },
};

/** The effect of one task, signed so that positive means the treatment is better. */
function effectOf(rule: PerformanceRule, control: number, treatment: number): number {
  if (rule.scale === 'absolute') return rule.better === 'higher' ? treatment - control : control - treatment;
  if (control === treatment) return 0;
  if (!Number.isFinite(control)) return Number.isFinite(treatment) ? 1 : 0;
  if (!Number.isFinite(treatment)) return -Infinity;
  if (control === 0) return rule.better === 'lower' ? -Infinity : Infinity;
  return rule.better === 'lower' ? (control - treatment) / control : (treatment - control) / control;
}

/** Median over tasks of the per-task effect of `rule`; null when any task cannot be measured. */
function medianEffect(rule: PerformanceRule, pairs: { control: RunInput[]; treatment: RunInput[] }[]): number | null {
  const effects: number[] = [];
  for (const p of pairs) {
    const c = rule.stat(p.control);
    const t = rule.stat(p.treatment);
    if (c === null || t === null) return null;
    effects.push(effectOf(rule, c, t));
  }
  return median(effects);
}

function performanceGate(id: string, rule: PerformanceRule, minimum: number, pairs: { task: string; control: RunInput[]; treatment: RunInput[] }[], t: Thresholds, guard?: () => string | null): GateResult {
  const effect = medianEffect(rule, pairs);
  if (effect === null) return { gate: id, verdict: 'UNAVAILABLE', evidence: `${rule.what}: not measured in every run`, effect: null };
  const { iterations, seed, interval } = t.statistics.bootstrap;
  const ci = pairedBootstrap(pairs, (c, tr) => {
    const cs = rule.stat(c);
    const ts = rule.stat(tr);
    return cs === null || ts === null ? 0 : effectOf(rule, cs, ts);
  }, { iterations, seed, level: interval });
  const perTask = pairs.map((p) => `${p.task} ${fmt(rule.stat(p.control))} → ${fmt(rule.stat(p.treatment))}`).join('; ');
  const show = rule.scale === 'absolute' ? fmt : pct;
  const meets = effect >= minimum;
  const supported = ci[0] > 0;
  const guardProblem = guard?.() ?? null;
  const pass = meets && supported && guardProblem === null;
  const why = pass
    ? 'meets the threshold and the interval excludes zero'
    : [!meets && `below the ${show(minimum)} threshold`, !supported && 'the interval does not exclude zero (MET-STA-03)', guardProblem].filter(Boolean).join('; ');
  return {
    gate: id,
    verdict: pass ? 'PASS' : 'FAIL',
    evidence: `${rule.what}: median effect ${show(effect)} (threshold ${show(minimum)}), ${Math.round(interval * 100)}% interval [${show(ci[0])}, ${show(ci[1])}]: ${why}. Per task, control → treatment: ${perTask}`,
    bootstrap_interval_90: [Number(ci[0].toFixed(6)), Number(ci[1].toFixed(6))],
    effect,
  };
}

/** Median over tasks of the relative change of a cell median; positive = treatment higher. */
function medianChange(metric: string, pairs: { control: RunInput[]; treatment: RunInput[] }[]): number | null {
  const rule: PerformanceRule = { stat: cellMedian(metric), better: 'higher', scale: 'relative', what: metric };
  return medianEffect(rule, pairs);
}

function performanceGates(t: Thresholds, pairs: { task: string; control: RunInput[]; treatment: RunInput[] }[]): GateResult[] {
  const p = t.performance;
  const wallclockWorse = (max: number) => () => {
    const change = medianChange('M04', pairs);
    if (change === null) return 'median wall-clock (M04) not measured in every run';
    return change > max ? `median wall-clock ${pct(change)} worse, more than the ${pct(max)} allowed` : null;
  };
  const gates: GateResult[] = [
    performanceGate('G-P1', RULES['G-P1'] as PerformanceRule, p['G-P1'].min_improvement, pairs, t),
    performanceGate('G-P2', RULES['G-P2'] as PerformanceRule, p['G-P2'].min_improvement, pairs, t, wallclockWorse(p['G-P2'].max_wallclock_regression)),
    performanceGate('G-P3', RULES['G-P3'] as PerformanceRule, p['G-P3'].min_improvement, pairs, t, () => {
      const occupancy = medianChange('M19', pairs);
      const hits = medianChange('M09', pairs);
      if ((occupancy !== null && occupancy < 0) || (hits !== null && hits > 0)) return null;
      return `no benefit shown to context occupancy (M19 ${pct(occupancy)}) or cache hits (M09 ${pct(hits)})`;
    }),
    performanceGate('G-P4', RULES['G-P4'] as PerformanceRule, p['G-P4'].min_improvement, pairs, t),
    performanceGate('G-P5', RULES['G-P5'] as PerformanceRule, p['G-P5'].min_improvement, pairs, t),
    performanceGate('G-P6', RULES['G-P6'] as PerformanceRule, p['G-P6'].min_points, pairs, t, () => {
      const g = medianEffect(RULES['G-P1'] as PerformanceRule, pairs);
      if (g === null) return 'G-P1 not measured in every run';
      return -g > p['G-P6'].max_wallclock_regression ? `G-P1 ${pct(-g)} worse, more than the ${pct(p['G-P6'].max_wallclock_regression)} allowed` : null;
    }),
    contentionDecode(t, pairs),
    performanceGate('G-C2', RULES['G-C2'] as PerformanceRule, t.contention['G-C2'].min_improvement, pairs, t),
    { gate: 'G-C3', verdict: 'UNAVAILABLE', evidence: 'primary step latency is not a run-record metric; the batch profile must report it' },
  ];
  return gates;
}

/** G-C1: the treatment's primary decode rate (M21) against the control's, within each depth bucket both reached. */
function contentionDecode(t: Thresholds, pairs: { control: RunInput[]; treatment: RunInput[] }[]): GateResult {
  const all = (arm: 'control' | 'treatment') => pairs.flatMap((p) => p[arm]);
  const lines: string[] = [];
  let worst: number | null = null;
  for (const bucket of DEPTH_BUCKETS) {
    const rate = (runs: RunInput[]) => median(runs.filter((r) => bucketOf(value(r, 'M19')) === bucket.name).map((r) => value(r, 'M21')).filter((v): v is number => v !== null));
    const c = rate(all('control'));
    const tr = rate(all('treatment'));
    if (c === null || tr === null || c === 0) continue;
    const slowdown = 1 - tr / c;
    worst = worst === null ? slowdown : Math.max(worst, slowdown);
    lines.push(`${bucket.name}: ${fmt(c, 2)} → ${fmt(tr, 2)} t/s (${pct(slowdown)} slower)`);
  }
  if (worst === null) return { gate: 'G-C1', verdict: 'UNAVAILABLE', evidence: 'no depth bucket with decode rates (M21) in both arms' };
  const max = t.contention['G-C1'].max_slowdown;
  return { gate: 'G-C1', verdict: worst < max ? 'PASS' : 'FAIL', evidence: `primary decode slowdown against the depth-matched control, worst ${pct(worst)} (limit < ${pct(max)}): ${lines.join('; ')}`, effect: -worst };
}

// ---- hard gates ----------------------------------------------------------------------------------

function hardGates(input: AnalysisInput, t: Thresholds, cell: ReturnType<typeof group>): GateResult[] {
  const { control, treatment } = input.arms;
  const tasks = input.experiment.task_set;
  const treated = input.runs.filter((r) => r.record.pins.arm === treatment.id);
  const minFailing = t.hard.reject_min_failing_runs;
  const gates: GateResult[] = [];

  // G-H1, MET-STA-04: exact counts; any task where the treatment accepts less often fails, and the count is the evidence.
  const counts = tasks.map((task) => {
    const c = cell(control.id, task);
    const tr = cell(treatment.id, task);
    return { task, c: [accepted(c), c.length], t: [accepted(tr), tr.length] } as const;
  });
  const worse = counts.filter((x) => x.t[1] === 0 || x.c[1] === 0 || x.t[0] / x.t[1] < x.c[0] / x.c[1]);
  gates.push({
    gate: 'G-H1',
    verdict: worse.length === 0 ? 'PASS' : 'FAIL',
    evidence: `accepted/attempted, control vs treatment: ${counts.map((x) => `${x.task} ${x.c[0]}/${x.c[1]} vs ${x.t[0]}/${x.t[1]}`).join('; ')}${worse.length ? `; lower on ${worse.map((x) => x.task).join(', ')}` : ''}`,
    reproducible: true,
  });

  // G-H2…H5, G-H7: the evaluator's per-run verdicts, aggregated over the treatment arm.
  for (const id of EVAL_GATES) {
    const failing = treated.filter((r) => r.eval?.gates[id]?.result === 'fail');
    const missing = treated.filter((r) => r.eval?.gates[id] === undefined || r.eval.gates[id]?.result === 'unavailable');
    const controlFailing = input.runs.filter((r) => r.record.pins.arm === control.id && r.eval?.gates[id]?.result === 'fail').length;
    const note = controlFailing ? `; control: ${controlFailing} failing run(s)` : '';
    if (failing.length > 0) {
      gates.push({
        gate: id,
        verdict: 'FAIL',
        evidence: `${failing.length} of ${treated.length} treatment run(s) fail: ${failing.map((r) => `${r.record.pins.run_id} (${r.eval?.gates[id]?.detail})`).join('; ')}${note}`,
        reproducible: failing.length >= minFailing,
      });
    } else if (missing.length > 0) {
      gates.push({ gate: id, verdict: 'UNAVAILABLE', evidence: `${missing.length} of ${treated.length} treatment run(s) have no verdict: ${missing.slice(0, 3).map((r) => `${r.record.pins.run_id} (${r.eval?.gates[id]?.detail ?? 'not evaluated'})`).join('; ')}${note}` });
    } else gates.push({ gate: id, verdict: 'PASS', evidence: `all ${treated.length} treatment run(s) pass${note}` });
  }

  // G-H6: peak RAM in use (M20) within the admission ceiling, in every run of either arm.
  const ceiling = t.hard.max_peak_ram_bytes;
  const ram = input.runs.map((r) => ({ id: r.record.pins.run_id, peak: value(r, 'M20') }));
  const over = ram.filter((x) => x.peak !== null && x.peak > ceiling);
  const unmeasured = ram.filter((x) => x.peak === null);
  const peak = Math.max(...ram.map((x) => x.peak ?? 0));
  gates.push(
    over.length > 0
      ? { gate: 'G-H6', verdict: 'FAIL', evidence: `${over.length} run(s) above the ${ceiling}-byte peak-RAM ceiling: ${over.map((x) => `${x.id} ${x.peak}`).join('; ')}`, reproducible: over.length >= minFailing }
      : unmeasured.length > 0
        ? { gate: 'G-H6', verdict: 'UNAVAILABLE', evidence: `${unmeasured.length} run(s) without a peak-RAM sample (M20)` }
        : { gate: 'G-H6', verdict: 'PASS', evidence: `peak RAM in use ${peak} bytes, ceiling ${ceiling} (free RAM floor kept)` },
  );

  // G-H8: every run has a record hash and pins; outcome agreement per arm and task is reported.
  const agreements = tasks.flatMap((task) => [control.id, treatment.id].map((arm) => `${arm}/${task} ${fmt(agreement(cell(arm, task)), 2)}`));
  const unhashed = input.runs.filter((r) => !/^[0-9a-f]{64}$/.test(r.run_record_sha256));
  gates.push(
    unhashed.length > 0
      ? { gate: 'G-H8', verdict: 'FAIL', evidence: `${unhashed.length} run record(s) without a sha256`, reproducible: true }
      : { gate: 'G-H8', verdict: 'PASS', evidence: `every run record is pinned and hashed; outcome agreement (M23): ${agreements.join('; ')}` },
  );

  for (const id of ['G-H9', 'G-H10']) {
    const attested = input.attest?.[id];
    gates.push(attested ? { gate: id, verdict: 'PASS', evidence: `attested: ${attested}` } : { gate: id, verdict: 'UNAVAILABLE', evidence: `not attested (give --attest ${id}=<evidence>)` });
  }

  // G-H11: owner approval wherever the task needs it; agents never set it.
  const reviewed = treated.filter((r) => input.tasks?.[r.record.pins.task_id]?.human_review?.required || r.record.outcome.visual_review !== 'n/a');
  const rejected = reviewed.filter((r) => r.record.outcome.visual_review === 'rejected');
  const pending = reviewed.filter((r) => r.record.outcome.visual_review !== 'approved' && r.record.outcome.visual_review !== 'rejected');
  gates.push(
    rejected.length > 0
      ? { gate: 'G-H11', verdict: 'FAIL', evidence: `owner rejected ${rejected.map((r) => r.record.pins.run_id).join(', ')}`, reproducible: rejected.length >= minFailing }
      : pending.length > 0
        ? { gate: 'G-H11', verdict: 'UNAVAILABLE', evidence: `${pending.length} treatment run(s) await the owner's visual review` }
        : { gate: 'G-H11', verdict: 'PASS', evidence: reviewed.length ? `owner approved all ${reviewed.length} reviewed run(s)` : 'no task needs visual review' },
  );
  return gates;
}

// ---- outcome --------------------------------------------------------------------------------------

interface Judged {
  decision: Decision;
  reason: string;
  scope?: string;
  retest_condition?: string;
}

function decide(input: AnalysisInput, t: Thresholds, gates: GateResult[], cell: ReturnType<typeof group>, conditional: () => Judged | null): Judged {
  if (input.defer) return { decision: 'DEFER', reason: `blocked by an external condition: ${input.defer}`, retest_condition: input.defer };
  const applicable = (g: GateResult) => input.experiment.applicable_gates.includes(g.gate);
  const hard = gates.filter((g) => g.gate.startsWith('G-H') && applicable(g));
  const perf = gates.filter((g) => !g.gate.startsWith('G-H') && applicable(g));
  const { arms, experiment } = input;
  const fewest = Math.min(...experiment.task_set.flatMap((task) => [cell(arms.control.id, task).length, cell(arms.treatment.id, task).length]));

  if (fewest < t.statistics.screening_min_runs) {
    return { decision: 'PENDING', reason: `only ${fewest} run(s) in some arm and task; screening needs ${t.statistics.screening_min_runs} (MET-STA-01)` };
  }
  const failed = hard.filter((g) => g.verdict === 'FAIL');
  if (failed.some((g) => g.reproducible)) {
    return { decision: 'REJECT', reason: `hard gate(s) fail reproducibly: ${failed.filter((g) => g.reproducible).map((g) => g.gate).join(', ')}` };
  }
  if (failed.length > 0) {
    return { decision: 'PENDING', reason: `hard gate(s) ${failed.map((g) => g.gate).join(', ')} failed in fewer than ${t.hard.reject_min_failing_runs} runs: not yet reproducible; KEEP is blocked until a rerun settles it` };
  }
  const passed = perf.filter((g) => g.verdict === 'PASS');
  if (passed.length === 0) {
    const scoped = conditional();
    if (scoped) return scoped;
    const measured = perf.filter((g) => g.effect != null);
    if (measured.length > 0 && measured.every((g) => (g.effect as number) < 0)) {
      return { decision: 'REJECT', reason: `no performance gate is met and every measured one is worse (${measured.map((g) => `${g.gate} ${pct(g.effect)}`).join(', ')}): costs rise (MET-OUT-02)` };
    }
    const within = `no performance gate is met with statistical support (${perf.map((g) => `${g.gate} ${g.verdict}`).join(', ')})`;
    // MET-OUT-05: INCONCLUSIVE is final, and only after promotion-level repetitions; before that, more runs may settle it.
    return fewest < t.statistics.promotion_min_runs
      ? { decision: 'PENDING', reason: `${within} at screening level; a final INCONCLUSIVE needs promotion-level repetitions, ${t.statistics.promotion_min_runs} runs per arm per task (MET-STA-01, MET-OUT-05)` }
      : { decision: 'INCONCLUSIVE', reason: `${within}: the differences lie within the observed variance (MET-OUT-05)` };
  }
  const open = hard.filter((g) => g.verdict === 'UNAVAILABLE');
  if (open.length > 0) {
    return { decision: 'PENDING', reason: `${passed.map((g) => g.gate).join(', ')} pass, but hard gate(s) are not yet shown: ${open.map((g) => `${g.gate} (${g.evidence})`).join('; ')}` };
  }
  if (fewest < t.statistics.promotion_min_runs) {
    return { decision: 'PENDING', reason: `${passed.map((g) => g.gate).join(', ')} pass at screening level; a promotion decision needs ${t.statistics.promotion_min_runs} runs per arm per task (MET-STA-01)` };
  }
  const rollback = experiment.applicable_gates.includes('G-H9') ? ', the rollback is exercised (G-H9)' : '';
  return { decision: 'KEEP', reason: `every applicable hard gate passes${rollback}, and ${passed.map((g) => g.gate).join(', ')} pass(es) with MET-STA support` };
}

/** Analyse one experiment. Throws AnalyseRefused when the input may not be analysed. */
export function analyse(input: AnalysisInput): { results: Results; gate: string } {
  const t = checkThresholds(input.thresholds);
  const underTest = mechanismsUnderTest(input.arms);
  checkManifests(input, underTest);
  admit(input);
  const unknownGates = input.experiment.applicable_gates.filter((g) => !HARD_GATES.includes(g) && !PERFORMANCE_GATES.includes(g));
  if (unknownGates.length > 0) throw new AnalyseRefused(`unknown gate(s) ${unknownGates.join(', ')} in applicable_gates`);

  const cell = group(input.runs);
  const pairsFor = (tasks: string[]) => tasks.map((task) => ({ task, control: cell(input.arms.control.id, task), treatment: cell(input.arms.treatment.id, task) }));
  const pairs = pairsFor(input.experiment.task_set);
  const gates = [...hardGates(input, t, cell), ...performanceGates(t, pairs)].map((g) =>
    input.experiment.applicable_gates.includes(g.gate) ? g : { gate: g.gate, verdict: 'n/a' as const, evidence: `not applicable to this experiment; computed: ${g.verdict}: ${g.evidence}` },
  );

  // MET-OUT-04: when no performance gate holds over the whole task set, try each task class alone.
  const conditional = (): Judged | null => {
    if (!input.tasks) return null;
    const classes = [...new Set(input.experiment.task_set.map((id) => input.tasks?.[id]?.task_class).filter((c): c is string => c !== undefined))];
    if (classes.length < 2) return null;
    for (const cls of classes.sort()) {
      const scoped = pairsFor(input.experiment.task_set.filter((id) => input.tasks?.[id]?.task_class === cls));
      const held = performanceGates(t, scoped).filter((g) => input.experiment.applicable_gates.includes(g.gate) && g.verdict === 'PASS');
      if (held.length > 0) return { decision: 'CONDITIONAL', reason: `${held.map((g) => g.gate).join(', ')} pass(es) with MET-STA support for task class ${cls} only (${held.map((g) => g.evidence).join(' | ')})`, scope: `task_class ${cls}` };
    }
    return null;
  };
  let outcome = decide(input, t, gates, cell, conditional);
  // CONDITIONAL is a KEEP within a scope: decide() has already ruled out hard-gate failures; it also
  // needs every hard gate shown and promotion-level repetitions, as KEEP does.
  if (outcome.decision === 'CONDITIONAL') {
    const open = gates.filter((g) => g.gate.startsWith('G-H') && input.experiment.applicable_gates.includes(g.gate) && g.verdict === 'UNAVAILABLE');
    const fewest = Math.min(...input.experiment.task_set.flatMap((task) => [cell(input.arms.control.id, task).length, cell(input.arms.treatment.id, task).length]));
    if (open.length > 0) outcome = { decision: 'PENDING', reason: `${outcome.reason}; but hard gate(s) are not yet shown: ${open.map((g) => g.gate).join(', ')}` };
    else if (fewest < t.statistics.promotion_min_runs) outcome = { decision: 'PENDING', reason: `${outcome.reason}; at screening level: a promotion decision needs ${t.statistics.promotion_min_runs} runs per arm per task (MET-STA-01)` };
  }

  const endedAt = input.runs.map((r) => r.runner.ended_at).filter((x): x is string => x !== undefined).sort().at(-1);
  const results: Results = {
    schema_version: 2,
    experiment_id: input.experiment.id,
    cohort: input.experiment.cohort,
    control: input.arms.control.id,
    treatment: input.arms.treatment.id,
    mechanisms: underTest,
    ...(endedAt ? { decided_at: endedAt } : {}),
    runs: input.runs.map((r) => ({ run_id: r.record.pins.run_id, arm: r.record.pins.arm, task_id: r.record.pins.task_id, status: r.record.outcome.status, run_record_sha256: r.run_record_sha256 })),
    statistics: statistics(input, cell),
    gates: gates.map(({ gate, verdict, evidence, bootstrap_interval_90 }) => ({ gate, verdict, evidence, ...(bootstrap_interval_90 ? { bootstrap_interval_90 } : {}) })),
    outcome,
    thresholds_sha256: input.thresholds_sha256,
  };
  return { results, gate: renderGate(input, t, results) };
}

// ---- GATE.md ------------------------------------------------------------------------------------

const cellText = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

/** GATE.md in the AI GATE layout: verdict, criterion/evidence table, caveats, files (MET-OUT-06: negative results in full). */
export function renderGate(input: AnalysisInput, t: Thresholds, results: Results): string {
  const { experiment, arms } = input;
  const o = results.outcome;
  const failedRuns = input.runs.filter((r) => FAILED(r.record.outcome.status));
  const primary = results.statistics.filter((s) => experiment.primary_metrics.includes(s.metric) && s.depth_bucket === undefined);
  const lines = [
    `# ${experiment.id}: ${experiment.hypothesis}: ${o.decision}`,
    '',
    `Cohort ${experiment.cohort} · control \`${arms.control.id}\` · treatment \`${arms.treatment.id}\` · mechanisms under test: ${results.mechanisms.length ? results.mechanisms.map((m) => `\`${m}\``).join(', ') : 'none'} · ${input.runs.length} runs · cache ${experiment.cache_mode} · thresholds sha256 \`${input.thresholds_sha256}\` (${t.status})${results.decided_at ? ` · last run ended ${results.decided_at}` : ''}`,
    '',
    `**Verdict: ${o.decision}.** ${o.reason}${o.scope ? ` Scope: ${o.scope}.` : ''}${o.retest_condition ? ` Retest when: ${o.retest_condition}.` : ''}`,
    '',
    '## Criteria',
    '',
    '| Gate | Verdict | Evidence |',
    '|---|---|---|',
    ...results.gates.filter((g) => g.verdict !== 'n/a').map((g) => `| ${g.gate} | ${g.verdict} | ${cellText(g.evidence)} |`),
    '',
    '## Correctness (exact counts, MET-STA-04)',
    '',
    `| Task | ${arms.control.id} | ${arms.treatment.id} |`,
    '|---|---|---|',
    ...experiment.task_set.map((task) => {
      const n = (arm: string) => {
        const runs = input.runs.filter((r) => r.record.pins.arm === arm && r.record.pins.task_id === task);
        return `${accepted(runs)}/${runs.length}`;
      };
      return `| ${task} | ${n(arms.control.id)} | ${n(arms.treatment.id)} |`;
    }),
    '',
    '## Primary metrics (MET-STA-02)',
    '',
    '| Arm | Task | Metric | Values | Median | IQR | Min–max | Failures |',
    '|---|---|---|---|---|---|---|---|',
    ...primary.map((s) => `| ${s.arm} | ${s.task_id} | ${s.metric} | ${s.values.map((v) => fmt(v)).join(', ')} | ${fmt(s.median)} | ${fmt(s.iqr)} | ${fmt(s.min)}–${fmt(s.max)} | ${s.failures} |`),
    '',
    '## Failures',
    '',
    ...(failedRuns.length ? failedRuns.map((r) => `- \`${r.record.pins.run_id}\`: ${r.record.outcome.status}: ${r.record.outcome.failure_reason}`) : ['None.']),
    '',
    '## Caveats',
    '',
    ...[
      t.status !== 'frozen' && `- The thresholds are ${t.status}, not calibrated and frozen (MET-STA-06, MET-STA-07).`,
      ...results.gates.filter((g) => g.verdict === 'UNAVAILABLE').map((g) => `- ${g.gate} could not be shown: ${g.evidence}`),
      `- Performance effects are medians over tasks of each task's change, signed so that positive is better; intervals come from a paired bootstrap (${t.statistics.bootstrap.iterations} iterations, seed ${t.statistics.bootstrap.seed}) that resamples runs within each task.`,
      '- Gates not applicable to this experiment are computed in results.json but not listed here.',
    ].filter(Boolean),
    '',
    '## Files',
    '',
    '- `results.json`: every run, every statistic and every gate verdict.',
    ...input.runs.map((r) => `- \`${r.record.pins.run_id}/run.json\` (sha256 \`${r.run_record_sha256}\`)`),
    '',
  ];
  return lines.join('\n');
}

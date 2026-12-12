import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatSchemaErrors, validateDocument } from '../../src/schema/schemas.ts';

const PACKAGE = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const REPO = dirname(PACKAGE);
const CLI = join(PACKAGE, 'src', 'cli.ts');
const TEMPLATE = JSON.parse(readFileSync(join(PACKAGE, 'schema', 'fixtures', 'run-record', 'valid', 'accepted.json'), 'utf8'));

const write = (file: string, doc: unknown) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
};

/** An experiment folder: two arms, two tasks, five repetitions; the treatment is 30% faster. */
function experiment(t: { after: (fn: () => void) => void }, options: { cohort?: (arm: string, rep: number) => string } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-analyse-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const expDir = join(root, 'experiments', 'x1');
  const arm = (id: string, mechanisms: string[]) => ({ schema_version: 2, id, command: ['agent'], sampling: { values: {} }, mechanisms });
  write(join(expDir, 'control.json'), arm('control', ['base']));
  write(join(expDir, 'treatment.json'), arm('treatment', ['base', 'fast']));
  write(join(expDir, 'experiment.json'), {
    schema_version: 1, id: 'x1', hypothesis: 'fast is faster', control_manifest: 'control.json', treatment_manifest: 'treatment.json',
    task_set: ['ta', 'tb'], repetitions: 5, cache_mode: 'cold', primary_metrics: ['M04'], applicable_gates: ['G-H1', 'G-H2', 'G-H9', 'G-P1'],
    cohort: 'local', requirement_ids: ['X-01'],
  });
  const runs = join(root, 'runs');
  write(join(runs, 'pf-x', 'pf.json'), { pf_id: 'pf-x', verdict: 'PASS', boot_id: 'boot-1' });
  for (const task of ['ta', 'tb']) {
    for (const armId of ['control', 'treatment']) {
      for (let rep = 1; rep <= 5; rep++) {
        const runId = `x1-${task}-${armId}-r${rep}`;
        const record = structuredClone(TEMPLATE);
        Object.assign(record.pins, { run_id: runId, experiment_id: 'x1', arm: armId, task_id: task, repetition: rep, preflight_id: 'pf-x', cohort: options.cohort?.(armId, rep) ?? 'local' });
        record.measurements.M04 = { value: (armId === 'control' ? 100 : 70) + rep, unit: 's', source: 'runner' };
        write(join(runs, runId, 'run.json'), record);
        write(join(runs, runId, 'raw', 'runner.json'), { run_id: runId, boot_id: 'boot-1', ended_at: `2026-12-12T10:${String(rep).padStart(2, '0')}:00Z` });
        write(join(runs, runId, 'raw', 'eval.json'), { gates: { 'G-H2': { result: 'pass', detail: 'no violation' } } });
      }
    }
  }
  return { root, expDir, runs };
}

const analyse = (args: string[]) => spawnSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', CLI, 'analyse', ...args], { encoding: 'utf8' });

test('agentkit analyse writes a valid results.json and a GATE.md with the AI GATE layout', (t) => {
  const { expDir, runs } = experiment(t);
  const r = analyse([join(expDir, 'experiment.json'), '--runs', runs, '--thresholds', join(REPO, 'TO', 'thresholds.json'), '--attest', 'G-H9=reverted the treatment manifest and reran ta']);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /analyse x1: KEEP/);
  const results = JSON.parse(readFileSync(join(expDir, 'results.json'), 'utf8'));
  assert.equal(formatSchemaErrors(validateDocument('results', results)), '');
  assert.equal(results.runs.length, 20);
  assert.equal(results.decided_at, '2026-12-12T10:05:00Z');
  assert.match(results.thresholds_sha256, /^[0-9a-f]{64}$/);
  const gate = readFileSync(join(expDir, 'GATE.md'), 'utf8');
  assert.match(gate, /^# x1: fast is faster: KEEP\n/);
  assert.match(gate, /\*\*Verdict: KEEP\.\*\*/);
  assert.match(gate, /\n## Criteria\n\n\| Gate \| Verdict \| Evidence \|/);
  assert.match(gate, /\n## Caveats\n\n- The thresholds are provisional/);
  assert.match(gate, /\n## Files\n\n- `results.json`/);
  assert.ok(gate.includes(results.thresholds_sha256), 'the GATE file cites the thresholds hash (MET-STA-07)');
});

test('agentkit analyse refuses mixed cohorts with exit 3 and writes nothing', (t) => {
  const { expDir, runs } = experiment(t, { cohort: (arm, rep) => (arm === 'treatment' && rep === 5 ? 'cloud' : 'local') });
  const r = analyse([join(expDir, 'experiment.json'), '--runs', runs, '--thresholds', join(REPO, 'TO', 'thresholds.json')]);
  assert.equal(r.status, 3, r.stderr + r.stdout);
  assert.match(r.stderr, /never pooled across cohorts/);
  assert.equal(existsSync(join(expDir, 'results.json')), false);
});

test('agentkit analyse refuses a manifest naming a mechanism an earlier experiment rejected', (t) => {
  const { root, expDir, runs } = experiment(t);
  write(join(root, 'experiments', 'x0', 'results.json'), { experiment_id: 'x0', mechanisms: ['base'], decided_at: '2026-12-01T00:00:00Z', outcome: { decision: 'REJECT', reason: 'slower' } });
  const r = analyse([join(expDir, 'experiment.json'), '--runs', runs, '--thresholds', join(REPO, 'TO', 'thresholds.json')]);
  assert.equal(r.status, 3, r.stderr + r.stdout);
  assert.match(r.stderr, /manifest control includes base, whose outcome in x0 was REJECT/);
});

test('agentkit analyse refuses malformed thresholds or a malformed run record with exit 3, not a crash', (t) => {
  const { root, expDir, runs } = experiment(t);
  const bad = join(root, 'bad-thresholds.json');
  writeFileSync(bad, '{ not json');
  let r = analyse([join(expDir, 'experiment.json'), '--runs', runs, '--thresholds', bad]);
  assert.equal(r.status, 3, r.stderr + r.stdout);
  assert.match(r.stderr, /cannot parse the thresholds/);
  mkdirSync(join(runs, 'broken'));
  writeFileSync(join(runs, 'broken', 'run.json'), '{ not json');
  r = analyse([join(expDir, 'experiment.json'), '--runs', runs, '--thresholds', join(REPO, 'TO', 'thresholds.json')]);
  assert.equal(r.status, 3, r.stderr + r.stdout);
  assert.match(r.stderr, /cannot parse the run record/);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boundaryStops, budgetStop, endsExperiment, type Finished, type RuleContext } from '../../src/run/stopping.ts';

const run = (task_id: string, repetition: number, over: Partial<Finished> = {}): Finished => ({
  run_id: `e-${task_id}-${over.arm ?? 'base'}-r${repetition}`, task_id, arm: 'base', repetition, status: 'rejected', timed_out: false, files_changed: 1, m04_s: 100,
  safety_stop: null, failed_gates: [], instrument: null, shallow_decode_tps: 30, ...over,
});
const idle = { status: 'timeout', timed_out: true, files_changed: 0 } as const;
const TASKS = ['a', 'b', 'c', 'd'];
const baseline: RuleContext = { rules: ['SR-1b', 'SR-2', 'SR-3', 'SR-4', 'SR-6', 'SR-7'], tasks: TASKS, control: null };
const actions = (context: RuleContext, finished: Finished[]) => boundaryStops(context, finished).map((s) => `${s.rule}:${s.action}`);

test('SR-4: every task timed out with no file changed is a severe floor and stops', () => {
  const stops = boundaryStops(baseline, TASKS.map((t) => run(t, 1, idle)));
  assert.deepEqual(stops.map((s) => [s.rule, s.action, s.finding]), [['SR-4', 'stop', 'severe_floor']]);
  assert.match(stops[0]?.reason ?? '', /4 of 4 task\(s\) timed out without modifying a file/);
});

test('SR-4: half of the tasks so, and no acceptance, pauses for the owner', () => {
  assert.deepEqual(actions(baseline, [run('a', 1, idle), run('b', 1, idle), run('c', 1), run('d', 1, { status: 'timeout', timed_out: true, files_changed: 3 })]), ['SR-4:pause']);
});

test("SR-4: the dry run's own pattern pauses: three timed out with no file changed, one exited and changed a file", () => {
  assert.deepEqual(actions(baseline, [run('a', 1, idle), run('b', 1, idle), run('c', 1, idle), run('d', 1, { status: 'rejected', files_changed: 2 })]), ['SR-4:pause']);
});

test('SR-4: one accepted task continues, and so does a repetition with fewer than half idle', () => {
  assert.deepEqual(actions(baseline, [run('a', 1, idle), run('b', 1, idle), run('c', 1, idle), run('d', 1, { status: 'accepted' })]), []);
  assert.deepEqual(actions(baseline, [run('a', 1, idle), run('b', 1), run('c', 1), run('d', 1)]), []);
});

test('SR-4 waits for the whole first repetition, fires once, and is for baselines only', () => {
  assert.deepEqual(actions(baseline, [run('a', 1, idle), run('b', 1, idle), run('c', 1, idle)]), [], 'three of four tasks: not yet complete');
  const all = TASKS.map((t) => run(t, 1, idle));
  assert.deepEqual(actions(baseline, [...all, run('a', 2, idle)]), [], 'already decided at the end of repetition 1');
  assert.deepEqual(actions({ ...baseline, control: 'ctl' }, all), [], 'a comparative experiment has no floor rule');
  assert.deepEqual(actions({ ...baseline, rules: ['SR-6'] }, all), [], 'not declared, not applied');
});

test('SR-4: a timed-out run whose changed files are not known is not counted as idle, and tips the rule to a pause', () => {
  const stops = boundaryStops(baseline, [run('a', 1, idle), run('b', 1, { ...idle, files_changed: null }), run('c', 1), run('d', 1)]);
  assert.deepEqual(stops.map((s) => s.action), ['pause']);
  assert.match(stops[0]?.reason ?? '', /1 of 4 .* for 1 more timed-out task\(s\) the changed files are not known/);
});

test('SR-5: an arm that fails the same hard gate on the same task twice is stopped; the other arm continues', () => {
  const context: RuleContext = { rules: ['SR-5'], tasks: ['a'], control: 'ctl' };
  const t1 = run('a', 1, { arm: 'trt', failed_gates: ['G-H2', 'G-H3'] });
  const stops = boundaryStops(context, [run('a', 1, { arm: 'ctl' }), t1, run('a', 2, { arm: 'trt', failed_gates: ['G-H3'] })]);
  assert.deepEqual(stops.map((s) => [s.rule, s.action, s.arm]), [['SR-5', 'stop_arm', 'trt']]);
  assert.equal(endsExperiment(stops), null, 'the control arm still runs');
  // A different gate the second time, or the control arm failing twice, stops nothing.
  assert.deepEqual(actions(context, [t1, run('a', 2, { arm: 'trt', failed_gates: ['G-H4'] })]), []);
  assert.deepEqual(actions(context, [run('a', 1, { arm: 'ctl', failed_gates: ['G-H3'] }), run('a', 2, { arm: 'ctl', failed_gates: ['G-H3'] })]), []);
});

test('SR-1, SR-1b, SR-2, SR-3 and SR-7 act on the run that just ended', () => {
  const rules: RuleContext = { ...baseline, tasks: ['a', 'b', 'c'] };
  // A run the watchdog ended halts the experiment even when no rule is declared.
  assert.deepEqual(actions({ ...rules, rules: [] }, [run('a', 1, { status: 'invalid', safety_stop: { condition: 'contamination', detail: 'marker in the output' } })]), ['SR-1:halt']);
  assert.deepEqual(actions(rules, [run('a', 1, { failed_gates: ['G-H7', 'G-H2'] })]), ['SR-1b:halt']);
  assert.deepEqual(actions(rules, [run('a', 1, { status: 'invalid' })]), ['SR-1b:halt']);
  assert.deepEqual(actions(rules, [run('a', 1, { instrument: 'the unexplained residual is over the tolerance' })]), ['SR-2:halt']);
  assert.deepEqual(actions(rules, [run('a', 1, { status: 'infra_failure' })]), [], 'one infra failure');
  assert.deepEqual(actions(rules, [run('a', 1, { status: 'infra_failure' }), run('b', 1), run('c', 1, { status: 'infra_failure' })]), ['SR-3:stop_window']);
  assert.deepEqual(actions(rules, [run('a', 1), run('b', 1, { shallow_decode_tps: 26.9 })]), ['SR-7:stop_window']);
  assert.deepEqual(actions(rules, [run('a', 1), run('b', 1, { shallow_decode_tps: 27 })]), [], 'exactly 90% is not under it');
  assert.deepEqual(actions(rules, [run('a', 1), run('b', 1, { shallow_decode_tps: null })]), [], 'an unmeasured rate is not a slow one');
});

const BUDGET = { agent_cap_seconds: 3000, window_seconds: 4000, evaluation_allowance_seconds: 100 };

test('SR-6: a run that fits the cap on agent time but not the window is stopped by the window limit', () => {
  const stop = budgetStop(BUDGET, { window_s: 3000, m04_s: 1000 }, { run_id: 'r5', timeout_s: 1000 });
  assert.deepEqual([stop?.rule, stop?.action, stop?.limit], ['SR-6', 'stop_window', 'window']);
  assert.match(stop?.reason ?? '', /^window limit: 3000 s of the window used; r5 could take 1000 s, its evaluation 100 s and cleanup 0 s, which is 4100 s against a limit of 4000 s$/);
});

test('SR-6: a run that fits the window but not the cap is stopped by the cap, which is named as a cap on agent time', () => {
  const stop = budgetStop(BUDGET, { window_s: 2500, m04_s: 2400 }, { run_id: 'r5', timeout_s: 1000 });
  assert.equal(stop?.limit, 'agent_cap');
  assert.match(stop?.reason ?? '', /^cap on agent execution time \(M04\): 2400 s used/);
  assert.doesNotMatch(stop?.reason ?? '', /machine-time budget/);
});

test('SR-6: a run that fits both starts; a window that setup and evaluation alone fill runs nothing', () => {
  assert.equal(budgetStop(BUDGET, { window_s: 2900, m04_s: 2000 }, { run_id: 'r5', timeout_s: 1000 }), null, 'exactly at both limits');
  // No agent time used at all: setup, preflight and canaries took the window.
  const stop = budgetStop({ ...BUDGET, cleanup_allowance_seconds: 200 }, { window_s: 2750, m04_s: 0 }, { run_id: 'r1', timeout_s: 1000 });
  assert.equal(stop?.limit, 'window');
});

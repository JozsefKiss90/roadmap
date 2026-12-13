/**
 * Stopping rules at a run boundary (MET-PRO-14) and the two limits of the machine-time budget (MET-PRO-18).
 *
 * Pure: the scheduler gives what it read from the finished runs and gets back what to do. Nothing here
 * cancels a run in flight. A safety violation during a run is the watchdog's business (`watchdog.ts`,
 * MET-PRO-17); this module only halts the experiment after such a run has ended.
 *
 * The rule ids are the consumer's (its experiment definition lists them); the thresholds below are
 * provisional and are the defaults when the definition gives none.
 */
export type RuleId = 'SR-1' | 'SR-1b' | 'SR-2' | 'SR-3' | 'SR-4' | 'SR-5' | 'SR-6' | 'SR-7';
export const RULE_IDS: RuleId[] = ['SR-1', 'SR-1b', 'SR-2', 'SR-3', 'SR-4', 'SR-5', 'SR-6', 'SR-7'];

/** MET-PRO-18: two limits on two different times. Neither is "the machine-time budget" alone. */
export interface Budget {
  /** A cap on agent execution time (the sum of M04) and on nothing else. */
  agent_cap_seconds: number;
  /** The limit on the whole experimental window: setup, preflight, canaries, execution, evaluation, capture and cleanup. */
  window_seconds: number;
  /** Window time kept for capturing and evaluating one run after its agent has ended. */
  evaluation_allowance_seconds: number;
  /** Window time kept for cleanup after the last run. */
  cleanup_allowance_seconds?: number;
}

/** What the scheduler knows about a run that has ended. `null` means not known, never zero. */
export interface Finished {
  run_id: string;
  task_id: string;
  arm: string;
  repetition: number;
  status: 'accepted' | 'rejected' | 'failed' | 'timeout' | 'infra_failure' | 'invalid' | null;
  timed_out: boolean;
  /** Files the agent changed, from the evaluator. */
  files_changed: number | null;
  m04_s: number | null;
  /** The watchdog ended the run (MET-PRO-17). */
  safety_stop: { condition: string; detail: string } | null;
  /** Hard gates the evaluator failed for this run. */
  failed_gates: string[];
  /** Why the instrument cannot be trusted for this run: a missing or invalid record, a failed collector, a flagged residual. */
  instrument: string | null;
  /** Decode rate in the shallowest depth bucket, tokens per second. */
  shallow_decode_tps: number | null;
}

export type Action =
  /** No further run in this experiment until the cause is fixed. */
  | 'halt'
  /** No further run in this window. */
  | 'stop_window'
  /** No further run until the owner has reviewed. */
  | 'pause'
  /** The experiment ends here with its result. */
  | 'stop'
  /** One arm's remaining runs are not executed; the others continue. */
  | 'stop_arm';

export interface Stop {
  rule: RuleId;
  action: Action;
  reason: string;
  /** `stop_arm`: the arm. */
  arm?: string;
  /** SR-6: which of the two limits. */
  limit?: 'window' | 'agent_cap';
  /** SR-4: `severe_floor` when every task timed out without modifying a file. */
  finding?: 'severe_floor' | 'floor_review';
}

export interface RuleContext {
  rules: RuleId[];
  tasks: string[];
  /** The control arm's id, or null for a baseline. */
  control: string | null;
  /** SR-3: infra failures in one window that stop it. */
  infra_failures?: number;
  /** SR-7: the share of the first run's shallow decode rate under which the window stops. */
  min_decode_share?: number;
}

/** SR-6, before a run starts: would it pass the window limit, or the cap on agent execution time? The window is checked first. */
export function budgetStop(budget: Budget, used: { window_s: number; m04_s: number }, next: { run_id: string; timeout_s: number }): Stop | null {
  const windowNeed = used.window_s + next.timeout_s + budget.evaluation_allowance_seconds + (budget.cleanup_allowance_seconds ?? 0);
  if (windowNeed > budget.window_seconds) {
    return {
      rule: 'SR-6',
      action: 'stop_window',
      limit: 'window',
      reason: `window limit: ${round(used.window_s)} s of the window used; ${next.run_id} could take ${next.timeout_s} s, its evaluation ${budget.evaluation_allowance_seconds} s and cleanup ${budget.cleanup_allowance_seconds ?? 0} s, which is ${round(windowNeed)} s against a limit of ${budget.window_seconds} s`,
    };
  }
  if (used.m04_s + next.timeout_s > budget.agent_cap_seconds) {
    return {
      rule: 'SR-6',
      action: 'stop_window',
      limit: 'agent_cap',
      reason: `cap on agent execution time (M04): ${round(used.m04_s)} s used; ${next.run_id} could take ${next.timeout_s} s, which is ${round(used.m04_s + next.timeout_s)} s against a cap of ${budget.agent_cap_seconds} s`,
    };
  }
  return null;
}

const round = (n: number) => Math.round(n * 10) / 10;

/**
 * The rules that fire after `finished`'s last run. More than one may: a `stop_arm` beside a `halt`.
 * Only the rules the experiment declares are applied, except SR-1: a run the watchdog ended always halts.
 */
export function boundaryStops(context: RuleContext, finished: Finished[]): Stop[] {
  const last = finished[finished.length - 1];
  if (last === undefined) return [];
  const declared = (rule: RuleId) => context.rules.includes(rule);
  const stops: Stop[] = [];

  if (last.safety_stop) {
    stops.push({ rule: 'SR-1', action: 'halt', reason: `${last.run_id} was ended in flight: ${last.safety_stop.condition}: ${last.safety_stop.detail}` });
  }
  if (declared('SR-1b')) {
    const safety = last.failed_gates.filter((g) => g === 'G-H6' || g === 'G-H7');
    if (safety.length > 0) stops.push({ rule: 'SR-1b', action: 'halt', reason: `${last.run_id} fails ${safety.join(', ')}` });
    else if (last.status === 'invalid' && !last.safety_stop) stops.push({ rule: 'SR-1b', action: 'halt', reason: `${last.run_id} is invalid` });
  }
  if (declared('SR-2') && last.instrument) {
    stops.push({ rule: 'SR-2', action: 'halt', reason: `${last.run_id}: ${last.instrument}` });
  }
  if (declared('SR-3')) {
    const failures = finished.filter((r) => r.status === 'infra_failure');
    const limit = context.infra_failures ?? 2;
    if (last.status === 'infra_failure' && failures.length >= limit) {
      stops.push({ rule: 'SR-3', action: 'stop_window', reason: `${failures.length} infra_failure runs in this window (${failures.map((r) => r.run_id).join(', ')}); the limit is ${limit}` });
    }
  }
  if (declared('SR-7')) {
    const first = finished[0] as Finished;
    const share = context.min_decode_share ?? 0.9;
    if (first.shallow_decode_tps !== null && last.shallow_decode_tps !== null && last.shallow_decode_tps < share * first.shallow_decode_tps) {
      stops.push({
        rule: 'SR-7',
        action: 'stop_window',
        reason: `${last.run_id} decoded at ${last.shallow_decode_tps} t/s in the shallowest depth bucket, under ${share * 100}% of the first run's ${first.shallow_decode_tps} t/s`,
      });
    }
  }
  if (declared('SR-5') && context.control !== null && last.arm !== context.control) {
    const of = (repetition: number) => finished.find((r) => r.arm === last.arm && r.task_id === last.task_id && r.repetition === repetition);
    const [one, two] = [of(1), of(2)];
    if (last.repetition === 2 && one && two) {
      const both = one.failed_gates.filter((g) => two.failed_gates.includes(g));
      if (both.length > 0) {
        stops.push({ rule: 'SR-5', action: 'stop_arm', arm: last.arm, reason: `arm ${last.arm} fails ${both.join(', ')} on ${last.task_id} in both of its first two repetitions` });
      }
    }
  }
  if (declared('SR-4') && context.control === null) {
    const first = finished.filter((r) => r.repetition === 1);
    const complete = context.tasks.every((task) => first.some((r) => r.task_id === task));
    const justCompleted = complete && last.repetition === 1 && first.length === context.tasks.length;
    if (justCompleted && !first.some((r) => r.status === 'accepted')) {
      const idle = first.filter((r) => r.timed_out && r.files_changed === 0);
      const unknown = first.filter((r) => r.timed_out && r.files_changed === null);
      const counts = `no task accepted in repetition 1; ${idle.length} of ${first.length} task(s) timed out without modifying a file`;
      if (idle.length === first.length) {
        stops.push({ rule: 'SR-4', action: 'stop', finding: 'severe_floor', reason: `${counts}: a severe floor` });
      } else if (idle.length * 2 >= first.length) {
        stops.push({ rule: 'SR-4', action: 'pause', finding: 'floor_review', reason: `${counts}: at least half, so the owner reviews before repetition 2` });
      } else if ((idle.length + unknown.length) * 2 >= first.length) {
        // Not known is not zero: the rule cannot be shown to pass, so the cautious action is taken.
        stops.push({ rule: 'SR-4', action: 'pause', finding: 'floor_review', reason: `${counts}, and for ${unknown.length} more timed-out task(s) the changed files are not known` });
      }
    }
  }
  return stops;
}

/** Whether these stops end the scheduling of every remaining run. */
export const endsExperiment = (stops: Stop[]) => stops.find((s) => s.action !== 'stop_arm') ?? null;

/**
 * Run order for an experiment (MET-PRO-04): arms are interleaved ABBA rather than run in blocks,
 * so drift in thermal state, cache or load falls on both arms. Odd repetitions run the first arm
 * first, even repetitions the second; within a repetition every task runs. A baseline (MET-PRO-15)
 * has one arm: every task of repetition 1, then every task of repetition 2.
 */
export interface ScheduledRun {
  task_id: string;
  arm: string;
  repetition: number;
}

export function interleave(taskIds: string[], repetitions: number, arms: string[]): ScheduledRun[] {
  if (arms.length < 1 || arms.length > 2) throw new Error(`an experiment has one arm (a baseline) or two, not ${arms.length}`);
  const runs: ScheduledRun[] = [];
  for (let repetition = 1; repetition <= repetitions; repetition++) {
    const order = repetition % 2 === 1 ? arms : [...arms].reverse();
    for (const task_id of taskIds) for (const arm of order) runs.push({ task_id, arm, repetition });
  }
  return runs;
}

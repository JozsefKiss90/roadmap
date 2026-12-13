/** The thresholds file `agentkit analyse` judges against (schema/thresholds.schema.json). */
import { loadSchema } from '../schema/schemas.ts';

export const THRESHOLDS_SCHEMA = loadSchema('thresholds');

type Improvement = { min_improvement: number };

export interface Thresholds {
  schema_version: 1 | 2;
  status: 'provisional' | 'frozen';
  source?: string;
  statistics: { screening_min_runs: number; promotion_min_runs: number; bootstrap: { iterations: number; seed: number; interval: number } };
  hard: { reject_min_failing_runs: number; max_peak_ram_bytes: number };
  performance: {
    'G-P1': Improvement;
    'G-P2': Improvement & { max_wallclock_regression: number };
    'G-P3': Improvement;
    'G-P4': Improvement;
    'G-P5': Improvement;
    'G-P6': { min_points: number; max_wallclock_regression: number };
  };
  contention: { 'G-C1': { max_slowdown: number }; 'G-C2': Improvement; 'G-C3': { max_latency_ratio: number } };
  /** Version 2, MET-OUT-07: what counts as material cache damage. Not judged when absent. */
  cache_damage?: { max_hit_ratio_drop: number; max_prompt_evaluation_increase: number };
}

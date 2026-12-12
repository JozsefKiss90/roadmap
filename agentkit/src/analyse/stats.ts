/**
 * The statistics MET-STA needs and nothing more (spec-methodology §8): medians, quartiles and a
 * seeded paired bootstrap. Deterministic: the same input and seed give the same numbers.
 */

/** The value at quantile `q` (0…1) of sorted `xs`, interpolating linearly between ranks. */
export function quantile(sorted: number[], q: number): number | null {
  if (sorted.length === 0) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const a = sorted[lo] as number;
  const b = sorted[hi] as number;
  if (lo === hi || a === b) return a;
  return a + (b - a) * (pos - lo);
}

const ascending = (xs: number[]) => [...xs].sort((a, b) => a - b);

export const median = (xs: number[]): number | null => quantile(ascending(xs), 0.5);

export interface Summary {
  median: number | null;
  iqr: number | null;
  min: number | null;
  max: number | null;
}

/** MET-STA-02: median, interquartile range and extremes of the observed (non-null) values. */
export function summarise(values: (number | null)[]): Summary {
  const xs = ascending(values.filter((v): v is number => v !== null && Number.isFinite(v)));
  if (xs.length === 0) return { median: null, iqr: null, min: null, max: null };
  return {
    median: quantile(xs, 0.5),
    iqr: (quantile(xs, 0.75) as number) - (quantile(xs, 0.25) as number),
    min: xs[0] as number,
    max: xs[xs.length - 1] as number,
  };
}

/** mulberry32: a small seeded generator, so a bootstrap is reproducible from its seed. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One paired unit of a bootstrap: a task, with its control and treatment observations. */
export interface Pair<T> {
  control: T[];
  treatment: T[];
}

/**
 * Paired bootstrap (MET-STA-03): each iteration resamples, with replacement, the runs of each arm
 * within each task (the task pairs the arms), recomputes the per-task effect with `effect`, and takes
 * the median over tasks. Returns the central `level` interval of those medians.
 */
export function pairedBootstrap<T>(
  pairs: Pair<T>[],
  effect: (control: T[], treatment: T[]) => number,
  options: { iterations: number; seed: number; level: number },
): [number, number] {
  const random = seededRandom(options.seed);
  const resample = (xs: T[]) => xs.map(() => xs[Math.floor(random() * xs.length)] as T);
  const medians: number[] = [];
  for (let i = 0; i < options.iterations; i++) {
    const effects = pairs.map((p) => effect(resample(p.control), resample(p.treatment)));
    medians.push(median(effects) as number);
  }
  const sorted = ascending(medians);
  const tail = (1 - options.level) / 2;
  return [quantile(sorted, tail) as number, quantile(sorted, 1 - tail) as number];
}

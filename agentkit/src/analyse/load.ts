/**
 * Reads what `analyse()` needs from disk, and writes what it returns.
 *
 *   <experiment.json>                 the experiment definition; its manifests resolve relative to it
 *   <runs>/<run-id>/run.json          every run whose pins name the experiment (MET-RUN-01)
 *   <runs>/<run-id>/raw/eval.json     the evaluator's gate inputs
 *   <runs>/<run-id>/raw/runner.json   the boot the run ran in (TOK-ACC-04)
 *   <pf>/<pf-id>/pf.json              each PF record the runs name
 *   <prior>/<experiment>/results.json earlier outcomes (TOK-GOV-03)
 *   <tasks>/<task-id>.json            task classes and review needs (optional)
 *
 * Output: <out>/results.json and <out>/GATE.md (GATE-cloud.md for the cloud cohort, MET-COH-02).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { formatSchemaErrors, validateDocument } from '../schema/schemas.ts';
import { AnalyseRefused, analyse, type AnalysisInput, type ArmIdentity, type Experiment, type Preflight, type PriorResult, type Results, type RunInput, type TaskInfo } from './analyse.ts';

export interface LoadOptions {
  experimentFile: string;
  runsDir: string;
  thresholdsFile: string;
  pfDir?: string;
  priorDir?: string;
  tasksDir?: string;
  outDir?: string;
  attest?: Record<string, string>;
  defer?: string;
}

const sha256 = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');

/** Parse JSON bytes; malformed JSON is a refusal (exit 3), not a crash. */
function parseJson<T>(bytes: Buffer | string, file: string, what: string): T {
  try {
    return JSON.parse(bytes.toString()) as T;
  } catch (error) {
    throw new AnalyseRefused(`cannot parse the ${what} ${file}: ${(error as Error).message}`);
  }
}

function readJson<T>(file: string, what: string): T {
  let bytes: Buffer;
  try {
    bytes = readFileSync(file);
  } catch (error) {
    throw new AnalyseRefused(`cannot read the ${what} ${file}: ${(error as Error).message}`);
  }
  return parseJson<T>(bytes, file, what);
}

function checked<T>(schema: string, file: string, what: string): T {
  const doc = readJson<T>(file, what);
  const errors = validateDocument(schema, doc);
  if (errors.length > 0) throw new AnalyseRefused(`${file} is not a valid ${what}: ${formatSchemaErrors(errors)}`);
  return doc;
}

const subdirs = (dir: string) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : []);

export function loadInput(options: LoadOptions): { input: AnalysisInput; outDir: string } {
  const experiment = checked<Experiment>('experiment', options.experimentFile, 'experiment');
  const base = dirname(resolve(options.experimentFile));
  const arm = (file: string): ArmIdentity => {
    const doc = checked<ArmIdentity>('arm', resolve(base, file), 'arm manifest');
    return { id: doc.id, ...(doc.mechanisms ? { mechanisms: doc.mechanisms } : {}) };
  };
  if (experiment.control_manifest === null && experiment.schema_version !== 2) throw new AnalyseRefused(`${options.experimentFile}: a baseline (control_manifest null) is a version 2 definition`);
  const arms = { control: experiment.control_manifest === null ? null : arm(experiment.control_manifest), treatment: arm(experiment.treatment_manifest) };

  const runs: RunInput[] = [];
  for (const name of subdirs(options.runsDir)) {
    const file = join(options.runsDir, name, 'run.json');
    if (!existsSync(file)) continue;
    const bytes = readFileSync(file);
    const record = parseJson<RunInput['record']>(bytes, file, 'run record');
    if (record?.pins?.experiment_id !== experiment.id) continue;
    const errors = validateDocument('run-record', record);
    if (errors.length > 0) throw new AnalyseRefused(`${file} is not a valid run record: ${formatSchemaErrors(errors)}`);
    const evalFile = join(options.runsDir, name, 'raw', 'eval.json');
    runs.push({
      record,
      ...(existsSync(evalFile) ? { eval: readJson<NonNullable<RunInput['eval']>>(evalFile, 'evaluation') } : {}),
      runner: readJson<RunInput['runner']>(join(options.runsDir, name, 'raw', 'runner.json'), 'runner record'),
      run_record_sha256: sha256(bytes),
    });
  }

  // The scheduler's logs, beside the run folders: stops and runs not executed, and the phases of each window.
  const logDir = join(options.runsDir, `_experiment-${experiment.id}`);
  const logLines = <T,>(name: string): T[] | undefined => {
    const file = join(logDir, name);
    if (!existsSync(file)) return undefined;
    return readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => parseJson<T>(line, file, 'scheduler log'));
  };
  const stops = logLines<Record<string, unknown>>('stops.jsonl');
  const window = logLines<NonNullable<AnalysisInput['window']>[number]>('window.jsonl');

  const pfDir = options.pfDir ?? options.runsDir;
  const preflights: Preflight[] = [];
  for (const id of new Set(runs.map((r) => r.record.pins.preflight_id).filter((x): x is string => x !== null))) {
    const file = join(pfDir, id, 'pf.json');
    if (existsSync(file)) preflights.push(readJson<Preflight>(file, 'PF record'));
  }

  const outDir = options.outDir ?? base;
  const priorDir = options.priorDir ?? dirname(resolve(outDir));
  const prior: PriorResult[] = [];
  for (const name of subdirs(priorDir)) {
    const file = join(priorDir, name, 'results.json');
    if (existsSync(file)) prior.push(readJson<PriorResult>(file, 'results'));
  }

  let tasks: Record<string, TaskInfo> | undefined;
  if (options.tasksDir !== undefined) {
    tasks = {};
    for (const id of experiment.task_set) tasks[id] = readJson<TaskInfo>(join(options.tasksDir, `${id}.json`), 'task');
  }

  const thresholdBytes = (() => {
    try {
      return readFileSync(options.thresholdsFile);
    } catch (error) {
      throw new AnalyseRefused(`cannot read the thresholds ${options.thresholdsFile}: ${(error as Error).message}`);
    }
  })();
  return {
    input: {
      experiment,
      arms,
      runs,
      preflights,
      thresholds: parseJson(thresholdBytes, options.thresholdsFile, 'thresholds'),
      thresholds_sha256: sha256(thresholdBytes),
      prior,
      ...(stops ? { stops } : {}),
      ...(window ? { window } : {}),
      ...(tasks ? { tasks } : {}),
      ...(options.attest ? { attest: options.attest } : {}),
      ...(options.defer ? { defer: options.defer } : {}),
    },
    outDir,
  };
}

/** Load, analyse and write results.json and the GATE file. Returns the results and the files written. */
export function analyseExperiment(options: LoadOptions): { results: Results; files: string[] } {
  const { input, outDir } = loadInput(options);
  const { results, gate } = analyse(input);
  mkdirSync(outDir, { recursive: true });
  const resultsFile = join(outDir, 'results.json');
  const gateFile = join(outDir, input.experiment.cohort === 'cloud' ? 'GATE-cloud.md' : 'GATE.md');
  writeFileSync(resultsFile, `${JSON.stringify(results, null, 2)}\n`);
  writeFileSync(gateFile, gate);
  return { results, files: [resultsFile, gateFile] };
}

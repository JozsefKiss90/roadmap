/**
 * The run record (T-MET-2, MET-RUN-01…06): `run.json` assembled from the raw folder.
 *
 * Two steps, both after the agent has exited (MET-NFR-01, TOK-NFR-04):
 *
 * - capture (`agentkit collect capture <run-dir> --config <collect.json>`) reads the stores that
 *   live outside the raw folder: the token ledger (rows inside the run's window), the OpenCode
 *   database (copied in whole), tool versions, repository commits, the serving pins, and tool-output
 *   token counts. It writes `raw/capture.json` and `raw/opencode.db`, then rebuilds.
 * - rebuild (`agentkit collect rebuild <raw-dir>`) is a pure function of the raw folder: runner.json,
 *   eval.json, samples.jsonl, capture.json and opencode.db. The same folder always gives the same
 *   bytes (MET-NFR-02). It writes `<run-dir>/run.json` only if every pin is present and the record
 *   is valid.
 *
 * Every metric is `{value, unit, source}`, or null with an `unavailable_reason`; none is estimated.
 * Measured model tokens come from the ledger (authoritative) and the OpenCode database; tool claims
 * go to `secondary_evidence` (MET-RUN-06).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDocument, formatSchemaErrors } from '../schema/schemas.ts';
import { listFiles, sha256, writeManifest } from '../run/evidence.ts';
import { EVIDENCE_FOLDERS, type Measurement, type Outcome } from '../run/layout.ts';
import { LedgerError, readLedger, resolveLedgerCommand, type LedgerRow } from './ledger.ts';
import { copyDatabase, readOpenCode, reasoningTexts, toolOutputs, type OpenCodeSummary } from './opencode.ts';
import { summariseSamples } from './sampler.ts';

/** The run folder or the config cannot be used (exit 2). */
export class CollectError extends Error {}
/** The agent is still running: collectors must wait (exit 3). */
export class CollectRefused extends Error {}

/** spec-methodology §13–14: a ledger/DB difference above this is flagged (PROPOSED value). */
export const RECONCILE_TOLERANCE = 0.02;
/** The run-record schema version this collector writes. */
const RECORD_VERSION = 2;

/** What capture leaves in raw/capture.json. */
export interface Capture {
  schema_version: 1;
  captured_at: string;
  commits: { programme: string | null; inference: string | null };
  agentkit_version: string | null;
  opencode_version: string | null;
  serving: { model_sha256?: string; runtime_build?: string; serving_profile_hash?: string } | null;
  /** The sampling values actually sent, from the model server's request log (MET-PRO-07). */
  sampling_sent: { values: Record<string, unknown>; source: string; limitation?: string } | null;
  primary_service: string;
  ledger: { command: string; ledger_format: number; commit: string; dirty: boolean; rows: LedgerRow[] } | { unavailable_reason: string };
  opencode: { database: string } | { unavailable_reason: string };
  tool_output_tokens: { value: number; source: string } | { unavailable_reason: string };
  /**
   * M07 for providers that leave `tokens.reasoning` at 0 (C-17): the reasoning parts' text, counted
   * with the model's tokenizer. Absent from captures made before T-MET-6.
   */
  reasoning_tokens?: { value: number; source: string } | { unavailable_reason: string };
  /** E0's depth-bucketed rates for M27, if known. */
  rates?: { max_depth: number; prefill_tps: number; decode_tps: number }[];
  /** Pins capture could not collect, with the reason; rebuild reports each as an error. */
  failures?: string[];
  /** Tool-native counters and vendor claims (MET-RUN-06). */
  secondary?: { tool: string; claim: string; value?: number | string | null; unit?: string; source: string }[];
}

interface RunnerRecord {
  run_id: string;
  experiment_id: string | null;
  task_id: string;
  arm: string;
  repetition: number;
  cohort: 'local' | 'cloud';
  cache_mode: string;
  base_commit: string;
  started_at: string;
  ended_at?: string;
  in_progress?: boolean;
  agent: { pgid: number | null };
  sampling: { values: Record<string, unknown>; source: string; limitation?: string };
  profile_sha256: string | null;
  preflight_id?: string | null;
  host?: { kernel: string; gpu_device_index: number | null; free_ram_bytes: number | null; free_vram_bytes: number | null; background_processes: string };
  measurements?: Record<string, Measurement>;
  outcome: Outcome | null;
}

interface EvalRecord {
  outcome: Outcome;
  measurements: Record<string, Measurement>;
}

function readJson<T>(file: string): T {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch (error) {
    throw new CollectError(`cannot read ${file}: ${(error as Error).message}`);
  }
}

const measured = (value: Measurement['value'], unit: string, source: string): Measurement => ({ value, unit, source });
const unavailable = (unit: string, source: string, reason: string): Measurement => ({ value: null, unit, source, unavailable_reason: reason });
const round = (n: number, places = 4) => Math.round(n * 10 ** places) / 10 ** places;
const sum = (rows: LedgerRow[], field: string) => rows.reduce((total, r) => total + (r[field] as number), 0);

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

/** The ledger rows written between the start and the end of the run. */
function inWindow(rows: LedgerRow[], runner: RunnerRecord): LedgerRow[] {
  const start = Date.parse(runner.started_at);
  const end = runner.ended_at ? Date.parse(runner.ended_at) : Number.POSITIVE_INFINITY;
  return rows.filter((r) => {
    const t = Date.parse(r.time as string);
    return t >= start && t <= end;
  });
}

function tokenMetrics(capture: Capture, runner: RunnerRecord): Record<string, Measurement> {
  const m: Record<string, Measurement> = {};
  if ('unavailable_reason' in capture.ledger) {
    const reason = `ledger: ${capture.ledger.unavailable_reason}`;
    for (const [id, unit] of [['M06', 'tokens'], ['M08', 'tokens'], ['M09', 'tokens'], ['M10', 'tokens'], ['M14', 'tokens in/out'], ['M16', 'requests'], ['M19', 'tokens'], ['M21', 't/s / CPU %'], ['M26', 'tokens'], ['M27', 's']] as const) {
      m[id] = unavailable(unit, 'token ledger', reason);
    }
    return m;
  }
  // The command's name only: a full path would put a home directory into the committed record.
  const ledger = `token ledger ${basename(capture.ledger.command)} at ${capture.ledger.commit.slice(0, 12)}`;
  const rows = inWindow(capture.ledger.rows, runner);
  const primary = rows.filter((r) => r.service === capture.primary_service);
  const others = rows.filter((r) => r.service !== capture.primary_service);
  m.M06 = measured(sum(rows, 'generated'), 'tokens', `${ledger}: generated, all services`);
  m.M08 = measured(sum(primary, 'evaluated'), 'tokens', `${ledger}: evaluated, ${capture.primary_service}`);
  m.M09 = measured(sum(primary, 'reused'), 'tokens', `${ledger}: reused, ${capture.primary_service} (hit ratio = M09 / M10)`);
  m.M10 = measured(sum(primary, 'prompt_total'), 'tokens', `${ledger}: prompt_total, ${capture.primary_service}`);
  m.M14 = measured(`${sum(others, 'prompt_total')}/${sum(others, 'generated')}`, 'tokens in/out', `${ledger}: prompt_total/generated of services other than ${capture.primary_service}`);
  m.M16 = measured(primary.length, 'requests', `${ledger}: requests to ${capture.primary_service}`);
  m.M19 = primary.length
    ? measured(Math.max(...primary.map((r) => r.prompt_total as number)), 'tokens', `${ledger}: largest prompt_total`)
    : unavailable('tokens', ledger, 'no request in the run window');
  m.M26 = primary.length
    ? measured(primary[0]?.prompt_total as number, 'tokens', `${ledger}: prompt_total of the first request`)
    : unavailable('tokens', ledger, 'no request in the run window');
  const rates = capture.rates;
  if (!rates?.length) m.M27 = unavailable('s', 'derived', "E0's depth-bucketed prefill and decode rates are not in capture.json");
  else {
    let seconds = 0;
    let missing: number | null = null;
    const buckets = [...rates].sort((a, b) => a.max_depth - b.max_depth);
    for (const r of primary) {
      const bucket = buckets.find((b) => (r.prompt_total as number) <= b.max_depth);
      if (!bucket) {
        missing = r.prompt_total as number;
        break;
      }
      seconds += (r.evaluated as number) / bucket.prefill_tps + (r.generated as number) / bucket.decode_tps;
    }
    m.M27 = missing === null
      ? measured(round(seconds, 3), 's', `derived: evaluated / prefill rate + generated / decode rate per request, ${ledger}, rates from capture.json`)
      : unavailable('s', 'derived', `no rate bucket covers depth ${missing}`);
  }
  return m;
}

/** Build the run record from `rawDir`. Returns the record and the reasons it is incomplete, if any. */
export function rebuildRunRecord(rawDir: string): { record: Record<string, unknown> & { measurements: Record<string, Measurement> }; errors: string[] } {
  const runner = readJson<RunnerRecord>(join(rawDir, 'runner.json'));
  const capture = readJson<Capture>(join(rawDir, 'capture.json'));
  const evaluation = existsSync(join(rawDir, 'eval.json')) ? readJson<EvalRecord>(join(rawDir, 'eval.json')) : null;
  const errors: string[] = [...(capture.failures ?? [])];

  let db: OpenCodeSummary | null = null;
  let dbReason = '';
  if ('unavailable_reason' in capture.opencode) dbReason = capture.opencode.unavailable_reason;
  else if (!existsSync(join(rawDir, capture.opencode.database))) dbReason = `${capture.opencode.database} is not in the raw folder`;
  else db = readOpenCode(join(rawDir, capture.opencode.database));
  const DB = 'OpenCode DB (raw/opencode.db)';
  const dbUnavailable = (unit: string) => unavailable(unit, 'OpenCode DB', dbReason);

  const m: Record<string, Measurement> = {};
  const fromEval = (id: string, unit: string) =>
    evaluation?.measurements[id] ?? unavailable(unit, 'agentkit eval', runner.outcome ? `not evaluated: the run ended ${runner.outcome.status}` : 'raw/eval.json is missing');
  m.M01 = fromEval('M01', 'acceptance commands passed/total');
  m.M02 = fromEval('M02', 'boolean');
  const outcome = evaluation?.outcome ?? runner.outcome;
  m.M03 = outcome
    ? outcome.visual_review === 'PENDING'
      ? unavailable('verdict', 'review packet', 'the owner has not recorded a verdict (PENDING)')
      : measured(outcome.visual_review, 'verdict', outcome.visual_review === 'n/a' ? 'task definition: no human review' : 'owner verdict on the review packet')
    : unavailable('verdict', 'review packet', 'the run has no outcome yet');
  m.M04 = runner.measurements?.M04 ?? unavailable('s', 'agentkit run', 'runner.json has no M04');
  m.M05 = fromEval('M05', 'count');
  Object.assign(m, tokenMetrics(capture, runner));
  // C-17 (T-MET-6): cloud providers fill tokens.reasoning apart from output; llama.cpp leaves it 0,
  // counts reasoning inside output and keeps the text as reasoning parts, which capture tokenises.
  const dbReasoning = db ? db.assistant.reasoning + db.compaction.reasoning : 0;
  const counted = capture.reasoning_tokens;
  m.M07 = !db
    ? dbUnavailable('tokens')
    : dbReasoning > 0 || counted === undefined
      ? measured(dbReasoning, 'tokens', `${DB}: tokens.reasoning of assistant and compaction messages, apart from M06's output`)
      : 'unavailable_reason' in counted
        ? unavailable('tokens', 'OpenCode DB reasoning parts, tokenised', `tokens.reasoning is 0 and the reasoning parts were not counted: ${counted.unavailable_reason}`)
        : measured(counted.value, 'tokens', `${counted.source}; tokens.reasoning is 0, so these tokens are inside M06's output, not added to it`);
  m.M11 = unavailable('tokens', 'OpenCode DB message parts', "the DB keeps each tool call's input as parsed JSON, not the text the model generated, and llama-server logs only per-request totals (C-17, T-MET-6)");
  m.M12 = 'unavailable_reason' in capture.tool_output_tokens
    ? unavailable('tokens', 'OpenCode DB tool parts, tokenised', capture.tool_output_tokens.unavailable_reason)
    : measured(capture.tool_output_tokens.value, 'tokens', capture.tool_output_tokens.source);
  m.M13 = db
    ? measured(`${db.compaction.input + db.compaction.cache_read}/${db.compaction.output}/${db.compaction.count}`, 'tokens in/out, count', `${DB}: compaction messages (type compaction, tokens as on assistant messages; C-17, T-MET-6)`)
    : dbUnavailable('tokens in/out, count');
  m.M15 = unavailable('boolean', 'runner + evaluator', 'needs the verification report sequence (Profile G); not recorded by this runner');
  m.M17 = db ? measured(`${db.tools.calls}/${db.tools.failed}`, 'tool calls total/failed', `${DB}: tool parts, failed = state.status error`) : dbUnavailable('tool calls total/failed');
  m.M18 = unavailable('count', 'Profile G report sequence', 'needs the verification report sequence (Profile G); not recorded by this runner');

  const samplesFile = join(rawDir, 'samples.jsonl');
  const samples = existsSync(samplesFile) ? summariseSamples(readFileSync(samplesFile, 'utf8')) : null;
  const SAMPLER = 'agentkit sampler (raw/samples.jsonl)';
  m.M20 = samples?.peak_ram_bytes != null
    ? measured(`${samples.peak_ram_bytes}/${samples.peak_vram_bytes ?? 'unavailable'}`, 'bytes RAM/VRAM', `${SAMPLER}: peak MemTotal - MemAvailable; peak mem_info_vram_used`)
    : unavailable('bytes RAM/VRAM', SAMPLER, 'no samples were recorded');
  if (m.M21 === undefined) {
    const primary = 'unavailable_reason' in capture.ledger ? [] : inWindow(capture.ledger.rows, runner).filter((r) => r.service === capture.primary_service);
    m.M21 = primary.length && samples?.cpu_percent != null
      ? measured(`${round(median(primary.map((r) => r.decode_tps as number)), 2)}/${samples.cpu_percent}`, 't/s / CPU %', `ledger decode_tps median; ${SAMPLER} CPU busy share (compare with E0's depth-matched reference)`)
      : unavailable('t/s / CPU %', `ledger + ${SAMPLER}`, primary.length ? 'no CPU samples were recorded' : 'no request in the run window');
  }
  m.M22 = unavailable('min', 'operator log', 'manual: the operator records intervention minutes');
  m.M23 = unavailable('agreement', 'results', 'computed across repetitions in results.json, not per run');
  m.M24 = runner.measurements?.M24 ?? unavailable('count', 'agentkit run', 'runner.json has no M24');
  m.M25 = samples?.energy_j != null
    ? measured(samples.energy_j, 'J', `${SAMPLER}: GPU board power (hwmon power1_average) x time; CPU package energy (RAPL) is not read`)
    : unavailable('J', SAMPLER, 'no GPU power samples were recorded: set sampler.gpu_device in the runner config');

  const ordered = Object.fromEntries(Object.keys(m).sort().map((k) => [k, m[k] as Measurement]));

  const pins: Record<string, unknown> = {
    run_id: runner.run_id,
    experiment_id: runner.experiment_id ?? undefined,
    arm: runner.arm,
    task_id: runner.task_id,
    repetition: runner.repetition,
    cohort: runner.cohort,
    cache_mode: runner.cache_mode,
    commits: { programme: capture.commits.programme ?? undefined, inference: capture.commits.inference ?? undefined, task: runner.base_commit },
    agentkit_version: capture.agentkit_version ?? undefined,
    opencode_version: capture.opencode_version ?? undefined,
    profile_hash: runner.profile_sha256 ?? undefined,
    model_sha256: capture.serving?.model_sha256,
    runtime_build: capture.serving?.runtime_build,
    serving_profile_hash: capture.serving?.serving_profile_hash,
    sampling: capture.sampling_sent ?? {
      ...runner.sampling,
      limitation: runner.sampling.limitation ?? 'the values actually sent were not read from the request log; these are the declared values',
    },
    preflight_id: runner.preflight_id ?? undefined,
    host_snapshot: runner.host && {
      ...runner.host,
      free_vram_bytes: runner.host.free_vram_bytes ?? samples?.first_free_vram_bytes ?? null,
    },
  };
  const missing = (value: unknown, path: string) => value === undefined && errors.push(`missing pin ${path}`);
  for (const [key, val] of Object.entries(pins)) missing(val, key);
  for (const [key, val] of Object.entries(pins.commits as Record<string, unknown>)) missing(val, `commits.${key}`);

  let reconciliation: Record<string, unknown>;
  if (db && !('unavailable_reason' in capture.ledger)) {
    const primary = inWindow(capture.ledger.rows, runner).filter((r) => r.service === capture.primary_service);
    const compare = (ledger: number, opencode: number) => {
      const difference = ledger === 0 ? (opencode === 0 ? 0 : 1) : round(Math.abs(ledger - opencode) / ledger);
      return { ledger, opencode, difference, flagged: difference > RECONCILE_TOLERANCE };
    };
    const generated = compare(sum(primary, 'generated'), db.assistant.output + db.assistant.reasoning + db.compaction.output + db.compaction.reasoning);
    const input = compare(sum(primary, 'prompt_total'), db.assistant.input + db.assistant.cache_read + db.compaction.input + db.compaction.cache_read);
    reconciliation = { tolerance: RECONCILE_TOLERANCE, generated, input, flagged: generated.flagged || input.flagged };
  } else {
    reconciliation = { tolerance: RECONCILE_TOLERANCE, generated: null, input: null, flagged: false, unavailable_reason: db ? 'no ledger reading' : dbReason };
  }

  const secondary = [
    ...(db ? [{ tool: 'opencode', claim: 'session cost', value: db.cost, unit: 'USD', source: `${DB}: summed message cost` }] : []),
    ...(capture.secondary ?? []),
  ];

  const runDir = dirname(resolve(rawDir));
  const record = {
    schema_version: RECORD_VERSION,
    pins,
    measurements: ordered,
    outcome: outcome ?? { status: 'invalid', failure_reason: 'the run has no outcome: it was neither evaluated nor ended by the runner', visual_review: 'n/a' },
    evidence: {
      raw_manifest_sha256: sha256(JSON.stringify(listFiles(rawDir, { base: runDir }))),
      raw_path: `${runner.run_id}/${basename(resolve(rawDir))}`,
    },
    secondary_evidence: secondary,
    reconciliation,
  };
  if (!outcome) errors.push('the run has no outcome: evaluate it first (agentkit eval)');
  if (errors.length === 0) {
    const cleaned = JSON.parse(JSON.stringify(record));
    for (const e of validateDocument('run-record', cleaned)) errors.push(`run-record ${e.path || '/'} ${e.message}`);
  }
  return { record: JSON.parse(JSON.stringify(record)), errors };
}

/** The canonical bytes of a run record. */
export const serialise = (record: unknown) => `${JSON.stringify(record, null, 2)}\n`;

/** Rebuild and write `<run-dir>/run.json`; nothing is written when the record is incomplete. */
export function writeRunRecord(rawDir: string, out?: string): { file: string | null; errors: string[]; record: Record<string, unknown> } {
  const { record, errors } = rebuildRunRecord(rawDir);
  if (errors.length > 0) return { file: null, errors, record };
  const file = out ?? join(dirname(resolve(rawDir)), 'run.json');
  writeFileSync(file, serialise(record));
  return { file, errors, record };
}

// ---------------------------------------------------------------- capture

export interface CollectConfig {
  schema_version: 1;
  /** The programme repository (relative to the config file): its commit is a pin, and agentkit's version. */
  programme_repo: string;
  /** The ledger's name for the model service the agent talks to; others count as delegated (M14). */
  primary_service: string;
  /** The ledger is found as `agentkit ledger` finds it: TOKEN_LEDGER, else `ledger.command` in this file. */
  ledger?: { config?: string; args?: string[] };
  /** The OpenCode database, relative to the run's private home; and the command that prints OpenCode's version. */
  opencode?: { database: string; version_command?: string[] };
  /** Prints JSON {model_sha256, runtime_build, serving_profile_hash} for the running model service. */
  serving?: { command: string[] };
  /** Prints JSON {values, source, limitation?}: the sampling values the server logged between ${STARTED_AT} and ${ENDED_AT}; `limitation` says what the reading does not cover. */
  sampling_log?: { command: string[] };
  /** Reads text on stdin and prints its token count with the model's tokenizer (M12). */
  tokenizer?: { command: string[] };
  rates?: Capture['rates'];
}

function loadCollectConfig(file: string): CollectConfig & { dir: string } {
  const config = readJson<CollectConfig>(file);
  const errors = validateDocument('collect-config', config);
  if (errors.length > 0) throw new CollectError(`invalid collect config ${file}: ${formatSchemaErrors(errors)}`);
  return { ...config, dir: dirname(resolve(file)) };
}

/** True if any process in group `pgid` is alive. */
function groupAlive(pgid: number): boolean {
  try {
    process.kill(-pgid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

function run(command: string[], cwd: string, vars: Record<string, string> = {}, input?: string): { ok: boolean; stdout: string; error: string } {
  const [bin, ...args] = command.map((a) => Object.entries(vars).reduce((s, [k, v]) => s.split(`\${${k}}`).join(v), a));
  const r = spawnSync(bin as string, args, { cwd, encoding: 'utf8', input, timeout: 120_000, maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, stdout: r.stdout ?? '', error: `${(r.stderr ?? '').trim() || r.error?.message || ''} (exit ${r.status})` };
}

const gitHead = (dir: string): string | null => {
  const r = spawnSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
};

/**
 * Capture the stores of the finished run in `runDir` into its raw folder, then rebuild run.json.
 * Throws CollectRefused while the agent is alive, CollectError on unusable input.
 */
export async function captureRun(runDir: string, configFile: string, env: Record<string, string | undefined> = process.env) {
  const raw = join(runDir, 'raw');
  const runner = readJson<RunnerRecord>(join(raw, 'runner.json'));
  if (runner.in_progress) throw new CollectRefused('runner.json says the run is still in progress; collect after it has ended');
  if (typeof runner.agent?.pgid === 'number' && groupAlive(runner.agent.pgid)) {
    throw new CollectRefused(`the agent process group ${runner.agent.pgid} is still alive; collect after it has exited`);
  }
  const config = loadCollectConfig(configFile);
  const home = join(runDir, 'home');
  const programme = gitHead(resolve(config.dir, config.programme_repo));
  const pkg = readJson<{ version: string }>(fileURLToPath(new URL('../../package.json', import.meta.url)));

  let ledger: Capture['ledger'];
  try {
    const command = resolveLedgerCommand(config.ledger?.config && resolve(config.dir, config.ledger.config), env);
    const reading = readLedger(command, config.ledger?.args ?? []);
    ledger = { ...reading, rows: inWindow(reading.rows, runner) };
  } catch (error) {
    if (!(error instanceof LedgerError)) throw error;
    ledger = { unavailable_reason: error.message };
  }

  let opencode: Capture['opencode'] = { unavailable_reason: 'no OpenCode database is configured' };
  let toolTokens: Capture['tool_output_tokens'] = { unavailable_reason: 'no tokenizer is configured' };
  let reasoningTokens: Capture['tool_output_tokens'] = { unavailable_reason: 'no tokenizer is configured' };
  if (config.opencode) {
    const source = join(home, config.opencode.database);
    if (!existsSync(source)) opencode = { unavailable_reason: `the run left no OpenCode database at home/${config.opencode.database}` };
    else {
      rmSync(join(raw, 'opencode.db'), { force: true });
      copyDatabase(source, join(raw, 'opencode.db'));
      opencode = { database: 'opencode.db' };
      if (config.tokenizer) {
        const tokenizer = config.tokenizer.command;
        const count = (texts: string[], what: string): Capture['tool_output_tokens'] => {
          let total = 0;
          for (const text of texts) {
            if (text === '') continue;
            const r = run(tokenizer, config.dir, {}, text);
            const n = Number(r.stdout.trim());
            if (!r.ok || !Number.isInteger(n)) return { unavailable_reason: `the tokenizer failed: ${r.error}` };
            total += n;
          }
          return { value: total, source: `tokenizer ${tokenizer.join(' ')} over each ${what} in the OpenCode DB` };
        };
        toolTokens = count(toolOutputs(join(raw, 'opencode.db')), 'tool output');
        reasoningTokens = count(reasoningTexts(join(raw, 'opencode.db')), 'reasoning part');
      }
    }
  }

  // A pin command that fails leaves its pin null and its reason in `failures`, so everything else
  // captured is kept; rebuild then refuses the record and names the reason.
  const failures: string[] = [];
  const json = (name: string, command: string[] | undefined, vars: Record<string, string> = {}) => {
    if (!command) return null;
    const r = run(command, config.dir, vars);
    if (!r.ok) {
      failures.push(`${name}: ${command.join(' ')} failed: ${r.error}`);
      return null;
    }
    try {
      return JSON.parse(r.stdout);
    } catch {
      failures.push(`${name}: ${command.join(' ')} did not print JSON`);
      return null;
    }
  };
  const version = config.opencode?.version_command && run(config.opencode.version_command, config.dir);
  const previous = existsSync(join(raw, 'capture.json')) ? readJson<Capture>(join(raw, 'capture.json')) : null;

  const capture: Capture = {
    schema_version: 1,
    captured_at: new Date().toISOString(),
    commits: { programme, inference: 'unavailable_reason' in ledger ? null : ledger.commit },
    agentkit_version: programme ? `${pkg.version}+${programme.slice(0, 12)}` : null,
    opencode_version: version && version.ok ? (/v?(\d+\.\d+\.\d+\S*)/.exec(version.stdout)?.[1] ?? version.stdout.trim()) : null,
    serving: json('serving', config.serving?.command),
    sampling_sent: json('sampling_log', config.sampling_log?.command, { STARTED_AT: runner.started_at, ENDED_AT: runner.ended_at ?? '' }),
    primary_service: config.primary_service,
    ledger,
    opencode,
    tool_output_tokens: toolTokens,
    reasoning_tokens: reasoningTokens,
    ...(config.rates ? { rates: config.rates } : {}),
    ...(failures.length ? { failures } : {}),
    secondary: previous?.secondary ?? [],
  };
  writeFileSync(join(raw, 'capture.json'), serialise(capture));
  writeManifest(runDir, EVIDENCE_FOLDERS, `agentkit run ${runner.run_id}`);
  return writeRunRecord(raw);
}

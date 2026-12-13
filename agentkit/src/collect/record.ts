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
import { changedSinceRun, configMismatches, repoState, type ConfigProvenance, type RepoState } from '../run/provenance.ts';
import { readRequestLog, type RequestLine } from '../run/request-log.ts';
import { copyDatabase, readAgentLog, readOpenCode, reasoningTexts, shellCommands, toolOutputs, type AgentTool, type OpenCodeSummary } from './opencode.ts';
import { TIME_ROWS, analyseRequests, type RequestAnalysis } from './requests.ts';
import { summariseSamples } from './sampler.ts';

/** The run folder or the config cannot be used (exit 2). */
export class CollectError extends Error {}
/** The agent is still running: collectors must wait (exit 3). */
export class CollectRefused extends Error {}

/** MET-RUN-08: an unexplained residual between the ledger and the agent's counts above this is flagged. No class is absorbed into it. */
export const RECONCILE_TOLERANCE = 0.02;
/** The run-record schema version this collector writes. */
const RECORD_VERSION = 3;
/** Depth buckets for the observed rates, when the capture names none. */
const DEFAULT_DEPTHS = [16_000, 48_000, 96_000];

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
  /** The relay target ("host:port") of the primary service, when the run's policy has more than one endpoint. */
  primary_endpoint?: string;
  /** MET-PRO-13: the sampling defaults a request inherits when it declares nothing, as the serving profile or the runtime reports them. */
  sampling_defaults?: { values: Record<string, unknown>; source: string } | { unavailable_reason: string };
  /** MET-RUN-09: the programme repository's working tree at capture, used when the runner recorded none for it. */
  programme_tree?: RepoState;
  /** MET-RUN-11: the preserved configuration files whose originals no longer have the bytes that ran. */
  config_changed_since_run?: string[];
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
  agent: { pgid: number | null; timed_out?: boolean };
  task_timeout_s?: number;
  verification_patterns?: string[];
  provenance?: { repos: Record<string, RepoState> };
  config?: ConfigProvenance;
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
  /** Ticket 51: how long the evaluation took, outside M04. */
  duration_s?: number;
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

/** The requests of the run as the relay logged them, for the primary endpoint; null with the reason when they cannot be used. */
function readRelay(rawDir: string, capture: Capture): { relay: { lines: RequestLine[]; unreadable: number } | null; reason?: string } {
  const file = join(rawDir, 'requests.jsonl');
  if (!existsSync(file)) return { relay: null, reason: 'raw/requests.jsonl is not in the raw folder: the run was made before the relay logged requests' };
  const log = readRequestLog(readFileSync(file, 'utf8'));
  const targets = [...new Set(log.lines.map((l) => l.target))];
  const target = capture.primary_endpoint ?? (targets.length <= 1 ? targets[0] : undefined);
  if (targets.length > 1 && target === undefined) return { relay: null, reason: `the relay log has ${targets.length} targets and capture.json names no primary_endpoint` };
  return { relay: { lines: log.lines.filter((l) => l.target === target), unreadable: log.unreadable } };
}

/** M17 by class, from each failed call's own error type tag. The tags are kept, so the mapping can be checked. */
function toolFailures(tools: AgentTool[]) {
  const failed = tools.filter((t) => t.status === 'error');
  const by_error_type: Record<string, number> = {};
  const classes = { permission_rejected: 0, execution_error: 0, malformed_call: 0, timeout: 0 };
  for (const t of failed) {
    const tag = t.error_type ?? 'none';
    by_error_type[tag] = (by_error_type[tag] ?? 0) + 1;
    if (/^permission\b/i.test(tag)) classes.permission_rejected += 1;
    else if (/timeout|timed.?out/i.test(tag)) classes.timeout += 1;
    else if (/invalid|schema|parse|validation|argument|malformed|unknown.?tool/i.test(tag)) classes.malformed_call += 1;
    else classes.execution_error += 1;
  }
  return { calls: tools.length, failed: failed.length, ...classes, by_error_type: Object.fromEntries(Object.keys(by_error_type).sort().map((k) => [k, by_error_type[k] as number])) };
}

/** M22: the minutes between each `start` and its `stop` in raw/operator.jsonl. */
function operatorMinutes(rawDir: string): Measurement {
  const LOG = 'operator log (raw/operator.jsonl)';
  const file = join(rawDir, 'operator.jsonl');
  if (!existsSync(file)) return unavailable('min', LOG, 'raw/operator.jsonl is not in the raw folder: the run was made before the operator timer');
  let open: number | null = null;
  let total = 0;
  let interventions = 0;
  for (const line of readFileSync(file, 'utf8').split('\n').filter((l) => l.trim() !== '')) {
    const entry = JSON.parse(line) as { event: string; at: string };
    if (entry.event === 'start' && open === null) open = Date.parse(entry.at);
    else if (entry.event === 'stop' && open !== null) {
      total += Date.parse(entry.at) - open;
      interventions += 1;
      open = null;
    } else return unavailable('min', LOG, `the log is out of order at a ${entry.event} event`);
  }
  if (open !== null) return unavailable('min', LOG, 'an intervention was started and never stopped');
  return measured(round(total / 60_000, 2), 'min', `${LOG}: ${interventions} intervention(s) timed with agentkit operator`);
}

/** MET-PRO-13: three headings that are never merged: what requests declare, what the runtime reports, what a silent request inherits. */
function samplingEvidence(rawDir: string, capture: Capture) {
  const { relay, reason } = readRelay(rawDir, capture);
  let declared: Record<string, unknown>;
  if (!relay) declared = { sets: null, reason };
  else {
    const sets = new Map<string, number>();
    for (const l of relay.lines) if (l.body && l.body.messages !== null) sets.set(JSON.stringify(l.body.declared), (sets.get(JSON.stringify(l.body.declared)) ?? 0) + 1);
    declared = { sets: [...sets].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([values, requests]) => ({ values: JSON.parse(values), requests })), source: 'relay request log (raw/requests.jsonl): the sampling and limit fields each request body declares' };
  }
  const effective = capture.sampling_sent
    ? { ...capture.sampling_sent }
    : { values: null, reason: 'capture.json has no reading of the runtime\'s effective values' };
  const defaults = capture.sampling_defaults === undefined
    ? { values: null, reason: 'capture.json has no sampling_defaults: the collect config names no command for them' }
    : 'unavailable_reason' in capture.sampling_defaults
      ? { values: null, reason: capture.sampling_defaults.unavailable_reason }
      : capture.sampling_defaults;
  return { declared, effective, inherited_defaults: defaults };
}

/** MET-RUN-09, MET-RUN-11: the working trees behind the pinned commits, and the configuration bytes the run ran with. */
function provenance(rawDir: string, runner: RunnerRecord, capture: Capture, errors: string[]) {
  const trees = Object.values(runner.provenance?.repos ?? {});
  const tree = (commit: string | null | undefined, fallback: () => Record<string, unknown>) => {
    const state = commit ? trees.find((t) => t.commit === commit) : undefined;
    return state ? { dirty: state.dirty, diff_sha256: state.diff_sha256, untracked: state.untracked, untracked_elsewhere: state.untracked_elsewhere, source: 'agentkit run: the working tree when the run started' } : fallback();
  };
  const commits = {
    programme: tree(capture.commits.programme, () =>
      capture.programme_tree
        ? { dirty: capture.programme_tree.dirty, diff_sha256: capture.programme_tree.diff_sha256, untracked: capture.programme_tree.untracked, untracked_elsewhere: capture.programme_tree.untracked_elsewhere, source: 'agentkit collect capture: the working tree at capture, after the run' }
        : { dirty: null, reason: 'neither the runner nor the capture recorded the state of the programme working tree' }),
    inference: tree(capture.commits.inference, () =>
      'unavailable_reason' in capture.ledger
        ? { dirty: null, reason: `ledger: ${capture.ledger.unavailable_reason}` }
        : { dirty: capture.ledger.dirty, diff_sha256: null, reason: 'the ledger reading carries the flag only: the diff and the untracked files were not recorded' }),
    task: { dirty: false, source: 'agentkit run: the workspace is a fresh clone at the base commit' },
  };
  if (!runner.config) return { commits, config: null, config_unavailable_reason: 'the run preserved no configuration bytes: it was made before raw/config/ existed' };
  const mismatches = configMismatches(join(rawDir, 'config'), runner.config);
  if (mismatches.length > 0) errors.push(`raw/config/ no longer holds the bytes the run recorded: ${mismatches.join(', ')}`);
  const { origins: _origins, ...config } = runner.config;
  return { commits, config: { ...config, changed_since_run: capture.config_changed_since_run ?? null } };
}

/** Observed prompt-evaluation and decode rates of the primary service, by prompt depth. They are this run's own, not E0's reference rates (M27). */
function ratesByDepth(capture: Capture, runner: RunnerRecord): Record<string, unknown> {
  if ('unavailable_reason' in capture.ledger) return {};
  const rows = inWindow(capture.ledger.rows, runner).filter((r) => r.service === capture.primary_service);
  const bounds: (number | null)[] = [...(capture.rates?.length ? capture.rates.map((r) => r.max_depth).sort((a, b) => a - b) : DEFAULT_DEPTHS), null];
  let lower = 0;
  const buckets = bounds.flatMap((max) => {
    const inside = rows.filter((r) => (r.prompt_total as number) > lower && (max === null || (r.prompt_total as number) <= max));
    if (max !== null) lower = max;
    if (inside.length === 0) return [];
    const prefill = sum(inside, 'prefill_s');
    const decode = sum(inside, 'decode_s');
    return [{ max_depth: max, requests: inside.length, prefill_tps: prefill > 0 ? round(sum(inside, 'evaluated') / prefill, 2) : null, decode_tps: decode > 0 ? round(sum(inside, 'generated') / decode, 2) : null }];
  });
  return { rates_by_depth: buckets };
}

/** MET-PRO-18: the lock taken to the lock released, from raw/gpu-lock.jsonl. */
function gpuReservation(rawDir: string): { value: number; source: string } | { value: null; reason: string } {
  const file = join(rawDir, 'gpu-lock.jsonl');
  if (!existsSync(file)) return { value: null, reason: 'raw/gpu-lock.jsonl is not in the raw folder: the run took no lock, or was made before the lock was timed' };
  const events = readFileSync(file, 'utf8').split('\n').filter((l) => l.trim() !== '').map((l) => JSON.parse(l) as { event: string; at: string });
  const acquired = events.find((e) => e.event === 'acquired');
  const released = events.find((e) => e.event === 'released');
  if (!acquired || !released) return { value: null, reason: `the lock log has no ${acquired ? 'released' : 'acquired'} event` };
  return { value: round((Date.parse(released.at) - Date.parse(acquired.at)) / 1000, 3), source: 'raw/gpu-lock.jsonl: acquired to released' };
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
  // MET-RUN-07, MET-RUN-08, MET-RUN-10, M28, M29: every request, matched across the relay log, the ledger and the agent's database.
  const agentLog = db && !('unavailable_reason' in capture.opencode) ? readAgentLog(join(rawDir, capture.opencode.database)) : null;
  let analysis: RequestAnalysis | null = null;
  let analysisReason = '';
  if ('unavailable_reason' in capture.ledger) analysisReason = `ledger: ${capture.ledger.unavailable_reason}`;
  else if (!runner.ended_at) analysisReason = 'the run has no end time';
  else {
    const { relay, reason } = readRelay(rawDir, capture);
    const limit = runner.agent.timed_out ?? /^wall-clock timeout/.test(runner.outcome?.failure_reason ?? '');
    analysis = analyseRequests({
      rows: inWindow(capture.ledger.rows, runner).filter((r) => r.service === capture.primary_service),
      agent: agentLog,
      agentReason: dbReason || undefined,
      relay,
      relayReason: reason,
      startedAt: runner.started_at,
      endedAt: runner.ended_at,
      timeoutSeconds: limit ? (runner.task_timeout_s ?? Number(/timeout after (\d+) s/.exec(runner.outcome?.failure_reason ?? '')?.[1] ?? Number.NaN)) : null,
      tolerance: RECONCILE_TOLERANCE,
    });
  }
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
        : measured(counted.value, 'tokens', `${counted.source}; tokens.reasoning is 0, so these tokens are inside M06's output, not added to it${analysis ? `; ${analysis.requests.generated_without_reasoning_attribution} generated tokens of requests that are not agent messages (summaries, cancelled, unexplained) have no reasoning attribution` : ''}`);
  m.M11 = unavailable('tokens', 'OpenCode DB message parts', "the DB keeps each tool call's input as parsed JSON, not the text the model generated, and llama-server logs only per-request totals (C-17, T-MET-6)");
  m.M12 = 'unavailable_reason' in capture.tool_output_tokens
    ? unavailable('tokens', 'OpenCode DB tool parts, tokenised', capture.tool_output_tokens.unavailable_reason)
    : measured(capture.tool_output_tokens.value, 'tokens', capture.tool_output_tokens.source);
  const REQUESTS = 'requests (ledger rows matched with the relay log and the OpenCode DB)';
  if (analysis) {
    const { written, applied } = analysis.summaries;
    const part = (x: typeof written) => `${x.prompt_tokens}/${x.generated_tokens}/${x.requests}/${round(x.server_seconds, 1)}`;
    m.M13 = measured(`${part(written)} written; ${part(applied)} applied`, 'tokens in/out, count, s; written and applied', `${REQUESTS}: a summary is written by its request and applied when the agent's database records the compaction`);
    m.M28 = measured(TIME_ROWS.map((row) => analysis.time.rows[row]).join('/'), `s: ${TIME_ROWS.map((row) => row.replace(/_s$/, '')).join('/')}`, `${REQUESTS}, tool and message times from the OpenCode DB, start and end from the runner: a partition of M04 (time_decomposition)`);
    const b = analysis.prefix.breaks;
    m.M29 = measured(
      `${b.other.count + b.after_summary_request.count}/${b.other.tokens_evaluated_again + b.after_summary_request.tokens_evaluated_again}; ${b.after_applied_compaction.count}/${b.after_applied_compaction.tokens_evaluated_again} at applied compactions`,
      'cache breaks count/tokens evaluated again; collapses count/tokens',
      `${REQUESTS}: each answer's reused prefix against the previous answer's prompt (prefix_stability)`,
    );
  } else {
    m.M13 = db
      ? measured(`${db.compaction.input + db.compaction.cache_read}/${db.compaction.output}/${db.compaction.count}`, 'tokens in/out, count', `${DB}: compaction messages (applied summaries only; the requests could not be analysed: ${analysisReason})`)
      : dbUnavailable('tokens in/out, count');
    m.M28 = unavailable('s', REQUESTS, analysisReason);
    m.M29 = unavailable('cache breaks count/tokens evaluated again; collapses count/tokens', REQUESTS, analysisReason);
  }
  // MET-RUN-12: a command that looks like a verification is a candidate; it establishes neither metric.
  const patterns = runner.verification_patterns ?? [];
  const commands = patterns.length > 0 && db && !('unavailable_reason' in capture.opencode) ? shellCommands(join(rawDir, capture.opencode.database)) : null;
  const candidates = commands ? commands.filter((c) => patterns.some((p) => new RegExp(p).test(c))).length : null;
  const verification = candidates !== null
    ? { patterns: patterns.length, candidates }
    : { patterns: patterns.length, candidates: null, reason: patterns.length === 0 ? 'the runner config names no verification_patterns' : dbReason };
  const notEstablished = `a verification, its result and the edit that followed are not established by this evidence (MET-RUN-12)${candidates !== null ? `; ${candidates} command(s) match a verification pattern and are counted as candidates only` : ''}`;
  m.M15 = unavailable('boolean', 'verification evidence', notEstablished);
  const failures = agentLog ? toolFailures(agentLog.tools) : null;
  m.M17 = db ? measured(`${db.tools.calls}/${db.tools.failed}`, 'tool calls total/failed', `${DB}: tool parts, failed = state.status error (by class in tool_failures)`) : dbUnavailable('tool calls total/failed');
  m.M18 = unavailable('count', 'verification evidence', notEstablished);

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
  m.M22 = operatorMinutes(rawDir);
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
    const raw = { generated: compare(sum(primary, 'generated'), db.assistant.output + db.assistant.reasoning + db.compaction.output + db.compaction.reasoning), input: compare(sum(primary, 'prompt_total'), db.assistant.input + db.assistant.cache_read + db.compaction.input + db.compaction.cache_read) };
    // MET-RUN-08: the tolerance applies to the unexplained residual alone. The whole difference stays visible as raw_difference.
    const residual = (counter: 'generated' | 'input') => {
      const r = (analysis as RequestAnalysis).accounting.reconciliation_accuracy[counter];
      return { ledger: raw[counter].ledger, opencode: raw[counter].opencode, difference: r.residual, flagged: r.flagged, raw_difference: raw[counter].difference, classified: r.classified, unexplained: r.unexplained };
    };
    const generated = analysis ? residual('generated') : raw.generated;
    const input = analysis ? residual('input') : raw.input;
    reconciliation = { tolerance: RECONCILE_TOLERANCE, generated, input, flagged: generated.flagged || input.flagged, ...(analysis ? { basis: 'unexplained_residual' } : {}) };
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
    ...(analysis
      ? {
          requests: analysis.requests,
          accounting: analysis.accounting,
          time_decomposition: {
            ...analysis.time,
            outside_m04: {
              evaluator_s: evaluation?.duration_s !== undefined ? { value: evaluation.duration_s, source: 'agentkit eval (raw/eval.json): start to end of the evaluation' } : { value: null, reason: evaluation ? 'raw/eval.json records no duration: it was written before the evaluator was timed' : 'the run was not evaluated' },
              gpu_reservation_s: gpuReservation(rawDir),
            },
          },
          prefix_stability: analysis.prefix,
        }
      : {}),
    ...(failures ? { tool_failures: failures } : {}),
    verification,
    sampling_evidence: samplingEvidence(rawDir, capture),
    provenance: provenance(rawDir, runner, capture, errors),
    ...ratesByDepth(capture, runner),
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
  schema_version: 1 | 2;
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
  /** Prints JSON {values, source}: the sampling defaults a request inherits when it declares nothing (MET-PRO-13). */
  sampling_defaults?: { command: string[] };
  /** The relay target ("host:port") of the primary service; needed only when the policy has several endpoints. */
  primary_endpoint?: string;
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
  const defaults = json('sampling_defaults', config.sampling_defaults?.command);
  // MET-RUN-11: the collector config in use must be the one the run preserved; say so when it is not.
  const preserved = join(raw, 'config', 'collect.json');
  const otherCollector = existsSync(preserved) && sha256(readFileSync(preserved)) !== sha256(readFileSync(configFile));
  const changed = runner.config ? [...new Set([...changedSinceRun(runner.config), ...(otherCollector ? ['collect.json'] : [])])].sort() : null;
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
    ...(config.primary_endpoint ? { primary_endpoint: config.primary_endpoint } : {}),
    ...(config.sampling_defaults ? { sampling_defaults: defaults ?? { unavailable_reason: 'the sampling_defaults command failed' } } : {}),
    ...(programme ? { programme_tree: repoState(resolve(config.dir, config.programme_repo)) } : {}),
    ...(changed ? { config_changed_since_run: changed } : {}),
    ...(config.rates ? { rates: config.rates } : {}),
    ...(failures.length ? { failures } : {}),
    secondary: previous?.secondary ?? [],
  };
  writeFileSync(join(raw, 'capture.json'), serialise(capture));
  writeManifest(runDir, EVIDENCE_FOLDERS, `agentkit run ${runner.run_id}`);
  return writeRunRecord(raw);
}

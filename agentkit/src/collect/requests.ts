/**
 * What happened to each model request (MET-RUN-07, MET-RUN-08, MET-RUN-10), where the time went
 * (M28) and how stable the cached prefix was (M29).
 *
 * Pure functions over three logs of the same run, none of which holds text here:
 *
 * - the relay's request log (raw/requests.jsonl): what the agent sent and how each exchange ended;
 * - the token ledger: what the model server finished, with its token counts and seconds;
 * - the agent's own database: the messages it kept, and its tool calls.
 *
 * Requests are matched across them by sequence, time and token counts. A system-prompt hash can
 * support a class and is never enough for one. Everything that is concluded rather than seen is
 * marked `inferred`, and the totals keep `observed` and `inferred` apart.
 */
import type { RequestLine } from '../run/request-log.ts';
import type { LedgerRow } from './ledger.ts';
import type { AgentMessage, AgentTool } from './opencode.ts';

export type Basis = 'observed' | 'inferred';
export type RequestClass = 'agent_message' | 'summary_applied' | 'summary_not_applied' | 'cancelled_in_flight' | 'unexplained';
export const REQUEST_CLASSES: RequestClass[] = ['agent_message', 'summary_applied', 'summary_not_applied', 'cancelled_in_flight', 'unexplained'];

/** A lifecycle stage: its value, or null with the reason it cannot be observed. */
export type Stage<T> = { value: T; basis: Basis } | { value: null; reason: string };

export interface RequestEntry {
  n: number;
  class: RequestClass;
  class_basis: Basis;
  /** What the class and the matches rest on: tokens, time, sequence, shape:tokens, shape:request, hash. */
  evidence: string[];
  started: Stage<string>;
  server_completed: Stage<string>;
  delivered: Stage<string>;
  persisted: Stage<boolean>;
  cancelled: Stage<boolean>;
  prompt_tokens: number | null;
  generated_tokens: number | null;
  /** Why the tokens are null. */
  tokens_unavailable_reason?: string;
  /** Prompt evaluation plus decode, from the ledger. */
  server_seconds: number | null;
  /** Start to end of the exchange as the relay saw it; for an inferred cancellation, the time it was in flight. */
  seconds: number | null;
  relay_seq: number | null;
  agent_seq: number | null;
}

export interface RequestInputs {
  /** The primary service's ledger rows inside the run window. */
  rows: LedgerRow[];
  agent: { messages: AgentMessage[]; tools: AgentTool[] } | null;
  agentReason?: string;
  relay: { lines: RequestLine[]; unreadable: number } | null;
  relayReason?: string;
  startedAt: string;
  endedAt: string;
  /** The task's wall-clock limit, when the run hit it. */
  timeoutSeconds: number | null;
  tolerance: number;
}

/** Tokens may differ by this many between the ledger and the agent's count of one request (a template token or two). */
const TOKEN_SLACK = 2;
/** Clocks and log writes may differ by this many milliseconds between two logs of one event. */
const TIME_SLACK_MS = 2000;
/** A time-only match needs the two ends to be this close. */
const LOOSE_MATCH_MS = 5000;
/** A summary request re-sends a cached conversation: at least this share of its prompt is reused. */
const SUMMARY_REUSED_SHARE = 0.9;
/** Two summary requests of one run carry the same instruction: their new prompt tokens agree within this share. */
const SUMMARY_SHAPE_TOLERANCE = 0.05;

const ms = (iso: string) => Date.parse(iso);
const iso = (t: number) => new Date(t).toISOString();
const round = (n: number, places = 4) => Math.round(n * 10 ** places) / 10 ** places;
const num = (row: LedgerRow, field: string) => row[field] as number;

interface RowX {
  row: LedgerRow;
  end: number;
  start: number;
  decodeStart: number;
  message: AgentMessage | null;
  messageEvidence: string[];
  line: RequestLine | null;
  lineEvidence: string[];
}

const messageInput = (m: AgentMessage) => (m.tokens ? m.tokens.input + m.tokens.cache_read + m.tokens.cache_write : 0);
const messageOutput = (m: AgentMessage) => (m.tokens ? m.tokens.output + m.tokens.reasoning : 0);
const isModelRequest = (l: RequestLine) => l.method === 'POST' && l.body !== null && l.body.messages !== null;

/** The request carries the marker the consumer configured for a compaction summary request. */
const marked = (l: RequestLine | null) => l?.body?.markers?.includes('summary') === true;

function matchMessages(rows: RowX[], messages: AgentMessage[]): AgentMessage[] {
  const withTokens = messages.filter((m) => m.tokens !== null && (m.type === 'assistant' || m.type === 'compaction'));
  const used = new Set<AgentMessage>();
  // By token counts, and a time that agrees: an answer ends while its message is open; a compaction
  // message is written when the summary is applied, which is after the summary was generated.
  for (const r of rows) {
    const found = withTokens.find((m) => {
      if (used.has(m)) return false;
      if (Math.abs(messageInput(m) - num(r.row, 'prompt_total')) > TOKEN_SLACK || messageOutput(m) !== num(r.row, 'generated')) return false;
      if (m.type === 'compaction') return m.created >= r.end - TIME_SLACK_MS;
      return r.end >= m.created - TIME_SLACK_MS && (m.completed === null || r.end <= m.completed + TIME_SLACK_MS);
    });
    if (found) {
      used.add(found);
      r.message = found;
      r.messageEvidence = ['tokens', 'time'];
    }
  }
  // By time alone: the nearest unused answer that ended within a few seconds of the row.
  for (const r of rows) {
    if (r.message) continue;
    let best: AgentMessage | null = null;
    for (const m of withTokens) {
      if (used.has(m) || m.type !== 'assistant') continue;
      const distance = Math.abs((m.completed ?? m.created) - r.end);
      if (distance < LOOSE_MATCH_MS && (best === null || distance < Math.abs((best.completed ?? best.created) - r.end))) best = m;
    }
    if (best) {
      used.add(best);
      r.message = best;
      r.messageEvidence = ['time'];
    }
  }
  return withTokens.filter((m) => !used.has(m));
}

function matchLines(rows: RowX[], lines: RequestLine[]): RequestLine[] {
  const usedRows = new Set<RowX>();
  const unmatched: RequestLine[] = [];
  const inWindow = (r: RowX, l: RequestLine) => r.end >= ms(l.started_at) - TIME_SLACK_MS && r.end <= ms(l.ended_at) + TIME_SLACK_MS;
  const take = (l: RequestLine, pick: (r: RowX) => boolean, evidence: string[]) => {
    const r = rows.find((x) => !usedRows.has(x) && inWindow(x, l) && pick(x));
    if (!r) return false;
    usedRows.add(r);
    r.line = l;
    r.lineEvidence = evidence;
    return true;
  };
  const complete = lines.filter((l) => l.ended === 'complete');
  const later: RequestLine[] = [];
  // The response's own usage counters, when it carried them, identify the row.
  for (const l of complete) {
    const usage = l.response;
    if (usage?.prompt_tokens == null || usage.completion_tokens == null || !take(l, (r) => num(r.row, 'prompt_total') === usage.prompt_tokens && num(r.row, 'generated') === usage.completion_tokens, ['sequence', 'time', 'tokens'])) later.push(l);
  }
  // Otherwise the first unused row that ended inside the exchange, in the order the requests were sent.
  for (const l of later) if (!take(l, () => true, ['sequence', 'time'])) unmatched.push(l);
  // An exchange that was cut short may still have a row, if the server logged what it had done.
  for (const l of lines.filter((x) => x.ended !== 'complete')) if (!take(l, () => true, ['time'])) unmatched.push(l);
  return unmatched;
}

export interface RequestsReport {
  sources: { relay_log: boolean; relay_unavailable_reason?: string; relay_unreadable_lines?: number; ledger_rows: number; agent_log: boolean; agent_unavailable_reason?: string };
  list: RequestEntry[];
  classes: Record<RequestClass, Record<Basis, { requests: number; prompt_tokens: number; generated_tokens: number; server_seconds: number; tokens_unknown: number }>>;
  /** Generated tokens of requests that are not agent messages: they carry no reasoning attribution (M07). */
  generated_without_reasoning_attribution: number;
  /**
   * From the relay log alone, when there is one: requests carrying the `summary` marker (requested, delivered
   * whole, cut short by a closed connection), and requests whose body repeats an earlier request's bytes (re-sent).
   */
  relay_counts?: { summary_requested: number; summary_delivered: number; summary_cut_short: number; resent: number };
  notes: string[];
}

export interface Accounting {
  reconciliation_accuracy: { generated: Residual; input: Residual; tolerance: number; flagged: boolean };
  request_coverage: { started: number; with_ledger_row: number; value: number | null; basis: Basis; note?: string };
  token_completeness: { started: number; tokens_known: number; value: number | null };
  time_completeness: { m04_s: number; attributed_s: number; value: number | null } | null;
  /** True only when every started request was observed and every one has known tokens. A small residual never makes it true. */
  complete: boolean;
  incomplete_reasons: string[];
}

interface Residual {
  ledger: number;
  /** Tokens of ledger rows that a class explains without an agent message. */
  classified: number;
  /** Tokens neither matched to an agent message nor explained by a class, plus the per-request differences of matched ones. */
  unexplained: number;
  /** unexplained / ledger. */
  residual: number;
  flagged: boolean;
}

export interface TimeDecomposition {
  m04_s: number;
  /** A partition of M04: each second is in one row only, in this order of precedence. */
  rows: Record<TimeRow, number>;
  attributed_s: number;
  attributed_share: number | null;
  notes: string[];
}

export const TIME_ROWS = [
  'decode_s', 'prompt_evaluation_s', 'summaries_applied_s', 'summaries_not_applied_s', 'unexplained_requests_s', 'cancelled_requests_s', 'cancelled_in_flight_s',
  'tool_execution_s', 'startup_s', 'cancellation_and_cleanup_s', 'request_overhead_s', 'teardown_s', 'unattributed_s',
] as const;
export type TimeRow = (typeof TIME_ROWS)[number];

export interface PrefixStability {
  requests: number;
  /** Requests whose reused prefix is shorter than the previous request's prompt, by what came before them. */
  breaks: Record<'after_applied_compaction' | 'after_summary_request' | 'other', { count: number; tokens_evaluated_again: number }>;
}

type Interval = [number, number];

/** Split [start, end] among the layers, first layer first; what no layer covers is the remainder. */
function partition(start: number, end: number, layers: Interval[][]): { seconds: number[]; rest: number } {
  const points = new Set<number>([start, end]);
  const clamp = (t: number) => Math.min(Math.max(t, start), end);
  for (const layer of layers) for (const [a, b] of layer) if (b > a) points.add(clamp(a)).add(clamp(b));
  const sorted = [...points].sort((a, b) => a - b);
  const seconds = layers.map(() => 0);
  let rest = 0;
  for (let i = 0; i + 1 < sorted.length; i++) {
    const a = sorted[i] as number;
    const b = sorted[i + 1] as number;
    const mid = (a + b) / 2;
    const layer = layers.findIndex((l) => l.some(([x, y]) => x <= mid && mid < y));
    if (layer < 0) rest += b - a;
    else seconds[layer] = (seconds[layer] as number) + (b - a);
  }
  return { seconds: seconds.map((s) => s / 1000), rest: rest / 1000 };
}

function relayCounts(lines: RequestLine[]): NonNullable<RequestsReport['relay_counts']> {
  const summaries = lines.filter(marked);
  const seen = new Set<string>();
  let resent = 0;
  for (const l of lines) {
    const hash = l.body?.sha256;
    if (!hash) continue;
    if (seen.has(hash)) resent += 1;
    seen.add(hash);
  }
  return {
    summary_requested: summaries.length,
    summary_delivered: summaries.filter((l) => l.ended === 'complete').length,
    summary_cut_short: summaries.filter((l) => l.ended !== 'complete' && l.ended !== 'unparsed').length,
    resent,
  };
}

export interface RequestAnalysis {
  requests: RequestsReport;
  accounting: Accounting;
  time: TimeDecomposition;
  prefix: PrefixStability;
  /** Summaries written (every summary request) and applied, for M13. */
  summaries: Record<'written' | 'applied', { requests: number; prompt_tokens: number; generated_tokens: number; server_seconds: number }>;
}

export function analyseRequests(input: RequestInputs): RequestAnalysis {
  const start = ms(input.startedAt);
  const end = ms(input.endedAt);
  const notes: string[] = [];
  const rows: RowX[] = [...input.rows]
    .sort((a, b) => ms(a.time as string) - ms(b.time as string))
    .map((row) => {
      const rowEnd = ms(row.time as string);
      const decodeStart = rowEnd - num(row, 'decode_s') * 1000;
      return { row, end: rowEnd, decodeStart, start: decodeStart - num(row, 'prefill_s') * 1000, message: null, messageEvidence: [], line: null, lineEvidence: [] };
    });
  const messages = input.agent?.messages ?? [];
  const orphanMessages = input.agent ? matchMessages(rows, messages) : [];
  const lines = input.relay ? input.relay.lines.filter(isModelRequest) : [];
  const orphanLines = input.relay ? matchLines(rows, lines) : [];
  const unparsed = input.relay ? input.relay.lines.filter((l) => l.ended === 'unparsed').length : 0;

  // What an applied summary looked like in this run, to compare a request with no agent message against.
  const applied = rows.filter((r) => r.message?.type === 'compaction');
  const answers = rows.filter((r) => r.message?.type === 'assistant');
  const appliedHashes = new Set(applied.flatMap((r) => (r.line?.body?.system_sha256 ? [r.line.body.system_sha256] : [])));
  const answerHashes = new Set(answers.flatMap((r) => (r.line?.body?.system_sha256 ? [r.line.body.system_sha256] : [])));
  const lastApplied = Math.max(-Infinity, ...applied.map((r) => r.end));
  // A side request: the conversation went on from the prefix this request shared with the cache, so
  // neither its new prompt tokens nor its output were ever sent again. Every applied summary has this shape.
  const sideRequest = (r: RowX): boolean => {
    const next = rows[rows.indexOf(r) + 1];
    return next !== undefined && Math.abs(num(next.row, 'reused') - num(r.row, 'reused')) <= TOKEN_SLACK && num(r.row, 'reused') < num(r.row, 'prompt_total');
  };
  const summaryEvidence = (r: RowX): string[] => {
    const evidence: string[] = [];
    // The request itself says what it is: seen, not concluded, and it needs no applied summary to compare with.
    if (marked(r.line)) evidence.push('shape:request');
    if (applied.length === 0) return evidence;
    const evaluated = num(r.row, 'evaluated');
    const cached = num(r.row, 'prompt_total') > 0 && num(r.row, 'reused') / num(r.row, 'prompt_total') >= SUMMARY_REUSED_SHARE;
    if (cached && applied.some((a) => Math.abs(num(a.row, 'evaluated') - evaluated) <= Math.max(TOKEN_SLACK, SUMMARY_SHAPE_TOLERANCE * num(a.row, 'evaluated')))) evidence.push('shape:tokens');
    if (cached && sideRequest(r) && applied.some(sideRequest)) evidence.push('shape:side-request');
    const hash = r.line?.body?.system_sha256;
    if (hash && appliedHashes.has(hash) && !answerHashes.has(hash)) evidence.push('hash');
    if (r.end > lastApplied) evidence.push('sequence');
    return evidence;
  };

  const noRelay = input.relayReason ?? 'no relay log';
  const noAgent = input.agentReason ?? "the agent's database is not available";
  const entries: (Omit<RequestEntry, 'n'> & { order: number })[] = [];
  const rowClass = new Map<RowX, RequestClass>();
  const persistedStage = (r: RowX | null): Stage<boolean> =>
    !input.agent ? { value: null, reason: noAgent } : r?.message ? { value: true, basis: r.messageEvidence.includes('tokens') ? 'observed' : 'inferred' } : { value: false, basis: 'observed' };

  for (const r of rows) {
    const l = r.line;
    const cutShort = l !== null && l.ended !== 'complete' && l.ended !== 'unparsed';
    let cls: RequestClass;
    let basis: Basis;
    let evidence = [...new Set([...r.lineEvidence, ...r.messageEvidence])];
    if (cutShort) {
      cls = 'cancelled_in_flight';
      basis = 'observed';
    } else if (r.message) {
      cls = r.message.type === 'compaction' ? 'summary_applied' : 'agent_message';
      basis = r.messageEvidence.includes('tokens') ? 'observed' : 'inferred';
    } else {
      const shape = input.agent ? summaryEvidence(r) : [];
      evidence = [...new Set([...evidence, ...shape])];
      // Its shape must say so, against a summary this run did apply: its token counts, its place beside
      // the conversation, or the request itself. The hash and the position only support it.
      if (shape.some((e) => e.startsWith('shape:'))) {
        cls = 'summary_not_applied';
        basis = shape.includes('shape:request') ? 'observed' : 'inferred';
      } else {
        cls = 'unexplained';
        basis = 'observed';
      }
    }
    rowClass.set(r, cls);
    entries.push({
      order: l ? ms(l.started_at) : r.start,
      class: cls,
      class_basis: basis,
      evidence,
      started: l ? { value: l.started_at, basis: 'observed' } : { value: iso(r.start), basis: 'inferred' },
      server_completed: { value: iso(r.end), basis: 'observed' },
      delivered: !input.relay ? { value: null, reason: noRelay } : !l ? { value: null, reason: 'no relay line matches this ledger row' } : l.ended === 'complete' ? { value: l.ended_at, basis: 'observed' } : { value: null, reason: `the exchange ended before the response was complete (${l.ended})` },
      persisted: persistedStage(r),
      cancelled: !input.relay ? { value: null, reason: noRelay } : !l ? { value: null, reason: 'no relay line matches this ledger row' } : l.ended === 'unparsed' ? { value: null, reason: 'the relay could not follow this exchange' } : { value: l.ended !== 'complete', basis: 'observed' },
      prompt_tokens: num(r.row, 'prompt_total'),
      generated_tokens: num(r.row, 'generated'),
      server_seconds: round(num(r.row, 'prefill_s') + num(r.row, 'decode_s'), 3),
      seconds: l ? round((ms(l.ended_at) - ms(l.started_at)) / 1000, 3) : null,
      relay_seq: l?.seq ?? null,
      agent_seq: r.message?.seq ?? null,
    });
  }

  // Relay lines with no ledger row: the agent sent them and the server left no record of finishing them.
  const openMessages = messages.filter((m) => m.type === 'assistant' && (m.tokens === null || m.completed === null));
  for (const l of orphanLines) {
    const cutShort = l.ended !== 'complete' && l.ended !== 'unparsed';
    const kept = openMessages.find((m) => m.created >= ms(l.started_at) - LOOSE_MATCH_MS && m.created <= ms(l.ended_at));
    entries.push({
      order: ms(l.started_at),
      class: cutShort ? 'cancelled_in_flight' : 'unexplained',
      class_basis: 'observed',
      evidence: ['sequence'],
      started: { value: l.started_at, basis: 'observed' },
      server_completed: { value: null, reason: 'no ledger row' },
      delivered: l.ended === 'complete' ? { value: l.ended_at, basis: 'observed' } : { value: null, reason: `the exchange ended before the response was complete (${l.ended})` },
      persisted: !input.agent ? { value: null, reason: noAgent } : kept ? { value: true, basis: 'inferred' } : { value: false, basis: 'observed' },
      cancelled: l.ended === 'unparsed' ? { value: null, reason: 'the relay could not follow this exchange' } : { value: cutShort, basis: 'observed' },
      prompt_tokens: null,
      generated_tokens: null,
      tokens_unavailable_reason: 'the ledger has no row for this request: what the server had evaluated and generated when it stopped was not recorded',
      server_seconds: null,
      seconds: round((ms(l.ended_at) - ms(l.started_at)) / 1000, 3),
      relay_seq: l.seq,
      agent_seq: kept?.seq ?? null,
    });
  }

  // Without a relay log, a request in flight when the run was cut off shows only as a message the agent opened and never closed.
  if (!input.relay && input.timeoutSeconds !== null) {
    const cutAt = Math.min(start + input.timeoutSeconds * 1000, end);
    const lastEnd = Math.max(start, ...rows.map((r) => r.end));
    for (const m of openMessages.filter((x) => x.created <= cutAt)) {
      // The single server was busy with earlier work until its last row ended.
      const from = Math.max(m.created, lastEnd);
      entries.push({
        order: m.created,
        class: 'cancelled_in_flight',
        class_basis: 'inferred',
        evidence: ['time', 'sequence'],
        started: { value: iso(m.created), basis: 'inferred' },
        server_completed: { value: null, reason: 'no ledger row' },
        delivered: { value: null, reason: noRelay },
        persisted: { value: true, basis: 'observed' },
        cancelled: { value: true, basis: 'inferred' },
        prompt_tokens: null,
        generated_tokens: null,
        tokens_unavailable_reason: 'the ledger has no row for this request: what the server had evaluated and generated when it stopped was not recorded',
        server_seconds: null,
        seconds: round(Math.max(0, cutAt - from) / 1000, 3),
        relay_seq: null,
        agent_seq: m.seq,
      });
    }
    if (openMessages.length > 0) notes.push('cancelled in flight is inferred: the run hit its time limit while a message the agent had opened was never completed, and there is no relay log');
  }

  // Messages the agent holds token counts for, with no ledger row: unexplained on the agent's side.
  for (const m of orphanMessages) {
    entries.push({
      order: m.created,
      class: 'unexplained',
      class_basis: 'observed',
      evidence: [],
      started: { value: null, reason: 'no ledger row and no relay line match this message' },
      server_completed: { value: null, reason: 'no ledger row' },
      delivered: { value: null, reason: input.relay ? 'no relay line matches this message' : noRelay },
      persisted: { value: true, basis: 'observed' },
      cancelled: { value: null, reason: input.relay ? 'no relay line matches this message' : noRelay },
      prompt_tokens: null,
      generated_tokens: null,
      tokens_unavailable_reason: `the agent counted ${messageInput(m)} input and ${messageOutput(m)} output tokens; the ledger has no row for them`,
      server_seconds: null,
      seconds: null,
      relay_seq: null,
      agent_seq: m.seq,
    });
  }

  entries.sort((a, b) => a.order - b.order);
  const list: RequestEntry[] = entries.map(({ order: _order, ...e }, i) => ({ n: i + 1, ...e }));

  const zero = () => ({ requests: 0, prompt_tokens: 0, generated_tokens: 0, server_seconds: 0, tokens_unknown: 0 });
  const classes = Object.fromEntries(REQUEST_CLASSES.map((c) => [c, { observed: zero(), inferred: zero() }])) as RequestsReport['classes'];
  for (const e of list) {
    const cell = classes[e.class][e.class_basis];
    cell.requests += 1;
    cell.prompt_tokens += e.prompt_tokens ?? 0;
    cell.generated_tokens += e.generated_tokens ?? 0;
    cell.server_seconds = round(cell.server_seconds + (e.server_seconds ?? 0), 3);
    if (e.generated_tokens === null) cell.tokens_unknown += 1;
  }
  if (!input.relay) notes.push(`no relay log (${noRelay}): started requests are known only from the ledger and the agent's database, delivery and cancellation were not observed, and a request that left no trace in either is not counted`);
  if (unparsed > 0) notes.push(`the relay could not follow ${unparsed} exchange(s)`);
  if (input.relay && input.relay.unreadable > 0) notes.push(`${input.relay.unreadable} line(s) of the relay log could not be read`);

  // MET-RUN-08: the tolerance applies to what no class explains, counted per request so differences cannot cancel.
  const residual = (rowField: string, ofMessage: (m: AgentMessage) => number): Residual => {
    const ledger = rows.reduce((t, r) => t + num(r.row, rowField), 0);
    let classified = 0;
    let unexplained = 0;
    for (const r of rows) {
      if (r.message) unexplained += Math.abs(num(r.row, rowField) - ofMessage(r.message));
      else if (rowClass.get(r) !== 'unexplained') classified += num(r.row, rowField);
      else unexplained += num(r.row, rowField);
    }
    for (const m of orphanMessages) unexplained += ofMessage(m);
    const share = ledger === 0 ? (unexplained === 0 ? 0 : 1) : round(unexplained / ledger);
    return { ledger, classified, unexplained, residual: share, flagged: share > input.tolerance };
  };
  const generated = residual('generated', messageOutput);
  const promptTokens = residual('prompt_total', messageInput);

  // ---- M28
  const pick = (cls: RequestClass[]) => rows.filter((r) => cls.includes(rowClass.get(r) as RequestClass));
  const whole = (xs: RowX[]): Interval[] => xs.map((r) => [r.start, r.end]);
  const answerRows = pick(['agent_message']);
  const tools = input.agent?.tools ?? [];
  const toolIntervals: Interval[] = tools.flatMap((t) => (t.ran !== null && t.completed !== null ? [[t.ran, t.completed] as Interval] : []));
  const messageIntervals: Interval[] = messages.filter((m) => m.type === 'assistant').map((m) => [m.created, m.completed ?? m.created]);
  const firstUser = Math.min(...messages.filter((m) => m.type === 'user').map((m) => m.created));
  const cutAt = input.timeoutSeconds !== null ? Math.min(start + input.timeoutSeconds * 1000, end) : end;
  const relayCancelled: Interval[] = list.flatMap((e) => (e.class === 'cancelled_in_flight' && e.class_basis === 'observed' && e.started.value !== null && e.seconds !== null ? [[ms(e.started.value), ms(e.started.value) + e.seconds * 1000] as Interval] : []));
  const lastActivity = Math.max(start, ...rows.map((r) => r.end), ...toolIntervals.map(([, b]) => b), ...messageIntervals.map(([, b]) => b), ...relayCancelled.map(([, b]) => b));
  const layers: Interval[][] = [
    answerRows.map((r) => [r.decodeStart, r.end]),
    answerRows.map((r) => [r.start, r.decodeStart]),
    whole(pick(['summary_applied'])),
    whole(pick(['summary_not_applied'])),
    whole(pick(['unexplained'])),
    whole(pick(['cancelled_in_flight'])),
    relayCancelled,
    toolIntervals,
    Number.isFinite(firstUser) ? [[start, firstUser]] : [],
    [[cutAt, end]],
    messageIntervals,
    input.timeoutSeconds === null ? [[lastActivity, end]] : [],
  ];
  const split = partition(start, end, layers);
  const timeRows = Object.fromEntries(TIME_ROWS.map((name, i) => [name, round(i < split.seconds.length ? (split.seconds[i] as number) : split.rest, 1)])) as Record<TimeRow, number>;
  const m04 = round((end - start) / 1000, 3);
  const attributed = round(m04 - split.rest, 1);
  const timeNotes: string[] = [];
  if (!input.agent) timeNotes.push(`tool execution, start-up, request overhead and teardown are not separated: ${noAgent}`);
  if (!input.relay) timeNotes.push('a request in flight when the run was cut off has no ledger row and no relay line, so its time is in unattributed_s');
  const time: TimeDecomposition = { m04_s: m04, rows: timeRows, attributed_s: attributed, attributed_share: m04 > 0 ? round(attributed / m04) : null, notes: timeNotes };

  // ---- M29
  const breaks: PrefixStability['breaks'] = { after_applied_compaction: { count: 0, tokens_evaluated_again: 0 }, after_summary_request: { count: 0, tokens_evaluated_again: 0 }, other: { count: 0, tokens_evaluated_again: 0 } };
  const compactionTimes = messages.filter((m) => m.type === 'compaction').map((m) => m.created);
  // Each answer is compared with the answer before it: a summary request sits beside the conversation,
  // so it is never the "previous request" here, but it can be why the prefix was lost.
  let previous: RowX | null = null;
  let summaryBetween = false;
  for (const current of rows) {
    const cls = rowClass.get(current);
    if (cls !== 'agent_message') {
      if (cls === 'summary_applied' || cls === 'summary_not_applied') summaryBetween = true;
      continue;
    }
    if (previous) {
      const lost = num(previous.row, 'prompt_total') - num(current.row, 'reused');
      if (lost > 0) {
        const before = previous;
        // A compaction applied between the two replaces the conversation: the prefix cannot survive it.
        const collapsed = compactionTimes.some((t) => t >= before.start && t <= current.end) && num(current.row, 'prompt_total') < num(before.row, 'prompt_total');
        const cause = collapsed ? 'after_applied_compaction' : summaryBetween ? 'after_summary_request' : 'other';
        breaks[cause].count += 1;
        // No more can be evaluated again than was evaluated; after a collapse the prompt is a new one.
        breaks[cause].tokens_evaluated_again += Math.min(lost, num(current.row, 'evaluated'));
      }
    }
    previous = current;
    summaryBetween = false;
  }

  const total = (cls: RequestClass[]) => {
    const out = { requests: 0, prompt_tokens: 0, generated_tokens: 0, server_seconds: 0 };
    for (const c of cls) for (const b of ['observed', 'inferred'] as const) {
      out.requests += classes[c][b].requests;
      out.prompt_tokens += classes[c][b].prompt_tokens;
      out.generated_tokens += classes[c][b].generated_tokens;
      out.server_seconds = round(out.server_seconds + classes[c][b].server_seconds, 3);
    }
    return out;
  };

  const started = list.length;
  const withRow = list.filter((e) => e.server_completed.value !== null).length;
  const known = list.filter((e) => e.generated_tokens !== null).length;
  const coverageObserved = input.relay !== null && unparsed === 0 && input.relay.unreadable === 0;
  const reasons: string[] = [];
  if (!coverageObserved) reasons.push(input.relay ? 'the relay log has exchanges it could not follow or lines it could not read' : `started requests were not observed: ${noRelay}`);
  if (known < started) reasons.push(`${started - known} request(s) have unknown token consumption`);
  const unexplainedCount = classes.unexplained.observed.requests + classes.unexplained.inferred.requests;
  if (unexplainedCount > 0) reasons.push(`${unexplainedCount} request(s) are unexplained`);
  const accounting: Accounting = {
    reconciliation_accuracy: { generated, input: promptTokens, tolerance: input.tolerance, flagged: generated.flagged || promptTokens.flagged },
    request_coverage: { started, with_ledger_row: withRow, value: started ? round(withRow / started) : null, basis: coverageObserved ? 'observed' : 'inferred', ...(coverageObserved ? {} : { note: 'the count of started requests is a lower bound' }) },
    token_completeness: { started, tokens_known: known, value: started ? round(known / started) : null },
    time_completeness: { m04_s: m04, attributed_s: attributed, value: time.attributed_share },
    complete: reasons.length === 0,
    incomplete_reasons: reasons,
  };

  const nonAnswer = total(['summary_applied', 'summary_not_applied', 'cancelled_in_flight', 'unexplained']).generated_tokens;
  return {
    requests: {
      sources: {
        relay_log: input.relay !== null,
        ...(input.relay ? (input.relay.unreadable ? { relay_unreadable_lines: input.relay.unreadable } : {}) : { relay_unavailable_reason: noRelay }),
        ledger_rows: rows.length,
        agent_log: input.agent !== null,
        ...(input.agent ? {} : { agent_unavailable_reason: noAgent }),
      },
      list,
      classes,
      generated_without_reasoning_attribution: nonAnswer,
      ...(input.relay ? { relay_counts: relayCounts(lines) } : {}),
      notes,
    },
    accounting,
    time,
    prefix: { requests: rows.length, breaks },
    summaries: { written: total(['summary_applied', 'summary_not_applied']), applied: total(['summary_applied']) },
  };
}

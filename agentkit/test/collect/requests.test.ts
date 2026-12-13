import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyseRequests, TIME_ROWS, type RequestInputs } from '../../src/collect/requests.ts';
import type { AgentMessage } from '../../src/collect/opencode.ts';
import type { LedgerRow } from '../../src/collect/ledger.ts';
import type { RequestLine } from '../../src/run/request-log.ts';

/**
 * A synthetic run, in seconds after 10:00:00. The conversation: three answers; a summary written after
 * the first and applied before the third; a second summary written after the third and never applied.
 */
const T0 = Date.UTC(2026, 11, 13, 10, 0, 0);
const at = (seconds: number) => new Date(T0 + seconds * 1000).toISOString();

const row = (end: number, prompt_total: number, reused: number, generated: number, prefill_s: number, decode_s: number): LedgerRow =>
  ({ ledger_format: 1, time: at(end), service: 'main', prompt_total, evaluated: prompt_total - reused, reused, prefill_s, generated, decode_tps: generated / decode_s, decode_s }) as LedgerRow;

const answer = (seq: number, created: number, completed: number | null, input: number, cache_read: number, output: number): AgentMessage =>
  ({ seq, type: 'assistant', created: T0 + created * 1000, completed: completed === null ? null : T0 + completed * 1000, tokens: completed === null ? null : { input, cache_read, cache_write: 0, output, reasoning: 0 } });

const line = (seq: number, start: number, end: number, extra: { ended?: RequestLine['ended']; markers?: string[]; system?: string; usage?: [number, number] } = {}): RequestLine => ({
  seq, connection: seq, target: '127.0.0.1:8080', method: 'POST', path: '/v1/chat/completions',
  started_at: at(start), request_sent_at: at(start), first_byte_at: extra.ended === 'client_closed' ? null : at(start + 1), ended_at: at(end), ended: extra.ended ?? 'complete', status: 200,
  request_bytes: 1000, response_bytes: 1000,
  body: { sha256: String(seq).padStart(64, '0'), model: 'm', stream: true, messages: 3, tools: 8, system_sha256: (extra.system ?? 'a').repeat(64), last_role: 'tool', markers: extra.markers ?? [], declared: { temperature: 0.6 } },
  response: extra.usage ? { id: `c${seq}`, prompt_tokens: extra.usage[0], completion_tokens: extra.usage[1] } : null,
});

// Rows: answer 1 (10,000 in), summary A (10,500 in: 10,000 reused + a 500-token instruction), answer 2 (14,000 in,
// reuses 10,000), answer 3 after the collapse (6,000 in), summary B (6,500 in: 6,000 reused + 500), answer 4 (9,000 in, reuses 6,000).
const ROWS = [
  row(20, 10_000, 0, 100, 2, 8),
  row(60, 10_500, 10_000, 400, 1, 30),
  row(80, 14_000, 10_000, 50, 1, 4),
  row(110, 6000, 2000, 60, 1, 5),
  row(150, 6500, 6000, 300, 1, 25),
  row(170, 9000, 6000, 40, 1, 3),
];
const MESSAGES: AgentMessage[] = [
  { seq: 0, type: 'user', created: T0 + 2000, completed: null, tokens: null },
  answer(1, 9, 21, 10_000, 0, 100),
  answer(2, 62, 81, 4000, 10_000, 50),
  // The compaction message is written when the summary is applied, with the summary request's tokens.
  { seq: 3, type: 'compaction', created: T0 + 100_000, completed: null, tokens: { input: 500, cache_read: 10_000, cache_write: 0, output: 400, reasoning: 0 } },
  answer(4, 101, 111, 4000, 2000, 60),
  answer(5, 152, 171, 3000, 6000, 40),
];
const base = (over: Partial<RequestInputs> = {}): RequestInputs => ({
  rows: ROWS, agent: { messages: MESSAGES, tools: [] }, relay: null, relayReason: 'no relay log in this fixture',
  startedAt: at(0), endedAt: at(180), timeoutSeconds: null, tolerance: 0.02, ...over,
});
const classes = (input: RequestInputs) => analyseRequests(input).requests.list.map((e) => `${e.class}/${e.class_basis}`);

test('without a relay log: answers and the applied summary are matched by tokens; the summary never applied is inferred from its shape', () => {
  const a = analyseRequests(base());
  assert.deepEqual(a.requests.list.map((e) => `${e.class}/${e.class_basis}`), [
    'agent_message/observed', 'summary_applied/observed', 'agent_message/observed', 'agent_message/observed', 'summary_not_applied/inferred', 'agent_message/observed',
  ]);
  const notApplied = a.requests.list[4];
  assert.deepEqual(notApplied?.evidence, ['shape:tokens', 'shape:side-request', 'sequence']);
  assert.deepEqual(notApplied?.persisted, { value: false, basis: 'observed' });
  assert.deepEqual(notApplied?.delivered, { value: null, reason: 'no relay log in this fixture' });
  assert.equal(notApplied?.started.basis, 'inferred');
  // The totals keep observed and inferred apart.
  assert.equal(a.requests.classes.summary_not_applied.inferred.requests, 1);
  assert.equal(a.requests.classes.summary_not_applied.observed.requests, 0);
  assert.equal(a.requests.classes.summary_not_applied.inferred.generated_tokens, 300);
  assert.equal(a.requests.generated_without_reasoning_attribution, 700); // both summaries
  assert.deepEqual(a.summaries, { written: { requests: 2, prompt_tokens: 17_000, generated_tokens: 700, server_seconds: 57 }, applied: { requests: 1, prompt_tokens: 10_500, generated_tokens: 400, server_seconds: 31 } });
});

test('MET-RUN-08: the tolerance applies to the unexplained residual alone, and a class is never absorbed into it', () => {
  const a = analyseRequests(base()).accounting.reconciliation_accuracy;
  // The summary never applied is 300 of 950 generated tokens: classified, so not a residual.
  assert.deepEqual(a.generated, { ledger: 950, classified: 300, unexplained: 0, residual: 0, flagged: false });
  assert.equal(a.flagged, false);
  // The same request with no summary shape (it evaluated a different amount and the next answer reuses more) is unexplained, and flagged.
  const rows = ROWS.map((r, i) => (i === 4 ? row(150, 6500, 3000, 300, 1, 25) : r));
  const b = analyseRequests(base({ rows }));
  assert.equal(b.requests.list[4]?.class, 'unexplained');
  assert.equal(b.accounting.reconciliation_accuracy.generated.unexplained, 300);
  assert.equal(b.accounting.reconciliation_accuracy.flagged, true);
  assert.ok(b.accounting.incomplete_reasons.some((r) => /unexplained/.test(r)));
});

test('MET-RUN-10: a zero residual is not complete accounting; without a relay log the starts were not observed', () => {
  const a = analyseRequests(base()).accounting;
  assert.equal(a.reconciliation_accuracy.generated.residual, 0);
  assert.equal(a.request_coverage.value, 1);
  assert.equal(a.request_coverage.basis, 'inferred');
  assert.equal(a.token_completeness.value, 1);
  assert.equal(a.complete, false);
  assert.match(a.incomplete_reasons.join(' '), /not observed/);
});

const RELAY = [
  line(1, 9, 20.5, { usage: [10_000, 100] }),
  line(2, 28, 60.5, { markers: ['summary'], usage: [10_500, 400] }),
  line(3, 62, 80.5, { usage: [14_000, 50] }),
  line(4, 101, 110.5, { usage: [6000, 60] }),
  line(5, 122, 150.5, { markers: ['summary'], usage: [6500, 300] }),
  line(6, 152, 170.5, { usage: [9000, 40] }),
];

test('with a relay log: every stage is observed, the summary never applied is seen in the request itself, and the accounting is complete', () => {
  const a = analyseRequests(base({ relay: { lines: RELAY, unreadable: 0 } }));
  assert.deepEqual(a.requests.list.map((e) => `${e.class}/${e.class_basis}`), [
    'agent_message/observed', 'summary_applied/observed', 'agent_message/observed', 'agent_message/observed', 'summary_not_applied/observed', 'agent_message/observed',
  ]);
  const notApplied = a.requests.list[4];
  assert.ok(notApplied?.evidence.includes('shape:request'));
  assert.deepEqual(notApplied?.started, { value: at(122), basis: 'observed' });
  assert.deepEqual(notApplied?.delivered, { value: at(150.5), basis: 'observed' });
  assert.deepEqual(notApplied?.cancelled, { value: false, basis: 'observed' });
  assert.deepEqual(a.accounting.request_coverage, { started: 6, with_ledger_row: 6, value: 1, basis: 'observed' });
  assert.equal(a.accounting.complete, true);
  assert.deepEqual(a.requests.relay_counts, { summary_requested: 2, summary_delivered: 2, summary_cut_short: 0, resent: 0 });
});

test('a request cancelled in flight is recorded with its duration and null tokens, and it keeps the accounting incomplete', () => {
  const cancelled = line(7, 172, 179, { ended: 'client_closed' });
  const messages = [...MESSAGES, answer(6, 172, null, 0, 0, 0)];
  const a = analyseRequests(base({ agent: { messages, tools: [] }, relay: { lines: [...RELAY, cancelled], unreadable: 0 } }));
  const entry = a.requests.list[6];
  assert.equal(entry?.class, 'cancelled_in_flight');
  assert.equal(entry?.class_basis, 'observed');
  assert.equal(entry?.seconds, 7);
  assert.equal(entry?.generated_tokens, null);
  assert.match(entry?.tokens_unavailable_reason ?? '', /no row/);
  assert.deepEqual(entry?.server_completed, { value: null, reason: 'no ledger row' });
  assert.deepEqual(entry?.cancelled, { value: true, basis: 'observed' });
  // The residual between the ledger and the agent is still zero. That does not make the accounting complete.
  assert.equal(a.accounting.reconciliation_accuracy.generated.residual, 0);
  assert.deepEqual(a.accounting.request_coverage, { started: 7, with_ledger_row: 6, value: 0.8571, basis: 'observed' });
  assert.deepEqual(a.accounting.token_completeness, { started: 7, tokens_known: 6, value: 0.8571 });
  assert.equal(a.accounting.complete, false);
  assert.equal(a.requests.classes.cancelled_in_flight.observed.tokens_unknown, 1);
  assert.equal(a.time.rows.cancelled_in_flight_s, 7);
});

test('without a relay log, a run cut off at its limit with a message left open is one inferred cancellation', () => {
  const messages = [...MESSAGES, answer(6, 172, null, 0, 0, 0)];
  const a = analyseRequests(base({ agent: { messages, tools: [] }, endedAt: at(185), timeoutSeconds: 180 }));
  const entry = a.requests.list[6];
  assert.equal(`${entry?.class}/${entry?.class_basis}`, 'cancelled_in_flight/inferred');
  assert.equal(entry?.seconds, 8); // from the message's creation to the limit
  assert.equal(entry?.generated_tokens, null);
  assert.equal(a.accounting.complete, false);
  assert.equal(a.time.rows.cancellation_and_cleanup_s, 5);
});

test('a ledger row with no relay line stays in the list, with its start inferred and its delivery unknown', () => {
  const a = analyseRequests(base({ relay: { lines: RELAY.filter((l) => l.seq !== 3), unreadable: 0 } }));
  const entry = a.requests.list.find((e) => e.agent_seq === 2);
  assert.equal(entry?.class, 'agent_message');
  assert.equal(entry?.relay_seq, null);
  assert.equal(entry?.started.basis, 'inferred');
  assert.deepEqual(entry?.delivered, { value: null, reason: 'no relay line matches this ledger row' });
});

test('a summary with an unfamiliar system-prompt hash is still classified from its shape; a hash that matches is not enough', () => {
  // No marker anywhere; the second summary carries a system prompt seen nowhere else.
  const plain = RELAY.map((l) => line(l.seq, (Date.parse(l.started_at) - T0) / 1000, (Date.parse(l.ended_at) - T0) / 1000, { system: l.seq === 2 ? 'b' : l.seq === 5 ? 'c' : 'a', usage: [l.response?.prompt_tokens as number, l.response?.completion_tokens as number] }));
  const unfamiliar = analyseRequests(base({ relay: { lines: plain, unreadable: 0 } })).requests.list[4];
  assert.equal(`${unfamiliar?.class}/${unfamiliar?.class_basis}`, 'summary_not_applied/inferred');
  assert.ok(!unfamiliar?.evidence.includes('hash'));
  // Now its hash equals the applied summary's, but its tokens have no summary shape: the hash alone decides nothing.
  const sameHash = plain.map((l) => (l.seq === 5 ? line(5, 122, 150.5, { system: 'b', usage: [6500, 300] }) : l));
  const rows = ROWS.map((r, i) => (i === 4 ? row(150, 6500, 3000, 300, 1, 25) : r));
  const hashOnly = analyseRequests(base({ rows, relay: { lines: sameHash, unreadable: 0 } })).requests.list[4];
  assert.equal(hashOnly?.class, 'unexplained');
  assert.deepEqual(hashOnly?.evidence.filter((e) => e === 'hash' || e.startsWith('shape:')), ['hash']);
});

test('M28 is a partition of M04: every second is in one row, and an overlap is counted once', () => {
  // A tool call overlapping the second answer's decode, and one in idle time.
  const tools = [{ name: 'shell', ran: T0 + 78_000, completed: T0 + 82_000, status: 'completed', error_type: null }, { name: 'shell', ran: T0 + 85_000, completed: T0 + 90_000, status: 'completed', error_type: null }];
  const a = analyseRequests(base({ agent: { messages: MESSAGES, tools } })).time;
  const total = TIME_ROWS.reduce((t, r) => t + a.rows[r], 0);
  assert.ok(Math.abs(total - a.m04_s) < 0.2, `${total} against ${a.m04_s}`);
  assert.equal(a.rows.decode_s, 20); // 8 + 4 + 5 + 3
  assert.equal(a.rows.prompt_evaluation_s, 5);
  assert.equal(a.rows.summaries_applied_s, 31);
  assert.equal(a.rows.summaries_not_applied_s, 26);
  // Of the first call's four seconds, two are inside the answer's decode and are counted there.
  assert.equal(a.rows.tool_execution_s, 7);
  assert.equal(a.rows.startup_s, 2);
  assert.equal(a.rows.teardown_s, 9); // the last answer's message closed at 171; the run ended at 180
  assert.equal(a.attributed_share, Math.round(((a.m04_s - a.rows.unattributed_s) / a.m04_s) * 1e4) / 1e4);
});

test('M29: a lost prefix is charged to what caused it, and the collapse at an applied compaction is apart', () => {
  const a = analyseRequests(base()).prefix;
  // Answer 3 follows the applied compaction: its prompt is a new one, and it evaluated 4,000 tokens.
  assert.deepEqual(a.breaks.after_applied_compaction, { count: 1, tokens_evaluated_again: 4000 });
  // Answer 2 reuses all 10,000 of answer 1's prompt and answer 4 all 6,000 of answer 3's: the summaries beside them cost no prefix.
  assert.deepEqual(a.breaks.after_summary_request, { count: 0, tokens_evaluated_again: 0 });
  assert.deepEqual(a.breaks.other, { count: 0, tokens_evaluated_again: 0 });
  // The summary request displaced part of the cache: answer 2 reuses only 7,000 of the 10,000.
  const rows = ROWS.map((r, i) => (i === 2 ? row(80, 14_000, 7000, 50, 1, 4) : r));
  const messages = MESSAGES.map((m) => (m.seq === 2 ? answer(2, 62, 81, 7000, 7000, 50) : m));
  const b = analyseRequests(base({ rows, agent: { messages, tools: [] } })).prefix;
  assert.deepEqual(b.breaks.after_summary_request, { count: 1, tokens_evaluated_again: 3000 });
});

/**
 * Builds a synthetic OpenCode 2.x database for the collector tests: the tables and JSON shapes the
 * reader uses, with made-up numbers and no session text.
 *
 *   node --experimental-strip-types test/collect/opencode-db.ts <file>   writes the standard fixture
 */
import { rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export interface SyntheticMessage {
  type: 'user' | 'assistant' | 'compaction';
  tokens?: { input: number; cache_read: number; output: number; reasoning: number };
  cost?: number;
  /** Seconds after 10:00:00 at which the message was created and completed. Default: its index, in milliseconds, never completed. */
  at?: number;
  completed?: number;
}

export interface SyntheticTool {
  status: 'completed' | 'error';
  output: string;
  /** The error's type tag, for a failed call. */
  error_type?: string;
  /** For a shell call: its command. */
  command?: string;
}

export interface SyntheticSpec {
  messages: SyntheticMessage[];
  tools: SyntheticTool[];
  /** The text of each reasoning part, as llama.cpp's OpenAI-compatible API returns it (C-17). */
  reasoning?: string[];
}

/** The fixture the recorded raw folder uses: two answers and one compaction, three tool calls (one failed). */
export const STANDARD: SyntheticSpec = {
  messages: [
    // The times follow the recorded ledger rows: answers end at 10:00:10 and 10:01:00, and the
    // compaction is applied at 10:03:00, when its summary request ends.
    { type: 'user', at: 1 },
    { type: 'assistant', tokens: { input: 1000, cache_read: 0, output: 90, reasoning: 5 }, cost: 0, at: 4, completed: 14 },
    { type: 'assistant', tokens: { input: 400, cache_read: 1100, output: 190, reasoning: 8 }, cost: 0, at: 50, completed: 60 },
    { type: 'compaction', tokens: { input: 300, cache_read: 1700, output: 100, reasoning: 0 }, cost: 0, at: 180 },
  ],
  tools: [
    { status: 'completed', output: 'synthetic tool output one' },
    { status: 'completed', output: 'synthetic tool output two', command: 'npm test' },
    { status: 'error', output: 'synthetic tool error', error_type: 'permission.rejected', command: 'git commit -m x' },
  ],
};

/**
 * A local llama.cpp session as T-MET-6 found it (C-17): `tokens.reasoning` is 0 on every message,
 * the reasoning tokens are inside `output`, and the reasoning text is kept as `reasoning` parts.
 */
export const LOCAL_REASONING: SyntheticSpec = {
  messages: [
    { type: 'user', at: 1 },
    { type: 'assistant', tokens: { input: 1000, cache_read: 0, output: 90, reasoning: 0 }, cost: 0, at: 4, completed: 14 },
    { type: 'assistant', tokens: { input: 400, cache_read: 1100, output: 190, reasoning: 0 }, cost: 0, at: 50, completed: 60 },
  ],
  tools: [{ status: 'completed', output: 'synthetic tool output one' }],
  reasoning: ['synthetic reasoning one two', 'synthetic reasoning three'],
};

export function makeOpenCodeDb(file: string, spec: SyntheticSpec = STANDARD): void {
  rmSync(file, { force: true });
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE session_v2 (id text PRIMARY KEY, project_id text NOT NULL, slug text NOT NULL, directory text NOT NULL, version text NOT NULL,
      time_created integer NOT NULL, time_updated integer NOT NULL);
    CREATE TABLE session_message (id text PRIMARY KEY, session_id text NOT NULL, type text NOT NULL, seq integer NOT NULL,
      time_created integer NOT NULL, time_updated integer NOT NULL, data text NOT NULL);
    CREATE TABLE session_part (message_id text NOT NULL, session_id text NOT NULL, ordinal integer NOT NULL, type text NOT NULL, call_id text,
      time_created integer NOT NULL, time_updated integer NOT NULL, data text NOT NULL, PRIMARY KEY (message_id, ordinal));
  `);
  const t0 = Date.UTC(2026, 11, 12, 10, 0, 0);
  db.prepare('INSERT INTO session_v2 VALUES (?, ?, ?, ?, ?, ?, ?)').run('ses_1', 'prj_1', 'synthetic', '/workspace', '2.4.5', t0, t0);
  const message = db.prepare('INSERT INTO session_message VALUES (?, ?, ?, ?, ?, ?, ?)');
  spec.messages.forEach((m, i) => {
    const time = { created: m.at === undefined ? t0 + i : t0 + m.at * 1000, ...(m.completed === undefined ? {} : { completed: t0 + m.completed * 1000 }) };
    const data = m.tokens
      ? { tokens: { input: m.tokens.input, output: m.tokens.output, reasoning: m.tokens.reasoning, cache: { read: m.tokens.cache_read, write: 0 } }, cost: m.cost ?? 0, time }
      : { time };
    message.run(`msg_${i}`, 'ses_1', m.type, i, t0 + i * 1000, t0 + i * 1000, JSON.stringify(data));
  });
  const part = db.prepare('INSERT INTO session_part VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  spec.tools.forEach((tool, i) => {
    // Each call runs for one second, from 10:00:10 on, after the first answer's request has ended.
    const ran = t0 + (10 + i) * 1000;
    const state = { status: tool.status, input: tool.command ? { command: tool.command } : {}, content: [{ type: 'text', text: tool.output }], ...(tool.error_type ? { error: { type: tool.error_type, message: tool.output } } : {}) };
    const data = { type: 'tool', name: 'shell', time: { created: ran, ran, completed: ran + 1000 }, state };
    part.run('msg_1', 'ses_1', i, 'tool', `call_${i}`, t0 + i, t0 + i, JSON.stringify(data));
  });
  (spec.reasoning ?? []).forEach((text, i) => {
    const data = { type: 'reasoning', text, native: null, time: { created: t0 + 100 + i } };
    part.run('msg_2', 'ses_1', i, 'reasoning', null, t0 + 100 + i, t0 + 100 + i, JSON.stringify(data));
  });
  db.close();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2];
  if (!file) throw new Error('usage: opencode-db.ts <file>');
  makeOpenCodeDb(file);
}

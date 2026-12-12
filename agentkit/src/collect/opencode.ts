/**
 * The OpenCode store reader (T-MET-2, MET-MTR M06, M07, M11, M12, M13, M17).
 *
 * OpenCode 2.x keeps sessions in one SQLite file: `session_v2`, `session_message` (one row per
 * message; `data` is JSON, with `tokens` on assistant and compaction messages) and `session_part`
 * (tool calls, with their status and output). The capture step copies the run's database into the
 * raw folder after the agent has exited; this module only reads that copy, with SQL aggregates, so
 * the same file always gives the same numbers (MET-NFR-02). It uses Node's built-in SQLite, so it
 * adds no dependency.
 *
 * C-17 (T-MET-6): with llama.cpp's OpenAI-compatible API, `tokens.reasoning` is always 0 and the
 * reasoning tokens are counted inside `tokens.output`; the reasoning text is kept as `reasoning`
 * parts, which `reasoningTexts` returns for tokenising (M07). Cloud providers fill `tokens.reasoning`.
 */
import { DatabaseSync } from 'node:sqlite';

export interface TokenCounts {
  /** Newly processed input tokens. */
  input: number;
  /** Input tokens served from the prompt cache. */
  cache_read: number;
  output: number;
  reasoning: number;
}

export interface OpenCodeSummary {
  sessions: number;
  /** Assistant messages: one per model call that answered the agent. */
  assistant: TokenCounts & { messages: number };
  /** Compaction messages: the calls that summarised the context. */
  compaction: TokenCounts & { count: number };
  tools: { calls: number; failed: number };
  /** Summed `cost` of the assistant and compaction messages, as OpenCode reports it (a tool claim). */
  cost: number;
}

const tokens = (type: string) => `
  SELECT count(*) AS n,
         coalesce(sum(json_extract(data, '$.tokens.input')), 0) AS input,
         coalesce(sum(json_extract(data, '$.tokens.cache.read')), 0) AS cache_read,
         coalesce(sum(json_extract(data, '$.tokens.output')), 0) AS output,
         coalesce(sum(json_extract(data, '$.tokens.reasoning')), 0) AS reasoning,
         coalesce(sum(json_extract(data, '$.cost')), 0) AS cost
  FROM session_message WHERE type = '${type}'`;

type Row = Record<string, number>;

/** Read the token, compaction and tool counters from an OpenCode database file. */
export function readOpenCode(file: string): OpenCodeSummary {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const get = (sql: string) => db.prepare(sql).get() as Row;
    const assistant = get(tokens('assistant'));
    const compaction = get(tokens('compaction'));
    const tools = get(`
      SELECT count(*) AS calls,
             coalesce(sum(CASE WHEN json_extract(data, '$.state.status') = 'error' THEN 1 ELSE 0 END), 0) AS failed
      FROM session_part WHERE type = 'tool'`);
    const counts = (r: Row): TokenCounts => ({ input: r.input ?? 0, cache_read: r.cache_read ?? 0, output: r.output ?? 0, reasoning: r.reasoning ?? 0 });
    return {
      sessions: get('SELECT count(*) AS n FROM session_v2').n ?? 0,
      assistant: { ...counts(assistant), messages: assistant.n ?? 0 },
      compaction: { ...counts(compaction), count: compaction.n ?? 0 },
      tools: { calls: tools.calls ?? 0, failed: tools.failed ?? 0 },
      cost: Math.round(((assistant.cost ?? 0) + (compaction.cost ?? 0)) * 1e6) / 1e6,
    };
  } finally {
    db.close();
  }
}

/** The text of each reasoning part, in a stable order, for tokenising (M07). */
export function reasoningTexts(file: string): string[] {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const rows = db.prepare(`SELECT data FROM session_part WHERE type = 'reasoning' ORDER BY time_created, message_id, ordinal`).all() as { data: string }[];
    return rows.map((r) => {
      const text = (JSON.parse(r.data) as { text?: unknown }).text;
      return typeof text === 'string' ? text : '';
    });
  } finally {
    db.close();
  }
}

/** The text each tool call returned to the model, in a stable order, for tokenising (M12). */
export function toolOutputs(file: string): string[] {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const rows = db.prepare(`SELECT data FROM session_part WHERE type = 'tool' ORDER BY time_created, message_id, ordinal`).all() as { data: string }[];
    return rows.map((r) => {
      const content = (JSON.parse(r.data) as { state?: { content?: { type?: string; text?: string }[] } }).state?.content ?? [];
      return content.filter((c) => c.type === 'text' && typeof c.text === 'string').map((c) => c.text).join('\n');
    });
  } finally {
    db.close();
  }
}

/**
 * Copy a live OpenCode database into one self-contained file (`VACUUM INTO` folds in the
 * write-ahead log). Called only after the agent has exited.
 */
export function copyDatabase(source: string, target: string): void {
  const db = new DatabaseSync(source, { readOnly: true });
  try {
    db.prepare('VACUUM INTO ?').run(target);
  } finally {
    db.close();
  }
}

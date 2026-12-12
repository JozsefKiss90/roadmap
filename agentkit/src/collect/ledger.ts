/**
 * The token-ledger consumer (TOK-ARC-05, INF-10, INF-11).
 *
 * The ledger belongs to the inference repository. agentkit reaches it only through a configured
 * path (TOK-ARC-03): the TOKEN_LEDGER environment variable, or `ledger.command` in a consumer's
 * config file. It runs the ledger with `--json`, checks the format version and the contract fields,
 * and records the commit of the repository the ledger lives in, so every reading can be reproduced.
 */
import { spawnSync } from 'node:child_process';
import { accessSync, constants, readFileSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname } from 'node:path';

/** Format major versions this reader understands. A newer minor version only adds fields. */
export const SUPPORTED_MAJORS = [1];

/** INF-10: fields every row carries. `session`, `draft_n` and `draft_accepted` are optional. */
const REQUIRED_FIELDS: Record<string, 'string' | 'number'> = {
  time: 'string',
  service: 'string',
  prompt_total: 'number',
  evaluated: 'number',
  reused: 'number',
  prefill_s: 'number',
  generated: 'number',
  decode_tps: 'number',
  decode_s: 'number',
};

export type LedgerRow = { ledger_format: number | string; [field: string]: unknown };

export interface LedgerReading {
  /** The resolved ledger command. */
  command: string;
  /** The format major version the rows were read as. */
  ledger_format: number;
  /** The commit of the repository holding the ledger command (INF-11). */
  commit: string;
  /** Whether tracked files in that repository had uncommitted changes when the ledger ran. */
  dirty: boolean;
  rows: LedgerRow[];
}

/** The ledger could not be read safely. Nothing from it is used. */
export class LedgerError extends Error {}

/**
 * The configured ledger command: TOKEN_LEDGER if set, else `ledger.command` in `configFile`.
 * `${HOME}` at the start of the configured value is expanded. Throws LedgerError if neither is set,
 * or the path is not an executable file.
 */
export function resolveLedgerCommand(configFile: string | undefined, env: Record<string, string | undefined> = process.env): string {
  let command = env.TOKEN_LEDGER || undefined;
  if (command === undefined && configFile !== undefined) {
    let config: unknown;
    try {
      config = JSON.parse(readFileSync(configFile, 'utf8'));
    } catch (error) {
      throw new LedgerError(`cannot read ${configFile}: ${(error as Error).message}`);
    }
    const value = (config as { ledger?: { command?: unknown } } | null)?.ledger?.command;
    if (value !== undefined && typeof value !== 'string') throw new LedgerError(`ledger.command in ${configFile} is not a string`);
    command = value || undefined;
  }
  if (command === undefined) {
    throw new LedgerError(`no ledger configured: set TOKEN_LEDGER or ledger.command in ${configFile ?? 'a config file (--config)'}`);
  }
  if (command.startsWith('${HOME}')) command = homedir() + command.slice('${HOME}'.length);
  try {
    if (!statSync(command).isFile()) throw new Error('not a file');
    accessSync(command, constants.X_OK);
  } catch {
    throw new LedgerError(`the configured ledger ${command} is not an executable file`);
  }
  return command;
}

function parseRows(stdout: string): unknown[] {
  const text = stdout.trim();
  if (text === '') return [];
  try {
    if (text.startsWith('[')) {
      const rows: unknown = JSON.parse(text);
      if (Array.isArray(rows)) return rows;
    }
    return text.split('\n').filter((l) => l.trim() !== '').map((l) => JSON.parse(l));
  } catch (error) {
    throw new LedgerError(`the ledger's --json output is not JSON: ${(error as Error).message}`);
  }
}

function major(format: unknown): number | undefined {
  if (typeof format === 'number' && Number.isInteger(format)) return format;
  if (typeof format === 'string' && /^\d+(\.\d+)*$/.test(format)) return Number(format.split('.')[0]);
  return undefined;
}

function checkRow(row: unknown, index: number): LedgerRow {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) throw new LedgerError(`row ${index} is not an object`);
  const r = row as Record<string, unknown>;
  const version = major(r.ledger_format);
  if (version === undefined) throw new LedgerError(`row ${index} has no valid ledger_format`);
  if (!SUPPORTED_MAJORS.includes(version)) {
    throw new LedgerError(`row ${index} has ledger_format ${String(r.ledger_format)}; this reader supports major ${SUPPORTED_MAJORS.join(', ')}`);
  }
  for (const [field, type] of Object.entries(REQUIRED_FIELDS)) {
    if (typeof r[field] !== type) throw new LedgerError(`row ${index} lacks the ${type} field ${field}`);
  }
  return r as LedgerRow;
}

function git(dir: string, args: string[]): string {
  const run = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' });
  if (run.status !== 0) throw new LedgerError(`cannot record the ledger's repository commit: git ${args.join(' ')}: ${run.stderr.trim()}`);
  return run.stdout;
}

/** Run `command --json ...args`, check every row, and record the commit of the repository the command lives in. */
export function readLedger(command: string, args: string[]): LedgerReading {
  const dir = dirname(realpathSync(command));
  const commit = git(dir, ['rev-parse', 'HEAD']).trim();
  const dirty = git(dir, ['status', '--porcelain', '--untracked-files=no']).trim() !== '';
  const run = spawnSync(command, ['--json', ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (run.status !== 0) throw new LedgerError(`the ledger exited ${run.status ?? run.signal}: ${(run.stderr || run.error?.message || '').trim()}`);
  const rows = parseRows(run.stdout).map(checkRow);
  // checkRow admits only supported majors, and there is one today; a second would need a per-row reader.
  return { command, ledger_format: SUPPORTED_MAJORS[0] as number, commit, dirty, rows };
}

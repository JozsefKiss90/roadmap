/**
 * Runner admission under a preflight record (T-TOK-PF; MET-PRO-10, TOK-ACC-04).
 *
 * A measured run starts only under a PF record that passed, in this boot, with the same tool
 * versions: each recorded version command is run again on the host and must print the same thing.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { validateDocument } from '../schema/schemas.ts';

/** The PF record does not cover this run. Nothing was started. */
export class PreflightRefused extends Error {}

export interface PfRecord {
  pf_id: string;
  verdict: 'PASS' | 'FAIL';
  boot_id: string;
  tool_versions: { name: string; command: string[]; output: string }[];
  items: Record<string, { verdict: string; detail: string }>;
}

export const currentBootId = (): string => readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();

/** Run a version command on the host and return what it printed, trimmed. */
export function versionOutput(command: string[]): string {
  const [bin, ...args] = command;
  const run = spawnSync(bin as string, args, { encoding: 'utf8', timeout: 60_000 });
  return `${run.stdout ?? ''}${run.stderr ?? ''}${run.error ? run.error.message : ''}`.trim();
}

/**
 * Check that the PF record in `file` covers a run starting now. Returns its id; throws
 * PreflightRefused naming the reason otherwise.
 */
export function admitUnderPreflight(file: string, bootId: string = currentBootId()): string {
  let record: PfRecord;
  try {
    record = JSON.parse(readFileSync(file, 'utf8')) as PfRecord;
  } catch (error) {
    throw new PreflightRefused(`cannot read the PF record ${file}: ${(error as Error).message}`);
  }
  const errors = validateDocument('pf', record);
  if (errors.length > 0) throw new PreflightRefused(`the PF record ${file} is invalid: ${errors.map((e) => `${e.path || '/'} ${e.message}`).join('; ')}`);
  if (record.verdict !== 'PASS') {
    const failed = Object.entries(record.items).filter(([, i]) => i.verdict !== 'PASS').map(([k, i]) => `(${k}) ${i.detail}`);
    throw new PreflightRefused(`PF ${record.pf_id} failed: ${failed.join('; ')}`);
  }
  if (record.boot_id !== bootId) throw new PreflightRefused(`PF ${record.pf_id} ran in another boot (${record.boot_id}); run agentkit preflight again (MET-PRO-10)`);
  for (const tool of record.tool_versions) {
    const now = versionOutput(tool.command);
    if (now !== tool.output) throw new PreflightRefused(`PF ${record.pf_id} recorded ${tool.name} ${JSON.stringify(tool.output)}, now ${JSON.stringify(now)}; run agentkit preflight again (MET-PRO-10)`);
  }
  return record.pf_id;
}

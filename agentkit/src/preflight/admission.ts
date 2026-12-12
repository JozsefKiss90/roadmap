/**
 * Runner admission under a preflight record (T-TOK-PF; MET-PRO-10, TOK-ACC-04).
 *
 * A measured run starts only under a PF record that passed, in this boot, with the same tool
 * versions: each recorded version command is run again on the host and must print the same thing.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { sha256 } from '../run/evidence.ts';
import { validateDocument, formatSchemaErrors } from '../schema/schemas.ts';

/** The PF record does not cover this run. Nothing was started. */
export class PreflightRefused extends Error {}

export interface PfRecord {
  pf_id: string;
  verdict: 'PASS' | 'FAIL';
  boot_id: string;
  tool_versions: { name: string; command: string[]; output: string }[];
  profile: { name: string; sha256: string };
  policy_sha256?: string;
  items: Record<string, { verdict: string; detail: string }>;
}

export const currentBootId = (): string => readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();

/** Run a version command on the host and return what it printed, trimmed. */
export function versionOutput(command: string[]): string {
  const [bin, ...args] = command;
  const run = spawnSync(bin as string, args, { encoding: 'utf8', timeout: 60_000 });
  return `${run.stdout ?? ''}${run.stderr ?? ''}${run.error ? run.error.message : ''}`.trim();
}

/** What a run is about to use, to compare with what the PF record checked. */
export interface AdmissionSubject {
  /** sha256 of the arm's profile file list, as the runner records it; null for an arm without a profile. */
  profile_sha256: string | null;
  /** sha256 of the resolved isolation policy. */
  policy_sha256: string;
}

/**
 * Check that the PF record in `file` covers a run of `subject` starting now: it passed, in this boot,
 * with the same tool versions, for the same profile and the same isolation policy (TOK-SEC-01,
 * TOK-SEC-10, MET-PRO-10). Returns its id; throws PreflightRefused naming the reason otherwise.
 */
/** sha256 of a resolved isolation policy, as PF records it and admission compares it. */
export const policySha256 = (policy: unknown): string => sha256(JSON.stringify(policy));

export function admitUnderPreflight(file: string, subject: AdmissionSubject, bootId: string = currentBootId()): string {
  let record: PfRecord;
  try {
    record = JSON.parse(readFileSync(file, 'utf8')) as PfRecord;
  } catch (error) {
    throw new PreflightRefused(`cannot read the PF record ${file}: ${(error as Error).message}`);
  }
  const errors = validateDocument('pf', record);
  if (errors.length > 0) throw new PreflightRefused(`the PF record ${file} is invalid: ${formatSchemaErrors(errors)}`);
  if (record.verdict !== 'PASS') {
    const failed = Object.entries(record.items).filter(([, i]) => i.verdict !== 'PASS').map(([k, i]) => `(${k}) ${i.detail}`);
    throw new PreflightRefused(`PF ${record.pf_id} failed: ${failed.join('; ')}`);
  }
  if (subject.profile_sha256 !== record.profile.sha256) {
    throw new PreflightRefused(`PF ${record.pf_id} checked profile ${record.profile.name} (${record.profile.sha256.slice(0, 12)}), not this arm's profile (${subject.profile_sha256?.slice(0, 12) ?? 'none'}); run agentkit preflight for it (TOK-SEC-10)`);
  }
  if (record.policy_sha256 !== subject.policy_sha256) {
    throw new PreflightRefused(`PF ${record.pf_id} ran under ${record.policy_sha256 ? 'another' : 'an unrecorded'} isolation policy; run agentkit preflight again (TOK-SEC-01)`);
  }
  if (record.boot_id !== bootId) throw new PreflightRefused(`PF ${record.pf_id} ran in another boot (${record.boot_id}); run agentkit preflight again (MET-PRO-10)`);
  for (const tool of record.tool_versions) {
    const now = versionOutput(tool.command);
    if (now !== tool.output) throw new PreflightRefused(`PF ${record.pf_id} recorded ${tool.name} ${JSON.stringify(tool.output)}, now ${JSON.stringify(now)}; run agentkit preflight again (MET-PRO-10)`);
  }
  return record.pf_id;
}

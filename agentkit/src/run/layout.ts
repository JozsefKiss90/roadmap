/**
 * The run folder: what the runner leaves and the evaluator reads.
 *
 *   <run>/workspace/            the one-commit clone the agent edits (bound read-write in the sandbox)
 *   <run>/home/                 the agent's private home: profile, prompt, fresh XDG data (read-write)
 *   <run>/net/                  forwarding sockets for permitted endpoints
 *   <run>/raw/                  runner.json, eval.json, base-manifest.json, logs (never in the sandbox)
 *   <run>/eval/fixtures/        held-out fixtures, checked out only after the agent has exited
 *   <run>/review/               the review packet, when the task needs human review
 *   <run>/manifest.json         evidence manifest of raw/ and review/
 */
import { join } from 'node:path';

export function runLayout(runDir: string) {
  const raw = join(runDir, 'raw');
  return {
    runDir,
    workspace: join(runDir, 'workspace'),
    home: join(runDir, 'home'),
    net: join(runDir, 'net'),
    raw,
    runnerRecord: join(raw, 'runner.json'),
    evalRecord: join(raw, 'eval.json'),
    /** The clone's files before the agent ran, in the evidence manifest format. */
    baseManifest: join(raw, 'base-manifest.json'),
    fixtures: join(runDir, 'eval', 'fixtures'),
    review: join(runDir, 'review'),
  };
}

/** Folders of the run that the evidence manifest covers. */
export const EVIDENCE_FOLDERS = ['raw', 'review'];

/** A run-record outcome block (MET-RUN-04). */
export interface Outcome {
  status: 'accepted' | 'rejected' | 'failed' | 'timeout' | 'infra_failure' | 'invalid';
  failure_reason: string | null;
  visual_review: 'n/a' | 'PENDING' | 'approved' | 'rejected';
}

/** A run-record measurement (MET-RUN-03). */
export interface Measurement {
  value: number | boolean | string | null;
  unit: string;
  source: string;
  unavailable_reason?: string;
}

/** The part of runner.json the evaluator relies on. */
export interface RunnerRecordCore {
  schema_version: 1;
  run_id: string;
  task_id: string;
  /** The clone's single commit. */
  clone_commit?: string;
  agent: { pgid: number | null };
  /** Globs of index outputs the runner built in the clone (MET-CON-02); not the agent's changes. */
  index_outputs?: string[];
  /** Set when the run ended before evaluation could decide: timeout, failure, infra failure, invalid. Null after a clean exit. */
  outcome: Outcome | null;
}

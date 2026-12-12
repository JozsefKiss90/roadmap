/**
 * Evidence rules made executable (T-TOK-EVD, TOK-EVD-01…08).
 *
 * - manifest / verify: a run's committed manifest lists every raw file with its size and sha256;
 *   verify re-hashes a folder against it and reports changed, missing and unlisted files
 *   (TOK-EVD-02, TOK-EVD-06), optionally appending one line to an integrity log (TOK-EVD-08).
 * - archive: copies a run's manifest, run record and raw files into `<archive>/<class>/<run-id>/`,
 *   owner-only, and verifies the copy before reporting the manifest hash for the GATE file
 *   (TOK-EVD-05, TOK-EVD-07). The archive root is the consumer's, given at run time.
 * - retain: screening raw output is deleted a set number of days (90) after its experiment's
 *   outcome, with a line in the deletion log; no other class is ever deleted here (TOK-EVD-04).
 * - scan: before a commit, files under the evidence folders must be on the allow-list and free of
 *   secrets, home-directory paths and prompt or session text (TOK-EVD-03).
 */
import { appendFileSync, chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { matchesAny } from '../eval/glob.ts';
import { listFiles, sha256, type ManifestFile } from '../run/evidence.ts';

/** Unusable input, or an archive that must not be written (exit 2). */
export class EvidenceError extends Error {}

export const ARCHIVE_CLASSES = ['screening', 'qualification', 'integrated', 'cross-project'] as const;

interface Manifest {
  schema_version: number;
  description?: string;
  files: ManifestFile[];
}

function readManifest(file: string): Manifest {
  try {
    const manifest = JSON.parse(readFileSync(file, 'utf8')) as Manifest;
    if (!Array.isArray(manifest.files)) throw new Error('no files list');
    return manifest;
  } catch (error) {
    throw new EvidenceError(`cannot read the manifest ${file}: ${(error as Error).message}`);
  }
}

export interface Mismatch {
  kind: 'changed' | 'missing' | 'unlisted';
  path: string;
  detail: string;
}

/**
 * Re-hash `dir` against its manifest (default `dir/manifest.json`). Every listed file must exist with
 * its size and sha256; files in the folders the manifest covers that it does not list are reported.
 */
export function verifyManifest(dir: string, manifestFile = join(dir, 'manifest.json')): Mismatch[] {
  const manifest = readManifest(manifestFile);
  const listed = new Set(manifest.files.map((f) => f.path));
  // The top-level folders the manifest covers; a file listed at the top level covers no folder.
  const folders = [...new Set(manifest.files.filter((f) => f.path.includes('/')).map((f) => f.path.split('/')[0] as string))];
  const actual = new Map<string, ManifestFile>();
  for (const folder of folders) {
    if (existsSync(join(dir, folder))) for (const f of listFiles(join(dir, folder), { base: dir })) actual.set(f.path, f);
  }
  const mismatches: Mismatch[] = [];
  for (const f of manifest.files) {
    if (!actual.has(f.path) && existsSync(join(dir, f.path))) {
      const bytes = readFileSync(join(dir, f.path));
      actual.set(f.path, { path: f.path, size: bytes.length, sha256: sha256(bytes) });
    }
    const found = actual.get(f.path);
    if (!found) mismatches.push({ kind: 'missing', path: f.path, detail: 'listed in the manifest but absent' });
    else if (found.sha256 !== f.sha256 || found.size !== f.size) {
      mismatches.push({ kind: 'changed', path: f.path, detail: `sha256 ${found.sha256.slice(0, 12)}…, manifest ${f.sha256.slice(0, 12)}…` });
    }
  }
  for (const path of actual.keys()) if (!listed.has(path)) mismatches.push({ kind: 'unlisted', path, detail: 'present but not in the manifest' });
  return mismatches.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

/** Append one integrity-check line (TOK-EVD-08) to `log`. */
export function logVerification(log: string, dir: string, mismatches: Mismatch[], now = new Date()): void {
  const verdict = mismatches.length === 0 ? 'OK' : `MISMATCH ${mismatches.map((m) => `${m.kind} ${m.path}`).join(', ')}`;
  // Owner-only when created, like the archive it records (the mode applies only to a new file).
  appendFileSync(log, `${now.toISOString()} ${dir} ${verdict}\n`, { mode: 0o600 });
}

/** Make a directory tree owner-only: directories 0700, files 0400. */
function ownerOnly(dir: string): void {
  chmodSync(dir, 0o700);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) ownerOnly(path);
    else if (entry.isFile()) chmodSync(path, 0o400);
  }
}

/**
 * Archive the run in `runDir` under `<archiveRoot>/<class>/<run-id>/`: its manifest.json, run.json
 * (if any) and every file the manifest lists. The root must be owner-only (mode 0700). The copy is
 * re-hashed before this returns; the manifest hash goes into the GATE file.
 */
export function archiveRun(runDir: string, archiveRoot: string, archiveClass: string): { dir: string; manifest_sha256: string } {
  if (!(ARCHIVE_CLASSES as readonly string[]).includes(archiveClass)) {
    throw new EvidenceError(`unknown evidence class ${archiveClass}: one of ${ARCHIVE_CLASSES.join(', ')}`);
  }
  if (!existsSync(archiveRoot) || !statSync(archiveRoot).isDirectory()) throw new EvidenceError(`the archive ${archiveRoot} does not exist`);
  const mode = statSync(archiveRoot).mode & 0o777;
  if (mode & 0o077) throw new EvidenceError(`the archive ${archiveRoot} has mode ${mode.toString(8)}; it must be owner-only (0700)`);
  const manifestFile = join(runDir, 'manifest.json');
  const manifest = readManifest(manifestFile);
  const before = verifyManifest(runDir).filter((m) => m.kind !== 'unlisted');
  if (before.length > 0) throw new EvidenceError(`the run does not match its manifest: ${before.map((m) => `${m.kind} ${m.path}`).join(', ')}`);
  const target = join(archiveRoot, archiveClass, basename(resolve(runDir)));
  if (existsSync(target)) throw new EvidenceError(`${target} already exists; archived evidence is never overwritten`);
  mkdirSync(target, { recursive: true });
  for (const path of ['manifest.json', ...(existsSync(join(runDir, 'run.json')) ? ['run.json'] : []), ...manifest.files.map((f) => f.path)]) {
    mkdirSync(dirname(join(target, path)), { recursive: true });
    copyFileSync(join(runDir, path), join(target, path));
  }
  ownerOnly(target);
  chmodSync(join(archiveRoot, archiveClass), 0o700);
  const after = verifyManifest(target);
  if (after.length > 0) throw new EvidenceError(`the archived copy does not match: ${after.map((m) => `${m.kind} ${m.path}`).join(', ')}`);
  return { dir: target, manifest_sha256: sha256(readFileSync(manifestFile)) };
}

/** Per experiment: its evidence class and the date (YYYY-MM-DD) its outcome was decided. */
export interface Outcomes {
  [experimentId: string]: { class: string; outcome_date: string };
}

export interface Retained {
  run_id: string;
  experiment_id: string;
  class: string;
  outcome_date: string;
  manifest_sha256: string;
}

const RETENTION_HEADER = `# Retention log

Deletions of screening raw evidence under TOK-EVD-04: kept for 90 days after the experiment's outcome, then deleted. The run's manifest and run record stay committed. Written by \`agentkit evidence retain\`; long-term evidence is never deleted here.

| Deleted | Run | Experiment | Class | Outcome date | Manifest sha256 |
|---|---|---|---|---|---|
`;

/** Write the deletion log's header if the log does not exist yet. */
export function ensureRetentionLog(log: string): void {
  if (!existsSync(log)) appendFileSync(log, RETENTION_HEADER);
}

/**
 * Find the screening runs under `runsDir` whose raw folder is due for deletion (`days` after the
 * outcome date of their experiment in `outcomes`). With `apply`, delete each raw folder and log it.
 */
export function retain(runsDir: string, outcomes: Outcomes, options: { log: string; now?: Date; apply?: boolean; days?: number }): Retained[] {
  const now = options.now ?? new Date();
  const days = options.days ?? 90;
  const due: Retained[] = [];
  const dirs = readdirSync(runsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  for (const name of dirs) {
    const runDir = join(runsDir, name);
    const runnerFile = join(runDir, 'raw', 'runner.json');
    if (!existsSync(runnerFile)) continue;
    const runner = JSON.parse(readFileSync(runnerFile, 'utf8')) as { run_id?: string; experiment_id?: string | null };
    const outcome = runner.experiment_id ? outcomes[runner.experiment_id] : undefined;
    if (!outcome || outcome.class !== 'screening') continue;
    const decided = Date.parse(`${outcome.outcome_date}T00:00:00Z`);
    if (Number.isNaN(decided)) throw new EvidenceError(`outcome date ${outcome.outcome_date} of ${runner.experiment_id} is not YYYY-MM-DD`);
    if (now.getTime() < decided + days * 86_400_000) continue;
    if (!existsSync(join(runDir, 'manifest.json'))) throw new EvidenceError(`${runDir} has no manifest.json; its raw output cannot be deleted unrecorded`);
    due.push({
      run_id: name,
      experiment_id: runner.experiment_id as string,
      class: outcome.class,
      outcome_date: outcome.outcome_date,
      manifest_sha256: sha256(readFileSync(join(runDir, 'manifest.json'))),
    });
  }
  if (options.apply) {
    for (const d of due) {
      rmSync(join(runsDir, d.run_id, 'raw'), { recursive: true, force: true });
      ensureRetentionLog(options.log);
      appendFileSync(options.log, `| ${now.toISOString().slice(0, 10)} | ${d.run_id} | ${d.experiment_id} | ${d.class} | ${d.outcome_date} | ${d.manifest_sha256} |\n`);
    }
  }
  return due;
}

// ---------------------------------------------------------------- the pre-commit scan

export interface ScanRules {
  /** Globs of the evidence folders the scan covers (repository-relative). */
  scope: string[];
  /** Globs of the files that may be committed inside the scope. */
  allow: string[];
}

export interface Finding {
  path: string;
  line: number;
  rule: 'not-allowed' | 'secret' | 'home-path' | 'session-text';
  detail: string;
}

const SECRETS: [RegExp, string][] = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/\bsk-[A-Za-z0-9_-]{20,}/, 'an API key (sk-)'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS access key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'a GitHub token'],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/, 'a Slack token'],
  [/\bBearer\s+[A-Za-z0-9._~+/-]{16,}/, 'a bearer token'],
  [/["']?\b(api[_-]?key|secret|password|passwd|access[_-]?token|auth[_-]?token|client[_-]?secret)["']?\s*[:=]\s*["'][^"'\s]{8,}["']/i, 'a credential assignment'],
];
const HOME_PATHS: [RegExp, string][] = [
  [/\/home\/[^/\s"'`]+/, 'a /home/ path'],
  [/\/Users\/[^/\s"'`]+/, 'a /Users/ path'],
  [/\b[A-Za-z]:\\+Users\\+/, 'a Windows profile path'],
  [/(^|[\s"'`(=])\/root\//, 'a /root/ path'],
];
const SESSION_TEXT: [RegExp, string][] = [
  [/^SQLite format 3/, 'a SQLite database (a session store)'],
  [/"role"\s*:\s*"(user|assistant|system|tool)"/, 'chat messages'],
  [/"(prompt|text|content|reasoning)"\s*:\s*"(?:[^"\\]|\\.){200,}"/, 'long prompt or message text'],
];
const CONTENT_RULES = [['secret', SECRETS], ['home-path', HOME_PATHS], ['session-text', SESSION_TEXT]] as const;

/** Scan files about to be committed. Files outside the scope are not looked at. One finding per rule and file. */
export function scanEvidence(files: { path: string; text: string }[], rules: ScanRules): Finding[] {
  const findings: Finding[] = [];
  for (const file of files) {
    const path = file.path.split(sep).join('/');
    if (!matchesAny(path, rules.scope)) continue;
    if (!matchesAny(path, rules.allow)) findings.push({ path, line: 0, rule: 'not-allowed', detail: 'not on the evidence allow-list' });
    const lines = file.text.split('\n');
    for (const [rule, patterns] of CONTENT_RULES) {
      const hit = lines.flatMap((text, i) => patterns.filter(([p]) => p.test(text)).map(([, what]) => ({ line: i + 1, what })))[0];
      if (hit) findings.push({ path, line: hit.line, rule, detail: hit.what });
    }
  }
  return findings;
}

/** The scan rules from a consumer's evidence config: {schema_version: 1, scope: [...], allow: [...]}. */
export function loadScanRules(file: string): ScanRules {
  let config: { schema_version?: unknown; scope?: unknown; allow?: unknown };
  try {
    config = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new EvidenceError(`cannot read ${file}: ${(error as Error).message}`);
  }
  const globs = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every((g) => typeof g === 'string' && g.length > 0);
  if (config.schema_version !== 1 || !globs(config.scope) || !globs(config.allow)) {
    throw new EvidenceError(`${file} needs schema_version 1 and non-empty scope and allow glob lists`);
  }
  return { scope: config.scope as string[], allow: config.allow as string[] };
}

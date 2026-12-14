import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { lintBoundary } from './boundary/lint.ts';
import { AnalyseRefused } from './analyse/analyse.ts';
import { analyseExperiment } from './analyse/load.ts';
import { CHECK_GATES, EvalError, EvalRefused, checkValidity, evaluateRun, loadGateChecks, loadTask, type CheckName, type EvalOptions } from './eval/evaluate.ts';
import { LedgerError, readLedger, resolveLedgerCommand } from './collect/ledger.ts';
import { EvidenceError, archiveRun, ensureRetentionLog, loadScanRules, logVerification, retain, scanEvidence, verifyManifest, type Outcomes } from './evidence/evidence.ts';
import { writeManifest } from './run/evidence.ts';
import { traceCheck } from './trace/trace.ts';
import { PreflightError, runPreflight } from './preflight/preflight.ts';
import { EVIDENCE_FOLDERS } from './run/layout.ts';
import { CollectError, CollectRefused, RECONCILE_TOLERANCE, captureRun, writeRunRecord } from './collect/record.ts';
import { PolicyError, loadPolicy } from './run/isolate.ts';
import { formatVerdict, runSelftest } from './run/isolate-selftest.ts';
import { formatCanary, runCanary, runTaskCanary } from './run/canary.ts';
import { CloneError } from './run/clone.ts';
import { RunnerError, RunnerRefused, loadArm, loadRunnerConfig, loadTask as loadRunTask, runExperiment, runTask, type CacheMode, type RunResult } from './run/runner.ts';
import { checkAddOnly } from './schema/add-only.ts';
import { loadSchema } from './schema/schemas.ts';
import { validate } from './schema/validate.ts';

const USAGE = `Usage:
  agentkit lint-boundary <package-dir> [--root <dir>] [--forbid-path <path>]... [--forbid-term <word>]...
  agentkit validate <schema-name-or-file> <document.json>...
  agentkit schema-check <old.schema.json> <new.schema.json>
  agentkit isolate selftest --policy <policy.json> [--out <dir>] [--keep]
  agentkit run task --config <runner.json> --task <task.json> --arm <arm.json> [--run-id <id>] [--experiment <id>]
                [--repetition <n>] [--cohort local|cloud] [--cache-mode cold|warm|session_switch]
                [--warm-window-minutes <n>] [--context-pack <file>] [--unmeasured]
  agentkit run experiment --config <runner.json> --experiment <experiment.json> --tasks-dir <dir> [--window-started-at <time>] [--resume]
  agentkit run canary --config <runner.json> [--task <task.json> [--reference <commit>] [--fixtures <path>]] [--keep]
  agentkit eval --task <task.json> --run <run-dir> (--policy <policy.json> | --unsandboxed) [--fixtures-repo <repo> --fixtures-ref <ref>]
                [--gate-checks <file.json>] [--check <name>=<command>]... [--review-packet <command>]
  agentkit eval validity --task <task.json> --repo <repo> [--reference <commit>] [--fixtures-repo <repo> --fixtures-ref <ref>]
  agentkit ledger path [--config <config.json>]
  agentkit ledger read [--config <config.json>] [-- <ledger arguments>...]
  agentkit collect capture <run-dir> --config <collect.json>
  agentkit collect rebuild <raw-dir> [--out <run.json>]
  agentkit operator start|stop <run-dir> [--note <text>]
  agentkit evidence manifest <run-dir>
  agentkit evidence verify <dir> [--manifest <manifest.json>] [--log <integrity.log>]
  agentkit evidence archive <run-dir> --to <archive-root> --class screening|qualification|integrated|cross-project
  agentkit evidence retain <runs-dir> --outcomes <outcomes.json> --log <RETENTION.md> [--days <n>] [--now <date>] [--apply]
  agentkit evidence scan --config <evidence.json> (--staged [--repo <dir>] | <file>...)
  agentkit preflight --profile <dir> --config <runner.json> [--out <dir>] [--id <pf-id>]
  agentkit analyse <experiment.json> --runs <dir> --thresholds <thresholds.json> [--pf <dir>] [--prior <dir>] [--tasks-dir <dir>]
                [--out <dir>] [--attest <gate>=<evidence>]... [--defer <condition>]
  agentkit trace-check --defs <spec.md>... --trace <traceability.md> --prefix <P>... [--external <P>...] [--cite <file>...]

  --root         the repository root that forbidden paths are relative to (default: the package's parent)
  --forbid-path  a path, relative to the root, that the package may not import from
  --forbid-term  a word that may not appear anywhere in the package, in any case

  validate       checks each document against a schema in agentkit/schema (by name, e.g. run-record) or a schema file
  schema-check   checks that the new version of a schema only adds to the old one (schema/README.md)
  isolate selftest  proves an isolation policy's sandbox: each permitted capability works and each
                 forbidden source is unreachable. --out keeps raw output and a manifest; --keep keeps the run folder.
                 A missing or invalid policy fails closed (exit 2) before any probe runs.
  run task       one isolated run of one task under one arm (agentkit/README.md); writes <runs_dir>/<run-id>/.
                 Exit 0 the agent exited cleanly (evaluate next), 1 the run ended otherwise (status in
                 raw/runner.json), 2 unusable input, 3 refused before starting (GPU lock held, RAM short)
  run experiment every task and repetition of an experiment, arms interleaved ABBA; one line per run
                 A baseline (control_manifest null) has one arm. Before each run the window limit and the cap on
                 agent time are checked; after each run and the runner config's post_run steps the experiment's
                 stopping rules are applied. Stops and runs not executed go to <runs>/_experiment-<id>/stops.jsonl,
                 phase times to window.jsonl. --window-started-at counts setup, preflight and canaries done
                 before this call against the window. Exit 4 when a rule ended the experiment early
  run canary     plants a solution outside the clone: PASS only if it is unreachable and a leak is caught
                 with --task: the task's own clone, its reference commit (or --reference) planted outside, every file
                 under --fixtures tried, history and strip (JQS-ACC-03)
  eval           judges a finished run (after its agent exited): held-out acceptance, scope, protected files and
                 adapter checks (approval, asset-contract, geometry, prototype); writes raw/eval.json.
                 --gate-checks names the checks and the review packet in a file (schema gate-checks); --check and
                 --review-packet override it. A gate the task declares not applicable is reported so and not
                 checked; an applicable gate with no check is unavailable, never a pass (MET-PRO-16).
                 Commands run in the policy's sandbox (fixtures read-only, no endpoints); --unsandboxed runs them on the host.
                 Exit 0 accepted, 1 not accepted, 2 unusable input, 3 refused (the agent is still alive)
  eval validity  checks a task (MET-TSK-03): failures at the base, protected files intact, a reference passes
  operator       times an operator intervention on a run (M22): start when you begin, stop when you are done.
                 Appends to <run-dir>/raw/operator.jsonl; collect rebuild sums the minutes
  ledger path    prints the configured token-ledger command: TOKEN_LEDGER, else ledger.command in the config
  ledger read    runs the ledger with --json and prints {command, ledger_format, commit, dirty, rows} as JSON;
                 an unknown ledger_format major version, a missing field or a ledger outside git fails (exit 1)
  collect capture  after the agent has exited: reads the ledger, the OpenCode DB, versions and serving pins into
                 raw/ (capture.json, opencode.db), then rebuilds run.json. Exit 3 while the agent is alive
  collect rebuild  writes <run-dir>/run.json from the raw folder alone, deterministically (MET-NFR-02);
                 exit 1 and nothing written if a pin is missing or the record is invalid
  evidence manifest  writes <run-dir>/manifest.json over raw/ and review/ (TOK-EVD-02)
  evidence verify    re-hashes a folder against its manifest; exit 1 on a changed, missing or unlisted file.
                 --log appends one dated line (TOK-EVD-06, TOK-EVD-08)
  evidence archive   copies a run into <archive-root>/<class>/<run-id>/ (owner-only root), verifies the copy
                 and prints the manifest sha256 for the GATE file (TOK-EVD-05, TOK-EVD-07)
  evidence retain    lists screening runs whose raw output is past 90 days after the outcome; --apply deletes
                 each raw folder and logs it (TOK-EVD-04)
  evidence scan      the pre-commit check: files under the scope must be allowed and free of secrets, home
                 paths and prompt or session text; exit 1 on any finding (TOK-EVD-03)
  preflight      the security and isolation preflight PF for one profile (<dir>/arm.json, <dir>/preflight.json):
                 TOK-SEC-01 (a)-(g), the non-inheritance proof, the isolation selftest and the runner canary;
                 writes <out>/<pf-id>/pf.json (default out: the runner config's runs_dir; id pf-<date>).
                 Exit 0 PASS, 1 FAIL. A measured run needs a PASS record from the same boot (MET-PRO-10)
  analyse        an experiment's run records -> <out>/results.json and GATE.md (GATE-cloud.md for cloud): statistics,
                 paired bootstrap, gate verdicts and the outcome (MET-STA, MET-GAT, MET-OUT). Out defaults to the
                 experiment's folder, --prior (earlier results.json folders) to its parent, --pf to --runs.
                 --attest gives evidence no run record holds (G-H9 rollback, G-H10 tool compatibility); --defer
                 records the external block (DEFER). Exit 0 written, 3 refused (mixed cohorts, a run without a
                 PF record of its boot, a manifest with a rejected mechanism) and nothing written
  trace-check    every requirement defined in the --defs tables (IDs starting with a --prefix) is named in the
                 trace file, and every ID named there or in a --cite file is defined. --external prefixes are
                 defined in another repository and not checked. Exit 1 on a missing or undefined ID (TOK-GOV-09)

Exit status: 0 no violations, 1 violations, 2 called wrongly (for isolate selftest, also: the policy was refused).`;

class UsageError extends Error {}

function lintBoundaryCommand(args: string[]): number {
  let packageDir: string | undefined;
  let root: string | undefined;
  const forbiddenPaths: string[] = [];
  const forbiddenTerms: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? '';
    if (arg === '--root' || arg === '--forbid-path' || arg === '--forbid-term') {
      const value = args[++i];
      if (value === undefined || value.startsWith('--')) throw new UsageError(`${arg} needs a value.`);
      if (arg === '--root') root = value;
      else if (arg === '--forbid-path') forbiddenPaths.push(value.replace(/\/+$/, ''));
      else forbiddenTerms.push(value);
    } else if (arg.startsWith('--')) {
      throw new UsageError(`Unknown option ${arg}.`);
    } else if (packageDir === undefined) {
      packageDir = arg;
    } else {
      throw new UsageError(`Unexpected argument ${arg}.`);
    }
  }
  if (packageDir === undefined) throw new UsageError('Name the package directory.');

  const violations = lintBoundary(packageDir, { root, forbiddenPaths, forbiddenTerms });
  for (const v of violations) console.log(`${v.file}:${v.line} ${v.rule} ${v.target}: ${v.text}`);
  console.log(violations.length === 0 ? 'boundary: no violations' : `boundary: ${violations.length} violation(s)`);
  return violations.length === 0 ? 0 : 1;
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new UsageError(`Cannot read ${path}: ${(error as Error).message}`);
  }
}

function schemaFrom(nameOrPath: string) {
  try {
    return loadSchema(nameOrPath);
  } catch (error) {
    throw new UsageError(`Cannot load schema ${nameOrPath}: ${(error as Error).message}`);
  }
}

function validateCommand(args: string[]): number {
  const [schemaName, ...files] = args;
  if (schemaName === undefined || files.length === 0) throw new UsageError('Name a schema and at least one document.');
  const schema = schemaFrom(schemaName);
  let failed = 0;
  for (const file of files) {
    const errors = validate(schema, readJson(file));
    if (errors.length > 0) failed++;
    for (const e of errors) console.log(`${file}: ${e.path || '/'} ${e.message}`);
  }
  console.log(`validate: ${files.length - failed} valid, ${failed} invalid`);
  return failed === 0 ? 0 : 1;
}

function schemaCheckCommand(args: string[]): number {
  if (args.length !== 2) throw new UsageError('Name the old and the new schema file.');
  const violations = checkAddOnly(schemaFrom(args[0] as string), schemaFrom(args[1] as string));
  for (const v of violations) console.log(`${v.rule} ${v.path}`);
  console.log(violations.length === 0 ? 'schema-check: add-only' : `schema-check: ${violations.length} violation(s)`);
  return violations.length === 0 ? 0 : 1;
}

async function isolateCommand(args: string[]): Promise<number> {
  const [sub, ...rest] = args;
  if (sub !== 'selftest') throw new UsageError(sub === undefined ? 'Name an isolate command: selftest.' : `Unknown isolate command ${sub}.`);
  let policyFile: string | undefined;
  let outDir: string | undefined;
  let keep = false;
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (arg === '--keep') keep = true;
    else if (arg === '--policy' || arg === '--out') {
      const value = rest[++i];
      if (value === undefined || value.startsWith('--')) throw new UsageError(`${arg} needs a value.`);
      if (arg === '--policy') policyFile = value;
      else outDir = value;
    } else throw new UsageError(`Unexpected argument ${arg}.`);
  }
  if (policyFile === undefined) throw new UsageError('Name the policy with --policy.');
  try {
    const policy = loadPolicy(policyFile);
    const result = await runSelftest(policy, { outDir, keep, onVerdict: (v) => console.log(formatVerdict(v)) });
    const failed = result.verdicts.filter((v) => v.verdict === 'FAIL').length;
    console.log(`selftest: ${result.verdicts.length - failed} pass, ${failed} fail, verdicts sha256 ${result.digest}`);
    return failed === 0 ? 0 : 1;
  } catch (error) {
    if (!(error instanceof PolicyError)) throw error;
    console.error(`selftest: FAIL closed: ${error.message}`);
    return 2;
  }
}

function options(args: string[], flags: string[], switches: string[] = []): Record<string, string | true> {
  const values: Record<string, string | true> = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (switches.includes(arg)) values[arg] = true;
    else if (flags.includes(arg)) {
      const value = args[++i];
      if (value === undefined) throw new UsageError(`${arg} needs a value.`);
      values[arg] = value;
    } else throw new UsageError(`Unexpected argument ${arg}.`);
  }
  return values;
}

const runLine = (runId: string, result: RunResult) =>
  `run ${runId}: ${result.outcome ? `${result.outcome.status}: ${result.outcome.failure_reason}` : 'agent exited cleanly; evaluate next'}`;

async function runCommand(args: string[]): Promise<number> {
  const [sub, ...rest] = args;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.once('SIGINT', cancel);
  process.once('SIGTERM', cancel);
  try {
    if (sub === 'task') {
      const o = options(rest, ['--config', '--task', '--arm', '--run-id', '--experiment', '--repetition', '--cohort', '--cache-mode', '--warm-window-minutes', '--context-pack'], ['--unmeasured']);
      for (const flag of ['--config', '--task', '--arm']) if (typeof o[flag] !== 'string') throw new UsageError(`Give ${flag}.`);
      const config = loadRunnerConfig(o['--config'] as string);
      const task = loadRunTask(o['--task'] as string);
      const arm = loadArm(o['--arm'] as string);
      const cacheMode = (o['--cache-mode'] ?? 'cold') as CacheMode;
      if (!['cold', 'warm', 'session_switch'].includes(cacheMode)) throw new UsageError(`Unknown cache mode ${cacheMode}.`);
      const cohort = (o['--cohort'] ?? 'local') as 'local' | 'cloud';
      if (cohort !== 'local' && cohort !== 'cloud') throw new UsageError(`Unknown cohort ${cohort}.`);
      const number = (flag: string) => (o[flag] === undefined ? undefined : Number(o[flag]));
      const contextPack = typeof o['--context-pack'] === 'string' ? { name: 'context-pack', text: readFileSync(o['--context-pack'], 'utf8') } : undefined;
      const runId = (o['--run-id'] as string | undefined) ?? `${task.task_id}-${arm.id}-${new Date().toISOString().replace(/[:.]/g, '-')}`;
      const result = await runTask(
        config,
        { task, arm, runId, experimentId: o['--experiment'] as string | undefined, repetition: number('--repetition'), cohort, cacheMode, warmWindowMinutes: number('--warm-window-minutes'), contextPack, measured: o['--unmeasured'] !== true, sources: { task: resolve(o['--task'] as string), arm: resolve(o['--arm'] as string) } },
        { signal: controller.signal },
      );
      console.log(runLine(runId, result));
      return result.exit;
    }
    if (sub === 'experiment') {
      const o = options(rest, ['--config', '--experiment', '--tasks-dir', '--window-started-at'], ['--resume']);
      for (const flag of ['--config', '--experiment', '--tasks-dir']) if (typeof o[flag] !== 'string') throw new UsageError(`Give ${flag}.`);
      const outcome = await runExperiment(loadRunnerConfig(o['--config'] as string), o['--experiment'] as string, o['--tasks-dir'] as string, {
        signal: controller.signal,
        onRun: (runId, result) => console.log(runLine(runId, result)),
        onStop: (stop) => console.log(`stop ${stop.rule} (${stop.action}): ${stop.reason}`),
        windowStartedAt: o['--window-started-at'] as string | undefined,
        resume: o['--resume'] === true,
      });
      for (const run of outcome.notExecuted) console.log(`not executed ${run.run_id}: ${run.rule}`);
      // 4: a rule ended the experiment before its declared scope. The runs that were executed are kept.
      return outcome.stops.some((s) => s.action !== 'stop_arm') ? 4 : 0;
    }
    if (sub === 'canary') {
      const o = options(rest, ['--config', '--task', '--reference', '--fixtures'], ['--keep']);
      if (typeof o['--config'] !== 'string') throw new UsageError('Give --config.');
      for (const flag of ['--reference', '--fixtures']) {
        if (o[flag] !== undefined && o['--task'] === undefined) throw new UsageError(`${flag} needs --task.`);
      }
      const config = loadRunnerConfig(o['--config']);
      const task = typeof o['--task'] === 'string' ? loadRunTask(o['--task']) : undefined;
      const workDir = mkdtempSync(join(tmpdir(), 'agentkit-canary-'));
      try {
        const verdicts = task
          ? await runTaskCanary(config, workDir, task, {
              extraTargets: typeof o['--fixtures'] === 'string' ? [o['--fixtures']] : [],
              reference: typeof o['--reference'] === 'string' ? o['--reference'] : undefined,
            })
          : await runCanary(config, workDir);
        for (const v of verdicts) console.log(formatCanary(v));
        const pass = verdicts.every((v) => v.verdict === 'PASS');
        console.log(`canary: ${pass ? 'PASS' : 'FAIL'}`);
        return pass ? 0 : 1;
      } finally {
        if (o['--keep']) console.log(`canary: kept ${workDir}`);
        else rmSync(workDir, { recursive: true, force: true });
      }
    }
    throw new UsageError(sub === undefined ? 'Name a run command: task, experiment or canary.' : `Unknown run command ${sub}.`);
  } catch (error) {
    if (error instanceof RunnerRefused) {
      console.error(`run: refused: ${error.message}`);
      return 3;
    }
    if (!(error instanceof RunnerError) && !(error instanceof CloneError)) throw error;
    console.error(`run: ${error.message}`);
    return 2;
  } finally {
    process.off('SIGINT', cancel);
    process.off('SIGTERM', cancel);
  }
}

async function evalCommand(args: string[]): Promise<number> {
  const validity = args[0] === 'validity';
  const rest = validity ? args.slice(1) : args;
  const values: Record<string, string> = {};
  const checks: Partial<Record<CheckName, string>> = {};
  const single = validity ? ['--task', '--repo', '--reference', '--fixtures-repo', '--fixtures-ref'] : ['--task', '--run', '--fixtures-repo', '--fixtures-ref', '--review-packet', '--policy', '--gate-checks'];
  let unsandboxed = false;
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i] as string;
    if (arg === '--unsandboxed' && !validity) {
      unsandboxed = true;
      continue;
    }
    const value = rest[i + 1];
    if (!single.includes(arg) && (validity || arg !== '--check')) throw new UsageError(`Unexpected argument ${arg}.`);
    if (value === undefined) throw new UsageError(`${arg} needs a value.`);
    i++;
    if (arg === '--check') {
      const eq = value.indexOf('=');
      const name = value.slice(0, eq) as CheckName;
      if (eq < 1 || !(name in CHECK_GATES)) throw new UsageError(`--check needs <name>=<command>, with name one of ${Object.keys(CHECK_GATES).join(', ')}.`);
      checks[name] = value.slice(eq + 1);
    } else values[arg] = value;
  }
  const need = validity ? ['--task', '--repo'] : ['--task', '--run'];
  for (const flag of need) if (values[flag] === undefined) throw new UsageError(`Give ${flag}.`);
  if (unsandboxed && values['--policy'] !== undefined) throw new UsageError('Give --policy or --unsandboxed, not both.');
  const sandbox = unsandboxed ? 'host' : values['--policy'] === undefined ? undefined : { policyFile: values['--policy'] };
  try {
    // The file names the defaults; a --check or --review-packet on the command line overrides it.
    const named = values['--gate-checks'] === undefined ? { checks: {} } : loadGateChecks(values['--gate-checks']);
    const evalOptions: EvalOptions = {
      sandbox,
      fixturesRepo: values['--fixtures-repo'],
      fixturesRef: values['--fixtures-ref'],
      checks: { ...named.checks, ...checks },
      reviewPacket: values['--review-packet'] ?? named.reviewPacket,
      ...(named.generatedOutputs ? { generatedOutputs: named.generatedOutputs } : {}),
    };
    const task = loadTask(values['--task'] as string);
    if (validity) {
      const lines = await checkValidity(task, values['--repo'] as string, { ...evalOptions, reference: values['--reference'] });
      for (const l of lines) console.log(`${l.verdict} ${l.text}`);
      const valid = lines.every((l) => l.verdict === 'PASS');
      console.log(`validity: ${valid ? 'VALID' : 'INVALID'}`);
      return valid ? 0 : 1;
    }
    const { outcome, notes } = await evaluateRun(task, values['--run'] as string, evalOptions);
    for (const note of notes) console.log(`eval: note: ${note}`);
    console.log(`eval: ${outcome.status}${outcome.failure_reason ? `: ${outcome.failure_reason}` : ''} (visual review ${outcome.visual_review})`);
    return outcome.status === 'accepted' ? 0 : 1;
  } catch (error) {
    if (error instanceof EvalRefused) {
      console.error(`eval: refused: ${error.message}`);
      return 3;
    }
    if (!(error instanceof EvalError)) throw error;
    console.error(`eval: ${error.message}`);
    return 2;
  }
}

function ledgerCommand(args: string[]): number {
  const [sub, ...rest] = args;
  if (sub !== 'path' && sub !== 'read') throw new UsageError(sub === undefined ? 'Name a ledger command: path or read.' : `Unknown ledger command ${sub}.`);
  let configFile: string | undefined;
  let ledgerArgs: string[] = [];
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (arg === '--config') {
      configFile = rest[++i];
      if (configFile === undefined) throw new UsageError('--config needs a value.');
    } else if (arg === '--' && sub === 'read') {
      ledgerArgs = rest.slice(i + 1);
      break;
    } else throw new UsageError(`Unexpected argument ${arg}.`);
  }
  try {
    const command = resolveLedgerCommand(configFile);
    console.log(sub === 'path' ? command : JSON.stringify(readLedger(command, ledgerArgs), null, 2));
    return 0;
  } catch (error) {
    if (!(error instanceof LedgerError)) throw error;
    console.error(`ledger: ${error.message}`);
    return 1;
  }
}

/** M22: one line per start or stop of an operator intervention, in the run's raw folder. */
function operatorCommand(args: string[]): number {
  const [event, runDir, ...rest] = args;
  if ((event !== 'start' && event !== 'stop') || !runDir) throw new UsageError('Give start or stop, and the run folder.');
  const o = options(rest, ['--note']);
  const file = join(runDir, 'raw', 'operator.jsonl');
  if (!existsSync(join(runDir, 'raw'))) throw new UsageError(`${runDir} has no raw folder.`);
  const events = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter((l) => l.trim() !== '').map((l) => (JSON.parse(l) as { event: string }).event) : [];
  const open = events.filter((e) => e === 'start').length > events.filter((e) => e === 'stop').length;
  if (event === 'start' && open) throw new UsageError('An intervention is already being timed: stop it first.');
  if (event === 'stop' && !open) throw new UsageError('No intervention is being timed: start one first.');
  appendFileSync(file, `${JSON.stringify({ event, at: new Date().toISOString(), ...(typeof o['--note'] === 'string' ? { note: o['--note'] } : {}) })}\n`);
  console.log(`operator: ${event} recorded in ${file}`);
  return 0;
}

async function collectCommand(args: string[]): Promise<number> {
  const [sub, dir, ...rest] = args;
  if (sub !== 'capture' && sub !== 'rebuild') throw new UsageError(sub === undefined ? 'Name a collect command: capture or rebuild.' : `Unknown collect command ${sub}.`);
  if (dir === undefined || dir.startsWith('--')) throw new UsageError(sub === 'capture' ? 'Name the run folder.' : 'Name the raw folder.');
  const o = options(rest, sub === 'capture' ? ['--config'] : ['--out']);
  try {
    if (sub === 'capture' && typeof o['--config'] !== 'string') throw new UsageError('Give --config.');
    const result = sub === 'capture' ? await captureRun(dir, o['--config'] as string) : writeRunRecord(dir, o['--out'] as string | undefined);
    for (const e of result.errors) console.log(`collect: ${e}`);
    const r = result.record.reconciliation as { flagged: boolean; generated: { difference: number } | null; input: { difference: number } | null; unavailable_reason?: string } | undefined;
    if (r) {
      console.log(r.unavailable_reason
        ? `reconcile: unavailable: ${r.unavailable_reason}`
        : `reconcile: ${r.flagged ? 'FLAGGED' : 'ok'} (generated ${r.generated?.difference}, input ${r.input?.difference}; tolerance ${RECONCILE_TOLERANCE})`);
    }
    console.log(result.file ? `collect: wrote ${result.file}` : `collect: incomplete, nothing written (${result.errors.length} problem(s))`);
    return result.file ? 0 : 1;
  } catch (error) {
    if (error instanceof CollectRefused) {
      console.error(`collect: refused: ${error.message}`);
      return 3;
    }
    if (!(error instanceof CollectError)) throw error;
    console.error(`collect: ${error.message}`);
    return 2;
  }
}

/** Split arguments into flag values, switches and positional arguments. */
function parseArgs(args: string[], flags: string[], switches: string[] = []): { o: Record<string, string | true>; positional: string[] } {
  const o: Record<string, string | true> = {};
  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (switches.includes(arg)) o[arg] = true;
    else if (flags.includes(arg)) {
      const value = args[++i];
      if (value === undefined) throw new UsageError(`${arg} needs a value.`);
      o[arg] = value;
    } else if (arg.startsWith('--')) throw new UsageError(`Unexpected argument ${arg}.`);
    else positional.push(arg);
  }
  return { o, positional };
}

const EVIDENCE_FLAGS: Record<string, [string[], string[]]> = {
  manifest: [[], []],
  verify: [['--manifest', '--log'], []],
  archive: [['--to', '--class'], []],
  retain: [['--outcomes', '--log', '--days', '--now'], ['--apply']],
  scan: [['--config', '--repo'], ['--staged']],
};

function evidenceCommand(args: string[]): number {
  const [sub, ...rest] = args;
  const spec = sub === undefined ? undefined : EVIDENCE_FLAGS[sub];
  if (spec === undefined) throw new UsageError(sub === undefined ? 'Name an evidence command: manifest, verify, archive, retain or scan.' : `Unknown evidence command ${sub}.`);
  const { o, positional } = parseArgs(rest, ...spec);
  try {
    if (sub === 'manifest' || sub === 'verify' || sub === 'archive' || sub === 'retain') {
      const [dir] = positional;
      if (dir === undefined || positional.length > 1) throw new UsageError(`evidence ${sub} takes one folder.`);
      if (sub === 'manifest') {
        writeManifest(dir, EVIDENCE_FOLDERS, `agentkit evidence manifest ${dir.split('/').filter(Boolean).pop()}`);
        console.log(`evidence: wrote ${dir}/manifest.json`);
        return 0;
      }
      if (sub === 'verify') {
        const mismatches = verifyManifest(dir, o['--manifest'] as string | undefined);
        for (const m of mismatches) console.log(`${m.kind} ${m.path}: ${m.detail}`);
        if (typeof o['--log'] === 'string') logVerification(o['--log'], dir, mismatches);
        console.log(mismatches.length === 0 ? 'verify: OK' : `verify: MISMATCH (${mismatches.length})`);
        return mismatches.length === 0 ? 0 : 1;
      }
      if (sub === 'archive') {
        if (typeof o['--to'] !== 'string' || typeof o['--class'] !== 'string') throw new UsageError('Give --to and --class.');
        const archived = archiveRun(dir, o['--to'], o['--class']);
        console.log(`archive: ${archived.dir} manifest sha256 ${archived.manifest_sha256}`);
        return 0;
      }
      if (typeof o['--outcomes'] !== 'string' || typeof o['--log'] !== 'string') throw new UsageError('Give --outcomes and --log.');
      const now = typeof o['--now'] === 'string' ? new Date(o['--now']) : new Date();
      if (Number.isNaN(now.getTime())) throw new UsageError(`--now ${o['--now']} is not a date.`);
      const outcomes = readJson(o['--outcomes']) as Outcomes;
      const due = retain(dir, outcomes, { log: o['--log'], now, apply: o['--apply'] === true, days: o['--days'] === undefined ? undefined : Number(o['--days']) });
      if (o['--apply'] === true) ensureRetentionLog(o['--log']);
      for (const d of due) console.log(`${o['--apply'] ? 'deleted' : 'due'} ${d.run_id} (${d.experiment_id}, outcome ${d.outcome_date})`);
      console.log(`retain: ${due.length} run(s) ${o['--apply'] ? 'deleted and logged' : 'due; nothing deleted without --apply'}`);
      return 0;
    }
    if (sub === 'scan') {
      if (typeof o['--config'] !== 'string') throw new UsageError('Give --config.');
      const rules = loadScanRules(o['--config']);
      let files: { path: string; text: string }[];
      if (o['--staged'] === true) {
        if (positional.length > 0) throw new UsageError('Give --staged or files, not both.');
        const repo = typeof o['--repo'] === 'string' ? o['--repo'] : '.';
        const git = (gitArgs: string[]) => spawnSync('git', ['-C', repo, ...gitArgs], { maxBuffer: 256 * 1024 * 1024 });
        const names = git(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR']);
        if (names.status !== 0) throw new EvidenceError(`git diff --cached failed in ${repo}: ${names.stderr.toString().trim()}`);
        files = names.stdout.toString().split('\0').filter(Boolean).map((path) => ({ path, text: git(['show', `:${path}`]).stdout.toString('latin1') }));
      } else {
        if (positional.length === 0) throw new UsageError('Name the files to scan, or give --staged.');
        files = positional.map((path) => ({ path, text: readFileSync(path, 'latin1') }));
      }
      const findings = scanEvidence(files, rules);
      for (const f of findings) console.log(`${f.path}:${f.line} ${f.rule}: ${f.detail}`);
      console.log(findings.length === 0 ? `scan: ${files.length} file(s), no findings` : `scan: ${findings.length} finding(s); the commit must not include them`);
      return findings.length === 0 ? 0 : 1;
    }
    throw new UsageError(`Unknown evidence command ${sub}.`);
  } catch (error) {
    if (!(error instanceof EvidenceError)) throw error;
    console.error(`evidence: ${error.message}`);
    return 2;
  }
}

function traceCheckCommand(args: string[]): number {
  const lists: Record<string, string[]> = { '--defs': [], '--prefix': [], '--external': [], '--cite': [] };
  let trace: string | undefined;
  // A list flag takes every value up to the next flag (`--cite a.md b.md`), or one value per use.
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (!(arg in lists) && arg !== '--trace') throw new UsageError(`Unexpected argument ${arg}.`);
    const values: string[] = [];
    while (i + 1 < args.length && !(args[i + 1] as string).startsWith('--') && (arg !== '--trace' || values.length === 0)) values.push(args[++i] as string);
    if (values.length === 0) throw new UsageError(`${arg} needs a value.`);
    if (arg === '--trace') trace = values[0];
    else lists[arg]?.push(...values);
  }
  if (trace === undefined || lists['--defs']?.length === 0 || lists['--prefix']?.length === 0) throw new UsageError('Give --defs, --trace and --prefix.');
  const read = (path: string) => {
    try {
      return { path, text: readFileSync(path, 'utf8') };
    } catch (error) {
      throw new UsageError(`Cannot read ${path}: ${(error as Error).message}`);
    }
  };
  const result = traceCheck({
    defs: (lists['--defs'] as string[]).map(read),
    trace: read(trace),
    prefixes: lists['--prefix'] as string[],
    external: lists['--external'],
    cite: (lists['--cite'] as string[]).map(read),
  });
  for (const id of result.missing) console.log(`missing ${id}`);
  for (const u of result.undefined) console.log(`undefined ${u.id} ${u.where}`);
  console.log(`trace-check: ${result.defined.length} defined, ${result.missing.length} missing, ${result.undefined.length} undefined`);
  return result.missing.length === 0 && result.undefined.length === 0 ? 0 : 1;
}

function analyseCommand(args: string[]): number {
  const single = ['--runs', '--thresholds', '--pf', '--prior', '--tasks-dir', '--out', '--defer'];
  const values: Record<string, string> = {};
  const attest: Record<string, string> = {};
  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const value = args[++i];
    if (!single.includes(arg) && arg !== '--attest') throw new UsageError(`Unexpected argument ${arg}.`);
    if (value === undefined) throw new UsageError(`${arg} needs a value.`);
    if (arg === '--attest') {
      const eq = value.indexOf('=');
      if (eq < 1 || !/^G-H(9|10)$/.test(value.slice(0, eq))) throw new UsageError('--attest needs G-H9=<evidence> or G-H10=<evidence>.');
      attest[value.slice(0, eq)] = value.slice(eq + 1);
    } else values[arg] = value;
  }
  if (positional.length !== 1 || values['--runs'] === undefined || values['--thresholds'] === undefined) throw new UsageError('Name one experiment file and give --runs and --thresholds.');
  try {
    const { results, files } = analyseExperiment({
      experimentFile: positional[0] as string,
      runsDir: values['--runs'],
      thresholdsFile: values['--thresholds'],
      pfDir: values['--pf'],
      priorDir: values['--prior'],
      tasksDir: values['--tasks-dir'],
      outDir: values['--out'],
      attest,
      defer: values['--defer'],
    });
    for (const g of results.gates.filter((x) => x.verdict !== 'n/a')) console.log(`${g.verdict} ${g.gate}`);
    console.log(results.outcome ? `analyse ${results.experiment_id}: ${results.outcome.decision}: ${results.outcome.reason}` : `analyse ${results.experiment_id}: BASELINE, NOT A DECISION: ${results.runs.length} run(s), ${results.not_executed.length} not executed`);
    for (const f of files) console.log(`wrote ${f}`);
    return 0;
  } catch (error) {
    if (error instanceof AnalyseRefused) {
      console.error(`analyse: refused: ${error.message}`);
      return 3;
    }
    throw error;
  }
}

async function preflightCommand(args: string[]): Promise<number> {
  const { o, positional } = parseArgs(args, ['--profile', '--config', '--out', '--id']);
  if (positional.length > 0) throw new UsageError(`Unexpected argument ${positional[0]}.`);
  if (typeof o['--profile'] !== 'string' || typeof o['--config'] !== 'string') throw new UsageError('Give --profile and --config.');
  try {
    const config = loadRunnerConfig(o['--config']);
    const id = (o['--id'] as string | undefined) ?? `pf-${new Date().toISOString().slice(0, 10)}`;
    const { dir, record } = await runPreflight(config, o['--profile'], (o['--out'] as string | undefined) ?? config.runs_dir, id, (line) => console.log(line));
    for (const [key, item] of Object.entries(record.items)) console.log(`${item.verdict} (${key}) ${item.detail}`);
    const selftest = record.selftest as { pass: number; fail: number };
    console.log(`${selftest.fail === 0 ? 'PASS' : 'FAIL'} selftest: ${selftest.pass} pass, ${selftest.fail} fail`);
    console.log(`preflight: ${record.verdict} (${dir}/pf.json)`);
    return record.verdict === 'PASS' ? 0 : 1;
  } catch (error) {
    if (error instanceof PreflightError || error instanceof RunnerError || error instanceof PolicyError) {
      console.error(`preflight: ${error.message}`);
      return 2;
    }
    throw error;
  }
}

async function main(argv: string[]): Promise<number> {
  const [command, ...args] = argv;
  try {
    if (command === 'lint-boundary') return lintBoundaryCommand(args);
    if (command === 'isolate') return await isolateCommand(args);
    if (command === 'run') return await runCommand(args);
    if (command === 'eval') return await evalCommand(args);
    if (command === 'ledger') return ledgerCommand(args);
    if (command === 'collect') return await collectCommand(args);
    if (command === 'operator') return operatorCommand(args);
    if (command === 'evidence') return evidenceCommand(args);
    if (command === 'trace-check') return traceCheckCommand(args);
    if (command === 'analyse') return analyseCommand(args);
    if (command === 'preflight') return await preflightCommand(args);
    if (command === 'validate') return validateCommand(args);
    if (command === 'schema-check') return schemaCheckCommand(args);
    throw new UsageError(command === undefined ? 'Name a command.' : `Unknown command ${command}.`);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\n\n${USAGE}`);
    return 2;
  }
}

process.exitCode = await main(process.argv.slice(2));

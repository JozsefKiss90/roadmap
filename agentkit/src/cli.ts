import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lintBoundary } from './boundary/lint.ts';
import { CHECK_GATES, EvalError, EvalRefused, checkValidity, evaluateRun, loadTask, type CheckName, type EvalOptions } from './eval/evaluate.ts';
import { LedgerError, readLedger, resolveLedgerCommand } from './collect/ledger.ts';
import { PolicyError, loadPolicy } from './run/isolate.ts';
import { formatVerdict, runSelftest } from './run/isolate-selftest.ts';
import { formatCanary, runCanary } from './run/canary.ts';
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
  agentkit run experiment --config <runner.json> --experiment <experiment.json> --tasks-dir <dir>
  agentkit run canary --config <runner.json> [--keep]
  agentkit eval --task <task.json> --run <run-dir> (--policy <policy.json> | --unsandboxed) [--fixtures-repo <repo> --fixtures-ref <ref>]
                [--check <name>=<command>]... [--review-packet <command>]
  agentkit eval validity --task <task.json> --repo <repo> [--reference <commit>] [--fixtures-repo <repo> --fixtures-ref <ref>]
  agentkit ledger path [--config <config.json>]
  agentkit ledger read [--config <config.json>] [-- <ledger arguments>...]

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
  run canary     plants a solution outside the clone: PASS only if it is unreachable and a leak is caught
  eval           judges a finished run (after its agent exited): held-out acceptance, scope, protected files and
                 adapter checks (approval, asset-contract, geometry, prototype); writes raw/eval.json.
                 Commands run in the policy's sandbox (fixtures read-only, no endpoints); --unsandboxed runs them on the host.
                 Exit 0 accepted, 1 not accepted, 2 unusable input, 3 refused (the agent is still alive)
  eval validity  checks a task (MET-TSK-03): failures at the base, protected files intact, a reference passes
  ledger path    prints the configured token-ledger command: TOKEN_LEDGER, else ledger.command in the config
  ledger read    runs the ledger with --json and prints {command, ledger_format, commit, dirty, rows} as JSON;
                 an unknown ledger_format major version, a missing field or a ledger outside git fails (exit 1)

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
        { task, arm, runId, experimentId: o['--experiment'] as string | undefined, repetition: number('--repetition'), cohort, cacheMode, warmWindowMinutes: number('--warm-window-minutes'), contextPack, measured: o['--unmeasured'] !== true },
        { signal: controller.signal },
      );
      console.log(runLine(runId, result));
      return result.exit;
    }
    if (sub === 'experiment') {
      const o = options(rest, ['--config', '--experiment', '--tasks-dir']);
      for (const flag of ['--config', '--experiment', '--tasks-dir']) if (typeof o[flag] !== 'string') throw new UsageError(`Give ${flag}.`);
      await runExperiment(loadRunnerConfig(o['--config'] as string), o['--experiment'] as string, o['--tasks-dir'] as string, {
        signal: controller.signal,
        onRun: (runId, result) => console.log(runLine(runId, result)),
      });
      return 0;
    }
    if (sub === 'canary') {
      const o = options(rest, ['--config'], ['--keep']);
      if (typeof o['--config'] !== 'string') throw new UsageError('Give --config.');
      const config = loadRunnerConfig(o['--config']);
      const workDir = mkdtempSync(join(tmpdir(), 'agentkit-canary-'));
      try {
        const verdicts = await runCanary(config, workDir);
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
    if (!(error instanceof RunnerError)) throw error;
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
  const single = validity ? ['--task', '--repo', '--reference', '--fixtures-repo', '--fixtures-ref'] : ['--task', '--run', '--fixtures-repo', '--fixtures-ref', '--review-packet', '--policy'];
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
  const evalOptions: EvalOptions = { sandbox, fixturesRepo: values['--fixtures-repo'], fixturesRef: values['--fixtures-ref'], checks, reviewPacket: values['--review-packet'] };
  try {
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

async function main(argv: string[]): Promise<number> {
  const [command, ...args] = argv;
  try {
    if (command === 'lint-boundary') return lintBoundaryCommand(args);
    if (command === 'isolate') return await isolateCommand(args);
    if (command === 'run') return await runCommand(args);
    if (command === 'eval') return await evalCommand(args);
    if (command === 'ledger') return ledgerCommand(args);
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

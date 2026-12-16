import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { runPreflight } from '../../../agentkit/src/preflight/preflight.ts';
import { runTask, loadArm, loadRunnerConfig } from '../../../agentkit/src/run/runner.ts';
import { evaluateRun } from '../../../agentkit/src/eval/evaluate.ts';
import { validateDocument } from '../../../agentkit/src/schema/schemas.ts';
import { check, child, git, hash, json, pins, root, verify } from './profile.mjs';
import { compile } from './packet.mjs';
import { dispatch } from './dispatch.mjs';
import { initial } from './gate.mjs';
import { accept, approval, atomic, checkpointFiles, load, receipt, restore, save, snapshot, verifyCapture, verifyReceipt } from './checkpoint.mjs';
import { review } from './review.mjs';

const storage = join(homedir(), '.local/state/token-optimisation/jlcp');
const script = fileURLToPath(import.meta.url);
const policyFile = join(child, 'policy.json');
const armFile = join(child, 'arm.json');

function frozen() {
  execFileSync('sha256sum', ['-c', '--quiet', '../../jarvis-network-panel-design/original-prototype.sha256'],
    { cwd: join(root, '.scratch/agentic-os-observability/prototype'), stdio: 'ignore' });
}

function report(dir, s) {
  const { remaining, stage, attempt } = s;
  const start = initial(stage).remaining;
  const usage = { input: start.input - remaining.input, generated: start.generated - remaining.generated };
  atomic(join(dir, `${attempt}.json`), JSON.stringify({ ...s, usage, G_H5: 'unavailable',
    elapsedMs: Date.now() - s.began, corrected: Boolean(s.corrections) }, null, 2));
}

export function binding(task) {
  check(!validateDocument('task', task).length, 'invalid compiled task');
  return { allowed: task.allowed_mutation_scope, protected: task.protected_files.sha256, taskDigest: hash(JSON.stringify(task)) };
}

function stageState(chain, variant, fingerprint, stage, base, diagnosis = '') {
  return { chain, variant, fingerprint, stage, base, diagnosis, created: new Date().toISOString(),
    ...initial(stage), next: 'admit', receipts: [], corrections: 0 };
}

async function attempt(dir, config, s, packet) {
  const arm = loadArm(armFile);
  const runDir = join(config.runs_dir, s.attempt), workspace = join(runDir, 'workspace');
  const raw = join(runDir, 'raw');
  if (s.requests) verifyReceipt(s.requests);
  const dispatched = new Set(s.requests ? json(s.requests.file) : []);
  const saveAttempt = () => {
    if (s.launched) {
      s.next = 'running';
      if (s.pending) {
        const bytes = JSON.stringify([...dispatched]);
        const file = join(dir, `${hash(bytes)}.requests.json`);
        atomic(file, bytes);
        s.requests = receipt(file);
      }
      checkpointFiles(dir, workspace, s);
    }
    save(dir, s);
  };
  const controller = await dispatch({ config, state: s, packet, dispatched, save: saveAttempt, restore: path => restore(path, s) });
  let result;
  const cancel = new AbortController();
  const interrupt = () => cancel.abort();
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  try {
    result = await runTask(config, { controller, task: packet.task, arm, sources: { arm: armFile },
      runId: s.attempt, experimentId: 'jlcp-practical', cacheMode: 'session_switch' }, { signal: cancel.signal });
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', interrupt);
    controller.close();
    // The standalone client keeps its own session database. It is not a recovery artifact.
    rmSync(join(runDir, 'home'), { recursive: true, force: true });
    frozen();
  }
  const lock = JSON.parse(readFileSync(join(raw, 'gpu-lock.jsonl'), 'utf8').trim().split('\n').at(-1));
  check(lock.event === 'released' && lock.exit === 0, 'lease release failed');
  const runner = json(join(raw, 'runner.json'));
  s.M04 = runner.measurements.M04.value;
  s.setupMs = s.launched ? s.launched - s.began : null;
  s.cleanupMs = Date.now() - Date.parse(runner.ended_at);
  if (result.exit) {
    s.reason = result.outcome.failure_reason;
    s.next = s.launched ? 'stopped' : 'blocked';
    return;
  }
  check(!s.pending && !s.missingUsage && s.firstEdit && s.settled && s.remaining.seconds >= 0 && s.verification, 'incomplete run');
  check(!readFileSync(join(raw, 'operator.jsonl'), 'utf8').trim(), 'operator intervention');
  checkpointFiles(dir, workspace, s);
  s.next = 'evaluate';
  save(dir, s);
}

async function evaluate(dir, config, s, task) {
  const runDir = join(config.runs_dir, s.attempt), workspace = join(runDir, 'workspace');
  const file = join(runDir, 'raw/eval.json');
  check(hash(snapshot(workspace, s)) === s.candidate.digest, 'candidate changed');
  if (!existsSync(file)) {
    await evaluateRun({ ...task, timeout: pins().evaluatorSeconds }, runDir, { sandbox: { policyFile } });
  }
  const result = json(file);
  frozen();
  check(hash(snapshot(workspace, s)) === s.candidate.digest, 'evaluation changed candidate');
  check(result.run_id === s.attempt && result.task_id === task.task_id &&
    result.gates['G-H2'].result === 'pass' && result.gates['G-H7'].result === 'pass' &&
    !result.index_output_changes.length && result.acceptance.length === task.evaluator.commands.length &&
    result.duration_s <= pins().evaluatorSeconds && !result.acceptance.some(r => r.timed_out), 'invalid evaluation');
  s.evaluatorSeconds = result.duration_s;
  s.receipts.push(receipt(file));
  if (result.gates['G-H1'].result === 'pass') {
    s.next = 'publish';
  } else {
    const failed = result.acceptance.find(r => r.exit !== 0);
    check(failed && !s.corrections, 'repeated failure');
    const log = readFileSync(join(runDir, 'raw', failed.log), 'utf8');
    const diagnostic = log.split('\n').find(line => /error TS\d+:|AssertionError:|^Error: /.test(line));
    check(diagnostic && !diagnostic.includes(process.env.LLAMA_API_KEY), 'no safe diagnosis');
    s.reason = diagnostic.slice(0, 400);
    s.next = 'correct';
  }
}

async function drive(dir, config, id, variant, fingerprint, decision) {
  const exists = existsSync(join(dir, 'checkpoint.json'));
  let s = exists ? load(dir, { chain: id, variant, fingerprint }) :
    stageState(id, variant, fingerprint, variant === 'D' ? '02' : '03', git('rev-parse', variant === 'D' ? '1759878' : '57b5043'));
  while (true) {
    try {
      if (s.next === 'review') {
        const start = Date.now();
        s.capture = await review(dir, config, s.commit);
        s.captureMs = Date.now() - start;
        s.next = 'awaiting_owner';
        save(dir, s);
        report(dir, s);
      }
      if (s.next === 'awaiting_owner') {
        if (!decision) return console.log('awaiting_owner', s.commit, s.capture.digest, s.capture.file);
        const approved = approval(dir, s, decision);
        if (approved) {
          s = { ...stageState(id, variant, fingerprint, '05', approved), approvedCapture: s.capture, approvedCommit: s.commit };
        } else if (s.stage === '03') {
          const file = join(dir, `${hash(decision.diagnosis)}.diagnosis`);
          atomic(file, decision.diagnosis);
          s = stageState(id, variant, fingerprint, '04', s.commit, receipt(file));
        } else {
          check(!s.corrections, 'refinement exhausted');
          s.reason = decision.diagnosis.slice(0, 400);
          s.next = 'correct';
        }
        decision = undefined;
        save(dir, s);
      }
      if (s.next === 'correct') {
        report(dir, s);
        check(!s.corrections && s.reason && !s.pending, 'correction refused');
        s.corrections++;
        s.correction = s.reason;
        s.next = 'admit';
      }
      if (s.next === 'done') return console.log(s.next, s.commit);
      if (s.next === 'stopped') throw new Error(s.reason);
      if (s.next === 'running') {
        // A killed client has no reliable end time. Never refund elapsed time on restart.
        check(s.candidate && !s.pending && s.launched, 'unrecoverable dispatch');
        s.remaining.seconds = Math.min(s.remaining.seconds, s.launchSeconds - (Date.now() - s.launched) / 1000);
        check(s.remaining.seconds > pins().reserve.seconds, 'expired checkpoint');
        const lock = readFileSync(join(config.runs_dir, s.attempt, 'raw/gpu-lock.jsonl'), 'utf8');
        const release = JSON.parse(lock.trim().split('\n').at(-1));
        check(release.event === 'released' && release.exit === 0, 'lease still open');
        s.next = 'admit';
      }
      if (s.diagnosis) verifyReceipt(s.diagnosis);
      const packet = compile(s.stage, s.base, s.variant, s.diagnosis ? readFileSync(s.diagnosis.file, 'utf8') : '', s.correction);
      const current = binding(packet.task);
      if ((!s.corrections && s.taskDigest) || s.next === 'publish' || s.next === 'evaluate') {
        check(Object.entries(current).every(([k, v]) => isDeepStrictEqual(s[k], v)), 'packet changed');
      }
      if (['admit', 'blocked'].includes(s.next)) {
        Object.assign(s, current, { attempt: `jlcp-${randomUUID()}`, began: Date.now(), launched: null,
          launchSeconds: s.remaining.seconds, next: 'admit', reason: null, canary: null });
        save(dir, s);
        frozen();
        check(process.env.LLAMA_API_KEY?.trim(), 'missing credential');
        await attempt(dir, config, s, packet);
        save(dir, s);
      }
      if (s.next === 'evaluate') {
        await evaluate(dir, config, s, packet.task);
        save(dir, s);
      }
      if (s.next === 'publish') {
        if (s.stage === '05') verifyCapture(s.approvedCapture, s.approvedCommit);
        s.commit = accept(dir, s);
        s.next = variant === 'D' && s.stage === '02' ? 'advance' :
          variant === 'D' && s.stage !== '05' ? 'review' : 'done';
        save(dir, s);
      }
      report(dir, s);
      if (s.next === 'advance') {
        s = stageState(id, variant, fingerprint, '03', s.commit);
        save(dir, s);
      } else if (s.next === 'blocked' || s.next === 'stopped') throw new Error(s.reason);
    } catch (error) {
      if (s.attempt && ['admit', 'running', 'evaluate', 'blocked', 'stopped'].includes(s.next)) {
        s.next = s.launched ? 'stopped' : 'blocked';
        s.reason ??= reason(error);
        save(dir, s);
        report(dir, s);
      }
      throw error;
    }
  }
}

function reason(error) {
  const message = error.message;
  for (const match of ['another boot', 'another isolation policy', 'GPU lock refused', 'cannot read the PF record']) {
    if (message.includes(match)) return match;
  }
  return /^[a-zA-Z0-9 ._:,-]{1,100}$/.test(message) ? message : 'controller error';
}

async function main([command, id, variant, decisionFile]) {
  const admission = randomUUID();
  const log = join(storage, `${admission}.json`);
  atomic(log, JSON.stringify({ admission, status: 'checking' }));
  try {
    check(process.env.JLCP_REPLAY_AUTHORISED === '1', 'execution suspended');
    const fingerprint = await verify();
    const config = loadRunnerConfig(join(child, 'runner.json'));
    if (command === 'preflight') {
      process.env.LLAMA_API_KEY = 'offline-preflight-stub';
      const result = await runPreflight(config, child, join(storage, 'pf'), admission);
      check(result.record.verdict === 'PASS', 'preflight refused');
      mkdirSync(join(storage, 'pf/current'), { recursive: true });
      atomic(config.preflight, readFileSync(join(result.dir, 'pf.json')));
    } else {
      check(command === 'run' && /^[a-zA-Z0-9_-]{1,40}$/.test(id) && /^[ABCD]$/.test(variant), 'expected run CHAIN A-D');
      const dir = join(storage, `chain-${id}`);
      mkdirSync(dir, { recursive: true });
      await drive(dir, config, id, variant, fingerprint, decisionFile ? json(decisionFile) : undefined);
    }
    atomic(log, JSON.stringify({ admission, id, variant, status: 'complete' }));
  } catch (error) {
    atomic(log, JSON.stringify({ admission, status: 'refused', reason: reason(error) }));
    console.error(admission, reason(error));
    process.exitCode = 1;
  }
}

if (process.argv[1] === script) {
  process.umask(0o077);
  mkdirSync(storage, { recursive: true });
  if (process.argv[2] === '--locked' && process.env.JLCP_LOCK_PID === String(process.ppid)) {
    await main(process.argv.slice(3));
  } else {
    const result = spawnSync('flock', ['-n', '-F', join(storage, 'controller.lock'), process.execPath, script, '--locked', ...process.argv.slice(2)],
      { stdio: 'inherit', env: { ...process.env, JLCP_LOCK_PID: String(process.pid) } });
    process.exitCode = result.status ?? 1;
  }
}

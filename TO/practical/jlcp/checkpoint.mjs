import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { check, git, hash, json, root } from './profile.mjs';
import { scopedFile } from './gate.mjs';

export function atomic(file, data) {
  const tmp = `${file}.${randomUUID()}`;
  writeFileSync(tmp, data, { mode: 0o600, flag: 'wx', flush: true });
  renameSync(tmp, file);
}

export function save(dir, state) {
  const body = JSON.stringify(state);
  const record = JSON.stringify({ version: 1, digest: hash(body), state });
  check(Buffer.byteLength(record) <= 8192, 'oversize checkpoint');
  atomic(join(dir, 'checkpoint.json'), record);
}

export function load(dir, binding) {
  const { state, version, digest } = json(join(dir, 'checkpoint.json'));
  check(version === 1 && hash(JSON.stringify(state)) === digest, 'damaged checkpoint');
  check(Object.entries(binding).every(([k, v]) => isDeepStrictEqual(state[k], v)), 'stale checkpoint');
  check(!state.pending && !state.missingUsage && !state.compactions, 'unreconciled usage');
  for (const receipt of state.receipts) verifyReceipt(receipt);
  if (state.approvedCapture) verifyCapture(state.approvedCapture, state.approvedCommit);
  if (state.candidate) verifyReceipt(state.candidate);
  return state;
}

export const receipt = file => ({ file, digest: hash(readFileSync(file)) });
export const verifyReceipt = item => check(receipt(item.file).digest === item.digest, 'stale receipt');

export function snapshot(workspace, state) {
  const files = {};
  for (const path of state.allowed) {
    const file = join(workspace, scopedFile(workspace, path));
    if (!existsSync(file)) continue;
    const stat = lstatSync(file);
    check(stat.isFile() && stat.size <= 1024 ** 2 && stat.nlink === 1 && !(stat.mode & 0o111), 'invalid candidate file');
    const content = readFileSync(file, 'utf8');
    check(!/approvedVersion\s*:\s*['"`]|status\s*:\s*['"`]approved/.test(content), 'unauthorised approval');
    files[path] = content;
  }
  for (const [path, digest] of Object.entries(state.protected)) {
    check(hash(readFileSync(join(workspace, scopedFile(workspace, path)))) === digest, 'protected drift');
  }
  return JSON.stringify(files);
}

export function checkpointFiles(dir, workspace, state) {
  const bytes = snapshot(workspace, state);
  const file = join(dir, `${hash(bytes)}.patch.json`);
  atomic(file, bytes);
  state.candidate = receipt(file);
}

export function restore(workspace, state) {
  if (!state.candidate) return;
  verifyReceipt(state.candidate);
  for (const [path, content] of Object.entries(json(state.candidate.file))) {
    check(state.allowed.includes(path), 'candidate scope');
    const file = join(workspace, scopedFile(workspace, path));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  check(hash(snapshot(workspace, state)) === state.candidate.digest, 'restore mismatch');
}

// Use a disposable index and a compare-and-swap ref. No agent-controlled Git metadata,
// hooks, working branch, or unreviewed files participate in the commit.
export function publish(dir, state, files, purpose, repo = root) {
  const index = join(dir, `index-${randomUUID()}`);
  const env = { ...process.env, GIT_INDEX_FILE: index, GIT_AUTHOR_DATE: state.created, GIT_COMMITTER_DATE: state.created,
    GIT_AUTHOR_NAME: 'JLCP controller', GIT_AUTHOR_EMAIL: 'jlcp@localhost',
    GIT_COMMITTER_NAME: 'JLCP controller', GIT_COMMITTER_EMAIL: 'jlcp@localhost' };
  const run = (args, input) => execFileSync('git', args, { cwd: repo, input, env, encoding: 'utf8' }).trim();
  const ref = `refs/jlcp/${state.chain}/${purpose}`;
  try {
    run(['read-tree', state.base]);
    for (const [path, content] of Object.entries(files)) {
      check(state.allowed.includes(path), 'commit scope');
      const oid = run(['hash-object', '-w', '--stdin'], content);
      run(['update-index', '--add', '--cacheinfo', '100644', oid, path]);
    }
    const tree = run(['write-tree']);
    check(tree !== run(['rev-parse', `${state.base}^{tree}`]), 'empty candidate');
    const commit = run(['commit-tree', tree, '-p', state.base, '-m', `JLCP ${state.chain} ${purpose}`]);
    const previous = run(['for-each-ref', '--format=%(objectname)', ref]);
    if (!previous) run(['update-ref', ref, commit, '0'.repeat(40)]);
    else check(previous === commit, 'conflicting publication');
    return commit;
  } finally { rmSync(index, { force: true }); }
}

export function accept(dir, state) {
  check(state.next === 'publish' && state.receipts.length && !state.pending && !state.missingUsage, 'not evaluated');
  const evidence = state.receipts.at(-1);
  verifyReceipt(evidence);
  const result = json(evidence.file);
  check(result.run_id === state.attempt && result.sandboxed && result.outcome.status === 'accepted' &&
    ['G-H1', 'G-H2'].every(g => result.gates[g].result === 'pass') &&
    result.acceptance.length >= 2 && result.acceptance.every(r => r.exit === 0) &&
    result.changed_files.length && result.changed_files.every(f => state.allowed.includes(f)) &&
    !result.index_output_changes.length, 'incomplete evaluation');
  verifyReceipt(state.candidate);
  const files = json(state.candidate.file);
  check(state.allowed.every(file => Object.hasOwn(files, file)), 'missing output');
  return publish(dir, state, files, `${state.stage}-${state.attempt}`);
}

export function verifyCapture(manifest, commit) {
  verifyReceipt(manifest);
  const capture = json(manifest.file);
  check(capture.commit === commit && capture.files.length >= 7, 'capture mismatch');
  for (const file of capture.files) verifyReceipt(file);
}

export function approval(dir, state, decision) {
  check(state.next === 'awaiting_owner' && decision.commit === state.commit &&
    decision.digest === state.capture.digest && ['approved', 'rejected'].includes(decision.verdict), 'owner binding');
  verifyCapture(state.capture, state.commit);
  if (decision.verdict === 'rejected') {
    check(decision.diagnosis?.trim() && Buffer.byteLength(decision.diagnosis) <= 4000, 'diagnosis required');
    return null;
  }
  const path = '.scratch/rez-luminous-bipyramid/issues/04-standalone-review.md';
  const text = git('show', `${state.commit}:${path}`);
  const verdict = `Owner verdict: approved ${state.commit} ${state.capture.digest}`;
  return publish(dir, { ...state, base: state.commit, allowed: [path] },
    { [path]: `${text}\n\n## Comments\n\n${verdict}\n` }, 'owner');
}

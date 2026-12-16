import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { connect, createServer as relay } from 'node:net';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { loadArm, loadRunnerConfig, runTask } from '../../../agentkit/src/run/runner.ts';
import { admitUnderPreflight } from '../../../agentkit/src/preflight/admission.ts';
import { binding } from './controller.mjs';
import { Gate, initial } from './gate.mjs';
import { compile } from './packet.mjs';
import { child, configPath, git, json, manifest, pins, root } from './profile.mjs';
import { dispatch, effective, readiness, validateCanary } from './dispatch.mjs';
import { approval, checkpointFiles, load, publish, receipt, restore, save } from './checkpoint.mjs';

const tmp = t => {
  const dir = mkdtempSync('/tmp/opencode/jlcp-test-');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const config = loadRunnerConfig(join(child, 'runner.json'));
const arm = loadArm(join(child, 'arm.json'));
function fixture(t) {
  const workspace = tmp(t);
  const state = { ...initial('03'), stage: '03', variant: 'C', allowed: ['src/factory.ts'], protected: {}, receipts: [] };
  mkdirSync(join(workspace, 'src'));
  const gate = new Gate({ state, workspace, save() {}, reserve: pins().reserve });
  return { workspace, state, gate };
}
const call = (id, name = 'read', data = { path: 'src/factory.ts' }) =>
  ({ id: String(id), type: 'function', function: { name, arguments: JSON.stringify(data) } });

test('pinned manifests and historical packets preserve scope, predicates, isolated launch', async () => {
  assert.deepEqual(manifest(), pins());
  for (const [stage, ref] of [['02', '1759878'], ['03', '57b5043'], ['04', '7a3676d']]) {
    const base = git('rev-parse', ref);
    const args = stage === '04' ? ['review diagnosis'] : [];
    const a = compile(stage, base, 'A', ...args).task;
    const c = compile(stage, base, 'C', ...args).task;
    assert.deepEqual(binding(a).protected, binding(c).protected);
    assert.deepEqual(a.evaluator, c.evaluator);
    assert.deepEqual(a.acceptance_criteria, c.acceptance_criteria);
    assert.ok(c.prompt.length < a.prompt.length);
    await assert.rejects(runTask(config, { arm, task: c, runId: 'refuse' }), /controlled arm/);
  }
});

test('refuse stale boot, policy drift, missing credentials, browser and inactive MTP', () => {
  const file = join(root, 'TO/runs/pf-JLCP1-rez-2026-12-14/pf-JLCP1-rez-2026-12-14/pf.json');
  const pf = json(file);
  const subject = { profile_sha256: pf.profile.sha256, policy_sha256: pf.policy_sha256 };
  assert.throws(() => admitUnderPreflight(file, subject, 'different'), /another boot/);
  assert.throws(() => admitUnderPreflight(file, { ...subject, policy_sha256: 'changed' }), /policy/);
  assert.throws(() => readiness('', '', []), /credential/);
  assert.throws(() => readiness('fixture', 'firefox', []), /browser/);
  assert.throws(() => readiness('fixture', '', []), /MTP/);
});

test('reservation precedes generation; cache and reasoning are counted once; no retries on missing usage', t => {
  const { gate, state } = fixture(t);
  assert.equal(gate.reserveRequest(100, 16384, 'a'), 16000);
  assert.throws(() => gate.reserveRequest(100, 1, 'b'));
  gate.settle({ prompt_tokens: 90, completion_tokens: 150, prompt_tokens_details: { cached_tokens: 80 },
    completion_tokens_details: { reasoning_tokens: 100 } });
  assert.equal(state.remaining.generated, 15850);
  assert.equal(state.remaining.input, 299910);
  assert.throws(() => gate.reserveRequest(100, 1, 'a'));
  assert.throws(() => gate.reserveRequest(80000, 1, 'b'));
  assert.equal(gate.reserveRequest(79999, 200, 'b'), 1);
  assert.throws(() => gate.settle(null));
  assert.equal(state.pending.cap, 1);
  assert.throws(() => gate.reserveRequest(1, 1, 'c'));
  const exact = fixture(t);
  exact.state.remaining.input = 100;
  assert.throws(() => exact.gate.reserveRequest(101, 2, 'x'));
  assert.equal(exact.gate.reserveRequest(100, 2, 'x'), 2);
  assert.throws(() => exact.gate.settle({ prompt_tokens: 100, completion_tokens: 2 }, true), /summary/);
  assert.equal(exact.state.summaryTokens, 2);
});

test('six reads including batches, half input, cosmetic change and scope violations', t => {
  const { gate, workspace, state } = fixture(t);
  gate.tools([1, 2, 3, 4, 5, 6].map(n => call(n)));
  assert.throws(() => gate.tools([call(7)]), /checkpoint/);
  gate.tools([call(8, 'write')]);
  writeFileSync(join(workspace, 'src/factory.ts'), '// TODO\nexport const placeholder = 1');
  assert.throws(() => gate.tools([call(9)]), /checkpoint/);
  assert.equal(state.firstEdit, null);
  writeFileSync(join(workspace, 'src/factory.ts'), 'const b = new BufferGeometry(); b.setAttribute("p",bipyramidParticles()); b.dispose()');
  gate.tools([call(10)]);
  assert.ok(state.firstEdit);
  assert.throws(() => gate.tools([call(11, 'edit', { path: 'other.ts' })]), /scope/);
  assert.throws(() => gate.tools([call(12, 'shell', { command: 'node -v' })]), /denied/);
  const other = fixture(t);
  other.state.remaining.input = 150000;
  assert.throws(() => other.gate.tools([call(1)]), /checkpoint/);
});

test('range suppression keeps changed lines, does not re-charge history', t => {
  const { workspace, state } = fixture(t);
  const file = state.allowed[0];
  writeFileSync(join(workspace, file), 'one\ntwo');
  const gate = new Gate({ workspace, state, save() {}, ranges: [{ file, start: 1, lines: ['one', 'old'] }] });
  gate.tools([call(1)]);
  const messages = [{ role: 'tool', tool_call_id: '1', content: '1: one\n2: two' }];
  gate.results(messages);
  assert.equal(messages[0].content, '2: two');
  const bytes = state.toolBytes;
  gate.results(messages);
  assert.equal(state.toolBytes, bytes);
  assert.equal(state.repeated, 1);
});

test('restore scoped bytes, reject stale evidence; deterministic commit before/after restart', t => {
  const { workspace, state } = fixture(t);
  const dir = tmp(t);
  const run = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  run('init', '-q');
  run('-c', 'user.name=fixture', '-c', 'user.email=f@test', 'commit', '-qm', 'base', '--allow-empty');
  Object.assign(state, { chain: 'fixture', base: run('rev-parse', 'HEAD'), created: new Date().toISOString() });
  writeFileSync(join(workspace, 'src/factory.ts'), 'candidate');
  checkpointFiles(dir, workspace, state);
  save(dir, state);
  const resumed = load(dir, { base: state.base });
  const rebuilt = tmp(t);
  restore(rebuilt, resumed);
  assert.equal(readFileSync(join(rebuilt, 'src/factory.ts'), 'utf8'), 'candidate');
  assert.throws(() => load(dir, { base: 'changed' }), /stale/);
  const commit = publish(dir, resumed, json(state.candidate.file), '03', dir);
  assert.equal(publish(dir, resumed, json(state.candidate.file), '03', dir), commit);
  assert.equal(run('rev-parse', 'HEAD'), state.base);
  assert.throws(() => publish(dir, state, { other: 'x' }, '04', dir), /scope/);
  const frame = join(dir, 'frame');
  writeFileSync(frame, 'a');
  const captures = join(dir, 'captures');
  writeFileSync(captures, JSON.stringify({ commit, files: Array(7).fill(receipt(frame)) }));
  Object.assign(state, { commit, next: 'awaiting_owner', capture: receipt(captures) });
  const decision = { commit, digest: state.capture.digest, verdict: 'rejected', diagnosis: 'refine' };
  assert.throws(() => approval(dir, state, { ...decision, commit: 'other' }), /binding/);
  assert.equal(approval(dir, state, decision), null);
  writeFileSync(frame, 'b');
  assert.throws(() => approval(dir, state, decision), /stale/);
});

const modelFile = pins().tools[4].path.replace(/^~/, homedir());
test('canary accepts only the configured ID or the exact pinned file and requires integer usage', () => {
  const model = 'local-qwen38';
  const reply = { model, usage: { prompt_tokens: 56, completion_tokens: 1 },
    choices: [{ message: { role: 'assistant', content: '' }, finish_reason: 'stop' }] };
  const validate = changes => validateCanary({ ...reply, ...changes }, model);
  assert.deepEqual(validate({}), { identity: 'provider-id', finish: 'stop', input: 56, generated: 1 });
  assert.deepEqual(validate({ model: modelFile }), { identity: 'pinned-file', finish: 'stop', input: 56, generated: 1 });
  for (const finish_reason of [undefined, 'tool_calls', 'content_filter']) {
    assert.throws(() => validate({ choices: [{ ...reply.choices[0], finish_reason }] }), /response mismatch/);
  }
  assert.throws(() => validate({ choices: [{ finish_reason: 'length',
    message: { role: 'assistant', tool_calls: [{}] } }] }), /response mismatch/);
  for (const other of [null, '', modelFile.split('/').at(-1), `${modelFile}.other`, `other${modelFile}`]) {
    assert.throws(() => validate({ model: other }), /canary model mismatch/);
  }
  assert.throws(() => validateCanary(reply, 'other'), /model mismatch/);
  for (const n of [undefined, 0, '56', 1.5, -1]) {
    assert.throws(() => validate({ usage: { ...reply.usage, prompt_tokens: n } }), /prompt usage/);
  }
  for (const n of [undefined, 0, '1', 2]) {
    assert.throws(() => validate({ usage: { ...reply.usage, completion_tokens: n } }), /completion usage/);
  }
  assert.throws(() => validate({ choices: [] }), /response mismatch/);
});

// Real pinned OpenCode client against an ephemeral loopback stub. No host configuration,
// inference, credentials, GPU lock or dependency on namespace support.
for (const status of [200, 401, 'interrupted', 'wrong-model', 'wrong-task-model', 'length']) test(`OpenCode isolation and provider gate (${status})`, async t => {
  const { workspace, state } = fixture(t);
  const home = tmp(t);
  cpSync(join(child, 'home'), home, { recursive: true });
  mkdirSync(join(workspace, '.git'));
  mkdirSync(join(workspace, '.opencode'));
  writeFileSync(join(workspace, '.opencode/opencode.json'), JSON.stringify({ compaction: { auto: true } }));
  writeFileSync(join(workspace, 'AGENTS.md'), 'fixture instructions');
  const env = { HOME: home, PATH: process.env.PATH, LLAMA_API_KEY: 'synthetic', OPENCODE_DISABLE_MODELS_FETCH: '1' };
  const debug = () => execFileSync('opencode', ['debug', 'config', '--standalone'], { cwd: workspace, env, encoding: 'utf8' });
  assert.throws(() => effective(JSON.parse(debug()), home), /source/);
  env.OPENCODE_DISABLE_PROJECT_CONFIG = '1';
  const docs = JSON.parse(debug());
  effective(docs, home);
  docs[0].info.permissions.push({ action: 'shell', resource: '*', effect: 'allow' });
  assert.throws(() => effective(docs, home), /mismatch/);
  const requests = [];
  const upstream = createServer(async (req, res) => {
    let data = '';
    for await (const chunk of req) data += chunk;
    const body = JSON.parse(data);
    requests.push({ path: req.url, cap: body.max_tokens });
    const reply = req.url === '/apply-template' ? { prompt: 'rendered' } : req.url === '/tokenize' ?
      { tokens: [1, 2, 3] } : { id: 'stub', model: status === 'interrupted' ? 'local-qwen38' : modelFile, created: 1,
        choices: [{ message: { role: 'assistant', content: 'ok' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 3, completion_tokens: 1 } };
    if (status === 'length' && requests.length === 1) {
      reply.choices[0] = { message: { role: 'assistant', content: '', reasoning_content: 'I' }, finish_reason: 'length' };
    }
    if (status === 'wrong-model' || (status === 'wrong-task-model' && requests.length === 4)) reply.model = '/untrusted/other.gguf';
    if (reply.choices && (requests.length === 4 || requests.length === 7)) {
      const tool = requests.length === 4 ? call('read1', 'read', { path: join(workspace, 'AGENTS.md') }) :
        call('write1', 'write', { path: join(workspace, 'src/factory.ts'),
          content: 'const b = new BufferGeometry(); b.setAttribute("p",bipyramidParticles()); b.dispose()' });
      reply.choices[0] = { message: { role: 'assistant', content: null, tool_calls: [tool] }, finish_reason: 'tool_calls' };
    }
    if (status === 'interrupted' && requests.length === 4) {
      res.writeHead(200, { 'content-type': 'application/json', 'content-length': 100 });
      res.write('{"choices":');
      setImmediate(() => res.destroy());
    } else res.writeHead(status === 401 ? 401 : 200, { 'content-type': 'application/json' }).end(JSON.stringify(reply));
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  t.after(() => upstream.close());
  const packet = { task: { prompt: 'fixture instructions\nimplementation task' }, instructions: 'fixture instructions' };
  const client = async input => {
    const proc = spawn(arm.command[0], arm.command.slice(1), { cwd: workspace, env, timeout: 10000 });
    proc.stdin.end(input);
    proc.stdout.resume();
    proc.stderr.resume();
    return (await once(proc, 'close'))[0];
  };
  const sandbox = async (_policy, _paths, _relay, command, { input }) => {
    if (input) return { status: await client(input), stdout: '' };
    return { status: 0, stdout: command[0] === 'opencode' ? isolated : '' };
  };
  const isolated = debug();
  const gateway = await dispatch({ state, packet, endpoint: `http://127.0.0.1:${upstream.address().port}`,
    credential: 'synthetic', config, save() {}, restore() {}, inspect() {}, sandbox });
  t.after(() => gateway.close());
  const local = relay(socket => {
    const peer = connect(gateway.socket);
    socket.pipe(peer).pipe(socket);
    peer.on('error', () => socket.destroy());
    socket.on('error', () => peer.destroy());
  });
  local.listen(0, '127.0.0.1');
  await once(local, 'listening');
  t.after(() => local.close());
  const path = join(home, configPath.slice(5));
  writeFileSync(path, readFileSync(path, 'utf8').replace(':8081', `:${local.address().port}`));
  const prepare = gateway.prepare({ home, workspace }, '');
  if (status === 'wrong-model') {
    await assert.rejects(prepare, /canary model mismatch/);
    assert.equal(requests.length, 1);
    assert.deepEqual({ ...state.canary, ms: 0 }, { identity: 'mismatch', finish: 'stop', input: 3, generated: 1, ms: 0 });
    assert.equal(state.settled, 0);
    return;
  }
  if (status === 401) {
    await assert.rejects(prepare, /401/);
    assert.equal(requests.length, 1);
    assert.equal(state.settled, 0);
    return;
  }
  await prepare;
  assert.equal(state.canary.finish, status === 'length' ? 'length' : 'stop');
  assert.deepEqual(requests, [{ path: '/v1/chat/completions', cap: 1 }]);
  assert.equal(state.settled, 0);
  gateway.start();
  if (status === 'wrong-task-model') {
    await client(packet.task.prompt);
    assert.equal(await gateway.stop(), 'completion model mismatch');
    assert.equal(state.settled, 1);
    assert.equal(state.reads, 0);
    return;
  }
  if (status === 'interrupted') {
    await client(packet.task.prompt);
    assert.ok(await gateway.stop());
    assert.ok(state.pending);
    assert.equal(state.missingUsage, 1);
    assert.equal(requests.length, 4);
    return;
  }
  assert.equal(await client(packet.task.prompt), 0);
  assert.equal(await gateway.stop(), null);
  assert.equal(state.settled, 3);
  assert.equal(state.reads, 1);
  assert.equal(state.firstEdit.path, 'src/factory.ts');
  assert.deepEqual(requests.map(r => r.path), ['/v1/chat/completions',
    ...Array(3).fill(['/apply-template', '/tokenize', '/v1/chat/completions']).flat()]);
  assert.ok(requests.at(-1).cap <= 16000);
});

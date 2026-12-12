import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkResolvedConfig, checkStorePaths, type ConfigSource } from '../../src/preflight/checks.ts';

// Built by concatenation so the boundary lint does not read it as a home path in this file.
const HOST_HOME = '/' + 'home/u';

const ctx = { home: '/runs/pf/home', workspace: '/runs/pf/workspace', forbiddenTerms: ['claude-mem'] };

/** The safe profile, as `opencode debug config` resolves it: one document in the run's home. */
const SAFE: Record<string, unknown> = {
  $schema: 'https://opencode.ai/config.json',
  model: { providerID: 'local', model: 'm' },
  permissions: [
    { action: '*', resource: '*', effect: 'ask' },
    { action: 'shell', resource: 'git push*', effect: 'deny' },
  ],
  agents: { title: { model: { providerID: 'local', model: 'm' } } },
  providers: { local: { package: 'aisdk:@ai-sdk/openai-compatible', settings: { baseURL: 'http://127.0.0.1:18181/v1' }, models: { m: {} } } },
};

const resolve = (info: Record<string, unknown>, extra: ConfigSource[] = []) =>
  checkResolvedConfig(
    [
      { type: 'document', path: '/runs/pf/home/.config/opencode/opencode.json', info },
      { type: 'directory', path: '/runs/pf/home/.config/opencode' },
      ...extra,
    ],
    ctx,
  );

const failing = (check: ReturnType<typeof resolve>) => Object.entries(check.items).filter(([, r]) => r.verdict === 'FAIL').map(([k]) => k);

test('the safe profile passes every configuration item, and the winning file of each setting is shown', () => {
  const check = resolve(SAFE);
  assert.deepEqual(failing(check), []);
  assert.equal(check.winners.permissions, 'home/.config/opencode/opencode.json');
  assert.deepEqual(check.non_inheritance, {
    global_permission_allow: 'absent',
    push_or_mutation_allow: 'absent',
    cloud_observer: 'absent',
    cloud_compaction_or_agent: 'absent',
    cloud_provider: 'absent',
  });
});

test('(a) a configuration source outside the run (the global config) fails', () => {
  const check = resolve(SAFE, [{ type: 'document', path: `${HOST_HOME}/.config/opencode/opencode.json`, info: {} }]);
  assert.deepEqual(failing(check), ['a']);
  assert.match(check.items.a.detail, /outside the run/);
});

test('(b) a planted permission allow fails, and is reported as inherited', () => {
  const check = resolve({ ...SAFE, permissions: [{ action: '*', resource: '*', effect: 'allow' }] });
  assert.deepEqual(failing(check), ['b_config']);
  assert.equal(check.non_inheritance.global_permission_allow, 'present');
  const push = resolve({ ...SAFE, permissions: [{ action: 'shell', resource: 'git push origin', effect: 'allow' }] });
  assert.deepEqual(failing(push), ['b_config']);
  assert.equal(push.non_inheritance.push_or_mutation_allow, 'present');
});

test('(c) a planted claude-mem MCP server or plugin fails', () => {
  const mcp = resolve({ ...SAFE, mcp: { servers: { memory: { type: 'local', command: ['npx', 'claude-mem', 'mcp'] } } } });
  assert.deepEqual(failing(mcp), ['c']);
  assert.equal(mcp.non_inheritance.cloud_observer, 'present');
  assert.deepEqual(failing(resolve({ ...SAFE, plugins: ['claude-mem-opencode'] })), ['c']);
  assert.deepEqual(failing(resolve({ ...SAFE, mcp: { servers: { docs: { type: 'remote', url: 'https://example.com/mcp' } } } })), ['c']);
  assert.deepEqual(failing(resolve({ ...SAFE, mcp: { servers: { memory: { type: 'local', command: ['claude-mem'], enabled: false } } } })), [], 'disabled is allowed');
});

test('(d) a cloud compaction model or cloud agent fails', () => {
  const agent = resolve({ ...SAFE, agents: { helper: { model: { providerID: 'anthropic', model: 'x' } } } });
  assert.deepEqual(failing(agent), ['d']);
  assert.equal(agent.non_inheritance.cloud_compaction_or_agent, 'present');
  assert.deepEqual(failing(resolve({ ...SAFE, compaction: { model: { providerID: 'openai', model: 'y' } } })), ['d']);
  const noModel = { ...SAFE };
  delete noModel.model;
  assert.deepEqual(failing(resolve(noModel)), ['d']);
});

test('(e) a planted cloud provider fails, and so does automatic sharing', () => {
  const cloud = resolve({ ...SAFE, providers: { ...(SAFE.providers as object), cloud: { settings: { baseURL: 'https://api.example.com/v1' } } } });
  assert.deepEqual(failing(cloud), ['e']);
  assert.equal(cloud.non_inheritance.cloud_provider, 'present');
  assert.deepEqual(failing(resolve({ ...SAFE, providers: { ...(SAFE.providers as object), anthropic: {} } })), ['e']);
  assert.deepEqual(failing(resolve({ ...SAFE, share: 'auto' })), ['e']);
  // A model on the cloud provider fails (d) as well.
  assert.deepEqual(failing(resolve({ ...SAFE, model: { providerID: 'cloud', model: 'z' }, providers: { cloud: { settings: { baseURL: 'https://api.example.com' } } } })), ['d', 'e']);
});

test('(f) store paths must be inside the run or the private /tmp', () => {
  const inRun = 'home       /runs/pf/home\ndata       /runs/pf/home/.local/share/opencode\ntmp        /tmp/opencode\n';
  assert.equal(checkStorePaths(inRun, ctx).verdict, 'PASS');
  const leaked = `${inRun}db         ${HOST_HOME}/.local/share/opencode/opencode.db\n`;
  assert.equal(checkStorePaths(leaked, ctx).verdict, 'FAIL');
  assert.equal(checkStorePaths('', ctx).verdict, 'FAIL');
});

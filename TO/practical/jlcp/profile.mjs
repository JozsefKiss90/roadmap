// Materialise the child from the audited parent; never refresh hashes during admission.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createReadStream, readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

export const root = fileURLToPath(new URL('../../../', import.meta.url));
export const child = join(root, 'TO/profiles/JLCP1.1');
const parent = join(root, 'TO/profiles/JLCP1');
export const effort = join(root, '.scratch/rez-luminous-bipyramid');
export const json = file => JSON.parse(readFileSync(file, 'utf8'));
export const hash = data => createHash('sha256').update(data).digest('hex');
export const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 16 << 20 }).toString().trimEnd();
export const check = (condition, reason) => { if (!condition) throw new Error(reason); };
export const mutation = json(join(effort, 'mutation.json'));
export const configPath = 'home/.config/opencode/opencode.json';
export const quiet = 'jlcp-typecheck';
export const pins = () => json(join(child, 'manifest.json'));
const policyFile = '.scratch/token-optimisation/isolation/workstation-policy.json';

function materialise() {
  const write = (name, value) => {
    const file = join(child, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
  };
  const source = file => json(join(parent, file));
  const config = source(configPath);
  config.permissions = config.permissions.filter(rule => !['subagent', 'shell', 'glob', 'grep'].includes(rule.action));
  for (const resource of ['graphify query *', quiet]) config.permissions.push({ action: 'shell', resource, effect: 'allow' });
  write(configPath, config);
  const policy = json(join(root, policyFile));
  policy.toolchain.push('${HOME}/.local/share/uv/tools/graphifyy', '${HOME}/.local/share/uv/python/cpython-3.13.18-linux-x86_64-gnu');
  // The graphify venv's interpreter points through uv's minor-version alias.
  // Recreate it inside Bubblewrap without mounting the host's mutable alias.
  policy.symlinks.push({ path: join(homedir(), '.local/share/uv/python/cpython-3.13-linux-x86_64-gnu'),
    target: 'cpython-3.13.18-linux-x86_64-gnu' });
  Object.assign(policy.env, { OPENCODE_DISABLE_PROJECT_CONFIG: '1', OPENCODE_DISABLE_MODELS_FETCH: '1' });
  policy.env.PATH = '${RUN_HOME}/prefix/bin:${HOME}/.local/share/uv/tools/graphifyy/bin:' + policy.env.PATH;
  write('policy.json', policy);
  write('runner.json', { ...source('runner.json'), description: 'JLCP1.1 controlled practical runner',
    policy: 'policy.json', preflight: '/home/jozsef/.local/state/token-optimisation/jlcp/pf/current/pf.json' });
  write('arm.json', { ...source('arm.json'), id: 'JLCP1.1', description: 'Measured dispatch via JLCP controller only',
    mechanisms: ['controlled-dispatch'],
    command: ['sh', '-ec', 'prompt=$(cat); test -n "$prompt"; exec opencode run --standalone --archived --format json --title agentkit-run "$prompt"'] });
  write('preflight.json', { ...source('preflight.json'), stub_endpoint: policy.network.endpoints[0] });
}

function inventory(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(e => !e.isDirectory()).map(e => join(e.parentPath, e.name)).sort();
}

export function manifest() {
  const files = [...inventory(parent), ...inventory(child).filter(f => f !== join(child, 'manifest.json')),
    ...inventory(join(root, 'TO/practical/jlcp')), ...inventory(join(root, 'agentkit/src')),
    ...inventory(join(root, 'agentkit/schema')), join(root, policyFile), join(root, 'scripts/q'),
    ...inventory(effort).filter(f => /\.(mjs|json|brief\.md)$|\/(spec|packet)\.md$/.test(f))];
  return {
    version: 1, parent: git('log', '-1', '--format=%H', '--', 'TO/profiles/JLCP1'),
    files: Object.fromEntries(files.map(f => [relative(root, f), hash(readFileSync(f))])),
    tools: json(join(parent, 'profile.json')).tools,
    stages: mutation.stages,
    reserve: { input: 0, generated: 0, seconds: 15 }, evaluatorSeconds: 1200, contextGuard: 80000,
  };
}

export async function verify() {
  const expected = pins();
  check(isDeepStrictEqual(manifest(), expected), 'manifest drift');
  for (const tool of expected.tools) {
    const digest = createHash('sha256');
    for await (const bytes of createReadStream(tool.path.replace(/^~/, homedir()))) digest.update(bytes);
    check(digest.digest('hex') === tool.sha256, `tool drift: ${tool.name}`);
  }
  return hash(JSON.stringify(expected));
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === 'build') {
  materialise();
  writeFileSync(join(child, 'manifest.json'), JSON.stringify(manifest(), null, 2) + '\n');
}

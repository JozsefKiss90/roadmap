import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeClone } from '../../../agentkit/src/run/clone.ts';
import { installRelay, runSandboxed } from '../../../agentkit/src/run/sandbox.ts';
import { check, mutation, root } from './profile.mjs';
import { atomic, receipt } from './checkpoint.mjs';

// Review runs after runTask's finally, with no model route, credential or agent home.
export async function review(dir, config, commit) {
  const stage = mkdtempSync(join(dir, 'review-'));
  const workspace = join(stage, 'workspace'), home = join(stage, 'home');
  mkdirSync(workspace);
  mkdirSync(home);
  const policy = { ...config.policy, network: { endpoints: [] }, pass_env: [] };
  const relay = installRelay(stage);
  const run = async (...command) => {
    const result = await runSandboxed(policy, { workspace, home }, relay, command, { timeoutSeconds: 600 });
    check(result.status === 0 && !result.timedOut, 'review check failed');
  };
  try {
    makeClone(root, commit, workspace, mutation.prototype);
    const registry = join(workspace, 'src/registry.ts');
    const original = readFileSync(registry, 'utf8');
    const staged = original.replace(/^.*l3GalaxyCentre.*$|^.*'L3\.4', 'galaxy-centre'.*$/gm, line =>
      `${line}\n${line.replaceAll('l3GalaxyCentre', 'l3RezBipyramid').replace('galaxy-centre', 'rez-bipyramid').replace('L3.4', 'L3.5')}`);
    check(staged.includes('l3RezBipyramid') && staged.includes("'L3.5'"), 'staging registration failed');
    writeFileSync(registry, staged);
    copyFileSync(new URL('./frames.mjs', import.meta.url), join(workspace, 'frames.mjs'));
    await run('npm', 'ci', '--offline', '--no-audit', '--no-fund');
    await run('npm', 'run', 'build:asset', '--', 'l3-galaxy-centre', 'l3-rez-bipyramid');
    await run('npm', 'run', 'check', '--', 'l3-rez-bipyramid');
    await run('node', 'frames.mjs', 'dark');
    const look = join(workspace, 'src/look/index.ts');
    const source = readFileSync(look, 'utf8');
    check(source.includes('sceneTheme: SCENE_THEME'), 'paper staging failed');
    writeFileSync(look, source.replace('sceneTheme: SCENE_THEME', "sceneTheme: 'light'"));
    await run('npm', 'run', 'build:asset', '--', 'l3-rez-bipyramid');
    await run('node', 'frames.mjs', 'paper');
    const files = ['high.png', 'low.png', 'paper.png', 'side.png', 'panel.png', 'motion1.png', 'motion2.png',
      'dark.json', 'paper.json', 'dark.html', 'paper.html'].map(name => {
      copyFileSync(join(workspace, name), join(stage, name));
      return receipt(join(stage, name));
    });
    const manifest = join(stage, 'captures.json');
    atomic(manifest, JSON.stringify({ commit, files }));
    return receipt(manifest);
  } finally {
    rmSync(workspace, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
}

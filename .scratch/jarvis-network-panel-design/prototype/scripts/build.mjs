/**
 * Builds one offline single-file asset prototype per asset: dist/<asset-id>.html.
 *
 * Usage, from the prototype folder: node scripts/build.mjs [asset-id ...]
 * With no id, every asset in the registry that has a factory is built.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { builtAssets, resolveAsset } from '../src/registry.ts';
import { prototypeDir } from './page.mjs';

const asked = process.argv.slice(2);
const records = asked.length > 0 ? asked.map((id) => resolveAsset(id)) : builtAssets();
const vite = path.join(prototypeDir, 'node_modules', 'vite', 'bin', 'vite.js');
const dist = path.join(prototypeDir, 'dist');
mkdirSync(dist, { recursive: true });

for (const record of records) {
  if (!record.factory) throw new Error(`${record.code} ${record.id} has no factory yet (${record.status}); there is no page to build.`);
  const staging = path.join(dist, `.build-${record.id}`);
  execFileSync(process.execPath, [vite, 'build', '--logLevel', 'warn'], {
    cwd: prototypeDir,
    stdio: 'inherit',
    env: { ...process.env, ASSET: record.id, OUT_DIR: staging },
  });
  const out = path.join(dist, `${record.id}.html`);
  renameSync(path.join(staging, 'pages', 'asset.html'), out);
  rmSync(staging, { recursive: true, force: true });
  console.log(`built dist/${record.id}.html  ${(statSync(out).size / 1024 / 1024).toFixed(2)} MB`);
}

/**
 * Builds the meta prototype to one offline single-file page: dist/meta.html.
 *
 * Usage, from the prototype folder:
 *   node scripts/build-meta.mjs                      the shipped page, dist/meta.html
 *   node scripts/build-meta.mjs --approve <id,...>   TEST ONLY: dist/meta.approve-test.html, which treats
 *                                                    the named assets as approved (never dist/meta.html)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { prototypeDir } from './page.mjs';

const at = process.argv.indexOf('--approve');
const approve = at >= 0 ? (process.argv[at + 1] ?? '') : '';
if (at >= 0 && !approve) throw new Error('--approve needs a comma-separated list of asset ids');
const name = approve ? 'meta.approve-test' : 'meta';

const vite = path.join(prototypeDir, 'node_modules', 'vite', 'bin', 'vite.js');
const dist = path.join(prototypeDir, 'dist');
const staging = path.join(dist, `.build-${name}`);
mkdirSync(dist, { recursive: true });
const env = { ...process.env, ENTRY: 'pages/meta.html', OUT_DIR: staging };
delete env.VITE_META_APPROVE;
if (approve) env.VITE_META_APPROVE = approve;
execFileSync(process.execPath, [vite, 'build', '--logLevel', 'warn'], { cwd: prototypeDir, stdio: 'inherit', env });
const out = path.join(dist, `${name}.html`);
renameSync(path.join(staging, 'pages', 'meta.html'), out);
rmSync(staging, { recursive: true, force: true });
console.log(`built dist/${name}.html  ${(statSync(out).size / 1024 / 1024).toFixed(2)} MB${approve ? `  (test only: treats ${approve} as approved)` : ''}`);
// ticket 20, layout mode (META_LAYOUT, scripts/page.mjs): the checks open the layout's test build as well
if (process.env.META_LAYOUT && approve) execFileSync(process.execPath, ['layout/build.mjs', '--approve', approve], { cwd: prototypeDir, stdio: 'inherit' });

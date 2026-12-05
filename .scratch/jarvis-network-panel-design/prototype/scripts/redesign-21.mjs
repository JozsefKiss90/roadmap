/**
 * What the redesign-21 scripts share (the spec's "Visual evaluation protocol" and D18): where their
 * files go, the one test-only build that draws both sides, the launch on the machine's GPU, and small
 * readers of measured facts (the commit, a built page's checksum, a PNG's pixel size, the WebGL
 * renderer string). Nothing here asserts a look.
 *
 *   capture-redesign-21.mjs   the before and after captures and their manifest
 *   contact-sheet-21.mjs      captures/redesign-21/index.html: before | after, side by side
 *   perf-21.mjs               the frame-time record on the machine's GPU
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, openSync, readFileSync, readSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { REGISTRY } from '../src/registry.ts';
import { prototypeDir } from './page.mjs';

/** Where the protocol's files go: captures/redesign-21/. */
export const OUT = path.join(prototypeDir, 'captures', 'redesign-21');

/** The test-only meta build both sides are drawn by (scripts/build-meta.mjs --approve). */
export const TEST_META = 'meta.approve-test';

/** A path as the manifest and the console name it: relative to the prototype folder, with forward slashes. */
export const rel = (/** @type {string} */ file) => path.relative(prototypeDir, file).split(path.sep).join('/');

/**
 * Every registry id with a version: the built assets, the DOM overlays and the effects. A build that
 * treats them all as approved draws each one's real look whatever its review status, so the approved
 * v1 look and a later look still in review are drawn by the same path.
 */
export const approveIds = () => REGISTRY.filter((record) => record.version).map((record) => record.id);

/** What each of those records says of itself now: its version and its approval. */
export const registryNow = () => Object.fromEntries(REGISTRY.filter((record) => record.version)
  .map((record) => [record.id, { code: record.code, version: record.version, status: record.status, approvedVersion: record.approvedVersion }]));

/** These scripts open the meta page itself; page.mjs's layout mode would point its ids at the Jarvis layout. */
export function refuseLayoutMode() {
  if (process.env.META_LAYOUT) throw new Error('META_LAYOUT is set: the redesign-21 scripts open the meta page itself. Unset it (perf-21.mjs takes a layout with --file).');
}

/** Builds dist/meta.approve-test.html with every versioned registry id treated as approved. Never run beside a check-meta script: they write the same file. */
export function buildTestMeta() {
  const env = { ...process.env };
  delete env.META_LAYOUT;
  execFileSync(process.execPath, ['scripts/build-meta.mjs', '--approve', approveIds().join(',')], { cwd: prototypeDir, stdio: 'inherit', env });
}

/** check-meta-17 section 6's flags: headless Chromium drawing on the machine's GPU through ANGLE and Vulkan. */
export const GPU_ARGS = ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--disable-gpu-process-crash-limit'];
export const launchOnGpu = () => chromium.launch({ headless: true, args: GPU_ARGS });

/** A renderer string that names a software rasteriser: no GPU, so nothing a frame time could be measured on. */
export const SOFTWARE = /SwiftShader|llvmpipe|lavapipe|softpipe|software/i;

/**
 * The unmasked WebGL renderer string of the page's own canvas: the context that drew the picture
 * (asking a canvas for the context type it already has returns that context). Null without WebGL 2.
 * @param {import('playwright').Page} page
 * @param {string} selector the scene's canvas
 * @returns {Promise<string | null>}
 */
export const rendererOf = (page, selector) => page.evaluate((sel) => {
  const canvas = /** @type {HTMLCanvasElement | null} */ (document.querySelector(sel));
  const gl = canvas?.getContext('webgl2');
  if (!gl) return null;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
}, selector);

/** A PNG's size in pixels, read from its header (a file path or the bytes). @returns {[number, number]} */
export function pngSize(/** @type {string | Buffer} */ source) {
  let head = source;
  if (typeof source === 'string') {
    head = Buffer.alloc(24);
    const fd = openSync(source, 'r');
    try { readSync(fd, head, 0, 24, 0); } finally { closeSync(fd); }
  }
  const bytes = /** @type {Buffer} */ (head);
  if (bytes.length < 24 || bytes.toString('latin1', 1, 4) !== 'PNG') throw new Error(`${typeof source === 'string' ? source : 'the image'} is not a PNG`);
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

export const sha256 = (/** @type {string | Buffer} */ source) => createHash('sha256').update(typeof source === 'string' ? readFileSync(source) : source).digest('hex');

/** git, run in the prototype folder. */
export const git = (/** @type {string[]} */ ...args) => execFileSync('git', args, { cwd: prototypeDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trimEnd();

/** The commit the checkout is on. */
export const headCommit = () => git('rev-parse', 'HEAD');

/** What the pages are built from, as paths from the prototype folder. */
const SOURCES = ['src', 'pages', 'layout', 'vite.config.ts', 'package.json', 'package-lock.json'];

/** What a build reads that is not committed: `git status --porcelain` lines for the sources, so a record can say when a picture was not drawn from its commit alone. */
export const uncommittedSources = () => git('status', '--porcelain', '--', ...SOURCES)
  .split('\n').map((line) => line.trim()).filter(Boolean);

/**
 * The newest commit that changed any of the sources. Two checkouts that answer the same (and have no
 * uncommitted source) build the same pages, whatever commits of scripts and captures lie between them.
 */
export const sourcesLastChangedAt = () => git('log', '-1', '--format=%H', '--', ...SOURCES);

/** The value after a command-line option, '' if it is last, null if the option is absent. */
export function option(/** @type {string} */ name, argv = process.argv.slice(2)) {
  const at = argv.indexOf(name);
  return at >= 0 ? (argv[at + 1] ?? '') : null;
}

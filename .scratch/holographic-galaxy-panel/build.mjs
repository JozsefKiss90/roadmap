/**
 * Builds the holographic galaxy panel mock-up from the prototype, read-only.
 *
 *   node build.mjs [index|crystal|today]   index.html (the Jarvis layout with the REZ panel), crystal.html,
 *                                          and captures/today.html (today's page, for compare.png)
 *
 * How: the prototype's own layout build (layout/build.mjs, buildLayout) makes today's Jarvis page in
 * memory and writes nothing. This script then bundles the galaxy module (layout/centre.ts) twice with
 * the same Rolldown settings: once as it is, to find it in that page, and once with the overrides in
 * src/overrides/ swapped in for the prototype modules of the same path. The second bundle replaces the
 * first in the page, and a little CSS (src/hud.css, the L8.3 to L8.8 glass) is added. Nothing under
 * .scratch/jarvis-network-panel-design/ is written.
 *
 * An override that needs the module it replaces imports it as `@proto/<path under prototype/src>`. An
 * override is a copy of a prototype module, so its relative imports resolve beside that module; it
 * reaches the mock-up's own modules as `@holo/<path under src>`.
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const protoDir = path.resolve(here, '..', 'jarvis-network-panel-design', 'prototype');
const protoSrc = path.join(protoDir, 'src');
const overridesDir = path.join(here, 'src', 'overrides');
const require = createRequire(path.join(protoDir, 'package.json'));
const { build } = await import(pathToFileURL(require.resolve('rolldown')).href);
const three = path.join(protoDir, 'node_modules', 'three');

/** Every file under src/overrides/, by the prototype path it replaces. */
export function overrides() {
  const out = new Map();
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const at = path.join(dir, name);
      if (statSync(at).isDirectory()) walk(at);
      else if (name.endsWith('.ts')) out.set(path.join(protoSrc, path.relative(overridesDir, at)), at);
    }
  };
  walk(overridesDir);
  return out;
}

/** The Rolldown plugin: prototype modules give way to their overrides; bare imports resolve from the prototype. */
function swap() {
  const map = overrides();
  return {
    name: 'holo-overrides',
    async resolveId(source, importer, options) {
      if (source.startsWith('@proto/')) {
        // the mock-up's module of that path, except in the override itself, which means today's
        const id = path.join(protoSrc, source.slice('@proto/'.length));
        const target = map.get(id);
        return target && importer !== target ? target : id;
      }
      if (source.startsWith('@holo/')) return path.join(here, 'src', source.slice('@holo/'.length));
      const fromHere = importer && importer.startsWith(here);
      const bare = !source.startsWith('.') && !path.isAbsolute(source);
      // an override is a copy of a prototype module: its relative imports mean what they mean beside that module
      const asIf = importer && importer.startsWith(overridesDir + path.sep) && !bare ? path.join(protoSrc, path.relative(overridesDir, importer)) : importer;
      // our own files have no node_modules: resolve their bare imports as if from the prototype
      const resolved = await this.resolve(source, fromHere && bare ? path.join(protoSrc, 'registry.ts') : asIf, { ...options, skipSelf: true });
      if (!resolved) return null;
      const target = map.get(resolved.id);
      return target && importer !== target ? target : resolved;
    },
  };
}

const settings = (input, plugins, name) => ({
  input,
  write: false,
  cwd: protoDir,
  plugins,
  resolve: { alias: { 'three/addons': path.join(three, 'examples/jsm'), three: path.join(three, 'build/three.module.js') } },
  transform: { define: { __LAYOUT_APPROVE__: JSON.stringify('') } },
  output: { format: 'iife', name, minify: true },
  logLevel: 'warn',
});

async function bundle(input, plugins, name) {
  const out = await build(settings(input, plugins, name));
  return out.output[0].code;
}

/** One module as the mock-up builds it (the overrides swapped in), as ESM code with no imports left. */
export async function bundleModule(input) {
  const out = await build({ ...settings(input, [swap()], 'module'), output: { format: 'esm' } });
  return out.output[0].code;
}

const escape = (code) => code.replace(/<\/script/gi, '<\\/script');

function once(text, find, put) {
  const at = text.indexOf(find);
  if (at < 0 || text.indexOf(find, at + find.length) >= 0) throw new Error(`"${find.slice(0, 40)}" is not in the page exactly once`);
  return text.slice(0, at) + put + text.slice(at + find.length);
}

/**
 * The HUD's custom properties that the revised look files change (L2.4, L8.3 to L8.6), as one rule
 * with the selectors layout/build.mjs gives the palette block, so it wins by coming later.
 */
async function hudNumbersCss() {
  const { hudNumbers } = await import(pathToFileURL(path.join(protoSrc, 'meta', 'theme.ts')).href);
  const out = await build({ ...settings(path.join(here, 'src', 'hud-numbers.ts'), [swap()], 'hud'), output: { format: 'esm' } });
  const revised = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);
  const today = hudNumbers(), holo = revised.hudNumbers();
  const changed = Object.entries(holo).filter(([k, v]) => today[k] !== v);
  const notes = changed.map(([k, v]) => `/* --${k}: ${today[k]} -> ${v} */`).join('\n');
  return `${notes}\n[data-theme=dark] [data-region=centre],[data-region=centre] .hud,[data-region=centre] .g-labels{${changed.map(([k, v]) => `--${k}:${v};`).join('')}}`;
}

export async function buildIndex() {
  const { buildLayout } = await import(pathToFileURL(path.join(protoDir, 'layout', 'build.mjs')).href);
  const page = await buildLayout({ version: 'holographic galaxy panel mock-up (not a release)' });
  const centre = path.join(protoDir, 'layout', 'centre.ts');
  const today = escape(await bundle(centre, [], 'JarvisGalaxyModule'));
  const holo = escape(await bundle(centre, [swap()], 'JarvisGalaxyModule'));
  const hud = `${await hudNumbersCss()}\n${readFileSync(path.join(here, 'src', 'hud.css'), 'utf8')}`;
  const boot = readFileSync(path.join(here, 'src', 'boot.js'), 'utf8');
  let html = once(page, today, holo);
  html = once(html, '</head>', `<style id="holo-hud">\n${hud}\n</style>\n<script>${boot}</script>\n</head>`);
  return html;
}

export async function buildCrystal() {
  const code = escape(await bundle(path.join(here, 'src', 'crystal-page.ts'), [swap()], 'HoloCrystal'));
  const shell = readFileSync(path.join(here, 'src', 'crystal.html'), 'utf8');
  return once(shell, '/*__CRYSTAL__*/', code);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const kb = (s) => `${(Buffer.byteLength(s) / 1024).toFixed(0)} KB`;
  const only = process.argv[2];
  if (!only || only === 'index') {
    const html = await buildIndex();
    writeFileSync(path.join(here, 'index.html'), html);
    console.log(`built index.html  ${kb(html)}`);
  }
  if (!only || only === 'today') {
    // today's page from the same sources, no overrides: what compare.png sets the mock-up beside
    const { buildLayout } = await import(pathToFileURL(path.join(protoDir, 'layout', 'build.mjs')).href);
    mkdirSync(path.join(here, 'captures'), { recursive: true });
    writeFileSync(path.join(here, 'captures', 'today.html'), await buildLayout({ version: 'today (the sources the mock-up starts from)' }));
    console.log('built captures/today.html');
  }
  if (!only || only === 'crystal') {
    const html = await buildCrystal();
    writeFileSync(path.join(here, 'crystal.html'), html);
    console.log(`built crystal.html  ${kb(html)}`);
  }
}

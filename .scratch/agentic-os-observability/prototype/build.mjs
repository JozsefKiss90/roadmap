// Builds jarvis-layout.prototype.html from src/: the template, the app script,
// the galaxy module (three.js, bundled to one IIFE), the mock data and the
// two faces. The output is one file that opens by double-click, offline.
//
//   node .scratch/agentic-os-observability/prototype/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../..');
const fm = join(root, 'framework-map/node_modules');
const { build } = await import(join(fm, 'rolldown/dist/index.mjs'));

const bundle = await build({
  input: join(here, 'src/galaxy.js'),
  write: false,
  resolve: { alias: { 'three/addons': join(fm, 'three/examples/jsm'), three: join(fm, 'three/build/three.module.js') } },
  output: { format: 'iife', name: 'JarvisGalaxyModule', minify: true },
});
const galaxy = bundle.output[0].code;

// Jarvis's own faces, not the framework map's: JetBrains Mono for every word (the original's
// stack named it) and Unbounded for the display words. Fetched with `npm pack` into vendor/.
const vendor = join(here, 'vendor');
const font = (rel) => readFileSync(join(vendor, rel)).toString('base64');
const faces = [
  ['JetBrains Mono', '100 800', 'fontsource-variable-jetbrains-mono-5.3.0/package/files/jetbrains-mono-latin-wght-normal.woff2', 'woff2-variations'],
  ['Unbounded', '200 900', 'fontsource-variable-unbounded-5.3.0/package/files/unbounded-latin-wght-normal.woff2', 'woff2-variations'],
]
  .map(([family, weight, rel, fmt]) =>
    `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${font(rel)}) format('${fmt}')}`)
  .join('\n');

const mock = readFileSync(join(here, 'src/mock.json'), 'utf8').trim();
const out = readFileSync(join(here, 'src/template.html'), 'utf8')
  .replace('/*__FONTS__*/', () => faces)
  .replace('/*__MOCK__*/', () => mock.replace(/<\//g, '<\\/'))
  .replace('/*__GALAXY__*/', () => galaxy.replace(/<\/script/gi, '<\\/script'))
  .replace('/*__APP__*/', () => readFileSync(join(here, 'src/app.js'), 'utf8'));

writeFileSync(join(here, 'jarvis-layout.prototype.html'), out);
console.log(`jarvis-layout.prototype.html: ${(out.length / 1024).toFixed(0)} KB`);

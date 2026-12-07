// Builds jarvis-layout.prototype.html: the Jarvis layout prototype with the Galaxy Network panel in
// the centre region. The owner approved the panel and asked for it in this prototype (2026-12-07).
//
// The panel is built in .scratch/jarvis-network-panel-design/prototype, whose layout build
// (layout/build.mjs) reads this folder's src/template.html, src/app.js, src/mock.json and vendor/
// fonts for every other region and releases numbered versions to layout/versions/. A released
// version is the authoritative page, so this build copies the newest one here, byte for byte.
// After a change to src/ or to the panel, release the next version there and run this again. It also
// copies the page to the repository root as jarvis.html, which GitHub Pages serves.
//
// The page before the panel, built from src/galaxy.js, is kept as jarvis-layout.pre-panel.html: the
// layout checks compare every other region against it.
//
//   node .scratch/agentic-os-observability/prototype/build.mjs
import { copyFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const versions = join(here, '../../jarvis-network-panel-design/prototype/layout/versions');
const newest = (existsSync(versions) ? readdirSync(versions) : [])
  .map((name) => /^jarvis-layout\.v(\d+)\.html$/.exec(name))
  .filter(Boolean)
  .sort((a, b) => Number(b[1]) - Number(a[1]))[0];
if (!newest) throw new Error(`no released layout version in ${versions}; run node layout/build.mjs --release there`);

copyFileSync(join(versions, newest[0]), join(here, 'jarvis-layout.prototype.html'));
console.log(`jarvis-layout.prototype.html: layout v${newest[1]} (${relative(here, join(versions, newest[0]))})`);
// GitHub Pages does not serve the .scratch folder, so the page is also published at the repository root
copyFileSync(join(versions, newest[0]), join(here, '../../../jarvis.html'));
console.log('jarvis.html (repository root, for GitHub Pages): the same file');

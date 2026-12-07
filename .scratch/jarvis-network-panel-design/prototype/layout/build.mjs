import { execFileSync } from 'node:child_process';
/**
 * Builds a numbered version of the Jarvis layout prototype with the meta prototype's network panel in
 * the centre region (ticket 20). The approach is the original build's
 * (.scratch/agentic-os-observability/prototype/build.mjs): Rolldown, three aliased, one IIFE galaxy
 * module, the fonts and the mock dataset inlined, one HTML file that opens offline.
 *
 * It reads the original's src/template.html, src/app.js, src/mock.json and vendor/ fonts by path and
 * writes nothing there. The galaxy module is layout/centre.ts (the meta prototype, src/meta/) in place of
 * the original src/galaxy.js. Every other region comes from the original app.js and template, with only
 * the seams below, each of which must match exactly once:
 *
 *   app.js    1. the state is read from the fragment as well as the query string;
 *             2. setS writes the state to the fragment (centre.ts url), keeping the panel's own keys;
 *             3. the network panel's chrome is the meta prototype's (centre.ts chrome);
 *             4. a fragment change sets the state (the meta prototype's checks drive the page by it).
 *   template  the original's galaxy CSS gives way to the meta prototype's (src/meta/meta.css and its
 *             palette, src/meta/theme.ts), scoped to the centre region, so no other region changes.
 *
 * Usage, from the prototype folder:
 *   node layout/build.mjs                      dist/jarvis-layout.next.html: what the next version would be
 *   node layout/build.mjs --release            the same, saved as layout/versions/jarvis-layout.v<N>.html with
 *                                              N one past the newest version there; never overwrites one
 *   node layout/build.mjs --verify v1          rebuild and compare with layout/versions/jarvis-layout.v1.html. Once
 *                                              the sources have moved on, the version is rebuilt from the commit
 *                                              that released it (in a temporary git worktree, removed afterwards)
 *                                              and compared with that: a released version stays reproducible.
 *   node layout/build.mjs --approve <id,...>   TEST ONLY: dist/layout.approve-test.html, which treats the
 *                                              named assets as approved (never a released version)
 *   node layout/build.mjs --candidate          REVIEW ONLY: layout/candidates/jarvis-layout.v<N>-candidate.html, N one
 *                                              past the newest version: what v<N> would be if the owner approved every
 *                                              entry at its current version. Entries still in review are drawn through
 *                                              the same approval override as --approve. It is not a version: it is
 *                                              rebuilt and overwritten freely, and --release never reads it.
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';

const here = path.dirname(fileURLToPath(import.meta.url));
const prototypeDir = path.resolve(here, '..');
const versionsDir = path.join(here, 'versions');
/** Review candidates (ticket 21): never a version, see --candidate. */
export const candidatesDir = path.join(here, 'candidates');
const dist = path.join(prototypeDir, 'dist');

/** The original Jarvis layout prototype: frozen, read only. Untracked, so a worktree finds it in the main checkout. */
export function originalDir() {
  const near = path.resolve(prototypeDir, '..', '..', 'agentic-os-observability', 'prototype');
  if (existsSync(path.join(near, 'build.mjs'))) return near;
  // a git worktree: the untracked original is in the main checkout, beside the shared .git folder
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: prototypeDir, encoding: 'utf8' }).trim();
  return path.join(path.dirname(common), path.relative(path.resolve(prototypeDir, '..', '..', '..'), near));
}

/** Released versions, oldest first: [{ n, file }]. */
export function versions() {
  if (!existsSync(versionsDir)) return [];
  return readdirSync(versionsDir)
    .map((name) => /^jarvis-layout\.v(\d+)\.html$/.exec(name))
    .filter(Boolean)
    .map((m) => ({ n: Number(m[1]), file: path.join(versionsDir, m[0]) }))
    .sort((a, b) => a.n - b.n);
}

/** Replaces `from` with `to` in `text`, and fails unless `from` occurs exactly once. */
function seam(text, from, to, what) {
  const at = text.indexOf(from);
  if (at < 0 || text.indexOf(from, at + 1) >= 0) throw new Error(`seam "${what}": expected exactly one match of ${JSON.stringify(from.slice(0, 80))}`);
  return text.slice(0, at) + (typeof to === 'function' ? to(from) : to) + text.slice(at + from.length);
}

/**
 * Layout v4 (the owner, 2026-12-07): under 1024 px the page is one column and the galaxy takes the
 * touch drag and the wheel, so the page could not be scrolled past it. Two arrow keys, fixed at the
 * lower right above the prototype bar, scroll the page while held (faster the longer they are held),
 * and by most of a screen on a keyboard press. Hidden from 1024 px up.
 */
const SCROLL_KEYS_JS = `// layout v4: the scroll keys (narrow screens only, see the CSS)
(() => {
  const nav = document.createElement('nav');
  nav.className = 'scroll-keys';
  nav.setAttribute('aria-label', 'Scroll the page');
  nav.innerHTML = '<button type="button" data-dir="-1" aria-label="Scroll up">\u2191</button><button type="button" data-dir="1" aria-label="Scroll down">\u2193</button>';
  document.body.appendChild(nav);
  const [up, down] = nav.children;
  let dir = 0, held = 0, last = 0, raf = 0;
  const atEnd = (d) => d < 0 ? scrollY <= 1 : scrollY >= document.documentElement.scrollHeight - innerHeight - 1;
  const sync = () => { up.setAttribute('aria-disabled', String(atEnd(-1))); down.setAttribute('aria-disabled', String(atEnd(1))); };
  const stop = () => { dir = 0; cancelAnimationFrame(raf); up.classList.remove('on'); down.classList.remove('on'); sync(); };
  const step = (t) => {
    if (!dir) return;
    const dt = last ? Math.min(120, t - last) : 16;
    last = t; held += dt;
    window.scrollBy(0, dir * dt * Math.min(2.2, 0.6 + held / 900)); // px per ms: 0.6, rising to 2.2 over 1.4 s
    if (atEnd(dir)) { stop(); return; }
    raf = requestAnimationFrame(step);
  };
  nav.addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest('button');
    if (!b || atEnd(+b.dataset.dir)) return;
    ev.preventDefault();
    b.setPointerCapture?.(ev.pointerId);
    stop(); dir = +b.dataset.dir; held = 0; last = 0; b.classList.add('on');
    raf = requestAnimationFrame(step);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) nav.addEventListener(type, stop);
  nav.addEventListener('contextmenu', (ev) => ev.preventDefault());
  nav.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (b && ev.detail === 0) window.scrollBy({ top: +b.dataset.dir * innerHeight * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync);
  sync();
})();
`;
const SCROLL_KEYS_CSS = `/* layout v4: the scroll keys, styled as the page's own keys (.seg), under 1024 px only */
.scroll-keys { display:none; }
@media (max-width:1023px) {
  .scroll-keys { position:fixed; right:12px; bottom:76px; z-index:98; display:flex; flex-direction:column; border:1px solid var(--line); background:var(--panel); }
  .scroll-keys button { width:44px; height:44px; padding:0; border:0; background:none; color:var(--ink); font:500 18px/1 var(--mono); cursor:pointer;
    touch-action:none; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; transition:background-color 160ms var(--ease), color 160ms var(--ease); }
  .scroll-keys button + button { border-top:1px solid var(--line); }
  .scroll-keys button.on { background:var(--mark); color:var(--mark-ink); }
  .scroll-keys button[aria-disabled=true] { color:var(--faint); cursor:default; }
}
`;

/** The app.js seams (see the header). */
export const SEAMS = [
  ['state from the fragment',
    "const P = new URLSearchParams(location.search);",
    "const P = new URLSearchParams(location.hash.slice(1) + '&' + location.search.slice(1)); // layout v1+: the fragment first"],
  ['dark by default',
    "  theme: P.get('theme') === 'dark' ? 'dark' : 'light',",
    "  theme: P.get('theme') === 'light' ? 'light' : 'dark', // layout v4: dark by default (the owner, 2026-12-07)"],
  ['dark by default, in the fragment',
    "  if (S.theme === 'dark') q.set('theme', 'dark');",
    "  if (S.theme === 'light') q.set('theme', 'light'); // layout v4: dark is the default, so light is the one written"],
  ['state to the fragment',
    "  history.replaceState(null, '', q.toString() ? '?' + q : location.pathname);",
    "  window.JarvisGalaxy.url(q); // layout v1+: the fragment, as the meta prototype keeps it"],
  ['the meta prototype chrome',
    "    chrome.innerHTML = galaxyChrome();",
    "    if (g && g.chrome) g.chrome(chrome, { state: S.state, cat: S.cat, focus: S.focus, legend: S.legend, theme: S.theme }); else chrome.innerHTML = galaxyChrome(); // layout v1+"],
  ['a fragment change sets the state',
    "\nrender(null);\n",
    (from) => `${from}// layout v1+: a fragment change sets the state, as on the meta prototype's page
window.addEventListener('hashchange', () => {
  const p = new URLSearchParams(location.hash.slice(1));
  const next = { state: p.get('state') === 'day1' ? 'day1' : 'mock', cat: p.get('cat') === 'hide' ? 'hide' : 'dim',
    section: SECTIONS.some(([k]) => k === p.get('section')) ? p.get('section') : 'network', focus: p.get('focus') || '', note: p.get('note') || '',
    legend: p.get('legend') === 'on' ? 'on' : 'off', theme: p.get('theme') === 'light' ? 'light' : 'dark' };
  if (Object.keys(next).some((k) => next[k] !== S[k])) setS(next);
});
${SCROLL_KEYS_JS}`],
];

// ---------- the meta prototype's CSS, scoped to the centre region ----------
const SCOPE = '[data-region=centre]';
/** Page-level rules of meta.css that the original template already has, or that size the meta page's lone region. */
const DROP = new Set(['html', 'body', '*', ':focus-visible', 'button', 'h2', 'p', '.glyph', '.meta-page', '.region', '.region::before']);
const KEEP = new Set(['.test-build']);

/** Splits on top-level commas (not inside :has(...) or :not(...)). */
function splitSelectors(prelude) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < prelude.length; i++) {
    const c = prelude[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) { out.push(prelude.slice(start, i).trim()); start = i + 1; }
  }
  out.push(prelude.slice(start).trim());
  return out.filter(Boolean);
}
function scopeSelector(s) {
  if (DROP.has(s) || s.startsWith('#proto')) return null;
  if (KEEP.has(s)) return s;
  if (s === ':root') return SCOPE;
  const theme = /^(\[data-theme=(?:dark|light)\])\s+(.*)$/.exec(s);
  return theme ? `${theme[1]} ${SCOPE} ${theme[2]}` : `${SCOPE} ${s}`;
}
/** Top-level blocks of a style sheet: [{ prelude, body }]. */
function blocks(css) {
  const out = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open < 0) break;
    let depth = 1, j = open + 1;
    for (; j < css.length && depth > 0; j++) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; }
    out.push({ prelude: css.slice(i, open).trim(), body: css.slice(open + 1, j - 1) });
    i = j;
  }
  return out;
}
export function scopeCss(css) {
  return blocks(css.replace(/\/\*[\s\S]*?\*\//g, '')).map(({ prelude, body }) => {
    if (prelude.startsWith('@keyframes')) return `${prelude}{${body}}`;
    if (prelude.startsWith('@media')) return `${prelude}{\n${scopeCss(body)}\n}`;
    const sel = splitSelectors(prelude).map(scopeSelector).filter(Boolean);
    return sel.length ? `${sel.join(', ')} {${body.replace(/\s+/g, ' ')}}` : '';
  }).filter(Boolean).join('\n');
}
/** The palette roles (src/meta/theme.ts), set on the centre region rather than the page. */
function scopePalette(css) {
  let out = seam(css, '[data-theme=light]{', `[data-theme=light] ${SCOPE}{`, 'light palette');
  out = seam(out, '[data-theme=dark],.hud,.g-labels{', `[data-theme=dark] ${SCOPE},${SCOPE} .hud,${SCOPE} .g-labels{`, 'dark palette');
  return out;
}

// ---------- the build ----------
export async function buildLayout({ approve = [], version = 'next' } = {}) {
  const orig = originalDir();
  const three = path.join(prototypeDir, 'node_modules', 'three');
  const bundle = await build({
    input: path.join(here, 'centre.ts'),
    write: false,
    cwd: prototypeDir,
    resolve: { alias: { 'three/addons': path.join(three, 'examples/jsm'), three: path.join(three, 'build/three.module.js') } },
    transform: { define: { __LAYOUT_APPROVE__: JSON.stringify(approve.join(',')) } },
    output: { format: 'iife', name: 'JarvisGalaxyModule', minify: true },
    logLevel: 'warn',
  });
  const galaxy = bundle.output[0].code;

  // Jarvis's faces, as the original build inlines them
  const vendor = path.join(orig, 'vendor');
  const font = (rel) => readFileSync(path.join(vendor, rel)).toString('base64');
  const faces = [
    ['JetBrains Mono', '100 800', 'fontsource-variable-jetbrains-mono-5.3.0/package/files/jetbrains-mono-latin-wght-normal.woff2', 'woff2-variations'],
    ['Unbounded', '200 900', 'fontsource-variable-unbounded-5.3.0/package/files/unbounded-latin-wght-normal.woff2', 'woff2-variations'],
  ]
    .map(([family, weight, rel, fmt]) =>
      `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${font(rel)}) format('${fmt}')}`)
    .join('\n');

  const { paletteCss } = await import('../src/meta/theme.ts');
  const metaCss = `/* ---------- the network panel: the meta prototype (src/meta/meta.css and theme.ts), scoped to the centre region ---------- */\n`
    + `${scopePalette(paletteCss())}\n${scopeCss(readFileSync(path.join(prototypeDir, 'src/meta/meta.css'), 'utf8'))}\n`
    + `/* layout glue: in the two-column grid (1024 to 1279 px) the panel is 730 px wide, too narrow for the open legend\n`
    + `   beside the one-row controls (check-meta-16: "clear of the controls"). The controls wrap to two rows, right-aligned,\n`
    + `   so the legend keeps its place and covers no more tier labels than at 808 px (check-meta-15 clicks T6 with it open) */\n`
    + `@media (max-width:1279px) { ${SCOPE} .g-ctl { flex-wrap:wrap; justify-content:flex-end; row-gap:6px; max-width:280px; } }\n`
    + SCROLL_KEYS_CSS;

  let template = readFileSync(path.join(orig, 'src/template.html'), 'utf8');
  // the original's galaxy CSS (the centre's network section) gives way to the meta prototype's; `.enter` is shared, so it stays
  const galaxyCss = /\/\* ---------- the galaxy ---------- \*\/\n[\s\S]*?(?=\n\/\* ---------- prototype bar)/.exec(template);
  if (!galaxyCss || !galaxyCss[0].includes('\n.enter {')) throw new Error('seam "galaxy CSS": the template\'s galaxy section was not found as expected');
  const enter = galaxyCss[0].split('\n').find((line) => line.startsWith('.enter {'));
  template = seam(template, galaxyCss[0], `${enter}\n${metaCss}`, 'galaxy CSS');
  template = seam(template, '<html lang="en" data-theme="light">', '<html lang="en" data-theme="dark">', 'dark by default');
  template = seam(template, '<!DOCTYPE html>\n', `<!DOCTYPE html>\n<!--
  Jarvis layout ${version}: the original Jarvis layout prototype with the meta prototype's network panel in the
  centre region. Built by .scratch/jarvis-network-panel-design/prototype/layout/build.mjs; see layout/VERSIONS.md.
  The Jarvis prototype ships the newest version as its jarvis-layout.prototype.html; the page before the panel is
  jarvis-layout.pre-panel.html. State is in the fragment (#focus=T2&theme=dark&titles=on ...).
-->\n`, 'version banner');

  let app = readFileSync(path.join(orig, 'src/app.js'), 'utf8');
  for (const [what, from, to] of SEAMS) app = seam(app, from, to, what);

  const mock = readFileSync(path.join(orig, 'src/mock.json'), 'utf8').trim();
  return template
    .replace('/*__FONTS__*/', () => faces)
    .replace('/*__MOCK__*/', () => mock.replace(/<\//g, '<\\/'))
    .replace('/*__GALAXY__*/', () => galaxy.replace(/<\/script/gi, '<\\/script'))
    .replace('/*__APP__*/', () => app);
}

/**
 * Rebuilds a released version from the commit that added its file and compares: { same, commit, why }.
 * The build runs in a temporary detached worktree of that commit with this checkout's node_modules; the
 * version file here must be byte for byte the one that commit holds.
 */
function verifyAtRelease(file) {
  const git = (args, cwd = prototypeDir) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const root = git(['rev-parse', '--show-toplevel']);
  const rel = path.relative(root, file);
  const commit = git(['log', '--diff-filter=A', '--format=%H', '-1', '--', file]);
  if (!commit) return { same: false, commit: '', why: 'no commit added the file, so there is no release commit to rebuild from' };
  if (git(['hash-object', file]) !== git(['rev-parse', `${commit}:${rel}`])) return { same: false, commit, why: `the file is not the one commit ${commit.slice(0, 7)} released` };
  const tree = mkdtempSync(path.join(os.tmpdir(), 'jarvis-layout-verify-'));
  try {
    git(['worktree', 'add', '--detach', tree, commit]);
    const proto = path.join(tree, path.relative(root, prototypeDir));
    symlinkSync(path.join(prototypeDir, 'node_modules'), path.join(proto, 'node_modules'));
    try {
      execFileSync(process.execPath, ['layout/build.mjs', '--verify', path.basename(file).match(/\.(v\d+)\.html$/)[1]], { cwd: proto, stdio: 'pipe' });
      return { same: true, commit };
    } catch (error) {
      return { same: false, commit, why: `its release commit ${commit.slice(0, 7)} does not build it either: ${String(error.stdout || error.message).trim().split('\n').at(-1)}` };
    }
  } finally {
    try { git(['worktree', 'remove', '--force', tree]); } catch { /* left in the temp folder; git worktree prune clears the record */ }
  }
}

// ---------- the command line ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (name) => { const at = process.argv.indexOf(name); return at >= 0 ? (process.argv[at + 1] ?? '') : null; };
  const approve = arg('--approve');
  const verify = arg('--verify');
  const kb = (s) => `${(Buffer.byteLength(s) / 1024).toFixed(0)} KB`;
  mkdirSync(dist, { recursive: true });
  if (approve !== null) {
    if (!approve) throw new Error('--approve needs a comma-separated list of asset ids');
    const out = await buildLayout({ approve: approve.split(','), version: 'test build' });
    writeFileSync(path.join(dist, 'layout.approve-test.html'), out);
    console.log(`built dist/layout.approve-test.html  ${kb(out)}  (test only: treats ${approve} as approved)`);
  } else if (verify !== null) {
    const v = versions().find((x) => `v${x.n}` === verify);
    if (!v) throw new Error(`no layout/versions/jarvis-layout.${verify}.html`);
    const out = await buildLayout({ version: verify });
    if (out === readFileSync(v.file, 'utf8')) {
      console.log(`layout/versions/jarvis-layout.${verify}.html is what the sources build now`);
    } else {
      const at = verifyAtRelease(v.file);
      console.log(at.same
        ? `layout/versions/jarvis-layout.${verify}.html is what its release commit ${at.commit.slice(0, 7)} builds (the sources have moved on since)`
        : `layout/versions/jarvis-layout.${verify}.html differs from what the sources build now, and ${at.why}`);
      if (!at.same) process.exitCode = 1;
    }
  } else if (process.argv.includes('--candidate')) {
    const n = (versions().at(-1)?.n ?? 0) + 1;
    const { REGISTRY } = await import('../src/registry.ts');
    const versioned = REGISTRY.filter((r) => r.version);
    const pending = versioned.filter((r) => !(r.status === 'approved' && r.approvedVersion === r.version));
    const out = await buildLayout({
      approve: versioned.map((r) => r.id),
      version: `v${n} review candidate (not released, not approved: ${pending.length} of ${versioned.length} entries are not approved at their version and are drawn through the test-only approval override)`,
    });
    mkdirSync(candidatesDir, { recursive: true });
    const file = path.join(candidatesDir, `jarvis-layout.v${n}-candidate.html`);
    writeFileSync(file, out);
    console.log(`built layout/candidates/jarvis-layout.v${n}-candidate.html  ${kb(out)}  (review only: ${pending.length} entries not approved at their version: ${pending.map((r) => r.code).join(', ') || 'none'})`);
  } else if (process.argv.includes('--release')) {
    const n = (versions().at(-1)?.n ?? 0) + 1;
    const file = path.join(versionsDir, `jarvis-layout.v${n}.html`);
    if (existsSync(file)) throw new Error(`${file} exists; a version is never overwritten`);
    const out = await buildLayout({ version: `v${n}` });
    mkdirSync(versionsDir, { recursive: true });
    writeFileSync(file, out, { flag: 'wx' });
    console.log(`released layout/versions/jarvis-layout.v${n}.html  ${kb(out)}`);
  } else {
    const out = await buildLayout({ version: 'next (unreleased)' });
    writeFileSync(path.join(dist, 'jarvis-layout.next.html'), out);
    console.log(`built dist/jarvis-layout.next.html  ${kb(out)}`);
  }
}

// Writes golden.json: the layout the existing Jarvis prototype computes for the mock dataset.
// It reads the original app.js and galaxy.js as text (never writing to them), cuts out their
// layout code verbatim, and evaluates it in Node with three.js's Vector3 stubbed. Run once:
//   node src/layout/golden/make-golden.mjs [/path/to/agentic-os-observability/prototype/src]
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = process.argv[2] ?? '/home/jozsef/Code/roadmap/.scratch/agentic-os-observability/prototype/src';
const app = readFileSync(join(src, 'app.js'), 'utf8');
const galaxy = readFileSync(join(src, 'galaxy.js'), 'utf8');
const D = JSON.parse(readFileSync(join(here, '../../data/mock.json'), 'utf8'));
const sha = (s) => createHash('sha256').update(s).digest('hex');

// the text between a start marker and an end marker, both included; fails loudly if either is gone
function cut(text, start, end) {
  const i = text.indexOf(start);
  if (i < 0) throw new Error(`marker not found: ${start}`);
  const j = text.indexOf(end, i + start.length);
  if (j < 0) throw new Error(`end marker not found after: ${start}`);
  return text.slice(i, j + end.length);
}
const line = (text, start) => cut(text, start, '\n');

// app.js: the layout and the node list it hands to the galaxy
const appCode = [
  line(app, 'const tiersAsc ='),
  line(app, 'const metric ='),
  line(app, 'const maxToolDeg ='),
  line(app, 'function hash(s)'),
  'let LAYOUT;',
  cut(app, 'function layout() {', '\n  return (LAYOUT = { pos, wedges, arcs });\n}'),
  'const { pos, wedges, arcs } = layout();',
  cut(app, '  const nodes = [\n', '\n  ];'),
  'return { pos, wedges, arcs, nodes };',
].join('\n');
const fromApp = new Function('D', appCode)(D);

// galaxy.js: world units, the plane heights and the per-node height rule, with Vector3 stubbed
const galaxyCode = [
  'const THREE = { Vector3: class { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } } };',
  line(galaxy, 'const S ='),
  line(galaxy, 'const polar ='),
  line(galaxy, 'const LIFT ='),
  line(galaxy, 'const NEED_Y ='),
  'const N = nodes.length, aKind = new Float32Array(N), aStatus = new Float32Array(N), pos = new Float32Array(N * 3);',
  line(galaxy, "    aKind[i] = n.kind === 'tool'").replace(/^\s+/, 'nodes.forEach((n, i) => { ') + '});',
  cut(galaxy, '  function nodeY(i) {', '\n  }'),
  // update(): status from the scene state, then the position
  'nodes.forEach((n, i) => { const s = state[n.id] || {}; aStatus[i] = s.status || 0;',
  line(galaxy, '      const p = polar(n.a, n.r, nodeY(i));'),
  line(galaxy, '      pos[i * 3] = p.x;'),
  '});',
  'return { S, LIFT, NEED_Y, world: nodes.map((n, i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]) };',
].join('\n');

// the scene state the prototype sends for the mock state (app.js sceneState, status only)
const NODE_STATUS = { catalogued: 0, implemented: 1, retired: 2 };
const status = (id) => D.mock.status[id] || 'catalogued';
const servesByNeed = {};
D.edges.filter((e) => e.k === 'serves').forEach((e) => (servesByNeed[e.t] ||= []).push(e.s));
const state = {};
D.tools.forEach((t) => (state[t.id] = { status: NODE_STATUS[status(t.id)] }));
D.needs.forEach((n) => (state[n.id] = { status: (servesByNeed[n.id] || []).some((t) => status(t) === 'implemented') ? 1 : 0 }));
D.clusters.forEach((c) => (state[c.id] = { status: D.tools.some((t) => t.cluster === c.id && status(t.id) === 'implemented') ? 1 : 0 }));

const fromGalaxy = new Function('nodes', 'state', galaxyCode)(fromApp.nodes, state);

const golden = {
  provenance: {
    note: 'Evaluated from the original prototype by make-golden.mjs; do not edit by hand.',
    'app.js': sha(app),
    'galaxy.js': sha(galaxy),
    'mock.json': sha(readFileSync(join(here, '../../data/mock.json'))),
  },
  constants: { S: fromGalaxy.S, LIFT: fromGalaxy.LIFT, NEED_Y: fromGalaxy.NEED_Y },
  wedges: fromApp.wedges,
  arcs: fromApp.arcs,
  pos: fromApp.pos,
  nodes: fromApp.nodes.map((n, i) => ({ ...n, status: state[n.id]?.status ?? 0, world: fromGalaxy.world[i] })),
};
writeFileSync(join(here, 'golden.json'), JSON.stringify(golden, null, 1) + '\n');
console.log(`golden.json: ${golden.wedges.length} wedges, ${golden.arcs.length} arcs, ${golden.nodes.length} nodes`);

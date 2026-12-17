/**
 * The mock-up's measured facts, no browser: node --test mockup.test.mjs
 *
 * The modules are bundled as the mock-up builds them (build.mjs bundleModule, overrides swapped in),
 * so the tests see what index.html and crystal.html run.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bundleModule, protoDir } from './build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const lookIds = readdirSync(path.join(here, 'src', 'overrides', 'look', 'assets')).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3));
let m, tmp;

before(async () => {
  tmp = mkdtempSync(path.join(os.tmpdir(), 'holo-test-'));
  const entry = path.join(tmp, 'entry.ts');
  writeFileSync(entry, [
    "export { beatAt, PULSE_HZ, PULSE, tickPulse } from '@holo/pulse.ts';",
    "export { lineMove, lineRow, LINE_MOVES, MATERIAL_MOVES } from '@holo/moves.ts';",
    "export { revise, extend } from '@holo/revise.ts';",
    "export { crystalGrains, GRAIN, ringGrains } from '@holo/crystal-grains.ts';",
    "export { tileGrains, segmentGrains, GRAIN_TILES } from '@holo/tile-grains.ts';",
    "export { spokeTiles } from '@proto/assets/l2-meander-border/spokes.ts';",
    "export { crystalShape, crystalGeometry } from '@proto/assets/l4-cluster-cartouche/crystal.ts';",
    "export { p } from '@proto/look/param.ts';",
    "export { paintInScene, setSceneTheme, sceneTheme } from '@holo/scene-paint.ts';",
    "export { isSceneMultiply } from '@proto/look/blend.ts';",
    "export { ShaderMaterial, AdditiveBlending } from 'three';",
    "export { grownHull, flatHull } from '@holo/obsidian-shell.ts';",
    "export { default as crystalLook } from '@proto/look/assets/l4-cluster-cartouche.ts';",
    ...lookIds.map((id, i) => `export { default as look${i} } from '@proto/look/assets/${id}.ts';`),
  ].join('\n'));
  const code = await bundleModule(entry);
  m = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
});
after(() => rmSync(tmp, { recursive: true, force: true }));

test('the pulse beats at twice L3.5\'s shimmer rate', async () => {
  const rez = (await import(pathToFileURL(path.join(protoDir, 'src', 'look', 'assets', 'l3-rez-bipyramid.ts')).href)).default;
  assert.equal(m.PULSE_HZ, 2 * rez.params.face.rate.value);
});

test('the beat has a mean of zero over a beat, so a vibrating edge keeps its mean brightness', () => {
  const n = 20000, period = 1 / m.PULSE_HZ;
  let sum = 0, top = -Infinity, low = Infinity;
  for (let i = 0; i < n; i += 1) { const b = m.beatAt((i / n) * period); sum += b; top = Math.max(top, b); low = Math.min(low, b); }
  assert.ok(Math.abs(sum / n) < 1e-3, `mean ${sum / n}`);
  assert.ok(top <= 1 && low >= -1, `range ${low} to ${top}`);
});

test('with motion allowed (no matchMedia here), tickPulse runs the clock', () => {
  m.tickPulse(1234);
  assert.equal(m.PULSE.uMotion.value, 1);
  assert.equal(m.PULSE.uTime.value, 1.234);
});

test('a line takes its own row: exact names first, then a prefix row ending in a colon', () => {
  for (const name of ['crystals:edges', 'crystals:glint', 'crystals:pads', 'crystals:pulse']) {
    assert.equal(m.lineRow(name), null, `the crystal draws no line (${name}): its edges, glint, pads and focus ring are grains`);
  }
  assert.equal(m.lineRow('sigil-ring:outline'), null, 'the dial draws no line: its outline is grains');
  assert.equal(m.lineRow('constellation-arcs'), null, 'the L4.2 brackets are not drawn');
  assert.equal(m.lineRow('tool-star:outline').code, 'L5.1');
  assert.equal(m.lineRow('focus-halo:0').code, 'L8.2');
  assert.equal(m.lineRow('crystals'), null);
});

test('a line with no row draws as today: every move off', () => {
  assert.deepEqual(m.lineMove('ambient-glow:guide:0'), { shimmer: 0, shimmerPx: 0, hot: 0, band: { emission: 0, speed: 0, period: 1, width: 0.25 } });
});

test('vibration stays small: a few px at most, and every depth a share', () => {
  for (const [name, row] of Object.entries(m.LINE_MOVES)) {
    const move = m.lineMove(name);
    assert.ok(move.shimmerPx <= 3, `${name} widens ${move.shimmerPx} px`);
    for (const k of ['shimmer', 'hot']) assert.ok(move[k] >= 0 && move[k] <= 1, `${name} ${k} ${move[k]}`);
    assert.match(row.code, /^L\d\.\d$/);
  }
});

test('revise changes only params today\'s look has, and refuses any other', () => {
  const today = Object.freeze({ id: 'x', params: Object.freeze({ a: m.p(1, 0, 2), b: Object.freeze({ c: m.p(3) }) }) });
  const next = m.revise(today, { b: { c: m.p(4, 3, 5) } });
  assert.equal(next.params.b.c.value, 4);
  assert.equal(next.params.a, today.params.a);
  assert.ok(Object.isFrozen(next.params.b));
  assert.throws(() => m.revise(today, { d: m.p(1) }), /not in today's look/);
  assert.throws(() => m.revise(today, { b: m.p(1) }), /not a param/);
});

test('every revised look keeps today\'s id and every value inside its own range', () => {
  for (const [i, id] of lookIds.entries()) {
    const look = m[`look${i}`];
    assert.equal(look.id, id);
    const walk = (tree, at) => {
      if (tree && typeof tree === 'object' && 'value' in tree && 'min' in tree) {
        assert.ok(tree.value >= tree.min && tree.value <= tree.max, `${id} ${at}: ${tree.value} outside ${tree.min} to ${tree.max}`);
        return;
      }
      for (const [k, v] of Object.entries(tree ?? {})) walk(v, `${at}.${k}`);
    };
    walk(look.params, 'params');
  }
});

// ---------- the REZ crystal: light grains on the master hull (src/crystal-grains.ts) ----------

/** The hull's face planes (outward unit normal, offset) from its triangles. */
function planes(geometry) {
  const at = geometry.getAttribute('position'), out = [];
  for (let t = 0; t < at.count; t += 3) {
    const v = [0, 1, 2].map((k) => [at.getX(t + k), at.getY(t + k), at.getZ(t + k)]);
    const u = v[1].map((x, i) => x - v[0][i]), w = v[2].map((x, i) => x - v[0][i]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(...n);
    if (len < 1e-12) continue;
    n = n.map((x) => x / len);
    out.push([n, n[0] * v[0][0] + n[1] * v[0][1] + n[2] * v[0][2]]);
  }
  // outward: the hull's centroid lies inside every plane
  return out;
}
const outside = (pl, p) => Math.max(...pl.map(([n, d]) => n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - d));

function grainsOf(lit) {
  const shape = m.crystalShape('3B', lit), geometry = m.crystalGeometry('3B', lit);
  const counts = { facet: 300, edge: 150, inner: 60 }, jitter = 0.002;
  return { shape, geometry, counts, jitter, g: m.crystalGrains('t', geometry, shape, counts, jitter) };
}

test('the grains are the counts asked for, in kind order, and the same seed gives the same grains', () => {
  const { shape, geometry, counts, jitter, g } = grainsOf(true);
  assert.equal(g.kind.length, counts.facet + counts.edge + counts.inner);
  const kinds = [...g.kind];
  assert.deepEqual([m.GRAIN.facet, m.GRAIN.edge, m.GRAIN.inner].map((k) => kinds.filter((x) => x === k).length), [counts.facet, counts.edge, counts.inner]);
  assert.ok(kinds.every((k, i) => i === 0 || k >= kinds[i - 1]), 'kind order');
  assert.deepEqual(m.crystalGrains('t', geometry, shape, counts, jitter).positions, g.positions);
  assert.ok([...g.seed].every((s) => s >= 0 && s < 1));
});

test('facet and edge grains sit on the hull (within the jitter), interior grains inside it', () => {
  for (const lit of [true, false]) {
    const { geometry, jitter, g } = grainsOf(lit);
    const pl = planes(geometry);
    for (let i = 0; i < g.kind.length; i += 1) {
      const p = [g.positions[3 * i], g.positions[3 * i + 1], g.positions[3 * i + 2]];
      const out = outside(pl, p);
      if (g.kind[i] === m.GRAIN.inner) assert.ok(out < 0, `interior grain ${i} outside by ${out}`);
      else assert.ok(Math.abs(out) <= 2.5 * jitter + 1e-6, `surface grain ${i} off the hull by ${out}`);
    }
  }
});

test('edge grains crowd the hull edges: their edge score is high, the facet grains\' is lower on average', () => {
  const { g } = grainsOf(true);
  const mean = (k) => { let s = 0, c = 0; g.kind.forEach((x, i) => { if (x === k) { s += g.edge[i]; c += 1; } }); return s / c; };
  assert.ok(mean(m.GRAIN.edge) > 0.85, `edge grains ${mean(m.GRAIN.edge)}`);
  assert.ok(mean(m.GRAIN.facet) < 0.6, `facet grains ${mean(m.GRAIN.facet)}`);
  g.kind.forEach((k, i) => {
    const n = Math.hypot(g.normals[3 * i], g.normals[3 * i + 1], g.normals[3 * i + 2]);
    if (k === m.GRAIN.inner) assert.equal(n, 0); else assert.ok(Math.abs(n - 1) < 1e-4, `grain ${i} normal ${n}`);
  });
});

test('a floor ring of grains: the count asked for, on its radius within the jitter, all the way round, seeded', () => {
  const radius = 0.12, count = 400, jitter = 0.002;
  const g = m.ringGrains('pad', radius, count, jitter);
  assert.equal(g.seed.length, count);
  assert.equal(g.positions.length, 3 * count);
  const sectors = new Set();
  for (let i = 0; i < count; i += 1) {
    const x = g.positions[3 * i], y = g.positions[3 * i + 1], z = g.positions[3 * i + 2];
    assert.equal(y, 0, 'on the floor');
    assert.ok(Math.abs(Math.hypot(x, z) - radius) <= 2.5 * jitter + 1e-6, `grain ${i} off the ring`);
    sectors.add(Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * 16) % 16);
    assert.ok(g.seed[i] >= 0 && g.seed[i] < 1 && g.scale[i] >= 0.5 && g.scale[i] <= 1.5);
  }
  assert.equal(sectors.size, 16, 'no gap in the ring');
  assert.deepEqual(m.ringGrains('pad', radius, count, jitter).positions, g.positions);
});

test('a tile of grains: an edge cohort round its rim (within the jitter), a fill inside, every side, seeded', () => {
  const counts = { edge: 8, fill: 3 }, jitter = 0.05;
  const g = m.tileGrains('tile:0', counts, jitter);
  assert.equal(g.seed.length, 11);
  assert.equal(g.local.length, 22);
  const sides = new Set();
  for (let i = 0; i < 11; i += 1) {
    const x = g.local[2 * i], z = g.local[2 * i + 1];
    if (g.edge[i] === 1) {
      assert.ok(Math.abs(Math.max(Math.abs(x), Math.abs(z)) - 0.5) <= 2.5 * jitter + 1e-6, `edge grain ${i} off the rim`);
      sides.add(Math.abs(x) > Math.abs(z) ? (x > 0 ? '+x' : '-x') : (z > 0 ? '+z' : '-z'));
    } else {
      assert.equal(g.edge[i], 0);
      assert.ok(Math.abs(x) <= 0.5 && Math.abs(z) <= 0.5, `fill grain ${i} outside the tile`);
    }
    assert.ok(g.seed[i] >= 0 && g.seed[i] < 1 && g.scale[i] >= 0.5 && g.scale[i] <= 1.5);
  }
  assert.equal([...g.edge].filter((e) => e === 1).length, 8, 'the edge cohort first, then the fill');
  assert.equal(sides.size, 4, 'the cohort runs round every side');
  assert.deepEqual(m.tileGrains('tile:0', counts, jitter).local, g.local);
  assert.notDeepEqual(m.tileGrains('tile:1', counts, jitter).local, g.local);
});

test('a tile of grains in a derby volume: spread across the ring and up off the floor in a dome, seeded', () => {
  const counts = { edge: 2, fill: 2 }, volume = { across: 1.2, up: 1.5 };
  const g = m.tileGrains('tile:0', counts, 0.05, volume);
  const flat = m.tileGrains('tile:0', counts, 0.05);
  assert.ok(flat.radial.every((v) => v === 0) && flat.up.every((v) => v === 0), 'no volume asked: flat, as before');
  let spread = 0, high = 0;
  for (let i = 0; i < 4; i += 1) {
    const r = g.radial[i], u = g.up[i];
    assert.ok(Math.abs(r) <= volume.across + 1e-6, `grain ${i} beyond the band`);
    assert.ok(u >= 0 && u <= volume.up * (1 - (r / volume.across) ** 2) + 1e-6, `grain ${i} outside the dome`);
    spread = Math.max(spread, Math.abs(r));
    high = Math.max(high, u);
  }
  assert.ok(spread > 0 && high > 0, 'the grains leave the flat strip');
  assert.deepEqual(m.tileGrains('tile:0', counts, 0.05, volume).up, g.up);
});

test('a floor ring in a derby volume: the same dome across the ring and up', () => {
  const volume = { across: 0.01, up: 0.02 }, radius = 0.12;
  const g = m.ringGrains('pad', radius, 300, 0, volume);
  let high = 0;
  for (let i = 0; i < 300; i += 1) {
    const x = g.positions[3 * i], y = g.positions[3 * i + 1], z = g.positions[3 * i + 2], d = Math.hypot(x, z) - radius;
    assert.ok(Math.abs(d) <= volume.across + 1e-6, `grain ${i} beyond the band`);
    assert.ok(y >= 0 && y <= volume.up * (1 - (d / volume.across) ** 2) + 1e-6, `grain ${i} outside the dome`);
    high = Math.max(high, y);
  }
  assert.ok(high > volume.up / 2, 'it rises off the floor');
});

test('grains along segments: the count asked for per segment, along all of it, near it, seeded', () => {
  const segments = [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2], per = 10, jitter = 0.01;
  const g = m.segmentGrains('outline', segments, per, jitter);
  assert.equal(g.seed.length, 20);
  for (let s = 0; s < 2; s += 1) {
    const ts = [];
    for (let i = s * per; i < (s + 1) * per; i += 1) {
      assert.equal(g.segment[i], s);
      const [x, y, z] = [g.positions[3 * i], g.positions[3 * i + 1], g.positions[3 * i + 2]];
      const t = s === 0 ? x : z / 2;
      const off = s === 0 ? Math.hypot(y, z) : Math.hypot(x, y);
      assert.ok(off <= 2.5 * jitter * Math.SQRT2 + 1e-6, `grain ${i} off its segment`);
      ts.push(t);
    }
    assert.ok(Math.min(...ts) < 1 / per + 0.03 && Math.max(...ts) > 1 - 1 / per - 0.03, 'from end to end');
  }
  assert.deepEqual(m.segmentGrains('outline', segments, per, jitter).positions, g.positions);
});

test('the authority rings, the spokes and the dial are grain tiles, and lose their material move', () => {
  assert.deepEqual(Object.keys(m.GRAIN_TILES).sort(), ['authority-rings:tiles', 'meander-border:spoke-tiles', 'sigil-ring:dial-blocks']);
  assert.equal(m.MATERIAL_MOVES['authority-rings:tiles'], undefined, 'the band travels in the grains now');
});

test('the radials are dim and unlit between the ring crossings, which stay lit', () => {
  const plain = m.GRAIN_TILES['meander-border:spoke-tiles'].grains.plain;
  assert.ok(plain.alpha.value < 1, 'the plain tiles are dimmer');
  assert.equal(plain.bloom.value, 0, 'the plain tiles do not glow');
  const tiles = m.spokeTiles([0]);
  assert.ok(tiles.some((t) => t.hot) && tiles.some((t) => !t.hot), 'a spoke has crossing tiles and plain ones');
  for (const key of ['authority-rings:tiles', 'sigil-ring:dial-blocks']) assert.ok(!('plain' in m.GRAIN_TILES[key].grains), `${key}: every tile lit`);
});

test('the outer ring (the dial) flashes seldom: its own beat, far slower than the shared pulse', () => {
  const dial = m.GRAIN_TILES['sigil-ring:dial-blocks'].grains;
  assert.ok(dial.pulse.value > 0, 'it still beats');
  assert.ok(dial.beatHz.value <= m.PULSE_HZ / 4, `${dial.beatHz.value} Hz against the shared ${m.PULSE_HZ} Hz`);
});

test('extend adds a new branch of params, and refuses one today\'s look already has', () => {
  const today = m.look0;
  const grown = m.extend(today, 'grainsTest', { a: m.p(1, 0, 2) });
  assert.equal(grown.params.grainsTest.a.value, 1);
  assert.ok(Object.isFrozen(grown.params));
  const first = Object.keys(today.params)[0];
  assert.throws(() => m.extend(today, first, { a: m.p(1) }), /already/);
});

test('light theme: a grain material adds light on the void and multiplies the paper, in the theme it is registered in and every one after', () => {
  const frag = 'void main() { gl_FragColor = vec4(1.0); }';
  const before = new m.ShaderMaterial({ fragmentShader: frag });
  const release = m.paintInScene(before, 2.5);
  m.setSceneTheme('dark');
  assert.equal(before.blending, m.AdditiveBlending, 'dark: additive');
  m.setSceneTheme('light');
  assert.ok(m.isSceneMultiply(before), 'light: multiply on paper');
  assert.equal(before.defines.SCENE_DENSITY, '2.5000', 'its own paper density');
  const late = new m.ShaderMaterial({ fragmentShader: frag });
  m.paintInScene(late);
  assert.ok(m.isSceneMultiply(late), 'registered while light: painted light at once');
  release();
  m.setSceneTheme('dark');
  assert.ok(m.isSceneMultiply(before), 'released: no longer repainted');
  assert.equal(late.blending, m.AdditiveBlending);
  assert.equal(m.sceneTheme(), 'dark');
});

test('light theme: every grain look stains the paper densely enough to read (a paper density of 1 or more)', () => {
  for (const [key, { grains }] of Object.entries(m.GRAIN_TILES)) assert.ok(grains.light.particleDensity.value >= 1, key);
  const C = m.crystalLook.params.grains.light;
  for (const part of ['lit', 'unlit', 'floor']) assert.ok(C[part].value >= 1, `crystal ${part}`);
});

test('obsidian shell: the grown crystal hull clears every facet by the margin, and by no more than it needs at the nearest', () => {
  const hull = m.crystalGeometry('ANY', true);
  const margin = 0.004;
  const before = planes(hull), after = planes(m.grownHull(hull, margin));
  assert.equal(after.length, before.length);
  const gaps = before.map(([, d], i) => after[i][1] - d);
  for (const [i, g] of gaps.entries()) assert.ok(g >= margin - 1e-7, `facet ${i} clears by ${g}`);
  assert.ok(Math.abs(Math.min(...gaps) - margin) < 1e-7, `the nearest facet clears by ${Math.min(...gaps)}`);
});

test('obsidian shell: the flat hull gives each corner its own facet\'s outward normal, so every edge stays sharp', () => {
  const hull = m.flatHull(m.crystalGeometry('ANY', true));
  const pos = hull.getAttribute('position'), nor = hull.getAttribute('normal');
  assert.ok(nor, 'a normal per vertex');
  const c = [0, 0, 0];
  for (let i = 0; i < pos.count; i += 1) { c[0] += pos.getX(i) / pos.count; c[1] += pos.getY(i) / pos.count; c[2] += pos.getZ(i) / pos.count; }
  const facets = planes(hull);
  let f = 0;
  for (let t = 0; t < pos.count; t += 3) {
    const [n] = facets[f++];
    for (let k = 0; k < 3; k += 1) {
      const v = [nor.getX(t + k), nor.getY(t + k), nor.getZ(t + k)];
      assert.ok(Math.abs(v[0] * n[0] + v[1] * n[1] + v[2] * n[2] - 1) < 1e-5, `triangle ${t / 3} corner ${k} takes its facet's normal`);
    }
    const p = [pos.getX(t) - c[0], pos.getY(t) - c[1], pos.getZ(t) - c[2]];
    assert.ok(n[0] * p[0] + n[1] * p[1] + n[2] * p[2] > 0, `triangle ${t / 3} faces out`);
  }
});

test('obsidian shell: every crystal grain, jittered to its clamp, lies inside the hull grown by the factory\'s margin', () => {
  // the factory grows one hull for every cluster by 2.5σ of the larger jitter, and a tenth more
  for (const lit of [true, false]) {
    const jitter = 0.01, jitterEdge = 0.02, margin = 2.5 * Math.max(jitter, jitterEdge) * 1.1;
    const grown = planes(m.grownHull(m.crystalGeometry('ANY', lit), margin));
    for (const id of ['0A', '3B', '7C']) {
      const g = m.crystalGrains(`${id}:x`, m.crystalGeometry(id, lit), m.crystalShape(id, lit), { facet: 400, edge: 300, inner: 60 }, jitter, jitterEdge);
      for (let i = 0; i < g.kind.length; i += 1) {
        const p = [g.positions[3 * i], g.positions[3 * i + 1], g.positions[3 * i + 2]];
        assert.ok(outside(grown, p) <= 1e-6, `${lit ? 'lit' : 'unlit'} ${id} grain ${i} stands ${outside(grown, p)} outside`);
      }
    }
  }
});

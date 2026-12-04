// The existing tier, wedge and cluster layout comes over unchanged: every number is compared with
// golden.json, which make-golden.mjs evaluated from the original prototype's own code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mock from '../data/mock.json' with { type: 'json' };
import golden from './golden/golden.json' with { type: 'json' };
import { galaxyLayout, galaxyNodes, nodeWorld, S, LIFT, NEED_Y, type MockData } from './index.ts';

const data = mock as unknown as MockData;
const layout = galaxyLayout(data);

test('the wedges match the current prototype', () => {
  assert.deepEqual(layout.wedges, golden.wedges);
});

test('the cluster arcs match the current prototype', () => {
  assert.deepEqual(layout.arcs, golden.arcs);
});

test('every tool, need and cluster angle and radius matches the current prototype', () => {
  assert.deepEqual(layout.pos, golden.pos);
  const nodes = galaxyNodes(data, layout);
  assert.deepEqual(nodes, golden.nodes.map(({ id, kind, a, r }) => ({ id, kind, a, r })));
});

test('the world units and plane heights match the current prototype', () => {
  assert.deepEqual({ S, LIFT, NEED_Y }, golden.constants);
});

test('every world position matches the current prototype, at its scene status', () => {
  const nodes = galaxyNodes(data, layout);
  nodes.forEach((n, i) => {
    const g = golden.nodes[i]!;
    // the prototype stores positions in a Float32Array
    assert.deepEqual(nodeWorld(n, g.status as 0 | 1 | 2).map(Math.fround), g.world, n.id);
  });
});

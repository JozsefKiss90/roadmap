import { test } from 'node:test';
import assert from 'node:assert/strict';
import { polar } from '../../layout/index.ts';
import { voxels } from '../kit/voxel.ts';
import { angleBetween, fromBoundary, placedTiles } from './measure.ts';

test('a drawn tile reads back at its layout radius and angle', () => {
  const set = voxels('t', [
    { at: polar(Math.PI / 2, 160, 0.01), size: 0.05, colour: 0 },
    { at: polar(-0.25, 280, 0.01), size: 0.04, colour: 0 },
  ]);
  const [a, b] = placedTiles(set.mesh);
  // instance matrices are float32: radii and angles read back to about 1e-5
  assert.ok(Math.abs(a!.r - 160) < 1e-3 && Math.abs(a!.a - Math.PI / 2) < 1e-5 && Math.abs(a!.size - 0.05) < 1e-6);
  assert.ok(Math.abs(b!.r - 280) < 1e-3 && Math.abs(b!.a + 0.25) < 1e-5);
  set.dispose();
});

test('the angle between two angles wraps round the circle', () => {
  assert.ok(Math.abs(angleBetween(0.1, 2 * Math.PI - 0.1) - 0.2) < 1e-9);
  assert.ok(Math.abs(angleBetween(Math.PI, -Math.PI)) < 1e-9);
  // 0.1 rad from the boundary at 0, at r 200: 20 layout units along the arc
  assert.ok(Math.abs(fromBoundary({ r: 200, a: 0.1, y: 0, size: 0 }, [0, 1]) - 20) < 1e-9);
});

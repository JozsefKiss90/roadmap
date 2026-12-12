import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { interleave } from '../../src/run/schedule.ts';
import { scanForFixtures } from '../../src/run/scan.ts';

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

test('arms are interleaved ABBA across repetitions, every task in each repetition', () => {
  const order = interleave(['t1', 't2'], 3, ['control', 'treatment']).map((r) => `${r.repetition} ${r.task_id} ${r.arm}`);
  assert.deepEqual(order, [
    '1 t1 control', '1 t1 treatment', '1 t2 control', '1 t2 treatment',
    '2 t1 treatment', '2 t1 control', '2 t2 treatment', '2 t2 control',
    '3 t1 control', '3 t1 treatment', '3 t2 control', '3 t2 treatment',
  ]);
});

test('the scan finds identifying substrings, fixture hashes and text whose hash is a fixture hash', () => {
  const fixture = 'expect(panel.width).toBe(412)';
  const fixtures = { hashes: [sha256(fixture)], markers: ['HELD-OUT-7f3a'] };
  assert.deepEqual(scanForFixtures([{ name: 'prompt', text: 'Make the panel wider.' }], fixtures), []);

  const found = scanForFixtures(
    [
      { name: 'prompt', text: 'Make the panel wider. See HELD-OUT-7f3a.' },
      { name: 'context-pack', text: `notes\n  ${fixture}  \nmore` },
      { name: 'skill', text: `checksum ${sha256(fixture)}` },
    ],
    fixtures,
  );
  assert.deepEqual(
    found.map((m) => `${m.name} ${m.kind}`),
    ['prompt marker', 'context-pack content-hash', 'skill hash'],
  );
  assert.equal(found[0]?.line, 1);
  assert.equal(found[1]?.line, 2);
});

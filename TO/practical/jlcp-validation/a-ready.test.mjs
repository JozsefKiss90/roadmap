import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from '../jlcp/packet.mjs';
import { Gate, initial } from '../jlcp/gate.mjs';
import { git, pins } from '../jlcp/profile.mjs';
import { auditGraph, packetSeal } from './a-ready.mjs';

function fixture(t) {
  const dir = mkdtempSync('/tmp/opencode/a-ready-test-');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('A seal rejects B, missing instructions and altered evaluator', () => {
  const base = git('rev-parse', '57b5043');
  const a = compile('03', base, 'A');
  assert.equal(packetSeal(a).evaluator, '9f7cb559a2ac9aacf8abc5b5328fbfba23b92f481aa60366ce36fc0b277da543');
  assert.throws(() => packetSeal(compile('03', base, 'B')), /packet changed/);
  assert.throws(() => packetSeal({ ...a, instructions: '' }), /instruction/);
  a.task.evaluator.commands[0] = 'true';
  assert.throws(() => packetSeal(a), /packet changed/);
});

test('graph rejects post-base provenance, unreviewed sources, embeddings and renderer symbols', t => {
  const dir = fixture(t);
  const file = 'graphify-out/graph.json';
  mkdirSync(join(dir, 'graphify-out'));
  const audit = data => {
    writeFileSync(join(dir, file), JSON.stringify({ built_at_commit: git('rev-parse', '57b5043'), nodes: [], ...data }));
    return () => auditGraph(dir, new Set([file]));
  };
  assert.throws(audit({ built_at_commit: git('rev-parse', '7a3676d') }));
  assert.throws(audit({ nodes: [{ source_file: 'later/factory.ts' }] }), /source/);
  assert.throws(audit({ embeddings: [1, 2] }), /solution/);
  assert.throws(audit({ label: 'l3RezBipyramid' }), /solution/);
  assert.throws(audit({ label: 'bipyramidParticles' }), /sampler/);
});

test('A retains exploration beyond six reads and half input but still reserves verification time', t => {
  const workspace = fixture(t);
  const state = { ...initial('03'), variant: 'A', stage: '03', allowed: ['factory.ts'] };
  const reserve = pins().reserve;
  const gate = new Gate({ workspace, state, reserve, save() {} });
  state.remaining.input = 150000;
  gate.tools(Array.from({ length: 7 }, (_, i) => ({ id: String(i), function: {
    name: 'read', arguments: JSON.stringify({ path: 'factory.ts' }) } })));
  assert.equal(state.reads, 7);
  state.remaining.seconds = reserve.seconds;
  assert.throws(() => gate.reserveRequest(100, 1, 'over-time'), /budget/);
  assert.equal(state.pending, null);
});

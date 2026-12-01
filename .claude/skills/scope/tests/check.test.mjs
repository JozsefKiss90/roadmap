// Tests for the scope helper's `check`. They run the command the way the skill
// does and look only at what it prints and its exit code. `check/packet.json` is
// a saved scope packet and `check/passing.json` a frontier map candidate that is
// true to it; every other candidate here is that one with a single thing changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const helper = resolve(here, '../scripts/scope.mjs');
const load = (name) => JSON.parse(readFileSync(join(here, 'check', name), 'utf8'));
const THIRD = '.scratch/trail/issues/03-build-the-thing.md';

/** Runs `check` in a fresh folder outside git on a changed copy of the passing candidate and of the packet. */
function check({ candidate = () => {}, packet = () => {}, args = ['--page', 'frontier-map'], setup = () => {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'scope-check-'));
  try {
    const drawn = load('passing.json');
    const facts = load('packet.json');
    setup(dir, facts);
    candidate(drawn, facts);
    packet(facts);
    writeFileSync(join(dir, 'candidate.json'), JSON.stringify(drawn));
    writeFileSync(join(dir, 'packet.json'), JSON.stringify(facts));
    const result = spawnSync(process.execPath, [helper, 'check', 'candidate.json', 'packet.json', ...args], {
      cwd: dir,
      encoding: 'utf8',
    });
    return { status: result.status, json: JSON.parse(result.stdout) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const node = (candidate, id) => candidate.nodes.find((n) => n.id === id);
const found = ({ json }) => json.findings.map((f) => [f.rule, f.level, f.element ?? null]);

/** Asserts the run failed on exactly one fault, of this rule, on this element. */
function assertOnlyFault(result, rule, element) {
  assert.deepEqual(found(result), [[rule, 'fault', element]]);
  assert.equal(result.status, 1);
  assert.equal(result.json.faults, 1);
  assert.equal(typeof result.json.findings[0].message, 'string');
}

test('a candidate true to the packet has no findings and exits 0', () => {
  const result = check();
  assert.deepEqual(result.json, { findings: [], faults: 0, warnings: 0 });
  assert.equal(result.status, 0);
});

test('the passing candidate also passes without naming a page', () => {
  assert.deepEqual(check({ args: [] }).json, { findings: [], faults: 0, warnings: 0 });
});

test('a primary element with no source is a fault', () => {
  assertOnlyFault(check({ candidate: (c) => delete node(c, 't01').sources }), 'source/missing', 't01');
});

test('a source whose path is not in the packet is a fault', () => {
  const result = check({
    args: [],
    candidate: (c) => c.nodes.push({ id: 'note', label: 'Note', sources: [{ path: 'README.md', line: 1, end_line: 2 }] }),
  });
  assertOnlyFault(result, 'source/not-in-packet', 'note');
});

test('a source whose line range runs past the end of its file is a fault', () => {
  assertOnlyFault(
    check({ candidate: (c) => (node(c, 't01').sources[0].end_line = 21) }),
    'source/not-in-packet',
    't01',
  );
});

test('a file the packet lists but did not parse cannot be cited', () => {
  const result = check({
    args: [],
    candidate: (c) =>
      c.nodes.push({ id: 'pdf', label: 'Diagram', sources: [{ path: '.scratch/trail/research/diagram.pdf', line: 1 }] }),
  });
  assertOnlyFault(result, 'source/not-in-packet', 'pdf');
});

test('an uncommitted file cited in the text form is checked against the packet like any source', () => {
  const result = check({
    candidate: (c) => (node(c, 't03').explanation = `Build the thing. Source: ${THIRD}:1-99 (uncommitted)`),
  });
  assertOnlyFault(result, 'source/not-in-packet', 't03');
});

test('the text form of a source on a committed file, and a verified source on an uncommitted one, are faults', () => {
  const first = '.scratch/trail/issues/01-first-question.md';
  const text = check({
    candidate: (c) => {
      delete node(c, 't01').sources;
      node(c, 't01').explanation += `. Source: ${first}:1-6 (uncommitted)`;
    },
  });
  assertOnlyFault(text, 'source/wrong-form', 't01');
  const verified = check({
    candidate: (c) => (node(c, 't03').sources = [{ path: THIRD, line: 1, end_line: 5 }]),
  });
  assertOnlyFault(verified, 'source/wrong-form', 't03');
});

test('a ticket node that cites another file than its ticket is a fault', () => {
  const result = check({
    candidate: (c) => (node(c, 't01').sources[0].path = '.scratch/trail/map.md'),
  });
  assertOnlyFault(result, 'ticket/source', 't01');
});

test('a ticket node for a number the packet does not hold is a fault', () => {
  const result = check({
    args: [],
    candidate: (c) =>
      c.nodes.push({
        id: 't09',
        label: '09 Invented',
        sublabel: 'research · open',
        sources: [{ path: '.scratch/trail/map.md', line: 1, end_line: 3 }],
      }),
  });
  assertOnlyFault(result, 'ticket/unknown', 't09');
});

test('a status stated differently from the packet is a fault', () => {
  assertOnlyFault(
    check({ candidate: (c) => (node(c, 't02').sublabel = 'grilling · open') }),
    'ticket/status',
    't02',
  );
});

test('a type stated differently from the packet is a fault', () => {
  assertOnlyFault(
    check({ candidate: (c) => (node(c, 't02').sublabel = 'research · claimed') }),
    'ticket/type',
    't02',
  );
});

test('a status the tracker does not know is compared as the packet holds it', () => {
  const change = { packet: (p) => (p.tickets[1].status = 'parked'), candidate: (c) => (node(c, 't02').sublabel = 'grilling · parked') };
  assert.deepEqual(found(check(change)), []);
  assert.deepEqual(found(check({ packet: (p) => (p.tickets[1].status = null), candidate: (c) => (node(c, 't02').sublabel = 'grilling · no status') })), []);
});

test('on a frontier map an added blocking edge is a fault', () => {
  const result = check({ candidate: (c) => c.edges.push({ id: 'b02-04', from: 't02', to: 't04' }) });
  assertOnlyFault(result, 'frontier-map/edge-added', 'b02-04');
});

test('on a frontier map a dropped blocking edge is a fault', () => {
  const result = check({ candidate: (c) => (c.edges = c.edges.filter((e) => e.id !== 'b02-03')) });
  assertOnlyFault(result, 'frontier-map/edge-dropped', 'b02-03');
});

test('an edge drawn the wrong way round is one added and one dropped', () => {
  const result = check({
    candidate: (c) => Object.assign(c.edges.find((e) => e.id === 'b01-04'), { from: 't04', to: 't01' }),
  });
  assert.deepEqual(found(result).sort(), [
    ['frontier-map/edge-added', 'fault', 'b01-04'],
    ['frontier-map/edge-dropped', 'fault', 'b01-04'],
  ]);
});

test('a blocker that names no ticket in the packet is given no edge', () => {
  // ticket 05 is blocked by 09, which the packet does not hold: the passing candidate has no such edge
  const result = check({
    candidate: (c) => {
      c.nodes.push({ id: 'ghost', label: 'Ghost', sources: [{ path: '.scratch/trail/map.md', line: 1 }] });
      c.edges.push({ id: 'b09-05', from: 'ghost', to: 't05' });
    },
  });
  assert.deepEqual(found(result), [
    ['frontier-map/node-added', 'fault', 'ghost'],
    ['frontier-map/edge-added', 'fault', 'b09-05'],
  ]);
});

test('without a page named, a blocking edge the packet lacks is a fault and a dropped one is not looked for', () => {
  const added = check({ args: [], candidate: (c) => c.edges.push({ id: 'b02-04', from: 't02', to: 't04' }) });
  assertOnlyFault(added, 'ticket/blockers', 'b02-04');
  const dropped = check({ args: [], candidate: (c) => (c.edges = c.edges.filter((e) => e.id !== 'b02-03')) });
  assert.deepEqual(found(dropped), []);
});

test('on a frontier map a ticket left off the page is a fault', () => {
  const result = check({ candidate: (c) => (c.nodes = c.nodes.filter((n) => n.id !== 't05')) });
  assertOnlyFault(result, 'frontier-map/ticket-dropped', 't05');
});

test('on a frontier map a ticket drawn in the colour of another state is a fault', () => {
  assertOnlyFault(check({ candidate: (c) => (node(c, 't05').type = 'frontend') }), 'frontier-map/state', 't05');
});

test('on a frontier map the frontier marks must be the packet frontier', () => {
  const unmarked = check({
    candidate: (c) => Object.assign(node(c, 't04'), { sublabel: 'task · open', emphasis: false }),
  });
  assertOnlyFault(unmarked, 'frontier-map/frontier', 't04');
  const marked = check({ candidate: (c) => (node(c, 't05').emphasis = true) });
  assertOnlyFault(marked, 'frontier-map/frontier', 't05');
});

test('a packet from before `files` is checked against its ticket headers and headings', () => {
  const old = (p) => delete p.files;
  assert.deepEqual(found(check({ packet: old })), []);
  assertOnlyFault(
    check({ packet: old, candidate: (c) => (node(c, 't01').sources[0].end_line = 21) }),
    'source/not-in-packet',
    't01',
  );
});

test('a packet read at another commit than the current one is a warning, and the check still passes', () => {
  const git = (dir, ...args) =>
    execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', ...args], {
      cwd: dir,
      encoding: 'utf8',
    }).trim();
  const repo = (dir) => {
    git(dir, 'init', '-q');
    git(dir, 'commit', '-q', '--allow-empty', '-m', 'first');
    return git(dir, 'rev-parse', 'HEAD');
  };
  const current = check({
    setup: (dir, packet) => (packet.commit = repo(dir)),
    candidate: (c, packet) => (c.meta.subtitle = c.meta.subtitle.replace('1111111', packet.commit.slice(0, 7))),
  });
  assert.deepEqual(current.json, { findings: [], faults: 0, warnings: 0 });

  const stale = check({ setup: (dir) => repo(dir) });
  assert.deepEqual(found(stale), [['packet/stale-commit', 'warning', null]]);
  assert.deepEqual([stale.json.faults, stale.json.warnings, stale.status], [0, 1, 0]);
  assert.match(stale.json.findings[0].message, /1111111/);
  assert.equal(stale.json.findings[0].displayed, false);

  // a card that holds the message with a word changed does not count as carrying it
  const shown = check({
    setup: (dir) => repo(dir),
    candidate: (c) => c.cards[0].items.push(stale.json.findings[0].message.replace(/now at \w+/, 'now at HEAD')),
  });
  assert.equal(shown.json.findings[0].displayed, false);
});

test('a warning whose message a card of the candidate carries is reported as displayed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'scope-check-'));
  try {
    const git = (...args) =>
      execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', ...args], { cwd: dir, encoding: 'utf8' });
    git('init', '-q');
    git('commit', '-q', '--allow-empty', '-m', 'first');
    const run = (candidate) => {
      writeFileSync(join(dir, 'candidate.json'), JSON.stringify(candidate));
      writeFileSync(join(dir, 'packet.json'), JSON.stringify(load('packet.json')));
      const result = spawnSync(process.execPath, [helper, 'check', 'candidate.json', 'packet.json'], { cwd: dir, encoding: 'utf8' });
      return JSON.parse(result.stdout).findings[0];
    };
    const candidate = load('passing.json');
    const first = run(candidate);
    assert.equal(first.displayed, false);
    candidate.cards[0].items.push(first.message);
    assert.deepEqual(run(candidate), { ...first, displayed: true });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a request that cannot be answered exits 2 with an error', () => {
  const run = (...args) => {
    const result = spawnSync(process.execPath, [helper, 'check', ...args], { cwd: join(here, 'check'), encoding: 'utf8' });
    return { status: result.status, json: JSON.parse(result.stdout) };
  };
  for (const args of [
    ['passing.json'],
    ['nowhere.json', 'packet.json'],
    ['passing.json', 'packet.json', '--page', 'treasure-map'],
    ['packet.json', 'passing.json'],
  ]) {
    const { status, json } = run(...args);
    assert.equal(status, 2, args.join(' '));
    assert.equal(typeof json.error, 'string', args.join(' '));
  }
});

test('a ticket node whose label or explanation names another ticket is a fault', () => {
  assertOnlyFault(check({ candidate: (c) => (node(c, 't01').label = '07 A wholly different ticket') }), 'ticket/title', 't01');
  assertOnlyFault(check({ candidate: (c) => (node(c, 't01').explanation = 'Something else') }), 'ticket/title', 't01');
});

test('a ticket node must cite the header lines of its ticket', () => {
  assertOnlyFault(check({ candidate: (c) => (node(c, 't01').sources[0].end_line = 3) }), 'ticket/source', 't01');
});

test('the uncommitted mark of a sublabel must match the packet', () => {
  assertOnlyFault(check({ candidate: (c) => (node(c, 't01').sublabel = `uncommitted · ${node(c, 't01').sublabel}`) }), 'ticket/uncommitted-mark', 't01');
  assertOnlyFault(
    check({ candidate: (c) => (node(c, 't03').sublabel = node(c, 't03').sublabel.replace('uncommitted · ', '')) }),
    'ticket/uncommitted-mark',
    't03',
  );
});

test('a subtitle that misstates the effort, the commit or the uncommitted changes is a fault', () => {
  for (const [from, to] of [['Effort trail', 'Effort trial'], ['1111111', '2222222'], ['uncommitted changes in the effort', 'no uncommitted changes']]) {
    assertOnlyFault(check({ candidate: (c) => (c.meta.subtitle = c.meta.subtitle.replace(from, to)) }), 'page/subtitle', null);
  }
});

test('the subtitle is the whole line the packet gives, not a line that merely contains its parts', () => {
  // "no uncommitted changes in the effort" contains "uncommitted changes in the effort"
  for (const [from, to] of [
    ['uncommitted changes in the effort', 'no uncommitted changes in the effort'],
    ['Effort trail', 'Effort trail-two'],
    [' · drawn 2026-12-01', ''],
    ['Effort trail', 'Not really · Effort trail'],
  ]) {
    assertOnlyFault(check({ candidate: (c) => (c.meta.subtitle = c.meta.subtitle.replace(from, to)) }), 'page/subtitle', null);
  }
});

test('a packet read outside git has every file uncommitted, so the text form is the right one', () => {
  const result = check({
    packet: (p) => Object.assign(p, { commit: null, dirty: null, uncommitted: [] }),
    candidate: (c) => {
      c.meta.subtitle = 'Effort trail · not in a git repository · drawn 2026-12-01';
      for (const n of c.nodes) {
        if (!n.sources) continue;
        const [{ path, line, end_line }] = n.sources;
        delete n.sources;
        n.explanation += `. Source: ${path}:${line}-${end_line} (uncommitted)`;
        n.sublabel = `uncommitted · ${n.sublabel}`;
      }
    },
  });
  assert.deepEqual(result.json.findings, []);
});

test('on a frontier map a node that is no ticket of the packet is a fault', () => {
  const extra = (id) => (c) =>
    c.nodes.push({ ...node(c, 't05'), id, col: 5, type: 'frontend', emphasis: true, sublabel: 'research · open · frontier' });
  assertOnlyFault(check({ candidate: extra('x09') }), 'frontier-map/node-added', 'x09');
  assertOnlyFault(check({ candidate: extra('t05-2') }), 'frontier-map/node-added', 't05-2');
});

test('on a frontier map an edge from a node that is not on the page is a fault', () => {
  const result = check({ candidate: (c) => (c.edges.find((e) => e.id === 'b01-02').from = 't01-9') });
  assert.deepEqual(found(result), [
    ['frontier-map/edge-added', 'fault', 'b01-02'],
    ['frontier-map/edge-dropped', 'fault', 'b01-02'],
  ]);
});

test('on a frontier map the faults card and the fault marks must be the packet faults', () => {
  assertOnlyFault(check({ candidate: (c) => c.cards.pop() }), 'frontier-map/faults', null);
  assertOnlyFault(check({ candidate: (c) => (c.cards.at(-1).title = 'Faults (3)') }), 'frontier-map/faults', null);
  assertOnlyFault(check({ candidate: (c) => (node(c, 't05').sublabel = 'research · open') }), 'frontier-map/faults', 't05');
  assertOnlyFault(check({ candidate: (c) => (node(c, 't01').sublabel = 'fault · research · resolved') }), 'frontier-map/faults', 't01');
});

test('a candidate that is not shaped like one exits 2 with an error, not a fault', () => {
  const result = check({ candidate: (c) => c.nodes.push(null) });
  assert.equal(result.status, 2);
  assert.equal(typeof result.json.error, 'string');
});

test('two tickets sharing a number are each held to their own node, told apart by the file it cites', () => {
  const twin = '.scratch/trail/issues/04-other-fourth.md';
  const result = check({
    packet: (p) => {
      const fourth = p.tickets.find((t) => t.number === '04');
      p.tickets.push({ ...fourth, slug: 'other-fourth', title: 'Other fourth', file: twin, status: 'resolved', state: 'resolved' });
      p.files.push({ path: twin, kind: 'ticket', lines: 9 });
    },
    candidate: (c) => {
      const first = node(c, 't04');
      first.id = 't04-1';
      c.nodes.push({
        ...first,
        id: 't04-2',
        col: 5,
        type: 'backend',
        emphasis: false,
        sublabel: 'task · resolved',
        explanation: 'Other fourth',
        sources: [{ path: twin, line: 1, end_line: 6, label: 'ticket 04' }],
      });
      for (const edge of c.edges) if (edge.to === 't04') edge.to = 't04-1';
    },
  });
  assert.deepEqual(result.json.findings, []);
});

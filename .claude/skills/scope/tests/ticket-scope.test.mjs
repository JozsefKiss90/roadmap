// Tests for the scope helper's `ticket`: the scope of one ticket as compact
// data, read off a saved scope packet and the saved graph. They run the command
// the way the skill does and look only at what it prints and its exit code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const helper = resolve(here, '../scripts/scope.mjs');
const json = (path) => JSON.parse(readFileSync(join(here, path), 'utf8'));
const issue = (name) => `.scratch/trail/issues/${name}.md`;
const MAP = '.scratch/trail/map.md';

/** Runs `ticket` in a fresh folder on the trail packet and, unless told otherwise, the saved graph. */
function ticket(number, { graph = (g) => g, withGraph = true, packet = () => {}, files = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'scope-ticket-'));
  try {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
    const facts = json('expected/trail.json');
    packet(facts);
    writeFileSync(join(dir, 'packet.json'), JSON.stringify(facts));
    const args = ['ticket', 'packet.json', number];
    if (withGraph) {
      writeFileSync(join(dir, 'graph.json'), JSON.stringify(graph(json('graph/trail.json'))));
      args.push('graph.json');
    }
    const result = spawnSync(process.execPath, [helper, ...args], { cwd: dir, encoding: 'utf8' });
    return { status: result.status, json: JSON.parse(result.stdout) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a ticket is printed with its facts, its question and where the packet links it', () => {
  const { status, json: scope } = ticket('01', { withGraph: false });
  assert.equal(status, 0);
  assert.equal(scope.effort, 'trail');
  assert.deepEqual(scope.ticket, {
    number: '01',
    title: 'First question',
    type: 'research',
    status: 'resolved',
    state: 'resolved',
    file: issue('01-first-question'),
    header: { line: 1, end_line: 6 },
    question: { file: issue('01-first-question'), heading: 'Question', line: 8, end_line: 16 },
  });
  assert.deepEqual(scope.blockers, []);
  assert.deepEqual(scope.linked, [
    { direction: 'out', place: { file: MAP, heading: 'Map: a sample trail', line: 1, end_line: 11 }, links: [{ file: issue('01-first-question'), line: 6, text: 'a sample trail' }] },
    { direction: 'in', place: { file: MAP, heading: 'Decisions so far', line: 11, end_line: 11 }, links: [{ file: MAP, line: 11, text: 'First question' }] },
  ]);
  assert.equal(scope.graph, null);
});

test('each blocker comes with its status and the place of its answer, or of its header when it has none', () => {
  const { json: scope } = ticket('03', { withGraph: false });
  assert.deepEqual(scope.blockers, [
    {
      number: '01',
      title: 'First question',
      status: 'resolved',
      state: 'resolved',
      answered: true,
      cite: { file: issue('01-first-question'), heading: 'Answer', line: 17, end_line: 23 },
    },
    {
      number: '02',
      title: 'Second question',
      status: 'claimed',
      state: 'claimed',
      answered: false,
      cite: { file: issue('02-second-question'), heading: null, line: 1, end_line: 5 },
    },
  ]);
});

test('a relation only the graph holds is listed under its tag, with the section it leads to', () => {
  const { json: scope } = ticket('01');
  assert.deepEqual(scope.graph, {
    related: [],
    inferred: [
      {
        place: { file: issue('03-third-question'), heading: 'Question', line: 7, end_line: 9 },
        via: [{ here: 'Trailhead', there: 'Climb', relation: 'conceptually_related_to', tag: 'INFERRED', score: 0.75 }],
      },
    ],
    ambiguous: 0,
  });
});

test('an ambiguous relation is counted and not listed, and a place the packet already gives is not repeated', () => {
  // ticket 03: its inferred relation leads to the answer of its blocker 01, its ambiguous one to the map
  const { json: scope } = ticket('03');
  assert.deepEqual(scope.graph, { related: [], inferred: [], ambiguous: 1 });
});

test('a relation the graph read directly is listed as related, and a file outside the effort by its line', () => {
  const { json: scope } = ticket('01', {
    graph: (g) => {
      g.nodes.push({ id: 'glossary_trail', label: 'Trail', _origin: 'semantic', file_type: 'concept', source_file: 'GLOSSARY.md', source_location: 'L12' });
      g.nodes.push({ id: 'glossary_terms', label: 'Terms', _origin: 'ast', node_kind: 'heading', source_file: 'GLOSSARY.md', source_location: 'L3' });
      g.links.push({ source: 'scratch_trail_issues_01_first_question_trailhead', target: 'glossary_trail', relation: 'references', _origin: 'semantic', confidence: 'EXTRACTED', confidence_score: 1.0 });
      return g;
    },
  });
  assert.deepEqual(scope.graph.related, [
    {
      place: { file: 'GLOSSARY.md', heading: 'Terms', line: 12, end_line: 12 },
      via: [{ here: 'Trailhead', there: 'Trail', relation: 'references', tag: 'EXTRACTED', score: 1 }],
    },
  ]);
});

test('a glossary term the graph points at is the whole entry, when the glossary is where the helper runs', () => {
  const { json: scope } = ticket('01', {
    files: { 'GLOSSARY.md': '# Glossary\n\n## Terms\n\n**Trail**:\nA marked way on foot.\n_Avoid_: path\n\n**Hut**:\nWhere a trail ends.\n' },
    graph: (g) => {
      g.nodes.push({ id: 'glossary_trail', label: 'Trail', _origin: 'semantic', file_type: 'concept', source_file: 'GLOSSARY.md', source_location: 'L5' });
      g.nodes.push({ id: 'glossary_terms', label: 'Terms', _origin: 'ast', node_kind: 'heading', source_file: 'GLOSSARY.md', source_location: 'L3' });
      g.links.push({ source: 'scratch_trail_issues_01_first_question_trailhead', target: 'glossary_trail', relation: 'references', _origin: 'semantic', confidence: 'EXTRACTED', confidence_score: 1.0 });
      return g;
    },
  });
  // the term's line, its definition and its aliases: the wording can be drawn from the lines cited
  assert.deepEqual(scope.graph.related.map((item) => item.place), [{ file: 'GLOSSARY.md', heading: 'Terms', line: 5, end_line: 7 }]);
});

test('a number two tickets share settles on neither: they are listed, and one is named by its file', () => {
  const twin = issue('02-second-question-again');
  const twice = (facts) => { facts.tickets.push({ ...facts.tickets[1], slug: 'second-question-again', title: 'Second question again', file: twin }); };
  const { status, json: answer } = ticket('02', { withGraph: false, packet: twice });
  assert.equal(status, 3);
  assert.match(answer.error, /2 tickets share the number 02/);
  assert.deepEqual(answer.candidates, [
    { number: '02', title: 'Second question', file: issue('02-second-question') },
    { number: '02', title: 'Second question again', file: twin },
  ]);
  const picked = ticket(twin, { withGraph: false, packet: twice });
  assert.equal(picked.status, 0);
  assert.equal(picked.json.ticket.title, 'Second question again');
});

test('a ticket the packet does not hold is a request that cannot be answered', () => {
  const { status, json: scope } = ticket('42');
  assert.equal(status, 2);
  assert.match(scope.error, /42/);
});

test('the tickets the packet says this ticket blocks are listed as its dependents, each by its header', () => {
  const { json: scope } = ticket('01', { withGraph: false });
  assert.deepEqual(scope.dependents, [
    { number: '02', title: 'Second question', status: 'claimed', state: 'claimed', cite: { file: issue('02-second-question'), heading: null, line: 1, end_line: 5 } },
    { number: '03', title: 'Third question', status: 'open', state: 'blocked', cite: { file: issue('03-third-question'), heading: null, line: 1, end_line: 5 } },
    { number: '04', title: 'Fourth question', status: 'open', state: 'open', cite: { file: issue('04-fourth-question'), heading: null, line: 1, end_line: 5 } },
  ]);
  assert.deepEqual(ticket('05', { withGraph: false }).json.dependents, []);
});

test('a dependent the graph relates by its whole file is the packet\'s to state, not the graph\'s', () => {
  // the model pass often restates "04 is blocked by 01" as a relation between the two files
  const { json: scope } = ticket('01', {
    graph: (g) => {
      g.nodes.push({ id: 'fourth_whole', label: 'Fourth question', _origin: 'semantic', source_file: issue('04-fourth-question'), source_location: 'L1' });
      g.links.push({ source: 'fourth_whole', target: 'scratch_trail_issues_01_first_question_trailhead', relation: 'references', _origin: 'semantic', confidence: 'EXTRACTED', confidence_score: 1.0 });
      return g;
    },
  });
  assert.deepEqual(scope.graph.related, []);
});

test('a link to a file whose lines the packet does not hold is kept, as a place with no lines', () => {
  const { json: scope } = ticket('05', {
    withGraph: false,
    packet: (p) => {
      p.tickets[4].links.push(
        { line: 8, text: 'Trail', target: '../../../GLOSSARY.md#trail', path: 'GLOSSARY.md', fragment: 'trail', ticket: null },
        { line: 9, text: 'a sketch', target: '../sketch.png', path: '.scratch/trail/sketch.png', fragment: null, ticket: null },
      );
      p.files.push({ path: '.scratch/trail/sketch.png', kind: 'image', lines: null });
    },
  });
  assert.deepEqual(scope.linked, [
    { direction: 'out', place: { file: '.scratch/trail/sketch.png', heading: null, line: null, end_line: null }, links: [{ file: issue('05-fifth-question'), line: 9, text: 'a sketch' }] },
    { direction: 'out', place: { file: 'GLOSSARY.md', heading: null, line: null, end_line: null }, links: [{ file: issue('05-fifth-question'), line: 8, text: 'Trail' }] },
  ]);
});

test('a ticket is found by its number without the leading zero', () => {
  const { status, json: scope } = ticket('3', { withGraph: false });
  assert.equal(status, 0);
  assert.equal(scope.ticket.number, '03');
});

test('an ambiguous relation to a place the page shows through a stronger relation is not counted as left off', () => {
  // ticket 03: a direct relation is added to the very section its ambiguous one leads to
  const { json: scope } = ticket('03', {
    graph: (g) => {
      g.links.push({ source: 'scratch_trail_issues_03_third_question_climb', target: 'scratch_trail_map_trail_end', relation: 'references', _origin: 'semantic', confidence: 'EXTRACTED', confidence_score: 1.0 });
      return g;
    },
  });
  assert.equal(scope.graph.ambiguous, 0);
  assert.deepEqual(scope.graph.related.map((entry) => entry.place), [{ file: MAP, heading: 'Destination', line: 5, end_line: 8 }]);
});

test('a packet whose tickets lack their fields is a request that cannot be answered, not a crash', () => {
  const { status, json: scope } = ticket('01', { withGraph: false, packet: (p) => { p.tickets = [{ number: '01' }]; } });
  assert.equal(status, 2);
  assert.match(scope.error, /scope packet/);
});

test('a packet whose specs or wayfinding map are not what a packet holds is a request that cannot be answered', () => {
  const nullSpec = ticket('01', { withGraph: false, packet: (p) => { p.specs = [null]; } });
  assert.equal(nullSpec.status, 2);
  assert.match(nullSpec.json.error, /scope packet/);
  const badMap = ticket('01', { withGraph: false, packet: (p) => { p.wayfinding_map = { decisions: 'x' }; } });
  assert.equal(badMap.status, 2);
  assert.match(badMap.json.error, /scope packet/);
});

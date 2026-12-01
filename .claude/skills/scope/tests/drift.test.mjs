// Tests for the helper's `drift` command. They run the command the way the
// skill does and look only at what it prints and its exit code. The graph is a
// saved file: Graphify is not run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const helper = resolve(here, '../scripts/scope.mjs');
const savedGraph = join(here, 'graph/trail.json');

/** A folder holding the `trail` sample effort and the sample glossary. Not a git repository: drift asks git nothing. */
function withTrail(body) {
  const dir = mkdtempSync(join(tmpdir(), 'scope-drift-'));
  cpSync(join(here, 'samples/wayfinder'), join(dir, '.scratch'), { recursive: true });
  cpSync(join(here, 'drift/GLOSSARY.md'), join(dir, 'GLOSSARY.md'));
  try {
    return body(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function run(cwd, ...args) {
  const result = spawnSync(process.execPath, [helper, 'drift', ...args], { cwd, encoding: 'utf8' });
  return { status: result.status, json: JSON.parse(result.stdout) };
}

const concept = (label, file, line, fileType = 'concept') => ({
  id: label.toLowerCase().replace(/\W+/g, '_'),
  label,
  _origin: 'semantic',
  file_type: fileType,
  source_file: file,
  source_location: `L${line}`,
});

/** Saves the trail graph with further concept nodes and returns its path. */
function graphWith(dir, ...nodes) {
  const graph = JSON.parse(readFileSync(savedGraph, 'utf8'));
  graph.nodes.push(...nodes);
  const file = join(dir, 'graph.json');
  writeFileSync(file, JSON.stringify(graph));
  return file;
}

const FIRST = '.scratch/trail/issues/01-first-question.md';
const THIRD = '.scratch/trail/issues/03-third-question.md';

test('a concept the glossary does not define is listed with the file and heading it appears under', () => {
  withTrail((dir) => {
    const { status, json } = run(dir, 'trail', savedGraph);
    assert.equal(status, 0);
    assert.deepEqual(json.missing, []);
  });
  withTrail((dir) => {
    const { json } = run(dir, 'trail', graphWith(dir, concept('Plan', FIRST, 23)));
    assert.deepEqual(json.missing, [
      { term: 'Plan', label: 'Plan', appears: [{ file: FIRST, heading: 'Evidence', lines: [23] }] },
    ]);
  });
});

test('a concept whose words the effort never writes is listed apart as coined by the model', () => {
  withTrail((dir) => {
    const { json } = run(dir, 'trail', savedGraph);
    assert.deepEqual(json.coined, [
      { term: 'Trailhead', label: 'Trailhead', appears: [{ file: FIRST, heading: 'Answer', lines: [19] }] },
    ]);
  });
});

test('a concept that differs from a glossary term only by case or plural is not missing', () => {
  withTrail((dir) => {
    // The graph names "Climb" and "Trail end"; the glossary defines "Climbs" and "trail End".
    const { json } = run(dir, 'trail', savedGraph);
    assert.deepEqual([...json.missing, ...json.coined].map((entry) => entry.term), ['Trailhead']);
  });
});

test('glossary terms the effort never uses are listed apart, with their section', () => {
  withTrail((dir) => {
    // "Gate" is used as "gate", "Climbs" as "climb", "trail End" as "trail ends".
    assert.deepEqual(run(dir, 'trail', savedGraph).json.unused, [
      { term: 'Summit', section: 'Weather', line: 22 },
    ]);
  });
});

test('every place the effort writes a missing term is listed, plural or not', () => {
  withTrail((dir) => {
    const graph = graphWith(dir, concept('Trail', THIRD, 9));
    const [trail] = run(dir, 'trail', graph).json.missing.filter((entry) => entry.term === 'Trail');
    assert.deepEqual(
      trail.appears.map((place) => `${place.file.split('/').pop()} ${place.heading} ${place.lines}`),
      [
        '01-first-question.md 01: First question 6',
        '01-first-question.md Question 10',
        '03-third-question.md Question 9',
        'map.md Map: a sample trail 1',
        'map.md Destination 7',
      ],
    );
  });
});

test('a note in brackets after a label is not part of the term', () => {
  withTrail((dir) => {
    const graph = graphWith(dir, concept('Climbs (the steep ones)', THIRD, 9), concept('Plan (drawn)', FIRST, 23));
    const { json } = run(dir, 'trail', graph);
    assert.deepEqual(json.missing.map((entry) => [entry.term, entry.label]), [['Plan', 'Plan (drawn)']]);
    assert.deepEqual(json.coined.map((entry) => entry.term), ['Trailhead']);
  });
});

test('a missing term the glossary tells writers to avoid names the term to use', () => {
  withTrail((dir) => {
    const graph = graphWith(dir, concept('Ascents', THIRD, 9));
    const [ascent] = run(dir, 'trail', graph).json.coined.filter((entry) => entry.term === 'Ascents');
    assert.equal(ascent.glossary_avoids_for, 'Climbs');
  });
});

test('labels that are no term are set aside with the reason, not listed as missing', () => {
  withTrail((dir) => {
    const graph = graphWith(
      dir,
      concept('The gate is the only way in', FIRST, 19, 'rationale'),
      concept('Conflict: two gates on one plan', FIRST, 23),
      concept('@trail/gate-kit', FIRST, 23),
      concept('gate-kit', FIRST, 23),
      concept('Summit', 'GLOSSARY.md', 22),
    );
    const { json } = run(dir, 'trail', graph);
    assert.deepEqual([...json.missing, ...json.coined].map((entry) => entry.term), ['Trailhead']);
    assert.deepEqual(json.set_aside, [
      { label: '@trail/gate-kit', file: FIRST, reason: 'written like a package, file or command name' },
      { label: 'Conflict: two gates on one plan', file: FIRST, reason: 'a statement, not a term' },
      { label: 'gate-kit', file: FIRST, reason: 'written like a package, file or command name' },
      { label: 'The gate is the only way in', file: FIRST, reason: 'a statement, not a term' },
    ]);
  });
});

test('the output says it is advisory and names the domain-modeling skill, with the counts', () => {
  withTrail((dir) => {
    const { json } = run(dir, 'trail', savedGraph);
    assert.match(json.advisory, /advisory/i);
    assert.match(json.advisory, /domain-modeling/);
    assert.deepEqual(json.counts, { glossary_terms: 4, concepts: 3, missing: 0, coined: 1, unused: 1, set_aside: 0 });
  });
});

test('a graph with no concepts layer is refused', () => {
  withTrail((dir) => {
    const graph = JSON.parse(readFileSync(savedGraph, 'utf8'));
    graph.nodes = graph.nodes.filter((node) => node._origin !== 'semantic');
    writeFileSync(join(dir, 'structure.json'), JSON.stringify(graph));
    const { status, json } = run(dir, 'trail', join(dir, 'structure.json'));
    assert.equal(status, 2);
    assert.match(json.error, /concepts/);
  });
});

test('a missing glossary, graph or effort is a request that cannot be answered', () => {
  withTrail((dir) => {
    assert.equal(run(dir, 'trail', join(dir, 'none.json')).status, 2);
    assert.equal(run(dir, 'nowhere', savedGraph).status, 2);
    assert.equal(run(dir, 'trail').status, 2);
    rmSync(join(dir, 'GLOSSARY.md'));
    assert.match(run(dir, 'trail', savedGraph).json.error, /GLOSSARY\.md/);
  });
});

test('drift writes nothing', () => {
  withTrail((dir) => {
    const listing = () => spawnSync('find', [dir, '-type', 'f', '-printf', '%p %s %T@\n'], { encoding: 'utf8' }).stdout;
    const before = listing();
    run(dir, 'trail', savedGraph);
    assert.equal(listing(), before);
  });
});

const IRREGULAR_GLOSSARY = [
  '# Language',
  '',
  '## Terms',
  '',
  '**Status**:',
  'Where a thing stands.',
  '_Avoid_: phase',
  '',
  '**Use case**:',
  'One thing a walker wants.',
  '',
  '**Analysis**:',
  'A study.',
  '',
  '**Cache**:',
  'A store.',
  '',
  '**Lenses**:',
  'Ways of looking.',
  '',
  '**Boxes**:',
  'Containers.',
  '',
].join('\n');

test('plurals in -es, -ses and -yses match their singular, in the concepts and in the text', () => {
  withTrail((dir) => {
    writeFileSync(join(dir, 'GLOSSARY.md'), IRREGULAR_GLOSSARY);
    appendFileSync(join(dir, THIRD), '\nThe statuses, analyses and caches of two use cases, seen through one lens.\n');
    const graph = graphWith(
      dir,
      concept('Statuses', THIRD, 9),
      concept('Use cases', THIRD, 9),
      concept('analyses', THIRD, 9),
      concept('Caches', THIRD, 9),
      concept('Lens', THIRD, 9),
      concept('Phases', THIRD, 9),
    );
    const { json } = run(dir, 'trail', graph);
    // "Phases" is the avoided alias "phase"; "Boxes" is the one term the text never writes.
    assert.deepEqual(json.missing.map((entry) => entry.term), ['Climb', 'Trail end']);
    assert.deepEqual(
      json.coined.map((entry) => [entry.term, entry.glossary_avoids_for ?? null]),
      [['Phases', 'Status'], ['Trailhead', null]],
    );
    assert.deepEqual(json.unused.map((entry) => entry.term), ['Boxes']);
  });
});

test('a word that only looks like a plural of another is a different term', () => {
  withTrail((dir) => {
    writeFileSync(join(dir, 'GLOSSARY.md'), '## Terms\n\n**Note**:\nA file.\n\n**Gas**:\nNot a gate.\n');
    appendFileSync(join(dir, THIRD), '\nThis is not a ga.\n');
    assert.deepEqual(run(dir, 'trail', savedGraph).json.unused.map((entry) => entry.term), ['Note', 'Gas']);
  });
});

test('a graph whose nodes cannot be read, or a glossary that is a folder, is a request that cannot be answered', () => {
  withTrail((dir) => {
    const broken = (change) => {
      const graph = JSON.parse(readFileSync(savedGraph, 'utf8'));
      change(graph);
      writeFileSync(join(dir, 'broken.json'), JSON.stringify(graph));
      return run(dir, 'trail', join(dir, 'broken.json'));
    };
    const unnamed = broken((graph) => graph.nodes.push({ id: 'x', _origin: 'semantic', source_file: FIRST }));
    assert.equal(unnamed.status, 2);
    assert.match(unnamed.json.error, /label/);
    const empty = broken((graph) => graph.nodes.push(null));
    assert.equal(empty.status, 2);
    assert.match(empty.json.error, /not a graph/);
    mkdirSync(join(dir, 'folder'));
    const folder = run(dir, 'trail', savedGraph, '--glossary', 'folder');
    assert.equal(folder.status, 2);
    assert.match(folder.json.error, /folder/);
  });
});

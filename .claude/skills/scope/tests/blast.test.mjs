// Tests for the scope helper's `blast`: what depends on one concept of the
// effort's graph, closest first, read off a saved scope packet and the saved
// graph. They run the command the way the skill does and look only at what it
// prints and its exit code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const helper = resolve(here, '../scripts/scope.mjs');
const json = (path) => JSON.parse(readFileSync(join(here, path), 'utf8'));
const issue = (name) => `.scratch/trail/issues/${name}.md`;
const TRAILHEAD = 'scratch_trail_issues_01_first_question_trailhead';

const GLOSSARY = '# Glossary\n\n## Trails\n\n**Gate**:\nWhere a trail may be entered.\n_Avoid_: door\n\n**Plan**:\nThe drawing of the trails.\n';

/** A fresh folder with the trail effort in it, as the repository root the helper runs from, and a glossary when asked. */
function folder({ effort = true, glossary = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'scope-blast-'));
  if (effort) cpSync(join(here, 'samples/wayfinder/trail'), join(dir, '.scratch/trail'), { recursive: true });
  if (glossary) writeFileSync(join(dir, 'GLOSSARY.md'), GLOSSARY);
  return dir;
}

/** Runs `blast` in such a folder on the trail packet and the saved graph, changed as asked. */
function blast(name, { graph = (g) => g, packet = (p) => p, ...files } = {}) {
  const dir = folder(files);
  try {
    writeFileSync(join(dir, 'packet.json'), JSON.stringify(packet(json('expected/trail.json'))));
    writeFileSync(join(dir, 'graph.json'), JSON.stringify(graph(json('graph/trail.json'))));
    const result = spawnSync(process.execPath, [helper, 'blast', 'packet.json', 'graph.json', ...(name === null ? [] : [name])], { cwd: dir, encoding: 'utf8' });
    return { status: result.status, json: JSON.parse(result.stdout) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const concept = (id, label, file, line) => ({ id, label, _origin: 'semantic', file_type: 'concept', source_file: file, source_location: `L${line}` });
const link = (source, target, confidence, relation = 'references') => ({ source, target, relation, confidence, confidence_score: confidence === 'EXTRACTED' ? 1 : 0.5, _origin: 'semantic' });

/** The saved graph with a concept in ticket 04 that Trailhead is read to relate to, and one in ticket 05 a step further. */
function withSummit(graph) {
  graph.nodes.push(concept('summit', 'Summit', issue('04-fourth-question'), 8), concept('ridge', 'Ridge (north side)', issue('05-fifth-question'), 8));
  graph.links.push(link('summit', TRAILHEAD, 'EXTRACTED', 'depends_on'), link('ridge', 'summit', 'EXTRACTED'));
  return graph;
}

test('a concept is found by its name and printed with the place it stands in', () => {
  const { status, json: radius } = blast('trailhead');
  assert.equal(status, 0);
  assert.equal(radius.effort, 'trail');
  assert.deepEqual(radius.concept, {
    id: TRAILHEAD,
    label: 'Trailhead',
    in_graph: true,
    // the Answer down to its first subsection
    place: { file: issue('01-first-question'), heading: 'Answer', line: 17, end_line: 20 },
  });
  assert.deepEqual(radius.named, []);
});

/** The saved graph with a concept Gate where ticket 01 answers "At the gate." */
function withGate(graph) {
  graph.nodes.push(concept('gate', 'Gate', issue('01-first-question'), 19));
  return graph;
}
const EVIDENCE = { file: issue('01-first-question'), heading: 'Evidence', line: 21, end_line: 23 };

test('every place whose text writes the concept is listed first, read from the files and not the graph', () => {
  // "The gate is on the plan." under Evidence: no relation of the graph leads there
  const { status, json: radius } = blast('Gate', { graph: withGate });
  assert.equal(status, 0);
  assert.deepEqual(radius.named, [{ place: EVIDENCE, kind: 'ticket', ticket: '01', lines: [23] }]);
  assert.deepEqual([radius.direct, radius.indirect, radius.inferred], [[], [], []]);
});

test('a place that writes the concept is not listed again for a relation of the graph', () => {
  const related = (graph) => {
    withGate(graph).nodes.push(concept('plan_note', 'Plan note', issue('01-first-question'), 23));
    graph.links.push(link('plan_note', 'gate', 'EXTRACTED'));
    return graph;
  };
  const { json: radius } = blast('Gate', { graph: related });
  assert.deepEqual(radius.named.map((item) => item.place), [EVIDENCE]);
  assert.deepEqual(radius.direct, []);
});

test('a name the files write and the graph has no concept for is answered from the files alone', () => {
  const { status, json: radius } = blast('plan');
  assert.equal(status, 0);
  assert.deepEqual(radius.concept, { id: null, label: 'plan', in_graph: false, place: null });
  assert.deepEqual(radius.named, [{ place: EVIDENCE, kind: 'ticket', ticket: '01', lines: [23] }]);
  assert.deepEqual([radius.direct, radius.indirect, radius.inferred, radius.ambiguous], [[], [], [], 0]);
});

test('a name is matched whatever its case, its plural, and `_` or `-` between its words', () => {
  for (const name of ['trail_end', 'Trail-Ends']) {
    const { status, json: radius } = blast(name);
    assert.equal(status, 0);
    assert.equal(radius.concept.label, 'Trail end');
  }
});

test('a glossary term that writes the concept is a place of its whole entry, and so is one the graph points at', () => {
  const inGlossary = (graph) => {
    withGate(graph).nodes.push(
      { id: 'glossary_trails', label: 'Trails', node_kind: 'heading', source_file: 'GLOSSARY.md', source_location: 'L3', _origin: 'ast' },
      concept('glossary_plan', 'Plan', 'GLOSSARY.md', 9),
    );
    graph.links.push(link('gate', 'glossary_plan', 'EXTRACTED'));
    return graph;
  };
  const { json: radius } = blast('Gate', { graph: inGlossary, glossary: true });
  assert.deepEqual(radius.named.at(-1), { place: { file: 'GLOSSARY.md', heading: 'Trails', line: 5, end_line: 7 }, kind: 'glossary', lines: [5] });
  assert.deepEqual(radius.direct.map((item) => item.place), [{ file: 'GLOSSARY.md', heading: 'Trails', line: 9, end_line: 10 }]);
});

test('a relation is printed the way the graph stores it, not turned round to start at the concept', () => {
  const { json: radius } = blast('Trailhead', { graph: withSummit });
  // the graph has Summit depends_on Trailhead; the walk goes from Trailhead to Summit
  assert.deepEqual(radius.direct[0].via.map((step) => `${step.from} ${step.relation} ${step.to}`), ['Summit depends_on Trailhead']);
});

test('a place with a way read directly the whole length is not inferred, though an inferred way is shorter', () => {
  const both = (graph) => {
    graph.nodes.push(concept('summit', 'Summit', issue('04-fourth-question'), 8), concept('ridge', 'Ridge', issue('05-fifth-question'), 8));
    // Ridge: inferred straight from Trailhead, and read directly through Summit
    graph.links.push(link('summit', TRAILHEAD, 'EXTRACTED'), link('ridge', 'summit', 'EXTRACTED'), link('ridge', TRAILHEAD, 'INFERRED'));
    return graph;
  };
  const { json: radius } = blast('Trailhead', { graph: both });
  assert.deepEqual(radius.indirect.map((item) => [item.ticket, item.distance]), [['05', 2]]);
  assert.deepEqual(radius.inferred.map((item) => item.ticket), ['03']);
});

test('the inferred places are in order of distance too', () => {
  const far = (graph) => {
    graph.nodes.push(concept('ledge', 'Ledge', issue('02-second-question'), 8), concept('rule', 'Rule', 'docs/adr/0001-first.md', 5));
    // an ADR one inferred relation away, after a ticket two away by kind alone
    graph.links.push(link('ledge', 'scratch_trail_issues_03_third_question_climb', 'EXTRACTED'), link('rule', TRAILHEAD, 'INFERRED'));
    return graph;
  };
  const { json: radius } = blast('Trailhead', { graph: far });
  assert.deepEqual(radius.inferred.map((item) => [item.kind, item.distance]), [['ticket', 1], ['adr', 1], ['ticket', 2]]);
});

test('a place the graph relates to the concept only by inference is kept apart, and ambiguous relations are counted', () => {
  const { json: radius } = blast('Trailhead');
  assert.deepEqual(radius.direct, []);
  assert.deepEqual(radius.indirect, []);
  assert.deepEqual(radius.inferred, [
    {
      place: { file: issue('03-third-question'), heading: 'Question', line: 7, end_line: 9 },
      kind: 'ticket',
      ticket: '03',
      distance: 1,
      via: [{ from: 'Climb', to: 'Trailhead', relation: 'conceptually_related_to', tag: 'INFERRED', score: 0.75 }],
    },
  ]);
  // Trail end to Climb: it would have added the map to the page
  assert.equal(radius.ambiguous, 1);
});

test('what the graph relates to the concept is listed closest first: one relation away, then two', () => {
  const { json: radius } = blast('Trailhead', { graph: withSummit });
  assert.deepEqual(radius.direct, [
    {
      place: { file: issue('04-fourth-question'), heading: 'Question', line: 7, end_line: 9 },
      kind: 'ticket',
      ticket: '04',
      distance: 1,
      via: [{ from: 'Summit', to: 'Trailhead', relation: 'depends_on', tag: 'EXTRACTED', score: 1 }],
    },
  ]);
  assert.deepEqual(radius.indirect, [
    {
      place: { file: issue('05-fifth-question'), heading: 'Question', line: 7, end_line: 9 },
      kind: 'ticket',
      ticket: '05',
      distance: 2,
      via: [{ from: 'Ridge (north side)', to: 'Summit', relation: 'references', tag: 'EXTRACTED', score: 1 }],
    },
  ]);
});

test('a place reached only through an inferred relation is inferred, however the rest of the way was read', () => {
  const beyondClimb = (graph) => {
    graph.nodes.push(concept('ledge', 'Ledge', issue('02-second-question'), 8));
    graph.links.push(link('ledge', 'scratch_trail_issues_03_third_question_climb', 'EXTRACTED'));
    return graph;
  };
  const { json: radius } = blast('Trailhead', { graph: beyondClimb });
  assert.deepEqual(radius.indirect, []);
  assert.deepEqual(radius.inferred.map((item) => [item.ticket, item.distance]), [['03', 1], ['02', 2]]);
});

test('a place outside the effort is under the nearest heading the graph has above it, one line when its file is not there', () => {
  const withAdr = (graph) => {
    graph.nodes.push(
      { id: 'adr_context', label: 'Context', node_kind: 'heading', source_file: 'docs/adr/0001-first.md', source_location: 'L3', _origin: 'ast' },
      concept('adr_rule', 'Marked trails only', 'docs/adr/0001-first.md', 5),
    );
    graph.links.push(link('adr_rule', TRAILHEAD, 'EXTRACTED'));
    return graph;
  };
  const { json: radius } = blast('Trailhead', { graph: withAdr });
  assert.deepEqual(radius.direct.map(({ place, kind }) => ({ place, kind })), [
    { place: { file: 'docs/adr/0001-first.md', heading: 'Context', line: 5, end_line: 5 }, kind: 'adr' },
  ]);
});

test('a name that matches several concepts lists them and prints no radius', () => {
  const twoTrails = (graph) => {
    graph.nodes.push(concept('trail_start', 'Trail start', issue('02-second-question'), 8));
    return graph;
  };
  const { status, json: answer } = blast('trail', { graph: twoTrails });
  assert.equal(status, 3);
  assert.match(answer.error, /"trail" matches 2 concepts/);
  assert.deepEqual(answer.candidates, [
    { id: 'trail_start', label: 'Trail start', file: issue('02-second-question'), line: 8 },
    { id: 'scratch_trail_map_trail_end', label: 'Trail end', file: '.scratch/trail/map.md', line: 7 },
  ]);
  assert.equal(answer.direct, undefined);
});

test('one of several candidates is named by its id', () => {
  const { status, json: radius } = blast('scratch_trail_map_trail_end');
  assert.equal(status, 0);
  assert.equal(radius.concept.label, 'Trail end');
});

test('a name with a note in brackets on the concept still matches the whole name', () => {
  const { status, json: radius } = blast('ridge', { graph: withSummit });
  assert.equal(status, 0);
  assert.equal(radius.concept.label, 'Ridge (north side)');
});

test('a name that matches nothing says so plainly and prints no radius', () => {
  for (const name of ['glacier', '(intent)']) {
    const { status, json: answer } = blast(name);
    assert.equal(status, 4);
    assert.ok(answer.error.startsWith(`no concept of the graph matches "${name}", and no file the graph covers writes it`));
    assert.match(answer.error, /does not mean nothing depends on it/);
    assert.equal(answer.direct, undefined);
  }
});

test('a concept is named alone by its whole label, note in brackets and all', () => {
  const twoTraces = (graph) => {
    graph.nodes.push(concept('trace_tree', 'Trace (span tree)', issue('02-second-question'), 8), concept('trace_decision', 'Trace (decision)', issue('04-fourth-question'), 8));
    return graph;
  };
  assert.equal(blast('trace', { graph: twoTraces }).status, 3);
  const { status, json: radius } = blast('Trace (decision)', { graph: twoTraces });
  assert.equal(status, 0);
  assert.equal(radius.concept.id, 'trace_decision');
});

test('the files are read where the helper runs: elsewhere, or with a packet that is not one, there is no answer', () => {
  const elsewhere = blast('Trailhead', { effort: false });
  assert.equal(elsewhere.status, 2);
  assert.match(elsewhere.json.error, /run `blast` from the repository root/);
  const broken = blast('Trailhead', { packet: (p) => ({ ...p, files: {} }) });
  assert.equal(broken.status, 2);
  assert.match(broken.json.error, /not a scope packet/);
});

test('a graph with the structure layer alone cannot answer', () => {
  const structureOnly = (graph) => ({ nodes: graph.nodes.filter((node) => node._origin !== 'semantic'), links: graph.links.filter((entry) => entry._origin !== 'semantic') });
  const { status, json: answer } = blast('Trailhead', { graph: structureOnly });
  assert.equal(status, 2);
  assert.match(answer.error, /no concepts/);
});

test('a request without a concept is one that cannot be answered', () => {
  const { status, json: answer } = blast(null);
  assert.equal(status, 2);
  assert.match(answer.error, /usage/);
});

// ---- `check --page blast-radius` ----

const SCOPE = 'Effort trail · not in a git repository · drawn 2026-12-01';
const NOTE = 'Ambiguous relations left off this page: 1';
const DIRECTION = 'The graph keeps no direction: a place it relates to the concept may depend on it, or the concept on the place.';
const INFERRED_NOTE = 'The graph inferred these relations; no file states them. Check each against its source before relying on it.';
const NOT_IN_GRAPH = 'The graph names no such concept: the places listed are those whose text writes the name.';
const source = (id, title, path, from, to) => ({ id, title, path, lines: [from, to] });

/** The graph the page below is drawn from: Summit and Ridge read directly, and a second direct place in ticket 02. */
function wide(graph) {
  withSummit(graph);
  graph.nodes.push(concept('ledge', 'Ledge', issue('02-second-question'), 8));
  graph.links.push(link('ledge', TRAILHEAD, 'EXTRACTED'));
  return graph;
}

/** The blast radius page of Trailhead over that graph. */
function page() {
  return {
    schema_version: 1,
    diagram_type: 'explainer',
    meta: { id: 'blast-radius-trail-trailhead', title: 'Blast radius: Trailhead' },
    answer: { summary: 'Two tickets depend on Trailhead directly.', scope: SCOPE },
    panels: [
      { id: 'concept', title: 'What is Trailhead?', blocks: [{ id: 'concept-text', type: 'prose', text: 'Where the trail starts.[](source:home)' }] },
      {
        id: 'direct',
        title: 'What depends on it directly?',
        blocks: [{ id: 'direct-items', type: 'list', items: ['**Ticket 02 · Question**: Ledge refers to it.[](source:t02)', '**Ticket 04 · Question**: Summit depends on it.[](source:t04)'] }],
      },
      { id: 'indirect', title: 'What is one step further?', blocks: [{ id: 'indirect-items', type: 'list', items: ['**Ticket 05 · Question**: Ridge, through Summit.[](source:t05)'] }] },
      {
        id: 'inferred',
        title: 'What does the graph only infer?',
        blocks: [
          { id: 'inferred-note', type: 'callout', level: 'note', text: INFERRED_NOTE },
          { id: 'inferred-items', type: 'list', items: ['Inferred · **Ticket 03 · Question**: Climb is related.[](source:t03)'] },
        ],
      },
      { id: 'drawn-from', title: 'What was this drawn from?', blocks: [{ id: 'drawn', type: 'list', items: ['Not in a git repository', DIRECTION, NOTE] }] },
    ],
    sources: [
      source('home', 'Ticket 01 · Answer', issue('01-first-question'), 17, 20),
      source('t02', 'Ticket 02 · Question', issue('02-second-question'), 7, 9),
      source('t03', 'Ticket 03 · Question', issue('03-third-question'), 7, 9),
      source('t04', 'Ticket 04 · Question', issue('04-fourth-question'), 7, 9),
      source('t05', 'Ticket 05 · Question', issue('05-fifth-question'), 7, 9),
    ],
  };
}

function check(candidate, { args = ['--page', 'blast-radius', '--concept', 'Trailhead'], graph = wide, glossary = false } = {}) {
  const dir = folder({ glossary });
  try {
    const packet = json('expected/trail.json');
    packet.commit = null; // the folder is not a git repository
    writeFileSync(join(dir, 'candidate.json'), JSON.stringify(candidate));
    writeFileSync(join(dir, 'packet.json'), JSON.stringify(packet));
    writeFileSync(join(dir, 'graph.json'), JSON.stringify(graph(json('graph/trail.json'))));
    const result = spawnSync(process.execPath, [helper, 'check', 'candidate.json', 'packet.json', 'graph.json', ...args], { cwd: dir, encoding: 'utf8' });
    return { status: result.status, json: JSON.parse(result.stdout) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const changed = (change) => {
  const candidate = page();
  change(candidate);
  return candidate;
};
const panel = (candidate, id) => candidate.panels.find((entry) => entry.id === id);
const items = (candidate, id) => panel(candidate, id).blocks.find((block) => block.type === 'list').items;
const onlyFault = (result, rule, element) => {
  assert.deepEqual(result.json.findings.map((f) => [f.rule, f.level, f.element ?? null]), [[rule, 'fault', element]]);
  assert.equal(result.status, 1);
};

test('a blast radius page that lists what the helper prints, each place in its panel, passes', () => {
  const result = check(page());
  assert.deepEqual(result.json, { findings: [], faults: 0, warnings: 0 });
  assert.equal(result.status, 0);
});

test('a place the radius holds and the page leaves off is a fault', () => {
  onlyFault(check(changed((c) => { items(c, 'direct').pop(); })), 'blast-radius/item-dropped', 'direct');
});

test('a place listed further from the concept than it is, is a fault', () => {
  const result = check(changed((c) => { items(c, 'indirect').push(items(c, 'direct').pop()); }));
  assert.deepEqual(result.json.findings.map((f) => [f.rule, f.element]), [['blast-radius/item-dropped', 'direct'], ['blast-radius/wrong-panel', 'indirect']]);
});

test('places in a panel out of the order the helper gives them are a fault', () => {
  onlyFault(check(changed((c) => { items(c, 'direct').reverse(); })), 'blast-radius/order', 'direct');
});

test('an inferred place listed among the directly read ones is a fault', () => {
  const result = check(changed((c) => { items(c, 'direct').push(items(c, 'inferred').pop().replace('Inferred · ', '')); }));
  assert.deepEqual(result.json.findings.map((f) => [f.rule, f.element]), [['graph/inferred-unmarked', 'direct'], ['blast-radius/item-dropped', 'inferred']]);
});

test('an item of the inferred panel that does not say so is a fault', () => {
  onlyFault(check(changed((c) => { items(c, 'inferred')[0] = items(c, 'inferred')[0].replace('Inferred · ', ''); })), 'graph/inferred-unmarked', 'inferred');
});

test('a place the graph relates to the concept only ambiguously must stay off the page', () => {
  const result = check(changed((c) => {
    c.sources.push(source('end', 'Map · Destination', '.scratch/trail/map.md', 5, 8));
    items(c, 'indirect').push('**Map · Destination**: Trail end resembles Climb.[](source:end)');
  }));
  onlyFault(result, 'graph/ambiguous-drawn', 'indirect');
});

test('a place the graph does not relate to the concept at all is a fault', () => {
  const result = check(changed((c) => {
    c.sources.push(source('other', 'Ticket 02 · header', issue('02-second-question'), 1, 6));
    items(c, 'direct').push('**Ticket 02**: also here.[](source:other)');
  }));
  onlyFault(result, 'graph/relation-missing', 'direct');
});

test('the ambiguous relations left off the page must be counted on it', () => {
  onlyFault(check(changed((c) => { items(c, 'drawn-from').pop(); })), 'graph/ambiguous-note', null);
});

test('the page must be about the concept and cite the place it stands in', () => {
  const result = check(changed((c) => {
    c.meta.title = 'Blast radius: the start';
    c.panels[0].blocks[0].text = 'Where the trail starts.[](source:t02)';
  }));
  assert.deepEqual(result.json.findings.map((f) => f.rule), ['blast-radius/title', 'blast-radius/concept']);
});

test('an item that cites no source is a fault', () => {
  onlyFault(check(changed((c) => { items(c, 'direct').push('And more besides.'); })), 'source/missing', 'direct');
});

test('the blast radius page is checked with its concept and a graph, and a name that matches nothing is no check', () => {
  const noConcept = check(page(), { args: ['--page', 'blast-radius'] });
  assert.equal(noConcept.status, 2);
  assert.match(noConcept.json.error, /--concept/);
  const noMatch = check(page(), { args: ['--page', 'blast-radius', '--concept', 'glacier'] });
  assert.equal(noMatch.status, 2);
  assert.match(noMatch.json.error, /no concept of the graph matches "glacier"/);
});

test('a second panel of a kind, or the panels out of their order, is a fault', () => {
  const second = check(changed((c) => {
    c.panels.splice(2, 0, { id: 'direct', title: 'More', blocks: [{ id: 'more', type: 'list', items: ['**Ticket 02 · header**: invented.[](source:t02)'] }] });
  }));
  assert.deepEqual(second.json.findings.map((f) => [f.rule, f.element ?? null]), [['blast-radius/panel', 'direct']]);
  const reversed = check(changed((c) => { c.panels.reverse(); }));
  assert.deepEqual(reversed.json.findings.map((f) => [f.rule, f.element ?? null]), [['blast-radius/panel', null]]);
});

test('a block of a kind its panel does not take is a fault, so nothing is said where no rule reads it', () => {
  for (const block of [
    { id: 'x', type: 'callout', level: 'note', text: 'Ticket 09 depends on it too.' },
    { id: 'x', type: 'facts', entries: [{ key: 'Depends', value: 'ticket 09' }] },
    { id: 'x', type: 'table', columns: ['Ticket'], rows: [['09']] },
  ]) {
    for (const id of ['direct', 'concept']) {
      onlyFault(check(changed((c) => { panel(c, id).blocks.push(block); })), 'blast-radius/block', id);
    }
  }
  onlyFault(check(changed((c) => { items(c, 'direct').push({ text: 'Ticket 09 too.' }); })), 'blast-radius/block', 'direct');
  const steps = check(changed((c) => {
    const list = panel(c, 'indirect').blocks[0];
    list.type = 'steps';
    list.items = [{ text: 'Ticket 09', detail: 'invented' }];
  }));
  assert.deepEqual(steps.json.findings.map((f) => f.rule), ['source/missing', 'blast-radius/block', 'blast-radius/item-dropped']);
});

test('each place is listed once, by an item that cites it alone', () => {
  const twice = check(changed((c) => { items(c, 'direct').push('**Ticket 04 · Question**: and it also blocks ticket 09.[](source:t04)'); }));
  onlyFault(twice, 'blast-radius/item-added', 'direct');
  const merged = check(changed((c) => { c.panels[1].blocks[0].items = ['**Tickets 02 and 04**: both.[](source:t02)[](source:t04)']; }));
  onlyFault(merged, 'blast-radius/one-place', 'direct');
});

test('the inferred panel opens with the note on inferred relations, word for word', () => {
  onlyFault(check(changed((c) => { panel(c, 'inferred').blocks.shift(); })), 'blast-radius/block', 'inferred');
});

test('a page that lists places from the graph says the graph keeps no direction', () => {
  onlyFault(check(changed((c) => { items(c, 'drawn-from').splice(1, 1); })), 'blast-radius/direction-note', 'drawn-from');
});

/** The page of a name the files write and the graph has no concept for. */
function namedPage() {
  const candidate = page();
  candidate.meta.title = 'Blast radius: plan';
  candidate.panels = [
    { id: 'concept', title: 'What is plan?', blocks: [{ id: 'concept-text', type: 'prose', text: NOT_IN_GRAPH }] },
    { id: 'named', title: 'Where is it written?', blocks: [{ id: 'named-items', type: 'list', items: ['**Ticket 01 · Evidence**: the gate is on the plan.[](source:evidence)'] }] },
    { id: 'drawn-from', title: 'What was this drawn from?', blocks: [{ id: 'drawn', type: 'list', items: ['Not in a git repository'] }] },
  ];
  candidate.sources = [source('evidence', 'Ticket 01 · Evidence', issue('01-first-question'), 21, 23), source('t02', 'Ticket 02 · Question', issue('02-second-question'), 7, 9)];
  return candidate;
}
const ofPlan = { args: ['--page', 'blast-radius', '--concept', 'plan'] };

test('a page of the places that write a name the graph has no concept for passes, and says so', () => {
  assert.deepEqual(check(namedPage(), ofPlan).json, { findings: [], faults: 0, warnings: 0 });
  const silent = namedPage();
  silent.panels[0].blocks[0].text = 'The drawing of the trails.';
  onlyFault(check(silent, ofPlan), 'blast-radius/concept', 'concept');
});

test('a place that writes the name must be listed, and a place that does not must not be', () => {
  const dropped = namedPage();
  dropped.panels.splice(1, 1);
  onlyFault(check(dropped, ofPlan), 'blast-radius/item-dropped', 'named');
  const added = namedPage();
  items(added, 'named').push('**Ticket 02 · Question**: here too.[](source:t02)');
  onlyFault(check(added, ofPlan), 'blast-radius/not-named', 'named');
});

test('a place the helper read from a file outside the effort may be cited, and no other line of that file', () => {
  const covered = (graph) => {
    graph.nodes.push({ id: 'glossary_trails', label: 'Trails', node_kind: 'heading', source_file: 'GLOSSARY.md', source_location: 'L3', _origin: 'ast' });
    return graph;
  };
  const withGlossary = { ...ofPlan, graph: covered, glossary: true };
  const candidate = namedPage();
  candidate.sources.push(source('term', 'GLOSSARY.md · Trails', 'GLOSSARY.md', 9, 10));
  items(candidate, 'named').push('**Glossary · Plan**: the drawing of the trails.[](source:term)');
  assert.deepEqual(check(candidate, withGlossary).json, { findings: [], faults: 0, warnings: 0 });
  candidate.sources.at(-1).lines = [5, 7];
  const other = check(candidate, withGlossary);
  assert.deepEqual(other.json.findings.map((f) => [f.rule, f.element]), [['source/not-in-packet', 'term'], ['blast-radius/not-named', 'named'], ['blast-radius/item-dropped', 'named']]);
});

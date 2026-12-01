// Tests for the graph rules of the scope helper's `check`: relations a page
// takes from the effort's graph, on a native diagram and on the ticket scope
// page. They run the command the way the skill does, on the saved packet of the
// `wayfinder` sample (`expected/trail.json`) and the saved graph over it
// (`graph/trail.json`), which holds one relation per confidence tag:
// ticket 03 ~ ticket 01 inferred, and the map's Destination ~ ticket 03 ambiguous.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const helper = resolve(here, '../scripts/scope.mjs');
const json = (path) => JSON.parse(readFileSync(join(here, path), 'utf8'));
const issue = (name) => `.scratch/trail/issues/${name}.md`;
const MAP = '.scratch/trail/map.md';
const SCOPE = 'Effort trail · not in a git repository · drawn 2026-12-01';
const NOTE = 'Ambiguous relations left off this page: 1';
const INFERRED_NOTE = 'The graph inferred these relations; no file states them. Check each against its source before relying on it.';

/** Runs `check` in a fresh folder outside git on a candidate, the trail packet and the saved graph. */
function check(candidate, { args = [], graph = (g) => g, withGraph = true, setup = () => {}, packet: changePacket = () => {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'scope-graph-'));
  try {
    const packet = json('expected/trail.json');
    packet.commit = null; // the folder is not a git repository
    changePacket(packet);
    writeFileSync(join(dir, 'candidate.json'), JSON.stringify(candidate));
    writeFileSync(join(dir, 'packet.json'), JSON.stringify(packet));
    const paths = ['candidate.json', 'packet.json'];
    if (withGraph) {
      writeFileSync(join(dir, 'graph.json'), JSON.stringify(graph(json('graph/trail.json'))));
      paths.push('graph.json');
    }
    setup(dir);
    const result = spawnSync(process.execPath, [helper, 'check', ...paths, ...args], { cwd: dir, encoding: 'utf8' });
    return { status: result.status, json: JSON.parse(result.stdout) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const found = ({ json: printed }) => printed.findings.map((f) => [f.rule, f.level, f.element ?? null]);
const passes = (result) => {
  assert.deepEqual(result.json, { findings: [], faults: 0, warnings: 0 });
  assert.equal(result.status, 0);
};
const onlyFault = (result, rule, element) => {
  assert.deepEqual(found(result), [[rule, 'fault', element]]);
  assert.equal(result.status, 1);
};

// ---- a native diagram ----

/** Tickets 01 and 03 and the map's Destination, with the blocker edge and the inferred relation, marked. */
function diagram() {
  const uncommitted = (path, line, end) => `Source: ${path}:${line}-${end} (uncommitted)`;
  return {
    schema_version: 2,
    diagram_type: 'workflow',
    meta: { title: 'Relations on the trail', subtitle: SCOPE },
    nodes: [
      { id: 't01', type: 'backend', label: '01 First question', sublabel: 'uncommitted · research · resolved', explanation: `First question. ${uncommitted(issue('01-first-question'), 1, 6)}` },
      { id: 't03', type: 'security', label: '03 Third question', sublabel: 'uncommitted · prototype · open', explanation: `Third question. ${uncommitted(issue('03-third-question'), 1, 5)}` },
      { id: 'destination', type: 'external', label: 'Destination', explanation: `Where the trail ends. ${uncommitted(MAP, 5, 8)}` },
    ],
    edges: [
      { id: 'b01-03', from: 't01', to: 't03' },
      { id: 'r03-01', from: 't03', to: 't01', label: 'inferred: related', variant: 'dashed' },
    ],
    cards: [{ title: 'Drawn from', items: ['Not in a git repository', NOTE] }],
  };
}
const changed = (change) => {
  const candidate = diagram();
  change(candidate);
  return candidate;
};

test('a diagram whose relations the graph bears out, with the inferred one marked, passes', () => {
  passes(check(diagram()));
});

test('an edge the graph marks inferred and the candidate does not mark inferred is a fault', () => {
  const result = check(changed((c) => { c.edges[1].label = 'related'; }));
  onlyFault(result, 'graph/inferred-unmarked', 'r03-01');
});

test('an edge the graph marks ambiguous and the candidate draws is a fault', () => {
  const result = check(changed((c) => { c.edges.push({ id: 'r-dest-03', from: 'destination', to: 't03', label: 'similar' }); }));
  onlyFault(result, 'graph/ambiguous-drawn', 'r-dest-03');
});

test('an edge that is neither in the packet nor in the graph is a fault', () => {
  const result = check(changed((c) => { c.edges.push({ id: 'r-dest-01', from: 'destination', to: 't01', label: 'leads to' }); }));
  onlyFault(result, 'graph/relation-missing', 'r-dest-01');
});

test('ambiguous relations left off the page must be counted in a note on it', () => {
  const result = check(changed((c) => { c.cards[0].items = ['Not in a git repository']; }));
  onlyFault(result, 'graph/ambiguous-note', null);
  assert.match(result.json.findings[0].message, /Ambiguous relations left off this page: 1/);
});

test('without a graph, an edge between tickets that is no blocker pair is still a fault of the packet', () => {
  const result = check(changed((c) => { c.cards[0].items = ['Not in a git repository']; }), { withGraph: false });
  onlyFault(result, 'ticket/blockers', 'r03-01');
});

test('a graph older than a file of the effort is a warning the page must display', () => {
  const stale = (dir) => {
    mkdirSync(join(dir, '.scratch/trail'), { recursive: true });
    writeFileSync(join(dir, MAP), '# Map\n');
    utimesSync(join(dir, 'graph.json'), new Date('2026-01-01'), new Date('2026-01-01'));
  };
  const message = `the graph was built before 1 file it covers last changed: ${MAP}`;
  const hidden = check(diagram(), { setup: stale });
  assert.equal(hidden.status, 0);
  assert.deepEqual(hidden.json.findings, [{ rule: 'graph/stale', level: 'warning', message, displayed: false }]);
  const shown = check(changed((c) => { c.cards[0].items.push(message); }), { setup: stale });
  assert.equal(shown.json.findings[0].displayed, true);
});

test('a third path that is not a graph is a request that cannot be answered', () => {
  const result = check(diagram(), { graph: () => ({ not: 'a graph' }) });
  assert.equal(result.status, 2);
  assert.match(result.json.error, /graph/);
});

// ---- the ticket scope page ----

const source = (id, title, path, from, to) => ({ id, title, path, lines: [from, to] });

/** The ticket scope page of ticket 01: linked to and from the map, and related to ticket 03 only by inference. */
function pageOf01() {
  return {
    schema_version: 1,
    diagram_type: 'explainer',
    meta: { id: 'ticket-scope-trail-01', title: 'Ticket 01: First question' },
    answer: { summary: 'Ticket 01 is resolved and nothing blocks it.', scope: SCOPE },
    panels: [
      {
        id: 'question',
        title: 'What does ticket 01 ask?',
        blocks: [
          { id: 'ticket-facts', type: 'facts', entries: [{ key: 'Type', value: 'research' }, { key: 'Status', value: 'resolved' }] },
          { id: 'question-text', type: 'prose', text: 'Where does the trail start?[](source:question)' },
        ],
      },
      {
        id: 'dependents',
        title: 'What rests on it?',
        blocks: [
          {
            id: 'dependent-items',
            type: 'list',
            items: [
              '**02 Second question** · claimed: needs the start of the trail.[](source:d02)',
              '**03 Third question** · open: needs the start of the trail.[](source:d03)',
              '**04 Fourth question** · open: needs the start of the trail.[](source:d04)',
            ],
          },
        ],
      },
      {
        id: 'linked',
        title: 'What is it linked to?',
        blocks: [{ id: 'linked-items', type: 'list', items: ['It links to the map.[](source:map)', 'The map lists it under Decisions so far.[](source:decision)'] }],
      },
      {
        id: 'inferred',
        title: 'What does the graph only infer?',
        blocks: [
          { id: 'inferred-note', type: 'callout', level: 'note', text: INFERRED_NOTE },
          { id: 'inferred-items', type: 'list', items: ['Inferred · The question of ticket 03: Climb is related to Trailhead.[](source:climb)'] },
        ],
      },
      { id: 'drawn-from', title: 'What was this drawn from?', blocks: [{ id: 'drawn', type: 'list', items: ['Not in a git repository'] }] },
    ],
    sources: [
      source('question', 'Ticket 01 · Question', issue('01-first-question'), 8, 16),
      source('map', 'Map', MAP, 1, 11),
      source('decision', 'Map · Decisions so far', MAP, 11, 11),
      source('climb', 'Ticket 03 · Question', issue('03-third-question'), 7, 9),
      source('d02', 'Ticket 02', issue('02-second-question'), 1, 5),
      source('d03', 'Ticket 03', issue('03-third-question'), 1, 5),
      source('d04', 'Ticket 04', issue('04-fourth-question'), 1, 5),
    ],
  };
}

/** The ticket scope page of ticket 03: two blockers, and one ambiguous relation left off and counted. */
function pageOf03() {
  return {
    schema_version: 1,
    diagram_type: 'explainer',
    meta: { id: 'ticket-scope-trail-03', title: 'Ticket 03: Third question' },
    answer: { summary: 'Ticket 03 waits on ticket 02.', scope: SCOPE },
    panels: [
      {
        id: 'question',
        title: 'What does ticket 03 ask?',
        blocks: [
          { id: 'ticket-facts', type: 'facts', entries: [{ key: 'Type', value: 'prototype' }, { key: 'Status', value: 'open' }] },
          { id: 'question-text', type: 'prose', text: 'How steep is the climb?[](source:question)' },
        ],
      },
      {
        id: 'blockers',
        title: 'What does it rest on?',
        blocks: [
          {
            id: 'blocker-items',
            type: 'list',
            items: [
              '**01 First question** · resolved: the trail starts at the trailhead.[](source:b01)',
              '**02 Second question** · claimed: not answered yet.[](source:b02)',
            ],
          },
        ],
      },
      { id: 'drawn-from', title: 'What was this drawn from?', blocks: [{ id: 'drawn', type: 'list', items: ['Not in a git repository', NOTE] }] },
    ],
    sources: [
      source('question', 'Ticket 03 · Question', issue('03-third-question'), 7, 9),
      source('b01', 'Ticket 01 · Answer', issue('01-first-question'), 17, 23),
      source('b02', 'Ticket 02', issue('02-second-question'), 1, 5),
    ],
  };
}
const page = (build, change) => {
  const candidate = build();
  change(candidate);
  return candidate;
};
const panel = (candidate, id) => candidate.panels.find((p) => p.id === id);
const ticket = (number) => ({ args: ['--page', 'ticket-scope', '--ticket', number] });

test('a ticket scope page true to the packet and the graph passes', () => {
  passes(check(pageOf01(), ticket('01')));
  passes(check(pageOf03(), ticket('03')));
});

test('an item the graph only infers, listed among the related ones, is a fault', () => {
  const moved = page(pageOf01, (c) => {
    const inferred = panel(c, 'inferred');
    inferred.id = 'related';
    inferred.blocks = [{ id: 'related-items', type: 'list', items: ['The question of ticket 03 mentions the climb.[](source:climb)'] }];
  });
  // it is in the wrong panel, and so also missing from the right one
  assert.deepEqual(found(check(moved, ticket('01'))), [
    ['graph/inferred-unmarked', 'fault', 'related'],
    ['ticket-scope/item-dropped', 'fault', 'inferred'],
  ]);
});

test('an item in the inferred panel must begin with the inferred mark', () => {
  const unmarked = page(pageOf01, (c) => { panel(c, 'inferred').blocks[1].items = ['The question of ticket 03.[](source:climb)']; });
  onlyFault(check(unmarked, ticket('01')), 'graph/inferred-unmarked', 'inferred');
});

test('a place the graph relates only ambiguously, drawn on the page, is a fault', () => {
  const drawn = page(pageOf03, (c) => {
    c.panels.splice(2, 0, { id: 'related', title: 'What else?', blocks: [{ id: 'related-items', type: 'list', items: ['The destination of the trail.[](source:destination)'] }] });
    c.sources.push(source('destination', 'Map · Destination', MAP, 5, 8));
  });
  onlyFault(check(drawn, ticket('03')), 'graph/ambiguous-drawn', 'related');
});

test('the ticket scope page counts the ambiguous relations it left off', () => {
  const silent = page(pageOf03, (c) => { panel(c, 'drawn-from').blocks[0].items = ['Not in a git repository']; });
  onlyFault(check(silent, ticket('03')), 'graph/ambiguous-note', null);
});

test('an item the graph does not relate to the ticket at all is a fault', () => {
  const invented = page(pageOf01, (c) => {
    c.panels.splice(3, 0, { id: 'related', title: 'What else?', blocks: [{ id: 'related-items', type: 'list', items: ['The fifth question.[](source:fifth)'] }] });
    c.sources.push(source('fifth', 'Ticket 05 · Question', issue('05-fifth-question'), 7, 9));
  });
  onlyFault(check(invented, ticket('01')), 'graph/relation-missing', 'related');
});

test('an item in the linked panel must be a link of the packet', () => {
  const invented = page(pageOf01, (c) => {
    panel(c, 'linked').blocks[0].items.push('The fifth question.[](source:fifth)');
    c.sources.push(source('fifth', 'Ticket 05 · Question', issue('05-fifth-question'), 7, 9));
  });
  onlyFault(check(invented, ticket('01')), 'ticket-scope/not-linked', 'linked');
});

test('a link of the packet left off the page is a fault', () => {
  const dropped = page(pageOf01, (c) => { panel(c, 'linked').blocks[0].items.pop(); });
  onlyFault(check(dropped, ticket('01')), 'ticket-scope/item-dropped', 'linked');
});

test('a blocker left off the page is a fault', () => {
  const dropped = page(pageOf03, (c) => { panel(c, 'blockers').blocks[0].items.pop(); });
  onlyFault(check(dropped, ticket('03')), 'ticket-scope/blocker-dropped', 'blockers');
});

test('a blocker with the wrong status is a fault', () => {
  const wrong = page(pageOf03, (c) => {
    panel(c, 'blockers').blocks[0].items[1] = '**02 Second question** · resolved: answered.[](source:b02)';
  });
  onlyFault(check(wrong, ticket('03')), 'ticket/status', 'blockers');
});

test('a ticket that is not a blocker, listed as one, is a fault', () => {
  const added = page(pageOf01, (c) => {
    c.panels.splice(1, 0, { id: 'blockers', title: 'What does it rest on?', blocks: [{ id: 'blocker-items', type: 'list', items: ['**02 Second question** · claimed: waiting.[](source:b02)'] }] });
    c.sources.push(source('b02', 'Ticket 02', issue('02-second-question'), 1, 5));
  });
  onlyFault(check(added, ticket('01')), 'ticket-scope/blocker-added', 'blockers');
});

test("the page states the ticket's own status as the packet has it", () => {
  const wrong = page(pageOf03, (c) => { panel(c, 'question').blocks[0].entries[1].value = 'resolved'; });
  onlyFault(check(wrong, ticket('03')), 'ticket/status', 'question');
});

test('an item that cites no source is a fault', () => {
  const bare = page(pageOf01, (c) => { panel(c, 'question').blocks[1].text = 'Where does the trail start?'; });
  assert.deepEqual(found(check(bare, ticket('01'))), [
    ['source/missing', 'fault', 'question'],
    ['ticket-scope/question', 'fault', 'question'],
  ]);
});

test('a source outside the packet and the graph is a fault', () => {
  const beyond = page(pageOf01, (c) => { c.sources[0].lines = [8, 99]; });
  const rules = found(check(beyond, ticket('01'))).map(([rule]) => rule);
  assert.equal(rules[0], 'source/not-in-packet');
});

test('the page must say in its scope line what the packet was read from', () => {
  const vague = page(pageOf01, (c) => { c.answer.scope = 'The trail'; });
  onlyFault(check(vague, ticket('01')), 'page/subtitle', null);
});

test('the ticket scope page cannot be checked without the graph or without its ticket', () => {
  const noGraph = check(pageOf01(), { ...ticket('01'), withGraph: false });
  assert.equal(noGraph.status, 2);
  assert.match(noGraph.json.error, /graph/);
  const noTicket = check(pageOf01(), { args: ['--page', 'ticket-scope'] });
  assert.equal(noTicket.status, 2);
  assert.match(noTicket.json.error, /--ticket/);
});

// ---- what the review found passing and should not ----

const blockerItems = (c) => panel(c, 'blockers').blocks[0].items;
const structure = (build, number, change) => found(check(page(build, change), ticket(number))).map(([rule, , element]) => [rule, element]);

test('a ticket the packet says rests on this one must be in the dependents panel, as the packet has it', () => {
  const dropped = page(pageOf01, (c) => { panel(c, 'dependents').blocks[0].items.pop(); });
  onlyFault(check(dropped, ticket('01')), 'ticket-scope/dependent-dropped', 'dependents');
  const wrong = page(pageOf01, (c) => { panel(c, 'dependents').blocks[0].items[1] = '**03 Third question** · resolved: done.[](source:d03)'; });
  onlyFault(check(wrong, ticket('01')), 'ticket/status', 'dependents');
  const added = page(pageOf03, (c) => {
    c.panels.splice(2, 0, { id: 'dependents', title: 'What rests on it?', blocks: [{ id: 'dependent-items', type: 'list', items: ['**04 Fourth question** · open: waits.[](source:d04)'] }] });
    c.sources.push(source('d04', 'Ticket 04', issue('04-fourth-question'), 1, 5));
  });
  onlyFault(check(added, ticket('03')), 'ticket-scope/dependent-added', 'dependents');
});

test('a block of a kind its panel does not take is a fault, so nothing can be stated where no rule reads', () => {
  assert.deepEqual(
    structure(pageOf03, '03', (c) => { panel(c, 'blockers').blocks.push({ id: 'extra', type: 'callout', level: 'note', text: 'Ticket 07 also blocks it.' }); }),
    [['ticket-scope/block', 'blockers']],
  );
  assert.deepEqual(
    structure(pageOf03, '03', (c) => { blockerItems(c).push({ text: '**07 Ghost** · open', detail: 'also blocks it' }); }),
    [['ticket-scope/block', 'blockers']],
  );
  assert.deepEqual(
    structure(pageOf01, '01', (c) => { panel(c, 'inferred').blocks[0].text = 'Ticket 09 is certainly related.'; }),
    [['ticket-scope/block', 'inferred']],
  );
});

test('a second item for one blocker is a fault', () => {
  assert.deepEqual(
    structure(pageOf03, '03', (c) => { blockerItems(c).push('**02 Second question** · claimed: in fact answered.[](source:b02)'); }),
    [['ticket-scope/blocker-added', 'blockers']],
  );
});

test('the panels are the fixed ones, once each, in their order, with the question and what it was drawn from', () => {
  assert.deepEqual(
    structure(pageOf03, '03', (c) => { c.panels.push({ id: 'blockers', title: 'More', blocks: [{ id: 'more', type: 'list', items: ['**01 First question** · resolved: again.[](source:b01)'] }] }); }),
    [['ticket-scope/panel', 'blockers']],
  );
  assert.deepEqual(structure(pageOf03, '03', (c) => { c.panels.reverse(); }), [['ticket-scope/panel', null]]);
  assert.deepEqual(structure(pageOf01, '01', (c) => { c.panels.pop(); }), [['ticket-scope/panel', 'drawn-from']]);
  assert.deepEqual(structure(pageOf01, '01', (c) => { c.panels.push({ id: 'notes', title: 'Notes', blocks: [] }); }), [['ticket-scope/panel', 'notes']]);
});

test("the ticket's type and status are stated once each and nothing else is stated as a fact", () => {
  assert.deepEqual(
    structure(pageOf03, '03', (c) => { panel(c, 'question').blocks[0].entries.push({ key: 'Status', value: 'resolved' }); }),
    [['ticket-scope/block', 'question']],
  );
});

test('a linked file the packet holds no lines of is named in the linked panel, and cites no source', () => {
  const withGlossaryLink = {
    ...ticket('05'),
    packet: (p) => { p.tickets[4].links.push({ line: 8, text: 'Trail', target: '../../../GLOSSARY.md', path: 'GLOSSARY.md', fragment: null, ticket: null }); },
  };
  const pageOf05 = (items) => ({
    schema_version: 1,
    diagram_type: 'explainer',
    meta: { id: 'ticket-scope-trail-05', title: 'Ticket 05: Fifth question' },
    answer: { summary: 'Ticket 05 is open.', scope: SCOPE },
    panels: [
      {
        id: 'question',
        title: 'What does ticket 05 ask?',
        blocks: [
          { id: 'ticket-facts', type: 'facts', entries: [{ key: 'Type', value: 'task' }, { key: 'Status', value: 'open' }] },
          { id: 'question-text', type: 'prose', text: 'What is at the end?[](source:question)' },
        ],
      },
      ...(items ? [{ id: 'linked', title: 'What is it linked to?', blocks: [{ id: 'linked-items', type: 'list', items }] }] : []),
      { id: 'drawn-from', title: 'What was this drawn from?', blocks: [{ id: 'drawn', type: 'list', items: ['Not in a git repository'] }] },
    ],
    sources: [source('question', 'Ticket 05 · Question', issue('05-fifth-question'), 7, 9)],
  });
  passes(check(pageOf05(['It links to the glossary, `GLOSSARY.md`.']), withGlossaryLink));
  onlyFault(check(pageOf05(null), withGlossaryLink), 'ticket-scope/item-dropped', 'linked');
  onlyFault(check(pageOf05(['It links to the glossary, `GLOSSARY.md`.', 'And to `README.md`.']), withGlossaryLink), 'ticket-scope/not-linked', 'linked');
});

test('the ticket of a ticket scope page may be named without its leading zero', () => {
  passes(check(pageOf01(), ticket('1')));
});

test('an explainer is checked only as the page it is', () => {
  const result = check(pageOf01());
  assert.equal(result.status, 2);
  assert.match(result.json.error, /--page/);
});

test('an explainer whose panels or items are not what an explainer has is a request that cannot be answered', () => {
  for (const change of [(c) => { c.panels.push(null); }, (c) => { panel(c, 'linked').blocks[0].items = 'x'; }, (c) => { panel(c, 'question').blocks = [null]; }]) {
    const result = check(page(pageOf01, change), ticket('01'));
    assert.equal(result.status, 2);
    assert.equal(typeof result.json.error, 'string');
  }
});

test('a blocker edge the packet states is not to be marked inferred', () => {
  onlyFault(check(changed((c) => { c.edges[0].label = 'inferred: maybe'; })), 'ticket/blockers', 'b01-03');
  const noGraph = changed((c) => { c.edges = [{ id: 'b01-03', from: 't01', to: 't03', label: 'inferred' }]; c.cards[0].items = ['Not in a git repository']; });
  onlyFault(check(noGraph, { withGraph: false }), 'ticket/blockers', 'b01-03');
});

test('an ambiguous relation between two nodes joined by a stronger one is not counted as left off', () => {
  const direct = (g) => {
    g.links.push({ source: 'scratch_trail_issues_03_third_question_climb', target: 'scratch_trail_map_trail_end', relation: 'references', _origin: 'semantic', confidence: 'EXTRACTED', confidence_score: 1.0 });
    return g;
  };
  const drawn = changed((c) => {
    c.edges.push({ id: 'r-dest-03', from: 'destination', to: 't03', label: 'mentions' });
    c.cards[0].items = ['Not in a git repository'];
  });
  passes(check(drawn, { graph: direct }));
});

test('a graph older than a file it covers outside the effort is stale too', () => {
  const stale = (dir) => {
    writeFileSync(join(dir, 'GLOSSARY.md'), '# Glossary\n');
    utimesSync(join(dir, 'graph.json'), new Date('2026-01-01'), new Date('2026-01-01'));
  };
  const glossary = (g) => {
    g.nodes.push({ id: 'glossary', label: 'GLOSSARY.md', _origin: 'ast', source_file: 'GLOSSARY.md', source_location: 'L1' });
    return g;
  };
  const result = check(diagram(), { setup: stale, graph: glossary });
  assert.deepEqual(result.json.findings, [
    { rule: 'graph/stale', level: 'warning', message: 'the graph was built before 1 file it covers last changed: GLOSSARY.md', displayed: false },
  ]);
});

test("the faults panel carries the packet's messages for the ticket, word for word", () => {
  const faulty = {
    ...ticket('03'),
    packet: (p) => { p.faults.push({ kind: 'status', message: 'ticket 03 has the status "open", which is not a known status', tickets: ['03'], status: 'open' }); },
  };
  const withPanel = (items) => page(pageOf03, (c) => { c.panels.splice(2, 0, { id: 'faults', title: 'Faults (1)', blocks: [{ id: 'fault-items', type: 'list', items }] }); });
  passes(check(withPanel(['ticket 03 has the status "open", which is not a known status']), faulty));
  onlyFault(check(withPanel(['Nothing serious.']), faulty), 'ticket-scope/faults', 'faults');
});

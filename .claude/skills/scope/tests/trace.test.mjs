// Tests for the scope helper's `trace`: how one decision travelled from the
// ticket that settled it to the wayfinding map and the specs. They build a
// small git repository from the `decided` sample, run the commands the way the
// skill does and look only at what is printed and the exit code.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const helper = resolve(here, '../scripts/scope.mjs');
const ROUTE = '.scratch/route';
const issue = (name) => `${ROUTE}/issues/${name}.md`;
const SPEC = `${ROUTE}/spec.md`;
const MAP = `${ROUTE}/map.md`;
const ADR = 'docs/adr/0001-routes-start-at-car-parks.md';
const FIRST = '2026-03-01T10:00:00Z';
const SECOND = '2026-03-05T12:00:00Z';

function commit(dir, date) {
  const env = { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
  const git = (...args) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', ...args], { cwd: dir, env });
  git('add', '-A');
  git('commit', '-q', '-m', 'sample');
}

/** The sample effort in a repository: tickets and map committed first, the spec and an ADR four days later. */
function repository() {
  const dir = mkdtempSync(join(tmpdir(), 'scope-trace-'));
  execFileSync('git', ['init', '-q'], { cwd: dir });
  writeFileSync(join(dir, '.gitignore'), 'packet.json\ngraph.json\n');
  cpSync(join(here, 'samples/decided/route'), join(dir, ROUTE), { recursive: true });
  const spec = readFileSync(join(dir, SPEC), 'utf8');
  rmSync(join(dir, SPEC));
  commit(dir, FIRST);
  writeFileSync(join(dir, SPEC), spec);
  mkdirSync(join(dir, 'docs/adr'), { recursive: true });
  writeFileSync(join(dir, ADR), '# Routes start at car parks\n\nStatus: accepted\n\n## Decision\n\nA route starts where people can leave a car.\n');
  commit(dir, SECOND);
  cpSync(join(here, 'graph/route.json'), join(dir, 'graph.json'));
  return dir;
}

function run(dir, ...args) {
  const result = spawnSync(process.execPath, [helper, ...args], { cwd: dir, encoding: 'utf8' });
  return { status: result.status, json: JSON.parse(result.stdout) };
}

/** Reads the packet afresh, then runs `trace` with the arguments given. */
function trace(dir, ...args) {
  writeFileSync(join(dir, 'packet.json'), JSON.stringify(run(dir, 'read', 'route').json));
  return run(dir, 'trace', 'packet.json', ...args);
}

let repo;
before(() => { repo = repository(); });
after(() => rmSync(repo, { recursive: true, force: true }));

test('a decision is traced from its answer to its map line and each spec section that links to its ticket', () => {
  const { status, json: traced } = trace(repo, '01');
  assert.equal(status, 0);
  assert.equal(traced.effort, 'route');
  assert.deepEqual(traced.ticket, {
    number: '01',
    title: 'Where the route starts',
    type: 'research',
    status: 'resolved',
    state: 'resolved',
    file: issue('01-where-the-route-starts'),
    header: { line: 1, end_line: 6 },
  });
  assert.deepEqual(traced.steps, [
    { id: 'answer', kind: 'answer', place: { file: issue('01-where-the-route-starts'), heading: 'Answer', line: 12, end_line: 14 }, at: FIRST, uncommitted: false },
    { id: 'map', kind: 'map', place: { file: MAP, heading: 'Decisions so far', line: 11, end_line: 11 }, at: FIRST, uncommitted: false, title: 'Where the route starts' },
    { id: 'spec-1', kind: 'spec', place: { file: SPEC, heading: 'Spec: the route', line: 1, end_line: 6 }, at: SECOND, uncommitted: false, links: [{ line: 5, text: '01' }] },
    { id: 'spec-2', kind: 'spec', place: { file: SPEC, heading: 'Stops', line: 11, end_line: 14 }, at: SECOND, uncommitted: false, links: [{ line: 13, text: 'starting point' }] },
    // the ticket's own link to the ADR: a step the packet states, the whole file by the lines it has
    { id: 'linked-1', kind: 'linked', place: { file: ADR, heading: null, line: 1, end_line: 7 }, at: SECOND, uncommitted: false, links: [{ line: 14, text: 'the car park rule' }] },
  ]);
  assert.deepEqual(traced.absent, []);
  assert.equal(traced.graph, null);
});

test('with the graph, spec sections it relates to the ticket without a link are further steps, by their tag', () => {
  const { json: traced } = trace(repo, '01', 'graph.json');
  assert.deepEqual(traced.steps.slice(5), [
    {
      id: 'related-1',
      kind: 'related',
      place: { file: SPEC, heading: 'Start', line: 7, end_line: 10 },
      at: SECOND,
      uncommitted: false,
      via: [{ here: 'Valley car park', there: 'Start point', relation: 'references', tag: 'EXTRACTED', score: 1 }],
      no_ticket_linked: true,
    },
    {
      id: 'inferred-1',
      kind: 'inferred',
      place: { file: SPEC, heading: 'Shelters', line: 15, end_line: 18 },
      at: SECOND,
      uncommitted: false,
      via: [{ here: 'Valley car park', there: 'Shelter', relation: 'conceptually_related_to', tag: 'INFERRED', score: 0.7 }],
      no_ticket_linked: true,
    },
  ]);
  // Stops links to the ticket, so the packet states it; Costs is ambiguous
  assert.deepEqual(traced.graph, { ambiguous: 1 });
});

test('a place the ticket itself links to is a step of the packet, never one of the graph', () => {
  // the graph relates the ticket to a line of the ADR; the ticket links to the ADR, so the packet states it
  const { json: traced } = trace(repo, '01', 'graph.json');
  assert.deepEqual(traced.steps.filter((step) => step.place.file === ADR).map((step) => step.id), ['linked-1']);
});

test('a spec section the graph relates to the decision says whether any ticket is linked from it', () => {
  const { json: traced } = trace(repo, '02', 'graph.json');
  // Stops links to ticket 01
  assert.deepEqual(traced.steps.filter((step) => step.kind === 'related').map((step) => [step.place.heading, step.no_ticket_linked]), [['Stops', false]]);
});

test('a ticket is traced by its number without the leading zero', () => {
  const { status, json: traced } = trace(repo, '1');
  assert.equal(status, 0);
  assert.equal(traced.ticket.number, '01');
});

test('a packet that is not one is a request that cannot be answered, not a crash', () => {
  for (const packet of [{ tickets: [null] }, { tickets: [], headings: {} }]) {
    writeFileSync(join(repo, 'packet.json'), JSON.stringify(packet));
    const { status, json: answer } = run(repo, 'trace', 'packet.json', '01');
    assert.equal(status, 2);
    assert.match(answer.error, /not a scope packet/);
  }
});

test('two tickets that share a number are listed, and one is traced by its file', () => {
  const dir = repository();
  try {
    const twin = issue('01-where-the-route-begins');
    writeFileSync(join(dir, twin), readFileSync(join(dir, issue('01-where-the-route-starts')), 'utf8').replace('Where the route starts', 'Where the route begins'));
    const listed = trace(dir);
    assert.deepEqual(listed.json.answered, ['01', '02']);
    const { status, json: answer } = trace(dir, '01');
    assert.equal(status, 3);
    assert.match(answer.error, /2 tickets share the number 01/);
    assert.deepEqual(answer.candidates.map((candidate) => candidate.file), [twin, issue('01-where-the-route-starts')]);
    const picked = trace(dir, twin);
    assert.equal(picked.status, 0);
    assert.equal(picked.json.ticket.title, 'Where the route begins');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a file outside the effort that was never committed stands at the time it was saved, uncommitted', () => {
  const dir = repository();
  try {
    writeFileSync(join(dir, ADR), `${readFileSync(join(dir, ADR), 'utf8')}\nIt holds for every route.\n`);
    utimesSync(join(dir, ADR), new Date('2026-04-03T09:00:00Z'), new Date('2026-04-03T09:00:00Z'));
    const { json: traced } = trace(dir, '01');
    assert.deepEqual(traced.steps.at(-1), {
      id: 'linked-1',
      kind: 'linked',
      place: { file: ADR, heading: null, line: 1, end_line: 9 },
      at: '2026-04-03T09:00:00Z',
      uncommitted: true,
      links: [{ line: 14, text: 'the car park rule' }],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('outside git every step is uncommitted, and a page that names each file in words passes', () => {
  const dir = repository();
  try {
    rmSync(join(dir, '.git'), { recursive: true, force: true });
    for (const file of [issue('01-where-the-route-starts'), MAP, SPEC, ADR]) utimesSync(join(dir, file), new Date('2026-04-03T09:00:00Z'), new Date('2026-04-03T09:00:00Z'));
    const { json: traced } = trace(dir, '01', 'graph.json');
    assert.deepEqual(traced.steps.map((step) => [step.id, step.uncommitted, step.at]), [
      ['answer', true, '2026-04-03T09:00:00Z'],
      ['map', true, '2026-04-03T09:00:00Z'],
      ['spec-1', true, '2026-04-03T09:00:00Z'],
      ['spec-2', true, '2026-04-03T09:00:00Z'],
      ['linked-1', true, '2026-04-03T09:00:00Z'],
      ['related-1', true, '2026-04-03T09:00:00Z'],
      ['inferred-1', true, '2026-04-03T09:00:00Z'],
    ]);
    const page = timeline(null);
    for (const entry of page.events) {
      entry.at = '2026-04-03T09:00:00Z';
      entry.detail = `${entry.detail ?? ''} ${entry.sources.map((source) => `Source: ${source.path}:${source.line}-${source.end_line} (uncommitted)`).join(' ')}`;
      delete entry.sources;
    }
    assert.deepEqual(checkTrace(dir, page).json, { findings: [], faults: 0, warnings: 0 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a decision with no line on the map is traced without one, and the trace says so', () => {
  const { status, json: traced } = trace(repo, '02', 'graph.json');
  assert.equal(status, 0);
  assert.deepEqual(traced.steps.map((step) => [step.id, step.place.heading]), [
    ['answer', 'Answer'],
    ['spec-1', 'Spec: the route'],
    ['related-1', 'Stops'],
  ]);
  assert.deepEqual(traced.absent, ['the wayfinding map has no "decisions so far" line for ticket 02']);
});

test('a ticket with no answer has no decision to trace', () => {
  const { status, json: answer } = trace(repo, '03');
  assert.equal(status, 2);
  assert.match(answer.error, /ticket 03 has no answer/);
});

test('an unknown ticket is a request that cannot be answered', () => {
  const { status, json: answer } = trace(repo, '09');
  assert.equal(status, 2);
  assert.match(answer.error, /no ticket 09/);
});

test('without a ticket, the decisions on the wayfinding map are listed to choose from', () => {
  const { status, json: answer } = trace(repo);
  assert.equal(status, 0);
  assert.deepEqual(answer, {
    effort: 'route',
    decisions: [{ ticket: '01', title: 'Where the route starts', line: 11 }],
    answered: ['01', '02'],
  });
});

test('a step in an uncommitted file stands at the time the file was last saved, and is marked', () => {
  const dir = repository();
  try {
    writeFileSync(join(dir, MAP), readFileSync(join(dir, MAP), 'utf8').replace('valley car park.', 'valley car park, for now.'));
    utimesSync(join(dir, MAP), new Date('2026-04-02T08:30:00Z'), new Date('2026-04-02T08:30:00Z'));
    const { json: traced } = trace(dir, '01');
    assert.deepEqual(traced.steps[1], {
      id: 'map',
      kind: 'map',
      place: { file: MAP, heading: 'Decisions so far', line: 11, end_line: 11 },
      at: '2026-04-02T08:30:00Z',
      uncommitted: true,
      title: 'Where the route starts',
    });
    assert.equal(traced.steps[0].at, FIRST);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an effort with no wayfinding map is traced from the ticket and the specs alone', () => {
  const dir = repository();
  try {
    rmSync(join(dir, MAP));
    for (const name of ['01-where-the-route-starts', '02-how-stops-are-marked', '03-where-the-route-ends']) {
      const text = readFileSync(join(dir, issue(name)), 'utf8');
      writeFileSync(join(dir, issue(name)), text.replace(/^Map: .*\n/m, ''));
    }
    commit(dir, SECOND);
    const { status, json: traced } = trace(dir, '01');
    assert.equal(status, 0);
    assert.deepEqual(traced.steps.map((step) => step.id), ['answer', 'spec-1', 'spec-2', 'linked-1']);
    assert.deepEqual(traced.absent, ['the effort has no wayfinding map']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---- `check --page decision-trace` ----

const NOTE = 'Ambiguous relations left off this page: 1';
const ANSWER = { path: issue('01-where-the-route-starts'), line: 12, end_line: 14 };
const cite = (path, line, end_line) => ({ path, line, end_line });

/** The decision trace of ticket 01 as a timeline, drawn from what `trace` prints with the graph. */
const TIMES = 'Each event stands at the time its cited lines last changed, not when the decision reached that place';
const NO_TICKET = 'No ticket is linked from this section.';

/** The same, for a folder that is no repository when `dir` is null. */
function timeline(dir) {
  const head = dir === null ? null : execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
  return {
    schema_version: 1,
    diagram_type: 'timeline',
    meta: {
      title: 'Decision trace: 01 Where the route starts',
      subtitle: head === null ? 'Effort route · not in a git repository · drawn 2026-12-01' : `Effort route · commit ${head.slice(0, 7)} · no uncommitted changes · drawn 2026-12-01`,
      evidence: 'observed',
    },
    lanes: [
      { id: 'ticket', label: 'Ticket' },
      { id: 'map', label: 'Wayfinding map' },
      { id: 'spec', label: 'Specs' },
      { id: 'linked', label: 'Linked from the ticket' },
      { id: 'graph', label: 'Related by the graph' },
      { id: 'inferred', label: 'Inferred by the graph' },
    ],
    events: [
      { id: 'answer', at: FIRST, lane: 'ticket', kind: 'action', title: 'Answered: the valley car park', sources: [ANSWER] },
      { id: 'map', at: FIRST, lane: 'map', title: 'On the map', sources: [cite(MAP, 11, 11)] },
      { id: 'spec-1', at: SECOND, lane: 'spec', title: 'Restates · named as a source', sources: [cite(SPEC, 1, 6)] },
      { id: 'spec-2', at: SECOND, lane: 'spec', title: 'Restates · stops follow the start', sources: [cite(SPEC, 11, 14)] },
      { id: 'linked-1', at: SECOND, lane: 'linked', title: 'Restates · the car park rule', sources: [cite(ADR, 1, 7)] },
      { id: 'related-1', at: SECOND, lane: 'graph', kind: 'alert', title: 'Differs · no notice board', detail: `The answer says by the notice board; the spec does not. ${NO_TICKET}`, sources: [cite(SPEC, 7, 10), ANSWER] },
      { id: 'inferred-1', at: SECOND, lane: 'inferred', kind: 'alert', title: 'Inferred · Not settled · a shelter for six', detail: NO_TICKET, sources: [cite(SPEC, 15, 18), ANSWER] },
    ],
    cards: [
      { dot: 'cyan', title: 'How to read this', items: [TIMES] },
      { dot: 'amber', title: 'Drawn from', items: ['nothing uncommitted', NOTE] },
    ],
  };
}

function checkTrace(dir, candidate, { ticket = '01', graph = true } = {}) {
  writeFileSync(join(dir, 'packet.json'), JSON.stringify(run(dir, 'read', 'route').json));
  writeFileSync(join(dir, 'candidate.json'), JSON.stringify(candidate));
  return run(dir, 'check', 'candidate.json', 'packet.json', ...(graph ? ['graph.json'] : []), '--page', 'decision-trace', ...(ticket ? ['--ticket', ticket] : []));
}
const altered = (change) => {
  const candidate = timeline(repo);
  change(candidate);
  return candidate;
};
const event = (candidate, id) => candidate.events.find((entry) => entry.id === id);
const rules = ({ json: printed }) => printed.findings.map((f) => [f.rule, f.element ?? null]);

test('a decision trace with every step of the helper as an event at its time, citing its place, passes', () => {
  const result = checkTrace(repo, timeline(repo));
  assert.deepEqual(result.json, { findings: [], faults: 0, warnings: 0 });
  assert.equal(result.status, 0);
});

test('a step left off the trace is a fault, and so is an event that is no step', () => {
  const result = checkTrace(repo, altered((c) => {
    c.events = c.events.filter((entry) => entry.id !== 'map');
    c.events.push({ id: 'extra', at: SECOND, lane: 'spec', title: 'Restates · also here', sources: [cite(SPEC, 19, 21)] });
  }));
  assert.deepEqual(rules(result), [['decision-trace/event-added', 'extra'], ['decision-trace/step-dropped', 'map']]);
  assert.equal(result.status, 1);
});

test('an event at another time than its lines were last changed is a fault', () => {
  const result = checkTrace(repo, altered((c) => { event(c, 'map').at = SECOND; }));
  assert.deepEqual(rules(result), [['decision-trace/time', 'map']]);
});

test('an event that cites another place than its step is a fault', () => {
  const result = checkTrace(repo, altered((c) => { event(c, 'spec-2').sources = [cite(SPEC, 19, 21)]; }));
  assert.deepEqual(rules(result), [['decision-trace/source', 'spec-2']]);
});

test('an event that cites lines the packet does not hold is a fault', () => {
  const result = checkTrace(repo, altered((c) => { event(c, 'spec-2').sources.push(cite(SPEC, 11, 400)); }));
  assert.deepEqual(rules(result), [['source/not-in-packet', 'spec-2']]);
});

test('each place the decision was carried to says whether it restates, differs or was not settled', () => {
  const result = checkTrace(repo, altered((c) => { event(c, 'spec-1').title = 'Named as a source'; }));
  assert.deepEqual(rules(result), [['decision-trace/verdict', 'spec-1']]);
});

test('a place that differs from the ticket, or that no ticket settled, shows both with their sources', () => {
  const differs = checkTrace(repo, altered((c) => { event(c, 'related-1').sources.pop(); }));
  assert.deepEqual(rules(differs), [['decision-trace/both-sources', 'related-1']]);
  const unsettled = checkTrace(repo, altered((c) => { event(c, 'inferred-1').sources.pop(); }));
  assert.deepEqual(rules(unsettled), [['decision-trace/both-sources', 'inferred-1']]);
});

test('a step the graph only infers must be marked inferred, in the lane for inferred steps', () => {
  const unmarked = checkTrace(repo, altered((c) => { event(c, 'inferred-1').title = 'Not settled · a shelter for six'; }));
  assert.deepEqual(rules(unmarked), [['graph/inferred-unmarked', 'inferred-1']]);
  const wrongLane = checkTrace(repo, altered((c) => { event(c, 'inferred-1').lane = 'graph'; }));
  assert.deepEqual(rules(wrongLane), [['decision-trace/lane', 'inferred-1']]);
});

test('a step read directly must not be marked inferred', () => {
  const result = checkTrace(repo, altered((c) => { event(c, 'spec-2').title = 'Inferred · Restates · stops follow the start'; }));
  assert.deepEqual(rules(result), [['graph/relation-missing', 'spec-2']]);
});

test('the page says, word for word, that its times are not when the decision travelled', () => {
  const result = checkTrace(repo, altered((c) => { c.cards[0].items = ['Each event stands at the time the decision was made']; }));
  assert.deepEqual(rules(result), [['decision-trace/times-note', null]]);
});

test('a spec section no ticket is linked from says so word for word, and no other section does', () => {
  const silent = checkTrace(repo, altered((c) => { event(c, 'inferred-1').detail = 'A shelter for six.'; }));
  assert.deepEqual(rules(silent), [['decision-trace/no-ticket', 'inferred-1']]);
  const claimed = checkTrace(repo, altered((c) => { event(c, 'spec-2').detail = NO_TICKET; }));
  assert.deepEqual(rules(claimed), [['decision-trace/no-ticket', 'spec-2']]);
});

test('an event is drawn in the kind its step and verdict give it, and no other', () => {
  const result = checkTrace(repo, altered((c) => {
    event(c, 'spec-1').kind = 'alert';
    delete event(c, 'related-1').kind;
  }));
  assert.deepEqual(rules(result), [['decision-trace/kind', 'spec-1'], ['decision-trace/kind', 'related-1']]);
});

test('the lanes and the cards are the fixed ones, and nothing can be said in one of its own', () => {
  const lanes = checkTrace(repo, altered((c) => { c.lanes.push({ id: 'notes', label: 'Notes' }); }));
  assert.deepEqual(rules(lanes), [['decision-trace/lane', null]]);
  const cards = checkTrace(repo, altered((c) => { c.cards.push({ dot: 'rose', title: 'Also decided', items: ['The route ends at the hut.'] }); }));
  assert.deepEqual(rules(cards), [['decision-trace/card', null]]);
  const twice = checkTrace(repo, altered((c) => { c.cards.push({ dot: 'amber', title: 'Drawn from', items: ['somewhere else'] }); }));
  assert.deepEqual(rules(twice), [['decision-trace/card', null]]);
});

test('a candidate whose cards are not a list of cards is a request that cannot be answered', () => {
  for (const cards of [{}, 'x', [{ title: 'Drawn from', items: 'x' }]]) {
    const result = checkTrace(repo, altered((c) => { c.cards = cards; }));
    assert.equal(result.status, 2);
    assert.match(result.json.error, /cards/);
  }
});

test('the ambiguous relations left off the trace must be counted on it', () => {
  const result = checkTrace(repo, altered((c) => { c.cards[1].items.pop(); }));
  assert.deepEqual(rules(result), [['graph/ambiguous-note', null]]);
});

test('the trace must be titled for its ticket and say its times were observed', () => {
  const result = checkTrace(repo, altered((c) => {
    c.meta.title = 'How the start was decided';
    c.meta.evidence = 'illustrative';
  }));
  assert.deepEqual(rules(result), [['decision-trace/title', null], ['decision-trace/evidence', null]]);
});

test('what the trace lacks, such as a line on the map, must be said on the page word for word', () => {
  const page = {
    ...timeline(repo),
    meta: { ...timeline(repo).meta, title: 'Decision trace: 02 How stops are marked' },
    lanes: [{ id: 'ticket', label: 'Ticket' }, { id: 'spec', label: 'Specs' }],
    events: [
      { id: 'answer', at: FIRST, lane: 'ticket', kind: 'action', title: 'Answered: numbered posts', sources: [cite(issue('02-how-stops-are-marked'), 12, 14)] },
      { id: 'spec-1', at: SECOND, lane: 'spec', title: 'Restates · named as a source', sources: [cite(SPEC, 1, 6)] },
    ],
    cards: [{ dot: 'cyan', title: 'How to read this', items: [TIMES] }, { dot: 'amber', title: 'Drawn from', items: ['nothing uncommitted'] }],
  };
  const silent = checkTrace(repo, page, { ticket: '02', graph: false });
  assert.deepEqual(rules(silent), [['decision-trace/absent', null]]);
  page.cards[1].items.push('the wayfinding map has no "decisions so far" line for ticket 02');
  assert.deepEqual(checkTrace(repo, page, { ticket: '02', graph: false }).json, { findings: [], faults: 0, warnings: 0 });
});

test('a step in an uncommitted file is cited in words at the end of its detail, not in sources', () => {
  const dir = repository();
  try {
    writeFileSync(join(dir, MAP), readFileSync(join(dir, MAP), 'utf8').replace('valley car park.', 'valley car park, for now.'));
    utimesSync(join(dir, MAP), new Date('2026-04-02T08:30:00Z'), new Date('2026-04-02T08:30:00Z'));
    const page = timeline(dir);
    page.meta.subtitle = page.meta.subtitle.replace('no uncommitted changes', 'uncommitted changes in the effort');
    event(page, 'map').at = '2026-04-02T08:30:00Z';
    assert.deepEqual(rules(checkTrace(dir, page)), [['source/wrong-form', 'map']]);
    delete event(page, 'map').sources;
    event(page, 'map').detail = `The map line. Source: ${MAP}:11-11 (uncommitted)`;
    assert.deepEqual(checkTrace(dir, page).json, { findings: [], faults: 0, warnings: 0 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the decision trace is checked with the ticket that settled the decision, and is a timeline', () => {
  const noTicket = checkTrace(repo, timeline(repo), { ticket: null });
  assert.equal(noTicket.status, 2);
  assert.match(noTicket.json.error, /--ticket/);
  const diagram = checkTrace(repo, { schema_version: 2, diagram_type: 'workflow', meta: {}, nodes: [] });
  assert.equal(diagram.status, 2);
  assert.match(diagram.json.error, /timeline/);
});

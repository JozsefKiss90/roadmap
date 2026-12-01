// Tests for `check --page skill-chain`. They run the command the way the skill
// does and look only at what it prints and its exit code. `skills/packet.json`
// is the skills packet of the sample folder `skills/chain` and
// `skills/passing.json` a skill chain candidate that is true to it; every other
// candidate here is that one with a single thing changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const helper = resolve(here, '../scripts/scope.mjs');
const load = (name) => JSON.parse(readFileSync(join(here, 'skills', name), 'utf8'));

/** Runs `check` in a fresh folder outside git on a changed copy of the passing candidate and of the packet. */
function check({ candidate = () => {}, packet = () => {}, args = ['--page', 'skill-chain'], graph = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'scope-chain-'));
  try {
    const drawn = load('passing.json');
    const facts = load('packet.json');
    packet(facts);
    candidate(drawn);
    writeFileSync(join(dir, 'candidate.json'), JSON.stringify(drawn));
    writeFileSync(join(dir, 'packet.json'), JSON.stringify(facts));
    // `skills/graph.json` relates plan and review by inference and build and plan ambiguously
    if (graph) copyFileSync(join(here, 'skills', 'graph.json'), join(dir, 'graph.json'));
    const result = spawnSync(process.execPath, [helper, 'check', 'candidate.json', 'packet.json', ...(graph ? ['graph.json'] : []), ...args], { cwd: dir, encoding: 'utf8' });
    return { status: result.status, json: JSON.parse(result.stdout) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const node = (candidate, id) => candidate.nodes.find((n) => n.id === id);
const edge = (candidate, id) => candidate.edges.find((e) => e.id === id);
const tracker = (candidate) => candidate.cards.find((card) => card.title === 'Tracker files');
const found = ({ json }) => json.findings.map((f) => [f.rule, f.element ?? null]);

test('a candidate true to the skills packet passes', () => {
  const result = check();
  assert.equal(result.status, 0);
  assert.deepEqual(result.json, { findings: [], faults: 0, warnings: 0 });
});

test('a hand-off the packet lacks is a fault', () => {
  const result = check({ candidate: (c) => c.edges.push({ id: 'h-plan--review', from: 's-plan', to: 's-review' }) });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/edge-added', 'h-plan--review']]);
});

test('a hand-off left off the page is a fault', () => {
  const result = check({ candidate: (c) => { c.edges = c.edges.filter((e) => e.id !== 'h-plan--build'); } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/edge-dropped', null]]);
  assert.match(result.json.findings[0].message, /s-plan → s-build/);
});

test('a skill of the chain with no node is a fault', () => {
  const result = check({
    candidate: (c) => {
      c.nodes = c.nodes.filter((n) => n.id !== 's-plan');
      c.edges = c.edges.filter((e) => e.from !== 's-plan' && e.to !== 's-plan');
    },
  });
  assert.equal(result.status, 1);
  assert.ok(found(result).some(([rule]) => rule === 'skill-chain/skill-dropped'));
});

test('a node for a skill outside the chain, or for nothing in the packet, is a fault', () => {
  const result = check({
    candidate: (c) => c.nodes.push({ ...node(c, 's-plan'), id: 's-lint' }),
  });
  assert.equal(result.status, 1);
  assert.ok(found(result).some(([rule, element]) => rule === 'skill-chain/node-added' && element === 's-lint'));
});

test('a hand-off whose line the skill does not state is a fault', () => {
  const result = check({
    candidate: (c) => { node(c, 's-plan').explanation = node(c, 's-plan').explanation.replace('build (line 10)', 'build (line 11)'); },
  });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/hand-off-line', 's-plan']]);
});

test('a skill that cites a line which names nothing is a fault', () => {
  const result = check({ candidate: (c) => { node(c, 's-plan').sources[1].line = 12; node(c, 's-plan').sources[1].end_line = 12; } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/source', 's-plan']]);
});

test('a skill that does not cite its header is a fault', () => {
  const result = check({ candidate: (c) => node(c, 's-plan').sources.shift() });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/source', 's-plan']]);
});

test('a tracker line that says "writes" where the packet has only a read is a fault', () => {
  const result = check({ candidate: (c) => { tracker(c).items[0] = tracker(c).items[0].replace('build reads', 'build writes'); } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/tracker', null]]);
  assert.ok(result.json.findings[0].message.includes('it lacks ".scratch/: build reads (line 8); plan writes (line 8)"'));
});

test('a tracker file the skills mention and the card leaves out is a fault, and so is one they do not mention', () => {
  const dropped = check({ candidate: (c) => { tracker(c).items.pop(); } });
  assert.deepEqual(found(dropped), [['skill-chain/tracker', null]]);
  const added = check({ candidate: (c) => { tracker(c).items.push('docs/notes/: build reads (line 8)'); } });
  assert.deepEqual(found(added), [['skill-chain/tracker', null]]);
  const noCard = check({ candidate: (c) => { c.cards = c.cards.filter((card) => card.title !== 'Tracker files'); } });
  assert.deepEqual(found(noCard), [['skill-chain/tracker', null]]);
});

test('a skill must say in its own explanation what it does with each tracker file', () => {
  const result = check({ candidate: (c) => { node(c, 's-plan').explanation = node(c, 's-plan').explanation.replace('writes .scratch/', 'reads .scratch/'); } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/tracker', 's-plan']]);
});

test('a skill that both reads and writes a tracker file is shown with the line of each', () => {
  const both = (p) => p.skills.find((s) => s.name === 'build').tracker_paths.push({ path: '.scratch/log.md', line: 10, root: '.scratch', access: 'write' });
  const stale = check({ packet: both });
  assert.deepEqual(found(stale), [['skill-chain/tracker', 's-build'], ['skill-chain/tracker', null]]);
  const redrawn = check({
    packet: both,
    candidate: (c) => {
      node(c, 's-build').explanation = node(c, 's-build').explanation.replace('reads .scratch/ (line 8)', 'reads and writes .scratch/ (lines 8, 10)');
      tracker(c).items[0] = '.scratch/: build reads and writes (lines 8, 10); plan writes (line 8)';
    },
  });
  assert.equal(redrawn.status, 0);
});

test('a skill drawn in the colour of another place in the chain is a fault', () => {
  const result = check({ candidate: (c) => { node(c, 's-plan').type = 'frontend'; } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/type', 's-plan']]);
});

test('a hand-off arrow carries no label', () => {
  const result = check({ candidate: (c) => { edge(c, 'h-plan--build').label = 'then'; } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/edge-label', 'h-plan--build']]);
});

test('a wrong count of named skills on a node is a fault', () => {
  const result = check({ candidate: (c) => { node(c, 's-review').sublabel = 'names 3 · named by 1'; } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/sublabel', 's-review']]);
});

test('a skill named in a fault must carry the fault mark, and the page the faults card', () => {
  const unmarked = check({ candidate: (c) => { node(c, 's-build').sublabel = 'names 1 · named by 2'; } });
  assert.deepEqual(found(unmarked), [['skill-chain/sublabel', 's-build']]);
  const noCard = check({ candidate: (c) => { c.cards = c.cards.filter((card) => !card.title.startsWith('Faults')); } });
  assert.equal(noCard.status, 1);
  assert.deepEqual(found(noCard), [['skill-chain/faults', null]]);
});

test('the page must say how many skills it leaves out', () => {
  const result = check({ candidate: (c) => { c.cards[1].items = c.cards[1].items.filter((item) => !item.includes('left out')); } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/left-out', null]]);
});

test('a skill that names more than ten others is drawn without its arrows, and a card says so', () => {
  // twelve more skills, all named by plan: plan becomes an index
  const grown = (p) => {
    const plan = p.skills.find((s) => s.name === 'plan');
    for (let i = 1; i <= 12; i += 1) {
      const name = `extra-${String(i).padStart(2, '0')}`;
      const file = `.claude/skills/${name}/SKILL.md`;
      p.skills.push({ name, file, description: null, header: { line: 1, end_line: 1 }, lines: 3, names: [], tracker_paths: [], named_by: ['plan'] });
      p.files.push({ path: file, kind: 'skill', lines: 3 });
      p.chain.push(name);
      plan.names.push({ skill: name, line: 10, lines: [10], installed: true });
    }
  };
  const drawnAsIndex = (c) => {
    for (let i = 1; i <= 12; i += 1) {
      const name = `extra-${String(i).padStart(2, '0')}`;
      c.nodes.push({
        id: `s-${name}`, lane: 'g0_0', col: 0, type: 'messagebus', label: name, sublabel: 'names 0 · named by 1', explanation: 'No description.',
        sources: [{ path: `.claude/skills/${name}/SKILL.md`, line: 1, end_line: 1 }],
      });
    }
    const plan = node(c, 's-plan');
    plan.sublabel = 'names 13 · named by 1';
    plan.type = 'security';
    const extras = Array.from({ length: 12 }, (_, i) => `extra-${String(i + 1).padStart(2, '0')} (line 10)`).join(', ');
    plan.explanation = plan.explanation.replace(/(Hands to: [^.]*)\./, `$1, ${extras}.`);
    c.cards[1].items[2] = '2 of 17 skills take no part in the chain and are left out';
    c.edges = c.edges.filter((e) => e.id !== 'h-plan--build');
  };
  const withoutCard = check({ packet: grown, candidate: drawnAsIndex });
  assert.equal(withoutCard.status, 1);
  assert.deepEqual(found(withoutCard), [['skill-chain/index', null]]);
  const withCard = check({
    packet: grown,
    candidate: (c) => {
      drawnAsIndex(c);
      c.cards.push({ dot: 'violet', title: 'Index skills', items: ['plan names 13 skills: its arrows are left out, and its explanation lists them'] });
    },
  });
  assert.equal(withCard.status, 0);
  const withArrow = check({
    packet: grown,
    candidate: (c) => {
      drawnAsIndex(c);
      c.cards.push({ dot: 'violet', title: 'Index skills', items: ['plan names 13 skills: its arrows are left out'] });
      c.edges.push({ id: 'h-plan--build', from: 's-plan', to: 's-build' });
    },
  });
  assert.deepEqual(found(withArrow), [['skill-chain/edge-added', 'h-plan--build']]);
});

test('the subtitle must name the skills folder and the commit of the packet', () => {
  const result = check({ candidate: (c) => { c.meta.subtitle = c.meta.subtitle.replace('Skills .claude/skills', 'Effort skills'); } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['page/subtitle', null]]);
});

test('a skill file the packet has uncommitted is named in the text and marked, not cited in sources', () => {
  const changed = (p) => { p.uncommitted = ['.claude/skills/plan/SKILL.md']; p.dirty = true; };
  const stillCited = check({ packet: changed, candidate: (c) => { c.meta.subtitle = c.meta.subtitle.replace('no uncommitted changes', 'uncommitted changes in the skills'); } });
  assert.equal(stillCited.status, 1);
  assert.ok(found(stillCited).some(([rule, element]) => rule === 'source/wrong-form' && element === 's-plan'));
  const named = check({
    packet: changed,
    candidate: (c) => {
      c.meta.subtitle = c.meta.subtitle.replace('no uncommitted changes', 'uncommitted changes in the skills');
      const plan = node(c, 's-plan');
      delete plan.sources;
      plan.sublabel = `uncommitted · ${plan.sublabel}`;
      plan.explanation += ' Source: .claude/skills/plan/SKILL.md:1-4 (uncommitted)';
    },
  });
  assert.deepEqual(named.json, { findings: [], faults: 0, warnings: 0 });
});

test('a skills packet is checked only as a skill chain page, and that page only with a skills packet', () => {
  const noPage = check({ args: [] });
  assert.equal(noPage.status, 2);
  assert.match(noPage.json.error, /--page skill-chain/);
  const wrongPage = check({ args: ['--page', 'frontier-map'] });
  assert.equal(wrongPage.status, 2);
});

test('a second node for a skill is a fault', () => {
  const result = check({ candidate: (c) => c.nodes.push({ ...node(c, 's-build'), col: 5 }) });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/node-added', 's-build']]);
});

test('a hand-off drawn twice is a fault', () => {
  const result = check({ candidate: (c) => c.edges.push({ id: 'h-again', from: 's-plan', to: 's-build' }) });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/edge-added', 'h-again']]);
});

test('a hand-off added to a skill\'s explanation beside the true ones is a fault', () => {
  const result = check({ candidate: (c) => { const build = node(c, 's-build'); build.explanation = build.explanation.replace('review (line 8).', 'review (line 8), plan (line 99).'); } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/explanation', 's-build']]);
});

test('an explanation that opens with words the skill\'s description lacks is a fault', () => {
  const result = check({ candidate: (c) => { const build = node(c, 's-build'); build.explanation = `Writes GLOSSARY.md. ${build.explanation}`; } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/explanation', 's-build']]);
});

test('a second tracker card, however its title is spaced, is a fault', () => {
  const result = check({ candidate: (c) => c.cards.push({ dot: 'emerald', title: 'Tracker files ', items: ['GLOSSARY.md: build writes (line 3)'] }) });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/tracker', null]]);
});

test('a second faults card is a fault', () => {
  const result = check({ candidate: (c) => c.cards.push({ dot: 'rose', title: 'Faults', items: ['plan names the skill "ghost"'] }) });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/faults', null]]);
});

test('a skills packet without its chain, or a skill without its names, cannot be checked', () => {
  const noChain = check({ packet: (p) => { delete p.chain; } });
  assert.equal(noChain.status, 2);
  assert.match(noChain.json.error, /not a skills packet/);
  const noNames = check({ packet: (p) => { delete p.skills[0].names; } });
  assert.equal(noNames.status, 2);
});

const NOTE = 'Ambiguous relations left off this page: 1';
const withNote = (c) => c.cards.find((card) => card.title === 'Drawn from').items.push(NOTE);

test('with a graph, the page must count the ambiguous relation it leaves off', () => {
  const silent = check({ graph: true });
  assert.equal(silent.status, 1);
  assert.deepEqual(found(silent), [['graph/ambiguous-note', null]]);
  assert.deepEqual(check({ graph: true, candidate: withNote }).json, { findings: [], faults: 0, warnings: 0 });
});

test('an arrow the graph only infers must be labelled inferred', () => {
  const unmarked = check({ graph: true, candidate: (c) => { withNote(c); c.edges.push({ id: 'g-plan--review', from: 's-plan', to: 's-review' }); } });
  assert.equal(unmarked.status, 1);
  assert.deepEqual(found(unmarked), [['graph/inferred-unmarked', 'g-plan--review']]);
  const marked = check({ graph: true, candidate: (c) => { withNote(c); c.edges.push({ id: 'g-plan--review', from: 's-plan', to: 's-review', label: 'inferred: shares the spec' }); } });
  assert.deepEqual(marked.json, { findings: [], faults: 0, warnings: 0 });
});

test('an arrow the graph holds as ambiguous is a fault when drawn', () => {
  const result = check({ graph: true, candidate: (c) => { withNote(c); c.edges.push({ id: 'g-build--plan', from: 's-build', to: 's-plan' }); } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['graph/ambiguous-drawn', 'g-build--plan']]);
});

test('with a graph, a hand-off the packet states is still held to the packet and takes no label', () => {
  const result = check({ graph: true, candidate: (c) => { withNote(c); edge(c, 'h-plan--build').label = 'inferred'; } });
  assert.equal(result.status, 1);
  assert.deepEqual(found(result), [['skill-chain/edge-label', 'h-plan--build']]);
});

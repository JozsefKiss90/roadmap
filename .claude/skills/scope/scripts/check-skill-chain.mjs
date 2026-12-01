// The rules `check --page skill-chain` holds a skill chain page to. The page is
// drawn from a skills packet (`read --skills`): every skill of the chain has its
// node, every hand-off its arrow, every tracker file its line in a card, and
// nothing else is drawn. Given a graph of the skills, an arrow the packet does
// not state falls under the graph rules every scope page shares.
import { Unanswerable } from './common.mjs';
import { ambiguousBetweenNodes, ambiguousNoteFindings, graphEdgeFindings } from './check-graph.mjs';

/** A skill that names more than this many others is an index: its arrows are left out and a card says so. */
export const INDEX_ABOVE = 10;
const UNCOMMITTED_MARK = 'uncommitted · ';
const FAULT_MARK = 'fault · ';
const LABEL_LENGTH = 24;
/** The tracker roots in the order the card lists them, each as the page writes it. */
const ROOT_WORDS = {
  '.scratch': '.scratch/',
  'GLOSSARY.md': 'GLOSSARY.md',
  'docs/adr': 'docs/adr/',
  'docs/agents': 'docs/agents/',
  'issue tracker': 'the issue tracker',
};
const TRACKER_CARD = 'Tracker files';
const NO_DESCRIPTION = 'No description.';
/** A card that is, or passes for, one of the two whose content the packet fixes. */
const titled = (word) => (card) => typeof card?.title === 'string' && card.title.trim().toLowerCase().startsWith(word);

const skillId = (name) => `s-${name}`;
const labelOf = (name) => (name.length <= LABEL_LENGTH ? name : `${name.slice(0, LABEL_LENGTH - 1)}…`);
const installedNames = (skill) => skill.names.filter((named) => named.installed);
const isIndex = (skill) => installedNames(skill).length > INDEX_ABOVE;
const isUncommitted = (packet, path) => packet.commit === null || (packet.uncommitted ?? []).includes(path);

/** What a skill does with each tracker root it mentions, in the card's order: a write or a read anywhere outweighs a bare mention. */
function accessByRoot(skill) {
  const byRoot = new Map();
  for (const { root, access } of skill.tracker_paths) byRoot.set(root, new Set([...(byRoot.get(root) ?? []), access]));
  const inOrder = Object.keys(ROOT_WORDS).filter((root) => byRoot.has(root)).map((root) => [root, byRoot.get(root)]);
  return new Map(
    inOrder.map(([root, seen]) => {
      const words = [seen.has('read') && 'reads', seen.has('write') && 'writes'].filter(Boolean);
      return [root, words.length > 0 ? words.join(' and ') : 'mentions'];
    }),
  );
}

/** Where a skill does that with a root: the first line that reads it and the first that writes it, else the first mention. */
function placeOf(skill, root) {
  const first = (access) => skill.tracker_paths.find((path) => path.root === root && path.access === access)?.line;
  const used = [first('read'), first('write')].filter(Boolean).sort((a, b) => a - b);
  const lines = [...new Set(used.length > 0 ? used : [first('mention')])];
  return lines.length === 1 ? `line ${lines[0]}` : `lines ${lines.join(', ')}`;
}

/**
 * The items of the "Tracker files" card: one per root that a skill of the chain
 * mentions, `<root>: <name> <reads|writes|reads and writes|mentions> (line <n> | lines <n>, <m>); ...`.
 */
export function trackerItems(chain) {
  return Object.keys(ROOT_WORDS)
    .map((root) => {
      const uses = chain
        .filter((skill) => accessByRoot(skill).has(root))
        .map((skill) => `${skill.name} ${accessByRoot(skill).get(root)} (${placeOf(skill, root)})`);
      return uses.length > 0 ? `${ROOT_WORDS[root]}: ${uses.join('; ')}` : null;
    })
    .filter(Boolean);
}

/** The Archify component type that stands for a skill's place in the chain. */
function typeOf(skill) {
  if (isIndex(skill)) return 'security';
  if (skill.named_by.length === 0) return 'frontend';
  return installedNames(skill).length === 0 ? 'messagebus' : 'backend';
}

function sublabelOf(skill, packet) {
  const faulty = (packet.faults ?? []).some((fault) => fault.skill === skill.name);
  return `${isUncommitted(packet, skill.file) ? UNCOMMITTED_MARK : ''}${faulty ? FAULT_MARK : ''}names ${installedNames(skill).length} · named by ${skill.named_by.length}`;
}

/** What a skill's explanation says after its description, word for word: its hand-offs, its tracker files, and its file when uncommitted. */
function groundsOf(skill, packet) {
  const hands = installedNames(skill).map((named) => `${named.skill} (line ${named.line})`);
  const tracker = [...accessByRoot(skill)].map(([root, words]) => `${words} ${ROOT_WORDS[root]} (${placeOf(skill, root)})`);
  const { line, end_line } = skill.header;
  return [
    hands.length > 0 && `Hands to: ${hands.join(', ')}.`,
    tracker.length > 0 && `Tracker: ${tracker.join('; ')}.`,
    isUncommitted(packet, skill.file) && `Source: ${skill.file}:${line}-${end_line} (uncommitted)`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** Whether the opening of an explanation is the skill's description, whole or cut short with `…`. */
function isDescription(opening, skill) {
  const description = skill.description ?? NO_DESCRIPTION;
  if (opening === description || opening === `${description}.`) return true;
  return opening.endsWith('…') && opening.length > 1 && description.startsWith(opening.slice(0, -1).trimEnd());
}

const sameSource = (source, path, line, end_line) =>
  source.path === path && source.line === line && (source.end_line ?? source.line) === end_line;

function skillNodeFindings(node, skill, packet) {
  const findings = [];
  const say = (rule, message) => findings.push({ rule, message, element: node.id });
  if (node.label !== labelOf(skill.name)) say('skill-chain/label', `"${node.id}" is labelled "${node.label}", and the packet's skill is "${labelOf(skill.name)}"`);
  if (node.type !== typeOf(skill)) say('skill-chain/type', `"${node.id}" is drawn as "${node.type}", and its place in the chain is "${typeOf(skill)}"`);
  if (node.sublabel !== sublabelOf(skill, packet)) {
    say('skill-chain/sublabel', `"${node.id}" reads "${node.sublabel ?? ''}", and the packet gives "${sublabelOf(skill, packet)}"`);
  }
  const explanation = typeof node.explanation === 'string' ? node.explanation : '';
  const { line, end_line } = skill.header;
  const committed = !isUncommitted(packet, skill.file);
  const sources = node.sources ?? [];
  const citesHeader = committed
    ? sources.some((source) => sameSource(source, skill.file, line, end_line))
    : explanation.includes(`Source: ${skill.file}:${line}-${end_line} (uncommitted)`);
  if (!citesHeader) say('skill-chain/source', `"${node.id}" must cite the skill's header, ${skill.file}:${line}-${end_line}`);
  // a hand-off is grounded in the line that names the other skill, so the node states that line
  for (const named of installedNames(skill)) {
    if (!explanation.includes(`${named.skill} (line ${named.line})`)) {
      say('skill-chain/hand-off-line', `"${node.id}" hands to ${named.skill} and must say where: "${named.skill} (line ${named.line})" in its explanation`);
    }
  }
  for (const [root, words] of accessByRoot(skill)) {
    const stated = `${words} ${ROOT_WORDS[root]} (${placeOf(skill, root)})`;
    if (!explanation.includes(stated)) say('skill-chain/tracker', `"${node.id}" must say what its skill does with ${ROOT_WORDS[root]}: "${stated}" in its explanation`);
  }
  // beyond the header, a source is a line that names a skill or a tracker file
  const groundedLines = new Set([...skill.names.flatMap((named) => named.lines), ...skill.tracker_paths.map((path) => path.line)]);
  for (const source of sources) {
    if (source.path !== skill.file) say('skill-chain/source', `"${node.id}" cites ${source.path}, which is not its skill's file`);
    else if (!sameSource(source, skill.file, line, end_line) && !(groundedLines.has(source.line) && (source.end_line ?? source.line) === source.line)) {
      say('skill-chain/source', `"${node.id}" cites line ${source.line} of its skill, which is neither its header nor a line that names a skill or a tracker file`);
    }
  }
  // with every ground stated, the explanation holds nothing else: the description, then the grounds
  if (findings.every((finding) => finding.rule === 'skill-chain/label' || finding.rule === 'skill-chain/type' || finding.rule === 'skill-chain/sublabel')) {
    const grounds = groundsOf(skill, packet);
    const opening = grounds === '' ? explanation : explanation.endsWith(` ${grounds}`) ? explanation.slice(0, -grounds.length - 1) : null;
    if (opening === null || !isDescription(opening, skill)) {
      say('skill-chain/explanation', `the explanation of "${node.id}" must be the skill's description${grounds === '' ? '' : `, then exactly "${grounds}"`}`);
    }
  }
  return findings;
}

function cardFindings(candidate, packet, chain) {
  const findings = [];
  const cards = candidate.cards ?? [];
  const items = cards.flatMap((card) => card.items ?? []).filter((item) => typeof item === 'string');
  const shown = (text) => items.some((item) => item.includes(text));
  const leftOut = `${packet.outside_chain.length} of ${packet.skills.length} skills take no part in the chain and are left out`;
  if (!shown(leftOut)) findings.push({ rule: 'skill-chain/left-out', message: `a card must say how many skills are not drawn: "${leftOut}"` });
  for (const skill of chain.filter(isIndex)) {
    const note = `${skill.name} names ${installedNames(skill).length} skills: its arrows are left out`;
    if (!shown(note)) findings.push({ rule: 'skill-chain/index', message: `a card must say that an index skill's arrows are left out: "${note}"` });
  }
  const wanted = trackerItems(chain);
  const trackerCards = cards.filter(titled('tracker files'));
  const tracker = cards.find((entry) => entry.title === TRACKER_CARD);
  if (trackerCards.length > (wanted.length > 0 ? 1 : 0)) {
    findings.push({
      rule: 'skill-chain/tracker',
      message: wanted.length > 0 ? `the page has ${trackerCards.length} tracker cards: one, titled "${TRACKER_CARD}"` : 'no skill of the chain mentions a tracker file, and the page has a tracker card',
    });
  } else if (wanted.length > 0 && JSON.stringify(tracker?.items ?? []) !== JSON.stringify(wanted)) {
    const missing = wanted.find((item) => !(tracker?.items ?? []).includes(item));
    findings.push({
      rule: 'skill-chain/tracker',
      message: tracker
        ? `the "${TRACKER_CARD}" card must hold exactly the packet's ${wanted.length} line(s)${missing ? `; it lacks "${missing}"` : ', in the packet\'s order and with no other'}`
        : `skills mention tracker files and the page has no "${TRACKER_CARD}" card`,
    });
  }
  const faults = packet.faults ?? [];
  const faultCards = cards.filter(titled('faults'));
  if (faultCards.length > (faults.length > 0 ? 1 : 0)) {
    findings.push({
      rule: 'skill-chain/faults',
      message: faults.length > 0 ? `the page has ${faultCards.length} faults cards: one, titled "Faults (${faults.length})"` : 'the packet has no faults and the page has a faults card',
    });
  } else if (faults.length > 0) {
    const card = cards.find((entry) => entry.title === `Faults (${faults.length})`);
    const text = (card?.items ?? []).join('\n');
    const unshown = faults.slice(0, 5).filter((fault) => !text.includes(fault.message));
    if (!card || unshown.length > 0) {
      findings.push({
        rule: 'skill-chain/faults',
        message: card
          ? `the faults card lacks the packet's message "${unshown[0].message}"`
          : `the packet has ${faults.length} fault(s) and the page has no "Faults (${faults.length})" card`,
      });
    }
  }
  return findings;
}

/** A packet that `read --skills` did not print cannot be the measure of a page. */
function refuseUnlessSkillsPacket(packet) {
  const wholeSkill = (skill) =>
    typeof skill?.name === 'string' &&
    typeof skill.file === 'string' &&
    Number.isInteger(skill.header?.line) &&
    Number.isInteger(skill.header?.end_line) &&
    Array.isArray(skill.names) &&
    Array.isArray(skill.tracker_paths) &&
    Array.isArray(skill.named_by);
  if (!Array.isArray(packet.chain) || !Array.isArray(packet.outside_chain) || !packet.skills.every(wholeSkill)) {
    throw new Unanswerable('not a skills packet: it lacks its chain, or a skill lacks its file, header, names, tracker paths or named_by');
  }
}

/**
 * Every finding of the skill chain page: its nodes, its arrows and its cards
 * against the skills packet, and against the graph of the skills when one is given.
 */
export function skillChainFindings(candidate, packet, { graph = null } = {}) {
  refuseUnlessSkillsPacket(packet);
  const findings = [];
  const chain = packet.skills.filter((skill) => packet.chain.includes(skill.name));
  const skillOfId = new Map(chain.map((skill) => [skillId(skill.name), skill]));
  const drawn = new Set();

  for (const node of candidate.nodes) {
    if (skillOfId.has(node.id) && !drawn.has(node.id)) findings.push(...skillNodeFindings(node, skillOfId.get(node.id), packet));
    else if (drawn.has(node.id)) {
      findings.push({ rule: 'skill-chain/node-added', element: node.id, message: `"${node.id}" is a second node for its skill` });
    } else {
      findings.push({
        rule: 'skill-chain/node-added',
        element: node.id,
        message: `"${node.id}" is not a skill of the packet's chain (s-<name>)`,
      });
    }
    drawn.add(node.id);
  }
  for (const [id, skill] of skillOfId) {
    if (!drawn.has(id)) findings.push({ rule: 'skill-chain/skill-dropped', message: `the skill ${skill.name} is in the packet's chain and has no node "${id}"` });
  }

  // the arrows: one per hand-off; an index skill's are left out
  const wanted = new Set();
  for (const skill of chain) {
    if (!isIndex(skill)) for (const named of installedNames(skill)) wanted.add(`${skillId(skill.name)}>${skillId(named.skill)}`);
  }
  const keyOf = (edge) => `${edge.from}>${edge.to}`;
  const seen = new Set();
  for (const edge of candidate.edges ?? []) {
    const key = keyOf(edge);
    if (seen.has(key)) {
      findings.push({ rule: 'skill-chain/edge-added', element: edge.id, message: `the arrow ${edge.from} → ${edge.to} is drawn twice` });
    } else if (!wanted.has(key)) {
      // an arrow the packet does not state is the graph's to bear out, below; with no graph it has no ground
      if (graph === null) {
        findings.push({ rule: 'skill-chain/edge-added', element: edge.id, message: `the arrow ${edge.from} → ${edge.to} is not a hand-off the packet has` });
      }
    } else if (edge.label !== undefined) {
      findings.push({ rule: 'skill-chain/edge-label', element: edge.id, message: `the hand-off ${edge.from} → ${edge.to} carries a label, and the packet states nothing to put there` });
    }
    seen.add(key);
  }
  for (const key of wanted) {
    if (!seen.has(key)) findings.push({ rule: 'skill-chain/edge-dropped', message: `the packet has ${key.replace('>', ' → ')} and the page has no arrow for it` });
  }

  if (graph !== null) {
    // a node stands for its skill's whole file, cited or (when uncommitted) not
    const placesOf = (node) => {
      const skill = skillOfId.get(node.id);
      return skill ? [{ path: skill.file, line: 1, end_line: skill.lines ?? skill.header.end_line, whole: true }] : [];
    };
    const texts = (candidate.cards ?? []).flatMap((card) => card?.items ?? []).filter((item) => typeof item === 'string');
    findings.push(
      ...graphEdgeFindings(candidate, graph, { placesOf, stated: (edge) => wanted.has(keyOf(edge)) }),
      ...ambiguousNoteFindings(ambiguousBetweenNodes(candidate, graph, placesOf), texts),
    );
  }
  return [...findings, ...cardFindings(candidate, packet, chain)];
}

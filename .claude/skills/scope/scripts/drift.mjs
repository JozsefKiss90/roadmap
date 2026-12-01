// The `drift` command of the scope helper: compares the terms an effort uses
// with the terms the glossary defines, and prints two lists.
//
//   node scope.mjs drift <effort> <graph.json> [--glossary <path>]
//
// The glossary's terms and every place a term is written come from a plain
// read of the files. Only the candidate terms come from the graph's concept
// nodes, which a model named, so the result is advisory. Nothing is written.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { Unanswerable } from './ticket.mjs';

const ADVISORY =
  'Advisory: the candidate terms were named by a model, and the glossary serves every effort, so neither list is a verdict. ' +
  'Take the terms worth defining, renaming or pruning to the domain-modeling skill.';

const NAME_LIKE = 'written like a package, file or command name';
const STATEMENT = 'a statement, not a term';
const LONGEST_TERM = 6;

/** Splits on commas that are outside brackets. */
function splitOutsideBrackets(text) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    if (char === '(') depth += 1;
    if (char === ')') depth = Math.max(0, depth - 1);
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += char;
  }
  return [...parts, current];
}

const withoutBrackets = (text) => text.replace(/\s*\([^()]*\)/g, '').trim();

/**
 * The forms a word may stand for: itself and what it could be the plural of.
 * "statuses" may be "status", "cases" "case", "analyses" "analysis". Two words
 * are the same when their forms meet, so no word is cut down to a stem.
 */
function formsOf(word) {
  const forms = [word];
  if (word.length <= 3 || !word.endsWith('s') || word.endsWith('ss')) return forms;
  forms.push(word.slice(0, -1));
  if (word.endsWith('ies')) forms.push(`${word.slice(0, -3)}y`);
  if (/(?:s|x|z|ch|sh)es$/.test(word)) forms.push(word.slice(0, -2));
  if (word.endsWith('ses')) forms.push(`${word.slice(0, -2)}is`);
  return forms;
}

export const sameWord = (one, other) => one === other || formsOf(one).some((form) => formsOf(other).includes(form));

/** The words of a text, lower-cased. */
export const wordsOf = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Whether two terms differ at most by case and plural. */
const sameTerm = (one, other) => one.length === other.length && one.every((word, index) => sameWord(word, other[index]));

/** The glossary's defined terms: each `**Term**:` line, with the section it is under and its `_Avoid_` aliases. */
function glossaryTerms(text) {
  const terms = [];
  let section = null;
  text.split(/\r?\n/).forEach((line, index) => {
    const heading = /^#{2,6}\s+(.*?)\s*$/.exec(line);
    if (heading) section = heading[1];
    const defined = /^\*\*(.+?)\*\*:\s*$/.exec(line);
    if (defined) terms.push({ term: defined[1].trim(), section, line: index + 1, avoid: [] });
    const avoid = /^_Avoid_:\s*(.*)$/.exec(line);
    if (avoid && terms.length > 0) {
      terms.at(-1).avoid.push(...splitOutsideBrackets(avoid[1]).map(withoutBrackets).filter(Boolean));
    }
  });
  return terms;
}

/** Every line of the effort's markdown as its words, for searching. */
function effortLines(packet, cwd) {
  return packet.files
    .filter((file) => file.lines !== null)
    .sort((a, b) => (a.path < b.path ? -1 : 1))
    .flatMap((file) =>
      readFileSync(resolve(cwd, file.path), 'utf8')
        .split(/\r?\n/)
        .map((line, index) => ({ file: file.path, line: index + 1, words: wordsOf(line) })),
    );
}

/** The lines that write a term's words in a row, in any case or number. */
export function linesWith(lines, term) {
  if (term.length === 0) return [];
  return lines.filter(({ words }) =>
    words.some((_, start) => term.every((word, offset) => words[start + offset] !== undefined && sameWord(words[start + offset], word))),
  );
}

/** The innermost heading of the packet that holds a line, or null above the first heading. */
function headingAt(packet, file, line) {
  const holding = packet.headings.filter(
    (heading) => heading.file === file && heading.line <= line && line <= heading.end_line,
  );
  return holding.length > 0 ? holding.at(-1).text : null;
}

/** Places grouped by file and heading, in path and line order. */
function placesOf(packet, hits) {
  const places = [];
  const sorted = [...hits].sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1));
  for (const hit of sorted) {
    const heading = headingAt(packet, hit.file, hit.line);
    const place = places.find((entry) => entry.file === hit.file && entry.heading === heading);
    if (!place) places.push({ file: hit.file, heading, lines: [hit.line] });
    else if (!place.lines.includes(hit.line)) place.lines.push(hit.line);
  }
  return places;
}

function reasonToSetAside(node, term) {
  if (node.file_type === 'rationale' || /[:=,]/.test(term) || wordsOf(term).length > LONGEST_TERM) return STATEMENT;
  if (/[@/._()]/.test(term) || /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(term)) return NAME_LIKE;
  return null;
}

const lineOf = (node) => Number(/^L(\d+)/.exec(node.source_location ?? '')?.[1] ?? 0) || null;
const byText = (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }) || (a < b ? -1 : a > b ? 1 : 0);

function driftOf(packet, graph, glossary, cwd) {
  const semantic = graph.nodes.filter((node) => node._origin === 'semantic');
  if (semantic.length === 0) {
    throw new Unanswerable('the graph has no concepts layer (no node with "_origin": "semantic"): glossary drift needs the model pass');
  }
  const effortFiles = new Set(packet.files.map((file) => file.path));
  const concepts = semantic.filter((node) => effortFiles.has(node.source_file));
  if (concepts.length === 0) {
    throw new Unanswerable(`the graph names no concept in a file of effort ${packet.effort}: is it this effort's graph?`);
  }

  const lines = effortLines(packet, cwd);
  const defined = glossary.map((entry) => wordsOf(entry.term));
  const avoided = glossary.flatMap((entry) => entry.avoid.map((alias) => ({ words: wordsOf(alias), use: entry.term })));

  const undefinedTerms = [];
  const setAside = [];
  for (const node of concepts) {
    const term = withoutBrackets(node.label);
    const words = wordsOf(term);
    if (words.length === 0 || defined.some((entry) => sameTerm(entry, words))) continue;
    const reason = reasonToSetAside(node, term);
    if (reason) {
      setAside.push({ label: node.label, file: node.source_file, reason });
      continue;
    }
    let entry = undefinedTerms.find((known) => sameTerm(known.words, words));
    if (!entry) undefinedTerms.push((entry = { term, label: node.label, words, hits: [] }));
    const line = lineOf(node);
    if (line) entry.hits.push({ file: node.source_file, line });
  }

  // A term the effort writes is missing from the glossary; one it never writes is a name the model coined.
  const missing = [];
  const coined = [];
  for (const { term, label, words, hits } of undefinedTerms) {
    const written = linesWith(lines, words);
    const use = avoided.find((alias) => sameTerm(alias.words, words))?.use;
    const entry = { term, label, appears: placesOf(packet, [...hits, ...written]), ...(use ? { glossary_avoids_for: use } : {}) };
    (written.length > 0 ? missing : coined).push(entry);
  }
  const filesOf = (entry) => new Set(entry.appears.map((place) => place.file)).size;
  const mostFilesFirst = (a, b) => filesOf(b) - filesOf(a) || byText(a.term, b.term);
  missing.sort(mostFilesFirst);
  coined.sort(mostFilesFirst);

  const unused = glossary
    .filter((entry) => linesWith(lines, wordsOf(entry.term)).length === 0)
    .map(({ term, section, line }) => ({ term, section, line }));
  setAside.sort((a, b) => byText(a.label, b.label));

  return {
    missing,
    coined,
    unused,
    set_aside: setAside,
    counts: {
      glossary_terms: glossary.length,
      concepts: concepts.length,
      missing: missing.length,
      coined: coined.length,
      unused: unused.length,
      set_aside: setAside.length,
    },
  };
}

function parseArgs(args) {
  const paths = [];
  let glossary = 'GLOSSARY.md';
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--glossary' && args[index + 1]) glossary = args[(index += 1)];
    else if (args[index].startsWith('--')) paths.push(undefined, undefined, undefined);
    else paths.push(args[index]);
  }
  if (paths.length !== 2 || paths.includes(undefined)) {
    throw new Unanswerable('usage: scope.mjs drift <effort> <graph.json> [--glossary <path>]');
  }
  return { effort: paths[0], graphPath: paths[1], glossaryPath: glossary };
}

/**
 * Runs `drift`. `readPacket` gives the scope packet of an effort by name.
 * Returns what to print and the exit code: 0 the lists, 2 a request that could not be answered.
 */
export function drift(args, readPacket, cwd = process.cwd()) {
  try {
    const { effort, graphPath, glossaryPath } = parseArgs(args);
    const packet = readPacket(effort);
    if (!existsSync(resolve(cwd, glossaryPath))) throw new Unanswerable(`no glossary at ${glossaryPath}`);
    if (!statSync(resolve(cwd, glossaryPath)).isFile()) throw new Unanswerable(`${glossaryPath} is not a file`);
    if (!existsSync(resolve(cwd, graphPath))) throw new Unanswerable(`no graph at ${graphPath}`);
    let graph;
    try {
      graph = JSON.parse(readFileSync(resolve(cwd, graphPath), 'utf8'));
    } catch {
      throw new Unanswerable(`${graphPath} is not JSON`);
    }
    if (!Array.isArray(graph?.nodes)) throw new Unanswerable(`${graphPath} is not a graph: it has no nodes`);
    if (graph.nodes.some((node) => node === null || typeof node !== 'object')) {
      throw new Unanswerable(`${graphPath} is not a graph: a node is not an object`);
    }
    const unnamed = graph.nodes.find((node) => node._origin === 'semantic' && typeof node.label !== 'string');
    if (unnamed) throw new Unanswerable(`${graphPath} has a concept with no label (id ${JSON.stringify(unnamed.id ?? null)})`);
    const glossary = glossaryTerms(readFileSync(resolve(cwd, glossaryPath), 'utf8'));
    if (glossary.length === 0) throw new Unanswerable(`${glossaryPath} defines no term (no "**Term**:" line)`);
    return {
      output: { effort: packet.effort, glossary: glossaryPath, graph: graphPath, advisory: ADVISORY, ...driftOf(packet, graph, glossary, cwd) },
      exitCode: 0,
    };
  } catch (error) {
    if (!(error instanceof Unanswerable)) throw error;
    return { output: { error: error.message }, exitCode: 2 };
  }
}

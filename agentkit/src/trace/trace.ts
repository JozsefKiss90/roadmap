/**
 * The requirement trace check (T-TOK-EVD, TOK-GOV-09).
 *
 * - Defined: a table row in a definition file whose first cell is exactly an ID of one of the given
 *   prefixes (`| TOK-SEC-01 | ... |`; bold and code marks are ignored).
 * - Traced: an ID named in the trace file directly, inside a range (`TOK-EVD-01…08`, with `…`,
 *   `...` or an en dash; the range keeps the first ID's digit width), or by a family wildcard
 *   (`MET-NFR-*`).
 * - Missing: defined but not traced. Undefined: named in the trace file or a citing file but not
 *   defined. A range is checked at its two ends. IDs of an external prefix (defined in another
 *   repository) are not checked for definition here.
 *
 * An ID is `PREFIX(-WORD)*-NUMBER` not preceded by a letter, digit or hyphen, so ticket ids such as
 * T-MET-1 are not read as MET-1.
 */

export interface TraceDocument {
  path: string;
  text: string;
}

export interface TraceInput {
  defs: TraceDocument[];
  trace: TraceDocument;
  prefixes: string[];
  external?: string[];
  cite?: TraceDocument[];
}

export interface TraceResult {
  defined: string[];
  missing: string[];
  undefined: { id: string; where: string }[];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function idPattern(prefixes: string[]): string {
  return `(?<![A-Za-z0-9-])(?:${prefixes.map(escape).join('|')})(?:-[A-Z]+)*-\\d+(?![A-Za-z0-9])`;
}

interface Citation {
  id: string;
  line: number;
  /** For a range, every ID it covers; for a single ID, itself; for a range's end, nothing more. */
  covers: string[];
  /** For a family wildcard, the prefix it covers (e.g. `MET-NFR-`). */
  family?: string;
}

/** Every ID, range and family wildcard named in `text`, with its line. */
function citations(text: string, prefixes: string[]): Citation[] {
  const id = idPattern(prefixes);
  const family = `(?<![A-Za-z0-9-])((?:${prefixes.map(escape).join('|')})(?:-[A-Z]+)*-)\\*`;
  const pattern = new RegExp(`(${id})(?:\\s*(?:…|\\.\\.\\.|–)\\s*(?:(${id})|(\\d+)(?![A-Za-z0-9])))?|${family}`, 'g');
  const found: Citation[] = [];
  text.split('\n').forEach((line, index) => {
    for (const match of line.matchAll(pattern)) {
      if (match[4]) {
        found.push({ id: `${match[4]}*`, line: index + 1, covers: [], family: match[4] });
        continue;
      }
      const first = match[1] as string;
      const last = match[2] ?? (match[3] ? first.replace(/\d+$/, match[3]) : undefined);
      if (last === undefined) {
        found.push({ id: first, line: index + 1, covers: [first] });
        continue;
      }
      const base = first.replace(/\d+$/, '');
      const digits = (/\d+$/.exec(first) as RegExpExecArray)[0];
      const from = Number(digits);
      const to = Number((/\d+$/.exec(last) as RegExpExecArray)[0]);
      const covers = last.startsWith(base) && to >= from
        ? Array.from({ length: to - from + 1 }, (_, k) => `${base}${String(from + k).padStart(digits.length, '0')}`)
        : [first, last];
      found.push({ id: first, line: index + 1, covers });
      found.push({ id: last, line: index + 1, covers: [] });
    }
  });
  return found;
}

/** The IDs a definition file defines: table rows whose first cell is an ID. */
function definitions(text: string, prefixes: string[]): string[] {
  const first = new RegExp(`^${idPattern(prefixes)}$`);
  const ids: string[] = [];
  for (const line of text.split('\n')) {
    if (!line.trimStart().startsWith('|')) continue;
    const cell = (line.split('|')[1] ?? '').replace(/[*`]/g, '').trim();
    if (first.test(cell)) ids.push(cell);
  }
  return ids;
}

export function traceCheck(input: TraceInput): TraceResult {
  const external = input.external ?? [];
  const all = [...input.prefixes, ...external];
  const defined = [...new Set(input.defs.flatMap((d) => definitions(d.text, input.prefixes)))].sort();
  const definedSet = new Set(defined);

  const traced = citations(input.trace.text, all);
  const covered = new Set(traced.flatMap((c) => c.covers));
  const families = traced.flatMap((c) => (c.family ? [c.family] : []));
  const missing = defined.filter((id) => !covered.has(id) && !families.some((f) => id.startsWith(f)));

  const isExternal = (id: string) => external.some((p) => id.startsWith(`${p}-`));
  const undefinedIds: TraceResult['undefined'] = [];
  for (const document of [input.trace, ...(input.cite ?? [])]) {
    for (const c of citations(document.text, all)) {
      if (isExternal(c.id)) continue;
      const known = c.family ? defined.some((id) => id.startsWith(c.family as string)) : definedSet.has(c.id);
      if (!known) undefinedIds.push({ id: c.id, where: `${document.path}:${c.line}` });
    }
  }
  return { defined, missing, undefined: undefinedIds };
}

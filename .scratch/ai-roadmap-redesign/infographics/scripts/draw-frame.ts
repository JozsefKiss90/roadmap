/**
 * Draws the standalone sources of the two frame pages (ticket 03) into ../diagrams/:
 *
 * - page 1, the arc map: the diagram-design skill's timeline type, drawn as a route map. The acts are the
 *   stations on one line; each act's pages hang below it as stops. Every station and stop is a link to its page,
 *   so the map is also the page index.
 * - page 27, sources and method: the skill's tree type. The claims ledger at the root, the four evidence grades
 *   beside it, and along each grade its sources, each with what it leaves out.
 *
 * Both are generated from the page plan and the claims ledger; nothing on them is typed by hand. Run from
 * draw.ts (npm run drawings). The frame of the standalone file mirrors draw.ts's.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Grade, Ledger, Source } from '../src/ledger.ts';
import { standalone } from './standalone.ts';

const featureDir = path.resolve(import.meta.dirname, '../..');
const ledger = JSON.parse(readFileSync(path.join(featureDir, 'ledger.json'), 'utf8')) as Ledger;
type PlannedPage = { number: number; id: string; act: string; headline: string; claims: string[] };
const plan = JSON.parse(readFileSync(path.join(featureDir, 'page-plan.json'), 'utf8')) as { pages: PlannedPage[] };

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The words of the feature glossary's avoid lists, as the check reads them: a drawing that shows one fails here, not later. */
const avoided = readFileSync(path.join(featureDir, 'GLOSSARY.md'), 'utf8')
  .split(/\r?\n/)
  .filter((line) => line.startsWith('_Avoid_:'))
  .flatMap((line) => line.slice(line.indexOf(':') + 1).split(','))
  .map((item) => item.replace(/\(.*?\)/g, '').trim().toLowerCase())
  .filter(Boolean);
function assertNoAvoidedWord(slug: string, svg: string): void {
  const text = svg.replace(/<title[\s\S]*?<\/title>|<desc[\s\S]*?<\/desc>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
  const found = avoided.filter((word) => new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${/(s|x|z|ch|sh)$/i.test(word) ? '(es)?' : 's?'}\\b`, 'i').test(text));
  if (found.length > 0) throw new Error(`${slug} shows avoided words: ${found.join(', ')}`);
}

/** Breaks text into lines of at most `width` characters, at spaces. */
function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

/** Lines as <tspan>s under one <text>, the first at y. */
const tspans = (lines: string[], x: number, pitch: number): string => lines.map((line, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : pitch}">${escape(line)}</tspan>`).join('');

/** The acts of the arc, in the order the page plan gives them, with their pages. */
function acts(): { id: string; name: string; pages: PlannedPage[] }[] {
  const ids = [...new Set(plan.pages.map((page) => page.act))];
  return ids.map((id) => ({ id, name: id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' '), pages: plan.pages.filter((page) => page.act === id) }));
}

/**
 * A page's short name on the map: its address in words ("labs-move-into-niches" is "Labs move into niches"),
 * each word in the case the planned headline gives it, so that names keep their capitals ("Taylorism").
 */
const shortName = (page: PlannedPage): string => {
  // The headline's first word is capitalised as a sentence's start, not as a name: it gives no case.
  const cased = new Map(page.headline.split(/[^\p{L}\p{N}'’-]+/u).flatMap((word) => word.split('-')).slice(1).map((word) => [word.toLowerCase(), word]));
  const words = page.id.split('-').map((word, i) => {
    const headline = cased.get(word);
    if (headline && i > 0 && /^\p{Lu}/u.test(headline)) return headline;
    return i === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  });
  return words.join(' ');
};

/** Page 1, the arc map: the acts as stations on one route, their pages as stops below; each one a link. */
function arcMap(): string {
  const slug = '01-arc';
  const all = acts();
  const W = 1728;
  const COL = W / all.length; // 216
  const LINE_Y = 56; // the route
  const STOP0 = 128; // the first stop below a station
  const PITCH = 72;
  const most = Math.max(...all.map((act) => act.pages.length));
  const H = STOP0 + (most - 1) * PITCH + 56;
  const frameActs = new Set(['frame', 'record']);

  const route = `<line class="arc-route" x1="${COL / 2}" y1="${LINE_Y}" x2="${W - COL / 2}" y2="${LINE_Y}"/>`;
  const columns = all
    .map((act, i) => {
      const cx = i * COL + COL / 2;
      const sx = i * COL + 24; // the branch line of the stops
      const first = act.pages[0];
      if (!first) throw new Error(`The act ${act.id} has no page.`);
      const last = STOP0 + (act.pages.length - 1) * PITCH;
      const branch = `<path class="arc-branch" d="M ${cx} ${LINE_Y} V ${LINE_Y + 28} H ${sx} V ${last}"/>`;
      const station = `<a href="#${first.id}" class="arc-station-link" data-act="${act.id}" aria-label="${escape(act.name)}, from page ${first.number}">
  <rect class="arc-stop-hit" x="${cx - 80}" y="${LINE_Y - 52}" width="160" height="66"/>
  <circle class="arc-station${frameActs.has(act.id) ? ' arc-frame-act' : ''}" cx="${cx}" cy="${LINE_Y}" r="10"/>
  <text class="arc-act-name" x="${cx}" y="${LINE_Y - 24}" text-anchor="middle">${escape(act.name)}</text>
</a>`;
      const stops = act.pages
        .map((page, r) => {
          const y = STOP0 + r * PITCH;
          const lines = wrap(shortName(page), 20).slice(0, 2);
          const focal = page.number === 1 ? ' arc-focal' : '';
          return `<a href="#${page.id}" class="arc-stop-link${focal}" data-stop="${page.id}" aria-label="Page ${page.number}: ${escape(page.headline)}">
  <rect class="arc-stop-hit" x="${i * COL + 8}" y="${y - 20}" width="${COL - 16}" height="${PITCH - 8}"/>
  <circle class="arc-stop" cx="${sx}" cy="${y}" r="13"/>
  <text class="arc-stop-number" data-chrome="position" x="${sx}" y="${y + 4}" text-anchor="middle">${page.number}</text>
  <text class="arc-stop-name" data-chrome="page-name" x="${sx + 24}" y="${y + 5}">${tspans(lines, sx + 24, 18)}</text>
</a>`;
        })
        .join('\n');
      return `<g class="arc-act" data-act="${act.id}">\n${branch}\n${station}\n${stops}\n</g>`;
    })
    .join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">The arc of the set, and its page index</title>
<desc id="${slug}-desc">The acts of the set as stations on one route, from Frame through Shift, Exposure, Inside work, Markets, Balance and Plan to Record, with each act's pages listed below it; every station and page opens its page.</desc>
<style>
  .arc-route { stroke: var(--ink); stroke-width: 3; }
  .arc-branch { fill: none; stroke: var(--muted); stroke-width: var(--stroke-strong); }
  /* Each act's group carries data-act, so its station is in the act's own colour. */
  .arc-station { fill: var(--accent); stroke: var(--accent); stroke-width: 2; }
  .arc-frame-act { fill: var(--paper); }
  .arc-act-name { font-family: var(--font-title); font-size: calc(28px * var(--title-scale)); fill: var(--ink); }
  .arc-stop-hit { fill: transparent; stroke: none; }
  .arc-stop { fill: var(--paper); stroke: var(--muted); stroke-width: var(--stroke-strong); }
  .arc-stop-number { font-family: var(--font-sublabel); font-size: 12px; font-weight: 500; fill: var(--ink); }
  .arc-stop-name { font-family: var(--font-node-name); font-weight: 600; font-size: 15px; fill: var(--ink); }
  .arc-focal .arc-stop { fill: var(--accent-tint); stroke: var(--accent); stroke-width: 2.5; }
  .arc-stop-link:hover .arc-stop-name, .arc-stop-link:focus-visible .arc-stop-name { fill: var(--link); text-decoration: underline; }
  .arc-stop-link:hover .arc-stop, .arc-stop-link:focus-visible .arc-stop { stroke: var(--link); }
  .arc-station-link:hover .arc-act-name, .arc-station-link:focus-visible .arc-act-name { fill: var(--link); }
  a:focus-visible { outline: none; }
  a:focus-visible .arc-stop-hit { stroke: var(--accent); stroke-width: 2; }
</style>
${route}
${columns}
</svg>`;
  assertNoAvoidedWord(slug, svg);
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Frame · conceptual', 'The arc of the set, and its page index', svg));
  return slug;
}

const GRADE_NAMES: Record<Grade, string> = { measured: 'Measured', modelled: 'Modelled', conceptual: 'Conceptual', commentary: 'Commentary' };

/** A source's name on the sources page: its title without the parenthesis, cut at its subtitle. */
function sourceName(source: Source): string {
  const title = source.title.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  const [head, tail] = title.split(/:\s+/);
  if (tail && /^Video transcript$/i.test(head ?? '')) return tail.charAt(0).toUpperCase() + tail.slice(1);
  const name = head ?? title;
  const question = name.indexOf('?');
  return question > 0 ? name.slice(0, question + 1) : name;
}

/** Who published a source, short: up to its first parenthesis, semicolon or comma. */
const publisherName = (source: Source): string => source.publisher.split(/\s*[(;,]/)[0]?.trim() ?? source.publisher;

/**
 * What a source leaves out: the rows of the sources page that come from it (each carried by its claim id); or,
 * for a source with no row on the page, the first sentence its rows share most, a limit of the source itself.
 */
function leavesOut(source: Source, page: number): { claim?: string; text: string } {
  const own = ledger.claims.filter((claim) => claim.source === source.id);
  const onPage = own.filter((claim) => claim.pages.includes(page));
  if (onPage.length > 1) throw new Error(`The sources page draws ${onPage.length} rows of ${source.id}; it has room for one.`);
  if (onPage[0]) return { claim: onPage[0].id, text: onPage[0].leavesOut };
  const counts = new Map<string, number>();
  for (const claim of own) {
    const first = claim.leavesOut.split(/(?<=\.)\s+(?=[A-Z])/)[0]?.trim();
    if (first) counts.set(first, (counts.get(first) ?? 0) + 1);
  }
  const best = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (!best) throw new Error(`The source ${source.id} has no row that says what it leaves out.`);
  return { text: best[0] };
}

/** The grade's mark in the drawing: the line and fill each grade is drawn with. */
function gradeGlyph(grade: Grade, x: number, y: number): string {
  return `<rect class="src-glyph ${grade}" x="${x}" y="${y}" width="16" height="16"/>`;
}

/**
 * Page 27, sources and method: the ledger, its four grades, and each source with what it leaves out. The tree is
 * read from the left: the ledger, a row for each grade, and the grade's sources along the row. What a source
 * measures, and its licence, are in the record the page's source mark opens (frame.tsx, LedgerMark): with them
 * in the drawing its text was too small to read on a laptop.
 */
function sourcesAndMethod(): string {
  const slug = '27-sources-and-method';
  const page = plan.pages.find((each) => each.id === 'sources-and-method');
  if (!page) throw new Error('The page plan has no sources-and-method page.');
  const W = 1728;
  const GAP = 16;
  const ROOT_W = 152;
  const BUS_X = ROOT_W + 20;
  const HEAD_X = BUS_X + 24; // the grade's mark and name
  const CARD_X = 372;
  const grades = ledger.grades.map((grade) => ({ grade, sources: ledger.sources.filter((source) => source.grade === grade) }));
  const ACROSS = Math.max(...grades.map((each) => each.sources.length));
  const COLUMN = Math.floor((W - CARD_X - (ACROSS - 1) * GAP) / ACROSS / 4) * 4;
  const PAD = 14;
  /** A grade with one or two sources gives each a card two columns wide: its lines are longer and its row lower. */
  const widthOf = (n: number) => (n <= 2 ? 2 * COLUMN + GAP : COLUMN);
  const chars = (width: number) => Math.floor((width - 2 * PAD) / 6.5); // 14px, the body face
  const titleChars = (width: number) => Math.floor((width - 2 * PAD) / 8.2); // 16px, the body face at 600
  const LINE = 19;

  const rows: string[] = [];
  const centres: number[] = [];
  let top = 0;
  for (const { grade, sources } of grades) {
    const cards = sources.map((source, i) => {
      const width = widthOf(sources.length);
      const x = CARD_X + i * (width + GAP);
      const title = wrap(sourceName(source), titleChars(width));
      const out = leavesOut(source, page.number);
      const outLines = wrap(out.text, chars(width));
      let at = top + PAD + 15;
      const parts: string[] = [];
      parts.push(`<text class="src-source-name" x="${x + PAD}" y="${at}">${tspans(title, x + PAD, 20)}</text>`);
      at += (title.length - 1) * 20 + 20;
      parts.push(`<text class="src-publisher" x="${x + PAD}" y="${at}">${escape(`${publisherName(source)} · ${source.year}`)}</text>`);
      at += 26;
      const body = `<text class="src-body" x="${x + PAD}" y="${at}">${tspans(outLines, x + PAD, LINE)}</text>`;
      parts.push(out.claim ? `<g data-claim="${out.claim}">${body}</g>` : body);
      at += (outLines.length - 1) * LINE + PAD;
      return { source, x, width, height: Math.ceil((at - top) / 4) * 4, body: parts.join('\n  ') };
    });
    // The cards of a row are one height, so the row reads as a band.
    const height = Math.max(...cards.map((card) => card.height));
    const cy = top + height / 2;
    centres.push(cy);
    rows.push(`<g class="src-grade-head" data-grade-group="${grade}">
  <line class="src-tree" x1="${BUS_X}" y1="${cy}" x2="${HEAD_X - 6}" y2="${cy}"/>
  ${gradeGlyph(grade, HEAD_X, cy - 8)}
  <text class="src-grade-name" x="${HEAD_X + 26}" y="${cy + 8}">${GRADE_NAMES[grade]}</text>
</g>
${cards
  .map(({ source, x, width, body }) => `<g class="src-source" data-source-record="${source.id}">
  <rect class="src-card ${source.grade}" x="${x}" y="${top}" width="${width}" height="${height}" rx="6"/>
  ${body}
</g>`)
  .join('\n')}`);
    top += height + GAP;
  }
  const H = top - GAP + 2;
  const first = centres[0] ?? 0;
  const last = centres.at(-1) ?? 0;
  const mid = (first + last) / 2;

  const root = `<g class="src-root">
  <rect class="src-root-box" x="1" y="${mid - 22}" width="${ROOT_W - 1}" height="44" rx="6"/>
  <text class="src-root-name" x="${ROOT_W / 2}" y="${mid + 6}" text-anchor="middle">Claims ledger</text>
</g>`;
  const tree = `<line class="src-tree" x1="${ROOT_W}" y1="${mid}" x2="${BUS_X}" y2="${mid}"/>
<line class="src-tree" x1="${BUS_X}" y1="${first}" x2="${BUS_X}" y2="${last}"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">Every source, by evidence grade</title>
<desc id="${slug}-desc">The claims ledger's ${ledger.sources.length} sources under their four evidence grades (measured, modelled, conceptual, commentary), each with what it leaves out.</desc>
<style>
  .src-tree { stroke: var(--muted); stroke-width: var(--stroke-default); }
  .src-root-box { fill: var(--accent-tint); stroke: var(--accent); stroke-width: var(--stroke-strong); }
  .src-root-name { font-family: var(--font-node-name); font-weight: 600; font-size: 17px; fill: var(--ink); }
  .src-grade-name { font-family: var(--font-title); font-size: calc(26px * var(--title-scale)); fill: var(--ink); }
  .src-glyph { stroke: var(--ink); stroke-width: 1.5; fill: none; }
  .src-glyph.measured { fill: var(--ink); }
  .src-glyph.modelled { fill: color-mix(in srgb, var(--ink) 35%, transparent); }
  .src-glyph.conceptual { stroke-dasharray: var(--dash-conceptual-small); }
  .src-glyph.commentary { stroke-dasharray: var(--dash-commentary-small); stroke-linecap: round; }
  .src-card { fill: var(--paper); stroke: var(--rule-solid); stroke-width: var(--stroke-default); }
  .src-card.conceptual { stroke-dasharray: var(--dash-conceptual); stroke: var(--muted); }
  .src-card.commentary { stroke-dasharray: var(--dash-commentary); stroke-linecap: round; stroke: var(--muted); }
  .src-card.modelled { stroke: var(--muted); }
  .src-card.measured { stroke: var(--ink); stroke-width: var(--stroke-strong); }
  .src-source-name { font-family: var(--font-node-name); font-weight: 600; font-size: 16px; fill: var(--ink); }
  .src-publisher { font-family: var(--font-sublabel); font-size: 12px; fill: var(--muted); }
  .src-body { font-family: var(--font-node-name); font-size: 14px; fill: var(--ink); }
</style>
${tree}
${root}
${rows.join('\n')}
</svg>`;
  assertNoAvoidedWord(slug, svg);
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Record · conceptual', 'Every source, by evidence grade', svg));
  return slug;
}

/** Writes both drawings; returns their slugs. */
export function frameDrawings(): string[] {
  return [arcMap(), sourcesAndMethod()];
}

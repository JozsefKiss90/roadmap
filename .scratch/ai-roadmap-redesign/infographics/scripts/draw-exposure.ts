/**
 * The central drawings of the Exposure act (ticket 06): pages 6, 8, 9, 10 and 11 of the page plan, and page 12,
 * added later from the OECD AI surveys of employers and workers. Page 7, the iceberg, is ticket 07.
 *
 * Each drawing is made with the diagram-design skill, as page 13's is, using the type the page plan names:
 * bar and dumbbell (references/type-bar.md) for pages 6, 9 and 11, a comparison pair for page 8, and a unit
 * grid (references/type-unit-grid.md) for page 10. Page 10's occupation grid is a declared variant of the
 * skill's grid: one square per occupation, 784 squares, because the denominator is 784 occupations and the
 * canonical 100 cells would round them. Its worker grid is the canonical 100 cells.
 *
 * Every number is read from a ledger row and carried inside an element marked with that row's id. A
 * `data-value` element shows exactly the row's value; the other numbers a row's wording gives are shown in
 * the row's element without `data-value`. No axis carries tick numbers: values are labelled on the marks.
 * Exposure (Iceberg Index, OECD AI Exposure Measure) and vulnerability (the American AI Jobs Risk Index) are
 * never drawn on one scale. Evidence grade shows in the line: measured marks are solid, commentary marks dotted.
 *
 * Called from draw.ts, which passes its page wrapper.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { claimIn } from '../src/ledger.ts';
import type { Ledger } from '../src/ledger.ts';

type Standalone = (eyebrow: string, heading: string, svg: string) => string;

const esc = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Greedy line breaking by characters: labels in SVG do not wrap by themselves. */
function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && (line + ' ' + word).length > max) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

/** A run of text, wrapped into lines `lh` apart. */
function para(cls: string, x: number, y: number, text: string, max: number, lh: number, attrs = ''): string {
  const lines = wrap(text, max);
  return `<text class="${cls}" x="${x}" y="${y}"${attrs}>${lines.map((line, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : lh}">${esc(line)}</tspan>`).join('')}</text>`;
}

const txt = (cls: string, x: number, y: number, text: string, attrs = ''): string => `<text class="${cls}" x="${x}" y="${y}"${attrs}>${esc(text)}</text>`;

/** The <svg> shell every drawing shares: the accessible contract and the styles, scoped to the drawing. */
function svgShell(slug: string, W: number, H: number, title: string, desc: string, css: string, body: string): string {
  const scoped = css.replace(/(^|\})\s*([^{}]+)\{/g, (_m, close: string, selectors: string) => `${close}\n  ${selectors.split(',').map((s) => `[data-drawing="${slug}"] ${s.trim()}`).join(', ')} {`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">${esc(title)}</title>
<desc id="${slug}-desc">${esc(desc)}</desc>
<style>${scoped}
</style>
${body}
</svg>`;
}

/** Styles the drawings of this act share; each drawing adds its own. */
const BASE_CSS = `
  .h { font-family: var(--font-title); font-size: calc(28px * var(--title-scale)); fill: var(--ink); }
  .h-sm { font-family: var(--font-title); font-size: calc(24px * var(--title-scale)); fill: var(--ink); }
  .big { font-family: var(--font-title); font-size: calc(44px * var(--title-scale)); fill: var(--ink); }
  .name { font-family: var(--font-node-name); font-weight: 600; font-size: 16px; fill: var(--ink); }
  .body { font-family: var(--font-node-name); font-size: 15px; fill: var(--ink); }
  .note { font-family: var(--font-node-name); font-size: 13px; fill: var(--muted); }
  .tag { font-family: var(--font-sublabel); font-size: 11px; letter-spacing: 0.08em; fill: var(--soft); }
  .value { font-family: var(--font-sublabel); font-size: 14px; fill: var(--muted); }
  .callout { font-family: var(--font-title); font-style: italic; font-size: calc(20px * var(--title-scale)); fill: var(--ink); }
  .accent-text { fill: var(--accent); }
  .frame { fill: none; stroke: var(--rule); stroke-width: var(--stroke-default); rx: var(--radius-md); }
  .axis { stroke: var(--muted); stroke-width: var(--stroke-default); }
  .leader { stroke: var(--muted); stroke-width: var(--stroke-thin); }
  .bar { fill: color-mix(in srgb, var(--muted) 15%, transparent); stroke: var(--muted); stroke-width: var(--stroke-default); rx: var(--radius-sm); }
  .focal .bar, .bar.focal { fill: var(--accent-tint); stroke: var(--accent); }
  .focal .value { fill: var(--accent); }
  .commentary .bar { stroke-dasharray: var(--dash-commentary); stroke-linecap: round; }
`;

/** Writes a drawing's standalone source and returns its slug. */
function write(featureDir: string, standalone: Standalone, slug: string, eyebrow: string, heading: string, svg: string): string {
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone(eyebrow, heading, svg));
  return slug;
}

/** Fails the build when a row's value is not the one a drawing expects to label. */
function valueOf(ledger: Ledger, id: string): number {
  const value = claimIn(ledger, id).value;
  if (value === undefined || !Number.isFinite(value)) throw new Error(`The ledger row ${id} has no value.`);
  return value;
}

/** Fails the build when a number the drawing shows inside a row's element is not in that row's wording. */
function inWording(ledger: Ledger, id: string, ...shown: string[]): void {
  const wording = claimIn(ledger, id).wording;
  for (const each of shown) if (!wording.includes(each)) throw new Error(`The ledger row ${id} does not give "${each}".`);
}

/** Page 6, "Entry-level work is shrinking": each decline figure on its own card, with its measure and grade. */
function entryLevelFirst(ledger: Ledger, featureDir: string, standalone: Standalone): string {
  const slug = '06-entry-level-first';
  const W = 1440;
  const H = 480;
  const CARD_W = 448;
  const GAP = 48;
  const UNIT = 16; // px per percentage point on the two change cards
  const cards = [
    {
      id: 'ice-entry-level-cited',
      grade: 'measured',
      tag: 'MEASURED · PAYROLL DATA',
      title: 'Early-career employment in AI-exposed occupations',
      sub: 'Workers aged 22 to 25, relative change',
      note: 'US payroll data (Brynjolfsson, Chandar and Chen, 2025), cited by Project Iceberg; not an Index output.',
      kind: 'change' as const,
      focal: true,
    },
    {
      id: 's2-young-developers',
      grade: 'commentary',
      tag: 'COMMENTARY · QUOTED SECOND-HAND',
      title: 'Employment of developers aged 22 to 25',
      sub: 'Change from its peak',
      note: 'Stanford AI Index figure as quoted in a commentary video; the peak year is not given.',
      kind: 'change' as const,
      focal: false,
    },
    {
      id: 's2-entry-level',
      grade: 'commentary',
      tag: 'COMMENTARY · QUOTED SECOND-HAND',
      title: 'US software job postings open to entry level',
      sub: 'Share of all postings',
      note: 'Indeed figure as quoted in the same video; postings, not hires.',
      kind: 'share' as const,
      focal: false,
    },
  ];
  inWording(ledger, 'ice-entry-level-cited', '22-25', '2025');
  inWording(ledger, 's2-young-developers', '22 to 25');

  const body = cards
    .map((card, i) => {
      const x0 = i * (CARD_W + GAP);
      const value = valueOf(ledger, card.id);
      const pad = x0 + 28;
      const barY = 296;
      let marks: string;
      if (card.kind === 'change') {
        if (value >= 0 || value < -24) throw new Error(`The card ${card.id} draws a fall within 24 points; the ledger holds ${value}.`);
        const zero = x0 + CARD_W - 28;
        const width = -value * UNIT;
        marks = `<line class="axis" x1="${zero}" y1="${barY - 12}" x2="${zero}" y2="${barY + 36}"/>
  <rect class="bar${card.focal ? ' focal' : ''}" data-grow data-zero="${zero}" x="${zero - width}" y="${barY}" width="${width}" height="24"/>
  <text class="tag" x="${zero}" y="${barY + 52}" text-anchor="end">NO CHANGE</text>`;
      } else {
        if (value <= 0 || value > 100) throw new Error(`The card ${card.id} draws a share; the ledger holds ${value}.`);
        const whole = CARD_W - 56;
        marks = `<rect class="whole" x="${pad}" y="${barY}" width="${whole}" height="24"/>
  <rect class="bar" data-grow data-zero="${pad}" x="${pad}" y="${barY}" width="${(value / 100) * whole}" height="24"/>
  <text class="tag" x="${pad + whole}" y="${barY + 52}" text-anchor="end">ALL POSTINGS</text>`;
      }
      const shown = card.kind === 'change' ? `−${Math.abs(value)}%` : `${value}%`;
      return `<g class="card ${card.grade}${card.focal ? ' focal' : ''}" data-claim="${card.id}">
  <rect class="frame${card.grade === 'commentary' ? ' dotted' : ''}" x="${x0 + 1}" y="1" width="${CARD_W - 2}" height="${H - 64}"/>
  ${txt('tag', pad, 36, card.tag)}
  ${para('h-sm', pad, 76, card.title, 30, 28)}
  ${txt('note', pad, 152, card.sub)}
  <text class="big${card.focal ? ' accent-text' : ''}" data-value="${value}" x="${pad}" y="232">${shown}</text>
  ${marks}
  ${para('note', pad, 372, card.note, 52, 18)}
</g>`;
    })
    .join('\n');

  const css = `${BASE_CSS}
  .frame.dotted { stroke-dasharray: var(--dash-commentary); stroke-linecap: round; }
  .whole { fill: none; stroke: var(--muted); stroke-width: var(--stroke-default); rx: var(--radius-sm); }
`;
  const svg = svgShell(
    slug,
    W,
    H,
    'Entry-level work: measures kept apart',
    'Early-career decline from a cited payroll study (measured) and two second-hand figures from a commentary video, each on its own card with its own measure, not averaged.',
    css,
    `${body}
<text class="note" x="0" y="${H - 20}">Solid line: measured. Dotted line: commentary, unchecked. Each card has its own measure and base: the figures are not averaged.</text>`,
  );
  return write(featureDir, standalone, slug, 'Exposure · commentary', 'Entry-level work: measures kept apart', svg);
}

/** Page 8, "Exposure is not vulnerability": two panels, explicitly unjoined, each with its measures. */
function exposureIsNotVulnerability(ledger: Ledger, featureDir: string, standalone: Standalone): string {
  const slug = '08-exposure-is-not-vulnerability';
  const W = 1440;
  const H = 480;
  const PANEL_W = 600;
  const RIGHT = W - PANEL_W;
  for (const id of ['ice-index-definition', 'ice-baseline-maximum', 'wo-exposure-measure', 'dp-exposure-def', 'dp-vulnerability-def', 'dp-exposure-vs-vulnerability']) claimIn(ledger, id);

  const measure = (x: number, y: number, id: string, name: string, unit: string, text: string, extra?: { id: string; text: string }) => `<g class="measure" data-claim="${id}">
  <rect class="card" x="${x}" y="${y}" width="${PANEL_W}" height="${extra ? 116 : 84}"/>
  ${txt('name', x + 20, y + 30, name)}
  ${txt('tag', x + PANEL_W - 20, y + 30, unit, ' text-anchor="end"')}
  ${para('note', x + 20, y + 54, text, 80, 18)}
</g>${extra ? `\n<g data-claim="${extra.id}">${txt('note emph', x + 20, y + 100, extra.text)}</g>` : ''}`;

  const left = [
    measure(0, 116, 'ice-index-definition', 'Iceberg Index · Project Iceberg', 'SHARE OF WAGE VALUE', 'The share of an occupation’s wage value in skills AI systems can technically perform.', {
      id: 'ice-baseline-maximum',
      text: 'Reported as maximum technical exposure: no adoption assumed.',
    }),
    measure(0, 248, 'wo-exposure-measure', 'AI Exposure Measure · OECD', 'CAPABILITY GAP INDEX', 'The gap between what an occupation demands and what current AI can do: potential, not use.'),
    measure(0, 348, 'dp-exposure-def', 'AI exposure · Digital Planet', 'REACH SCORE', 'How reachable a job’s core tasks are by current AI: proximity, not a labour-market outcome.'),
  ].join('\n');
  const right = [
    measure(RIGHT, 116, 'dp-vulnerability-def', 'AI Jobs Risk Index · Digital Planet', 'PROJECTED % OF JOBS', 'How likely exposure is to turn into job loss or major restructuring, as industries, firms and workers adopt AI.'),
    `<g data-claim="dp-exposure-vs-vulnerability">${para('callout', RIGHT, 260, 'The risk index sets itself against exposure studies, the Iceberg Index among them: what AI can reach is not what will be lost.', 56, 28)}</g>`,
  ].join('\n');

  const cx = W / 2;
  const body = `<g class="side">
  ${txt('term', 0, 44, 'Exposure')}
  ${txt('note', 0, 80, 'What AI can technically perform in a job, whatever happens to the job.')}
</g>
${left}
<g class="side">
  ${txt('term', RIGHT, 44, 'Vulnerability')}
  ${txt('note', RIGHT, 80, 'How likely exposure turns into job loss within a horizon.')}
</g>
${right}
<g class="break">
  <line class="divide" x1="${cx}" y1="24" x2="${cx}" y2="196"/>
  <line class="divide" x1="${cx}" y1="284" x2="${cx}" y2="${H - 56}"/>
  <circle class="neq" cx="${cx}" cy="240" r="32"/>
  <text class="neq-sign" x="${cx}" y="254" text-anchor="middle">≠</text>
</g>
<text class="tag" x="${cx}" y="${H - 28}" text-anchor="middle">NO SHARED SCALE · NEVER ADDED</text>`;

  const css = `${BASE_CSS}
  .term { font-family: var(--font-title); font-size: calc(40px * var(--title-scale)); fill: var(--ink); }
  .card { fill: none; stroke: var(--rule); stroke-width: var(--stroke-default); rx: var(--radius-md); }
  .emph { fill: var(--ink); }
  .divide { stroke: var(--muted); stroke-width: var(--stroke-default); stroke-dasharray: 2 6; }
  .neq { fill: none; stroke: var(--accent); stroke-width: 2; }
  .neq-sign { font-family: var(--font-node-name); font-size: 40px; fill: var(--accent); }
`;
  const svg = svgShell(
    slug,
    W,
    H,
    'Exposure and vulnerability: two measures',
    'Exposure (Iceberg Index, OECD AI Exposure Measure, Digital Planet exposure) and vulnerability (the American AI Jobs Risk Index) in two separate panels with their definitions, not joined and on no shared scale.',
    css,
    body,
  );
  return write(featureDir, standalone, slug, 'Exposure · modelled', 'Exposure and vulnerability: two measures', svg);
}

/** Page 9, "Plan for a range": jobs and income at risk as ranges with their medians, the horizon, what is left out. */
function planForARange(ledger: Ledger, featureDir: string, standalone: Standalone): string {
  const slug = '09-plan-for-a-range';
  const W = 1440;
  const H = 480;
  const X0 = 300; // the zero of both scales
  const SPAN = 1040;
  const low = valueOf(ledger, 'dp-jobs-low');
  const median = valueOf(ledger, 'dp-jobs-median');
  const high = valueOf(ledger, 'dp-jobs-high');
  const income = valueOf(ledger, 'dp-income-midpoint');
  inWording(ledger, 'dp-jobs-median', '151 million');
  inWording(ledger, 'dp-jobs-range', 'seven times');
  inWording(ledger, 'dp-income-midpoint', '7.5%');
  inWording(ledger, 'dp-income-range', '$200 billion', '$1.5 trillion');
  inWording(ledger, 'dp-horizon', '2-5 years');
  if (!(low < median && median < high && high <= 20)) throw new Error('The jobs scale runs from zero to 20 million and needs low < median < high.');
  // Two scales, each from zero (type-bar.md: never truncate): millions of jobs, and billions of dollars a year.
  const jx = (v: number) => X0 + (v / 20) * SPAN;
  const ix = (v: number) => X0 + (v / 1600) * SPAN;
  const [incomeLow, incomeHigh] = [200, 1500];
  if (!(incomeLow < income && income < incomeHigh)) throw new Error('The income midpoint must sit inside its range.');

  const row = (y: number, name: string, unit: string) => `${txt('name', 0, y + 6, name)}
${txt('note', 0, y + 28, unit)}
<line class="axis" x1="${X0}" y1="${y + 32}" x2="${X0 + SPAN}" y2="${y + 32}"/>
<line class="axis" x1="${X0}" y1="${y + 24}" x2="${X0}" y2="${y + 40}"/>
${txt('tag', X0, y + 58, 'ZERO', ' text-anchor="middle"')}`;

  const jobsY = 72;
  const incomeY = 228;
  const body = `${row(jobsY, 'Jobs at risk', 'scale from zero, millions')}
<g data-claim="dp-jobs-range">
  <rect class="band" data-grow data-zero="${jx(low)}" x="${jx(low)}" y="${jobsY + 18}" width="${jx(high) - jx(low)}" height="28"/>
  ${txt('note', (jx(low) + jx(high)) / 2 + 80, jobsY + 72, 'High end about seven times the low end', ' text-anchor="middle"')}
</g>
<g data-claim="dp-jobs-low">
  <line class="end" x1="${jx(low)}" y1="${jobsY + 10}" x2="${jx(low)}" y2="${jobsY + 54}"/>
  <text class="value strong" data-value="${low}" x="${jx(low)}" y="${jobsY - 4}" text-anchor="middle">${low} million</text>
  ${txt('tag', jx(low), jobsY - 26, 'SLOWER ADOPTION', ' text-anchor="middle"')}
</g>
<g data-claim="dp-jobs-high">
  <line class="end" x1="${jx(high)}" y1="${jobsY + 10}" x2="${jx(high)}" y2="${jobsY + 54}"/>
  <text class="value strong" data-value="${high}" x="${jx(high)}" y="${jobsY - 4}" text-anchor="end">${high} million</text>
  ${txt('tag', jx(high), jobsY - 26, 'FASTER ADOPTION, SUCH AS AGENTIC AI', ' text-anchor="end"')}
</g>
<g class="focal" data-claim="dp-jobs-median">
  <circle class="median" cx="${jx(median)}" cy="${jobsY + 32}" r="10"/>
  <text class="value strong accent-text" data-value="${median}" x="${jx(median)}" y="${jobsY - 4}" text-anchor="middle">${median} million</text>
  ${txt('tag', jx(median), jobsY - 26, 'MEDIAN PATH, OF 151 MILLION JOBS', ' text-anchor="middle"')}
</g>
${row(incomeY, 'Income at risk, a year', 'scale from zero, US dollars')}
<g data-claim="dp-income-range">
  <rect class="band" data-grow data-zero="${ix(incomeLow)}" x="${ix(incomeLow)}" y="${incomeY + 18}" width="${ix(incomeHigh) - ix(incomeLow)}" height="28"/>
  <line class="end" x1="${ix(incomeLow)}" y1="${incomeY + 10}" x2="${ix(incomeLow)}" y2="${incomeY + 54}"/>
  <line class="end" x1="${ix(incomeHigh)}" y1="${incomeY + 10}" x2="${ix(incomeHigh)}" y2="${incomeY + 54}"/>
  ${txt('value strong', ix(incomeLow), incomeY - 4, '$200 billion', ' text-anchor="middle"')}
  ${txt('value strong', ix(incomeHigh), incomeY - 4, '$1.5 trillion', ' text-anchor="end"')}
</g>
<g data-claim="dp-income-midpoint">
  <circle class="mid" cx="${ix(income)}" cy="${incomeY + 32}" r="8"/>
  <text class="value strong" data-value="${income}" x="${ix(income)}" y="${incomeY - 4}" text-anchor="middle">$${income} billion</text>
  ${txt('tag', ix(income), incomeY - 26, 'MEDIAN PATH, ABOUT 7.5% OF US WAGE INCOME', ' text-anchor="middle"')}
</g>
<g data-claim="dp-horizon">
  <rect class="card" x="0" y="348" width="640" height="96"/>
  ${txt('tag', 20, 376, 'HORIZON')}
  ${txt('name', 20, 404, 'Over the next 2-5 years, with no year-by-year path')}
  ${txt('note', 20, 428, 'A structured view of plausible futures, not a forecast.')}
</g>
<g class="omit">
  <rect class="card" x="680" y="348" width="${W - 680}" height="96"/>
  ${txt('tag', 700, 376, 'LEFT OUT OF EVERY FIGURE ABOVE')}
  <g data-claim="dp-no-job-creation">${txt('name', 700, 404, 'New job creation and AI’s economic benefits: all figures are gross loss')}</g>
  <g data-claim="dp-j-curve">${txt('note', 700, 428, 'J-curve timing, licensing and bargaining power: listed as caveats, not modelled')}</g>
</g>`;

  const css = `${BASE_CSS}
  .band { fill: var(--accent-tint); stroke: var(--muted); stroke-width: var(--stroke-default); rx: var(--radius-sm); }
  .end { stroke: var(--ink); stroke-width: 2; }
  .median { fill: var(--accent); stroke: var(--ink); stroke-width: var(--stroke-default); }
  .mid { fill: none; stroke: var(--ink); stroke-width: 2; }
  .strong { fill: var(--ink); font-size: 16px; font-weight: 600; }
  .strong.accent-text { fill: var(--accent); }
  .card { fill: none; stroke: var(--rule); stroke-width: var(--stroke-default); rx: var(--radius-md); }
`;
  const svg = svgShell(
    slug,
    W,
    H,
    'Jobs at risk: a range around a median',
    'Digital Planet projects 2.7 to 19.5 million jobs at risk over 2 to 5 years around a median of 9.3 million, and $200 billion to $1.5 trillion of income a year, as gross loss that leaves out new job creation.',
    css,
    body,
  );
  return write(featureDir, standalone, slug, 'Exposure · modelled', 'Jobs at risk: a range around a median', svg);
}

/** Page 10, "Few occupations carry the loss": the 784 occupations as a grid, the workers as a waffle. */
function fewOccupationsCarryTheLoss(ledger: Ledger, featureDir: string, standalone: Standalone): string {
  const slug = '10-few-occupations-carry-the-loss';
  const W = 1440;
  const H = 480;
  const TOTAL = 784;
  const quarter = valueOf(ledger, 'dp-concentration-quarter');
  const half = valueOf(ledger, 'dp-concentration-half');
  const zero = valueOf(ledger, 'dp-zero-loss-occupations');
  const awayShare = valueOf(ledger, 'dp-ai-proof-low-paid');
  const tippingOccupations = valueOf(ledger, 'dp-tipping-point-occupations');
  const tippingWorkers = valueOf(ledger, 'dp-tipping-point');
  inWording(ledger, 'dp-concentration-half', `${TOTAL}`);
  inWording(ledger, 'dp-zero-loss-occupations', `${TOTAL}`);
  inWording(ledger, 'dp-tipping-point', '10%', '40%');
  const top = [
    ['Writers and Authors', 57.4],
    ['Computer Programmers', 55.2],
    ['Web and Digital Interface Designers', 54.6],
    ['Editors', 54.4],
  ] as const;
  for (const [name, share] of top) inWording(ledger, 'dp-top-occupations', `${name} (${share}%)`);
  if (top[0][1] !== valueOf(ledger, 'dp-top-occupations')) throw new Error('The first of the most vulnerable occupations must carry the row’s value.');
  const leastNames = ['cement masons', 'fast-food cooks', 'roofers', 'maids and housekeeping cleaners'];
  inWording(ledger, 'dp-least-vulnerable', ...leastNames);
  if (!(quarter < half && half + zero < TOTAL)) throw new Error('The grid needs quarter < half and half + zero < 784.');
  if (!Number.isInteger(awayShare)) throw new Error('The worker waffle draws whole cells only.');

  // The occupation grid: 28 by 28 squares, one per occupation, in rank order of projected job loss, reading order.
  const COLS = 28;
  const CELL = 12;
  const PITCH = 15;
  const GY = 52;
  const cells: string[] = [];
  for (let i = 0; i < TOTAL; i += 1) {
    const cls = i < quarter ? 'c-quarter' : i < half ? 'c-half' : i >= TOTAL - zero ? 'c-zero' : 'c-rest';
    cells.push(`<rect class="${cls}" x="${(i % COLS) * PITCH}" y="${GY + Math.floor(i / COLS) * PITCH}" width="${CELL}" height="${CELL}"/>`);
  }
  const rowY = (index: number) => GY + Math.floor(index / COLS) * PITCH + CELL / 2;
  const GRID_RIGHT = COLS * PITCH - 3;
  const LX = GRID_RIGHT + 24;
  const label = (index: number, claim: string, value: number | null, big: string, text: string, sub?: string, cls = '') => {
    const y = rowY(index);
    return `<g class="${cls}" data-claim="${claim}">
  <line class="leader" x1="${GRID_RIGHT + 4}" y1="${y}" x2="${LX - 6}" y2="${y}"/>
  <text class="num${cls ? ' accent-text' : ''}"${value === null ? '' : ` data-value="${value}"`} x="${LX}" y="${y + 9}">${esc(big)}</text>
  ${txt('body', LX + 56, y + 5, text)}
  ${sub ? txt('note', LX + 56, y + 24, sub) : ''}
</g>`;
  };
  const zeroStart = TOTAL - zero;
  const restMiddle = Math.round((half + zeroStart) / 2);

  // The middle column: the most and the least vulnerable occupations, by share of each occupation's jobs.
  const MX = 820;
  const BAR0 = MX;
  const BAR_UNIT = 4; // px per percentage point, from zero
  const topRows = top
    .map(([name, share], r) => {
      const y = 104 + r * 44;
      const width = share * BAR_UNIT;
      return `${txt('body', MX, y, name)}
  <rect class="bar" data-grow data-zero="${BAR0}" x="${BAR0}" y="${y + 8}" width="${width}" height="12"/>
  <text class="value"${r === 0 ? ` data-value="${share}"` : ''} x="${BAR0 + width + 8}" y="${y + 19}">${share}%</text>`;
    })
    .join('\n  ');

  // The worker waffle: 100 cells, one per 1% of US workers (type-unit-grid.md, canonical).
  const WX = 1136;
  const WY = 52;
  const waffle: string[] = [];
  for (let i = 0; i < 100; i += 1) waffle.push(`<rect class="${i < awayShare ? 'w-on' : 'w-off'}" x="${WX + (i % 10) * 15}" y="${WY + Math.floor(i / 10) * 15}" width="12" height="12"/>`);
  const tipping: string[] = [];
  for (let i = 0; i < tippingOccupations; i += 1) tipping.push(`<rect class="t-cell" x="${WX + i * 9}" y="${300}" width="7" height="12"/>`);

  const body = `<g data-claim="dp-concentration-half">${txt('tag', 0, 28, `${TOTAL} OCCUPATIONS, ONE SQUARE EACH, RANKED BY PROJECTED JOB LOSS`)}</g>
<g class="grid">
${cells.join('')}
</g>
${label(0, 'dp-concentration-quarter', quarter, String(quarter), 'occupations: a quarter of the loss', undefined, 'focal')}
<g class="focal" data-claim="dp-concentration-half">
  <text class="num accent-text" data-value="${half}" x="${LX}" y="${rowY(0) + 53}">${half}</text>
  ${txt('body', LX + 56, rowY(0) + 49, 'occupations: half of the loss')}
  ${txt('note', LX + 56, rowY(0) + 68, 'solid: the first 8; outlined: the next 18')}
</g>
<g data-claim="dp-concentration-half">
  <line class="leader" x1="${GRID_RIGHT + 4}" y1="${rowY(restMiddle)}" x2="${LX - 6}" y2="${rowY(restMiddle)}"/>
  ${txt('body', LX, rowY(restMiddle) + 5, 'The rest of the ranking: the other half')}
</g>
${label(zeroStart + COLS * 4, 'dp-zero-loss-occupations', zero, String(zero), 'occupations: no projected loss', 'partly by construction: physical work is scaled down')}
<g data-claim="dp-high-income-vulnerable">
  ${txt('tag', MX, 28, 'MOST VULNERABLE')}
  ${txt('h-sm', MX, 64, 'High-skill, high-income work')}
</g>
<g data-claim="dp-top-occupations">
  ${txt('tag', MX, 84, 'SHARE OF THE OCCUPATION’S JOBS AT RISK')}
  ${topRows}
</g>
<g data-claim="dp-least-vulnerable">
  ${txt('tag', MX, 316, 'LEAST VULNERABLE')}
  ${txt('h-sm', MX, 352, 'Hands-on work')}
  ${para('note', MX, 380, 'Cement masons, fast-food cooks, roofers, maids and housekeeping cleaners, and others', 44, 18)}
  <text class="big" data-value="0" x="${MX + 200}" y="352">0.0%</text>
</g>
<g data-claim="dp-ai-proof-low-paid">
  ${txt('tag', WX, 28, 'US WORKERS, ONE SQUARE PER 1%')}
  ${waffle.join('')}
  <text class="big" data-value="${awayShare}" x="${WX + 168}" y="${WY + 40}">${awayShare}%</text>
  ${para('body', WX + 168, WY + 68, 'of US workers hold the least vulnerable jobs, and these are the lowest paid', 17, 19)}
  ${txt('note', WX, WY + 176, 'A share of workers, not of occupations.')}
</g>
<g data-claim="dp-tipping-point-occupations">
  ${txt('tag', WX, 284, 'TIPPING-POINT OCCUPATIONS')}
  ${tipping.join('')}
  <text class="num" data-value="${tippingOccupations}" x="${WX}" y="${352}">${tippingOccupations}</text>
  ${txt('body', WX + 48, 346, 'occupations, not named in the print')}
</g>
<g data-claim="dp-tipping-point">
  <text class="value strong" data-value="${tippingWorkers}" x="${WX}" y="${380}">${tippingWorkers} million workers</text>
  ${para('note', WX, 402, 'Projected loss swings from under 10% to over 40% within the horizon.', 40, 18)}
</g>`;

  const css = `${BASE_CSS}
  .num { font-family: var(--font-title); font-size: calc(32px * var(--title-scale)); fill: var(--ink); }
  .c-quarter { fill: var(--accent); }
  .c-half { fill: var(--accent-tint); stroke: var(--accent); stroke-width: var(--stroke-strong); }
  .c-rest { fill: color-mix(in srgb, var(--muted) 40%, transparent); }
  .c-zero { fill: none; stroke: var(--muted); stroke-width: var(--stroke-thin); }
  .w-on { fill: var(--ink); }
  .w-off { fill: none; stroke: var(--muted); stroke-width: var(--stroke-thin); }
  .t-cell { fill: none; stroke: var(--ink); stroke-width: var(--stroke-default); }
  .strong { fill: var(--ink); font-size: 16px; font-weight: 600; }
`;
  const svg = svgShell(
    slug,
    W,
    H,
    'Few occupations carry the projected loss',
    'Of 784 occupations, 8 carry a quarter and 26 half of projected job loss while 311 have none; the most vulnerable are high-skill, high-income jobs, and the 38% of US workers in the least vulnerable jobs are the lowest paid.',
    css,
    body,
  );
  return write(featureDir, standalone, slug, 'Exposure · modelled', 'Few occupations carry the projected loss', svg);
}

/** Page 11, "The Wired Belts rust first": metros ranked by share of local jobs at risk; beside it, exposure apart. */
function wiredBeltsRustFirst(ledger: Ledger, featureDir: string, standalone: Standalone): string {
  const slug = '11-wired-belts-rust-first';
  const W = 1440;
  const H = 500;
  const NAME_RIGHT = 296;
  const ZERO = 312;
  const UNIT = 48; // px per percentage point of local jobs, from zero
  const metros: { claim: string; name: string; value: number; shown: string; university?: boolean; carries?: boolean }[] = [
    { claim: 'dp-metro-top-share', name: 'San Jose-Sunnyvale-Santa Clara', value: 9.9, shown: '9.90%', carries: true },
    { claim: 'dp-metro-top-share', name: 'Washington-Arlington-Alexandria', value: 9.07, shown: '9.07%' },
    { claim: 'dp-metro-top-share', name: 'Boulder', value: 9.04, shown: '9.04%', university: true },
    { claim: 'dp-metro-top-share', name: 'Durham-Chapel Hill', value: 8.94, shown: '8.94%', university: true },
    { claim: 'dp-metro-top-share', name: 'San Francisco-Oakland-Fremont', value: 8.48, shown: '8.48%' },
    { claim: 'dp-university-towns', name: 'Tallahassee', value: 8.01, shown: '8.01%', university: true },
    { claim: 'dp-university-towns', name: 'Ann Arbor', value: 7.66, shown: '7.66%', university: true },
    { claim: 'dp-university-towns', name: 'Madison', value: 7.25, shown: '7.25%', university: true },
  ];
  const bottom = [
    { name: 'Eagle Pass TX', value: 3.36, shown: '3.36%', carries: false },
    { name: 'Northwest Alabama non-metro', value: 3.16, shown: '3.16%', carries: true },
  ];
  for (const metro of metros) inWording(ledger, metro.claim, metro.name, metro.shown);
  for (const each of bottom) inWording(ledger, 'dp-metro-bottom-share', each.name, each.shown);
  inWording(ledger, 'dp-metro-bottom-share', '530');
  if (valueOf(ledger, 'dp-metro-top-share') !== metros[0]?.value || valueOf(ledger, 'dp-metro-bottom-share') !== 3.16) throw new Error('The first and the last bar must carry their rows’ values.');
  const dc = valueOf(ledger, 'dp-state-share');
  const five = valueOf(ledger, 'dp-state-absolute');
  const tn = valueOf(ledger, 'ice-tennessee-ratio');
  inWording(ledger, 'ice-tennessee-ratio', '1.3%', '11.6%');
  const tnSurface = 1.3;

  const bar = (y: number, name: string, value: number, shown: string, claim: string, carries: boolean, focal: boolean, university = false) => {
    const width = value * UNIT;
    return `<g class="row${focal ? ' focal' : ''}" data-claim="${claim}">
  ${txt('body', NAME_RIGHT, y + 5, name, ' text-anchor="end"')}
  <rect class="bar" data-grow data-zero="${ZERO}" x="${ZERO}" y="${y - 8}" width="${width}" height="16"/>
  <text class="value"${carries ? ` data-value="${value}"` : ''} x="${ZERO + width + 8}" y="${y + 5}">${shown}</text>
  ${university ? txt('tag', ZERO + width + 64, y + 4, 'UNIVERSITY TOWN') : ''}
</g>`;
  };
  const rows = metros.map((m, i) => bar(76 + i * 28, m.name, m.value, m.shown, m.claim, Boolean(m.carries), i === 0, m.university)).join('\n');
  const gapY = 76 + metros.length * 28;
  const bottomRows = bottom.map((b, i) => bar(gapY + 28 + i * 28, b.name, b.value, b.shown, 'dp-metro-bottom-share', b.carries, false)).join('\n');
  const lastY = gapY + 28 + bottom.length * 28;

  // The exposure panel: Tennessee's visible and hidden exposure on its own scale, a different measure.
  const PX = 1032;
  const AX0 = PX;
  const AX_SPAN = 368;
  const ax = (v: number) => AX0 + (v / 12) * AX_SPAN; // 0 to 12% of wage value, from zero
  const dumbY = 128;
  const body = `<g data-claim="dp-wired-belts">
  ${txt('tag', 0, 20, 'VULNERABILITY · PROJECTED JOB LOSS, SHARE OF LOCAL JOBS · DIGITAL PLANET')}
  ${txt('h-sm', 0, 52, 'Wired Belts: tech metros, capitals and university towns')}
</g>
<line class="axis" x1="${ZERO}" y1="${60}" x2="${ZERO}" y2="${lastY - 12}"/>
${rows}
<g data-claim="dp-metro-bottom-share">${txt('note', NAME_RIGHT, gapY + 6, 'and at the foot of 530 areas ranked', ' text-anchor="end"')}</g>
${bottomRows}
<g data-claim="dp-wired-belts">${txt('note', 0, lastY + 12, 'Earlier automation hit factory floors; AI targets offices and campuses. Seattle, Austin, Boston and Raleigh are also named.')}</g>
<g data-claim="dp-state-share">
  <text class="value strong" data-value="${dc}" x="0" y="${lastY + 44}">${dc}%</text>
  ${txt('note', 56, lastY + 44, 'of jobs in the District of Columbia, the highest of any state or district')}
</g>
<g data-claim="dp-state-absolute">
  <text class="value strong" data-value="${five}" x="0" y="${lastY + 68}">${five}%</text>
  ${txt('note', 56, lastY + 68, 'of projected job loss falls in California, Texas, New York, Florida and Illinois, mostly by their size')}
</g>
<line class="divide" x1="${PX - 32}" y1="0" x2="${PX - 32}" y2="${H - 40}"/>
${txt('tag', PX, 20, 'EXPOSURE · A DIFFERENT MEASURE · PROJECT ICEBERG')}
<g data-claim="ice-tennessee-ratio">
  ${txt('name', PX, 96, 'Tennessee, share of wage value')}
  <line class="axis" x1="${AX0}" y1="${dumbY + 20}" x2="${AX0 + AX_SPAN}" y2="${dumbY + 20}"/>
  ${txt('tag', AX0, dumbY + 40, 'ZERO')}
  <line class="link" x1="${ax(tnSurface) + 7}" y1="${dumbY}" x2="${ax(tn)}" y2="${dumbY}"/>
  <circle class="hollow" cx="${ax(tnSurface)}" cy="${dumbY}" r="7"/>
  <circle class="solid" cx="${ax(tn)}" cy="${dumbY}" r="7"/>
  ${txt('value', ax(tnSurface) - 4, dumbY - 16, 'visible 1.3%')}
  <text class="value strong" data-value="${tn}" x="${ax(tn)}" y="${dumbY - 16}" text-anchor="end">hidden ${tn}%</text>
</g>
<g data-claim="ice-surprise-gap">
  ${txt('h-sm', PX, 52, 'Hidden exposure peaks in the industrial heartland')}
  ${para('body', PX, 212, 'The largest gaps between visible and hidden exposure are in Ohio, Michigan, Tennessee and South Dakota, where office work supports manufacturing.', 46, 20)}
</g>
<g data-claim="ice-hidden-states">
  ${para('note', PX, 310, 'Hidden exposure is spread across the country: South Dakota, North Carolina and Utah score above California.', 50, 18)}
</g>
${para('note', PX, 382, 'The panels measure different things; neither explains the other.', 50, 18)}
<g data-claim="dp-metro-top-share">${para('note', PX, 440, 'Bars redrawn from Digital Planet’s table “Some Regions Are More Vulnerable to AI-Related Job Loss Than Others”.', 50, 18)}</g>
<text class="tag" x="0" y="${H - 8}">US PLACES ONLY · THEY DO NOT DESCRIBE OTHER COUNTRIES OR REGIONS</text>`;

  const css = `${BASE_CSS}
  .divide { stroke: var(--muted); stroke-width: var(--stroke-default); stroke-dasharray: 2 6; }
  .link { stroke: color-mix(in srgb, var(--ink) 55%, transparent); stroke-width: var(--stroke-default); }
  .hollow { fill: none; stroke: var(--muted); stroke-width: 2; }
  .solid { fill: var(--ink); stroke: var(--ink); stroke-width: var(--stroke-default); }
  .strong { fill: var(--ink); font-size: 16px; font-weight: 600; }
`;
  const svg = svgShell(
    slug,
    W,
    H,
    'Where projected job loss is highest',
    'Metro areas ranked by projected job loss as a share of local jobs, highest in tech metros, capitals and university towns, with the least vulnerable areas for contrast; beside it, on its own scale, Tennessee’s visible and hidden exposure from Project Iceberg.',
    css,
    body,
  );
  return write(featureDir, standalone, slug, 'Exposure · modelled', 'Where projected job loss is highest', svg);
}

/**
 * Page 12, "Few cuts so far": what employers and workers report, measured, after the act's modelled pages. Three
 * panels: the past year among 100 AI-adopting employers (a canonical unit grid, one square per 1%), who the
 * AI-related cuts fell on (two whole bars), and the next year as employers expect it and workers fear it (two
 * whole bars). Every share is the survey's cross-country average, as the brief's text gives it.
 */
function fewCutsSoFar(ledger: Ledger, featureDir: string, standalone: Standalone): string {
  const slug = '12-few-cuts-so-far';
  const W = 1440;
  const H = 500;
  const cut = valueOf(ledger, 'emp-reduced-headcount');
  const major = valueOf(ledger, 'emp-ai-major-role');
  const grew = valueOf(ledger, 'emp-increased-headcount');
  const grewMajor = valueOf(ledger, 'emp-increase-ai-role');
  const large = valueOf(ledger, 'emp-larger-employers');
  const early = valueOf(ledger, 'emp-early-career');
  const low = valueOf(ledger, 'emp-low-skilled');
  const earlyShare = valueOf(ledger, 'emp-early-career-share');
  const freeze = valueOf(ledger, 'emp-hiring-freeze');
  const worried = valueOf(ledger, 'emp-worry');
  const know = valueOf(ledger, 'emp-know-cuts');
  const worryLow = valueOf(ledger, 'emp-worry-groups');
  const expectCut = valueOf(ledger, 'emp-expect');
  inWording(ledger, 'emp-ai-major-role', '9%', '24%', '64%');
  inWording(ledger, 'emp-increased-headcount', 'three times');
  inWording(ledger, 'emp-larger-employers', '250', 'under 50 (6%)', 'three times');
  inWording(ledger, 'emp-early-career', '9% say the opposite', '44%');
  inWording(ledger, 'emp-low-skilled', '18%', '33%', '4%');
  inWording(ledger, 'emp-hiring-freeze', '28%');
  inWording(ledger, 'emp-graduate-trend', 'decade');
  inWording(ledger, 'emp-worry', '39%', '43%');
  inWording(ledger, 'emp-worry-groups', '18 to 24');
  inWording(ledger, 'emp-expect', '19%', '71%');
  if (!(major < cut && cut + grew <= 100 && [cut, major, grew].every(Number.isInteger))) throw new Error('The unit grid draws whole cells: 1% < cut, cut + grew <= 100.');

  // Panel 1: the past year. The grid reads in rows: the cut that AI drove, the other cuts, the growth, the rest.
  const CELL = 16;
  const PITCH = 20;
  const GY = 44;
  const cells: string[] = [];
  for (let i = 0; i < 100; i += 1) {
    const cls = i < major ? 'u-ai' : i < cut ? 'u-cut' : i < cut + grew ? 'u-grew' : 'u-rest';
    cells.push(`<rect class="${cls}" x="${(i % 10) * PITCH}" y="${GY + Math.floor(i / 10) * PITCH}" width="${CELL}" height="${CELL}"/>`);
  }
  const LX = 232;
  /** A key row: its square, its share, and its words centred on the share. */
  const key = (y: number, cls: string, claim: string, value: number, words: string, focal = false) => {
    const lines = wrap(words, 24).length;
    return `<g${focal ? ' class="focal"' : ''} data-claim="${claim}">
  <rect class="${cls}" x="${LX}" y="${y - 24}" width="${CELL}" height="${CELL}"/>
  <text class="num${focal ? ' accent-text' : ''}" data-value="${value}" x="${LX + 28}" y="${y - 8}">${value}%</text>
  ${para('body', LX + 100, y - 12 - (lines - 1) * 9, words, 24, 18)}
</g>`;
  };
  const past = `<g data-claim="emp-reduced-headcount">${txt('tag', 0, 20, 'THE PAST YEAR · AI-ADOPTING EMPLOYERS, ONE SQUARE PER 1%')}</g>
<g class="grid">${cells.join('')}</g>
${key(76, 'u-cut', 'emp-reduced-headcount', cut, 'cut headcount')}
${key(140, 'u-ai', 'emp-ai-major-role', major, 'cut it, and say AI played a major role', true)}
${key(204, 'u-grew', 'emp-increased-headcount', grew, 'grew headcount: over three times as many as cut it')}
${txt('note', 0, 268, 'Faint squares: no change, don’t know or not applicable.')}
<g data-claim="emp-ai-major-role">${txt('note', 0, 312, 'Of those that cut, 9% say AI played a major role, 24% a minor one, 64% none.')}</g>
<g data-claim="emp-increase-ai-role"><text class="note" x="0" y="336">Of those that grew, <tspan data-value="${grewMajor}">${grewMajor}%</tspan> say AI played a major role.</text></g>
<g data-claim="emp-larger-employers">
  <text class="note" x="0" y="372">Among employers that cut, those with 250 or more staff name AI a major</text>
  <text class="note" x="0" y="390">role three times as often as those under 50: <tspan data-value="${large}">${large}%</tspan> against 6%.</text>
</g>`;

  // Panels 2 and 3: whole bars, each segment to scale. The focal segment grows from its own start.
  const BAR_H = 28;
  type Segment = { share: number; cls: string; label?: string; inside?: boolean };
  const bar = (x0: number, width: number, y: number, segments: Segment[]) => {
    const unit = width / 100;
    let x = x0;
    return segments
      .map(({ share, cls, label, inside }) => {
        const w = share * unit;
        const mark = `<rect class="seg ${cls}"${cls === 'focal-seg' ? ` data-grow data-zero="${x}"` : ''} x="${x}" y="${y}" width="${w}" height="${BAR_H}"/>`;
        const words = inside && label ? `<text class="in-bar" x="${x + w / 2}" y="${y + 19}" text-anchor="middle">${esc(label)}</text>` : '';
        x += w;
        return mark + words;
      })
      .join('');
  };

  const BX = 552;
  const BW = 424;
  const who = `<g data-claim="emp-early-career">
  ${txt('tag', BX, 20, 'WHERE AI PLAYED ANY ROLE IN THE CUTS, WHO WAS HIT MORE')}
  ${txt('name', BX, 56, 'Career stage')}
  ${bar(BX, BW, 68, [{ share: early, cls: 'focal-seg' }, { share: 44, cls: 'even', label: 'both equally 44%', inside: true }, { share: 9, cls: 'other' }])}
  <text class="value accent-text" x="${BX}" y="116">Early-career <tspan data-value="${early}">${early}%</tspan></text>
  <text class="value" x="${BX + BW}" y="116" text-anchor="end">Advanced-career 9%</text>
</g>
<g data-claim="emp-low-skilled">
  ${txt('name', BX, 156, 'Skill level')}
  ${bar(BX, BW, 168, [{ share: low, cls: 'focal-seg' }, { share: 33, cls: 'even', label: 'both equally 33%', inside: true }, { share: 4, cls: 'unknown' }, { share: 18, cls: 'other' }])}
  <text class="value accent-text" x="${BX}" y="216">Low-skilled <tspan data-value="${low}">${low}%</tspan></text>
  <text class="value" x="${BX + BW}" y="216" text-anchor="end">High-skilled 18%</text>
  ${txt('note', BX, 240, 'The open sliver: don’t know, 4%.')}
</g>
<g data-claim="emp-early-career-share">
  <text class="num" data-value="${earlyShare}" x="${BX}" y="308">${earlyShare}%</text>
  ${para('body', BX + 100, 290, 'of all AI-adopting employers made AI-related cuts that fell more on early-career staff', 40, 18)}
</g>
<g data-claim="emp-hiring-freeze"><text class="note" x="${BX}" y="352">The cuts came more through hiring freezes (<tspan data-value="${freeze}">${freeze}%</tspan>) than</text>
  <text class="note" x="${BX}" y="370">redundancies (28%): a freeze removes openings, not</text>
  <text class="note" x="${BX}" y="388">people in post.</text></g>
<g data-claim="emp-graduate-trend">${para('note', BX, 424, 'Young graduates’ unemployment has worsened against the overall rate for at least a decade in some countries: AI may reinforce the trend, not have started it.', 62, 18)}</g>`;

  const NX = 1032;
  const NW = 408;
  const next = `<g data-claim="emp-expect">
  ${txt('tag', NX, 20, 'THE NEXT YEAR · EXPECTED AND FEARED')}
  ${txt('name', NX, 56, 'Employers: AI’s effect on their headcount')}
  ${bar(NX, NW, 68, [{ share: expectCut, cls: 'cut-seg' }, { share: 71, cls: 'even', label: 'no effect 71%', inside: true }, { share: 19, cls: 'grew-seg' }])}
  <text class="value" x="${NX}" y="116">Reduce <tspan data-value="${expectCut}">${expectCut}%</tspan></text>
  <text class="value" x="${NX + NW}" y="116" text-anchor="end">Increase 19%</text>
</g>
<g data-claim="emp-worry">
  ${txt('name', NX, 156, 'Workers: worried about losing their job to AI')}
  ${bar(NX, NW, 168, [{ share: worried, cls: 'cut-seg' }, { share: 39, cls: 'even', label: '39%', inside: true }, { share: 43, cls: 'unknown', label: 'not at all 43%', inside: true }])}
  <text class="value" x="${NX}" y="216">Extremely or very <tspan data-value="${worried}">${worried}%</tspan></text>
  ${txt('note', NX, 240, 'Shaded: moderately or slightly worried.')}
</g>
<g data-claim="emp-know-cuts">
  <text class="num" data-value="${know}" x="${NX}" y="308">${know}%</text>
  ${para('body', NX + 72, 290, 'of workers know of AI-related job cuts in their own organisation last year', 40, 18)}
</g>
<g data-claim="emp-worry-groups"><text class="note" x="${NX}" y="352">Worry is highest without secondary education (<tspan data-value="${worryLow}">${worryLow}%</tspan>)</text>
  <text class="note" x="${NX}" y="370">and among workers aged 18 to 24.</text></g>
<g data-claim="emp-worry-shift">${para('note', NX, 406, 'As high as in 2022, but it has moved: then AI users and graduates worried more, now non-users and the less educated do.', 58, 18)}</g>`;

  const body = `${past}
<line class="divide" x1="520" y1="8" x2="520" y2="${H - 60}"/>
${who}
<line class="divide" x1="1000" y1="8" x2="1000" y2="${H - 60}"/>
${next}
<g data-claim="emp-survey-scope">${txt('note', 0, H - 12, 'Employers’ and workers’ own reports in 2026, averaged across countries: what happened, not what AI could reach. Solid marks: measured.')}</g>`;

  const css = `${BASE_CSS}
  .num { font-family: var(--font-title); font-size: calc(32px * var(--title-scale)); fill: var(--ink); }
  .u-ai { fill: var(--accent); }
  .u-cut { fill: var(--ink); }
  .u-grew { fill: none; stroke: var(--ink); stroke-width: var(--stroke-default); }
  .u-rest { fill: none; stroke: var(--muted); stroke-width: var(--stroke-thin); }
  .seg { rx: 0; }
  .focal-seg { fill: var(--accent-tint); stroke: var(--accent); stroke-width: var(--stroke-default); }
  .even { fill: color-mix(in srgb, var(--muted) 15%, transparent); stroke: var(--muted); stroke-width: var(--stroke-default); }
  .other, .grew-seg { fill: none; stroke: var(--ink); stroke-width: var(--stroke-default); }
  .cut-seg { fill: var(--ink); }
  .unknown { fill: none; stroke: var(--muted); stroke-width: var(--stroke-thin); }
  .in-bar { font-family: var(--font-sublabel); font-size: 13px; fill: var(--ink); }
  .divide { stroke: var(--muted); stroke-width: var(--stroke-default); stroke-dasharray: 2 6; }
`;
  const svg = svgShell(
    slug,
    W,
    H,
    'Few headcount cuts so far, from the OECD surveys',
    'Among AI-adopting employers in the 2026 OECD surveys, 11% cut headcount over the past year and 1% say AI played a major role, while 39% grew headcount. Where AI played any role in cuts, 47% of employers say early-career staff were hit more and 45% low-skilled staff, a group that is 1.7% of all AI-adopting employers. For the next year, 9% of employers expect AI to reduce headcount and 71% expect no effect, while 16% of workers are extremely or very worried about losing their job and 8% know of AI-related job cuts where they work.',
    css,
    body,
  );
  return write(featureDir, standalone, slug, 'Exposure · measured', 'Few headcount cuts so far', svg);
}

/** Draws the Exposure act's pages and returns their slugs. */
export function drawExposurePages(ledger: Ledger, featureDir: string, standalone: Standalone): string[] {
  return [entryLevelFirst, exposureIsNotVulnerability, planForARange, fewOccupationsCarryTheLoss, wiredBeltsRustFirst, fewCutsSoFar].map((draw) => draw(ledger, featureDir, standalone));
}

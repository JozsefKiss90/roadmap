/**
 * Draws the standalone sources of pages 14 and 15, the rest of the Inside work act (ticket 08), into
 * ../diagrams/, from the claims ledger. scripts/draw.ts imports this file, so npm run drawings writes them.
 *
 * Page 14 uses the diagram-design skill's bar chart type, diverging, in small multiples (references/type-bar.md),
 * as page 13 does, so the act reads as one family. Page 15 uses its heatmap type (references/type-heatmap.md,
 * outcome by factor) beside its steps type (references/type-steps.md). Every number is read from a ledger row,
 * or checked against its wording, and carried inside that row's id.
 *
 * Usage, from infographics/: npm run drawings
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { claimIn, signedPercent } from '../src/ledger.ts';
import type { Claim, Ledger } from '../src/ledger.ts';
import { standalone } from './standalone.ts';

const featureDir = path.resolve(import.meta.dirname, '../..');
const ledger = JSON.parse(readFileSync(path.join(featureDir, 'ledger.json'), 'utf8')) as Ledger;

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A regression coefficient as the study prints it, with a sign; the minus is U+2212. */
const coefficient = (value: number): string => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(4)}`;

/** A number shown that is not the row's value must be in the row's wording, as the study prints it. */
function inWording(claim: Claim, ...printed: string[]): void {
  for (const text of printed) if (!claim.wording.includes(text)) throw new Error(`The ledger row ${claim.id} does not state ${text}.`);
}

/** The survey a bar is tagged with must be the one its ledger row records (as page 13 checks). */
function surveyOf(claim: Claim, survey: 'PIAAC' | 'EWCS'): 'PIAAC' | 'EWCS' {
  if (!claim.leavesOut.includes(`Survey: ${survey},`)) throw new Error(`The ledger row ${claim.id} does not record the survey ${survey}.`);
  return survey;
}

/** Type and paint shared by the act's drawings: page 13's classes, so the three pages read alike. */
const SHARED_STYLE = `
  .kind-name { font-family: var(--font-title); font-size: calc(24px * var(--title-scale)); fill: var(--ink); }
  .kind-sub { font-family: var(--font-node-name); font-size: 14px; fill: var(--muted); }
  .name { font-family: var(--font-node-name); font-weight: 600; font-size: 16px; fill: var(--ink); }
  .value { font-family: var(--font-sublabel); font-size: 14px; fill: var(--muted); }
  .grid { stroke: var(--rule); stroke-width: var(--stroke-thin); }
  .zero { stroke: var(--muted); stroke-width: var(--stroke-default); }
  .survey { font-family: var(--font-sublabel); font-size: 11px; letter-spacing: 0.06em; fill: var(--soft); }
  .note { font-family: var(--font-node-name); font-size: 12px; fill: var(--muted); }
  .bar { fill: color-mix(in srgb, var(--muted) 15%, transparent); stroke: var(--muted); stroke-width: var(--stroke-default); rx: var(--radius-sm); }
  .focal-box { fill: var(--accent-tint); stroke: var(--accent); stroke-width: var(--stroke-strong); rx: var(--radius-md); }
  .accent { fill: var(--accent); }
  .grade-measured { fill: var(--ink); rx: 2px; }
  .grade-conceptual { fill: none; stroke: var(--ink); stroke-width: var(--stroke-default); stroke-dasharray: var(--dash-conceptual-small); rx: 2px; }
  .grade-name { font-family: var(--font-sublabel); font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; fill: var(--ink); }`;

/** A grade's mark inside a drawing: the line and fill the page's grade mark uses (measured solid, conceptual dashed). */
const gradeTag = (grade: 'measured' | 'conceptual', x: number, y: number): string =>
  `<rect class="grade-${grade}" x="${x}" y="${y - 10}" width="12" height="12"/><text class="grade-name" x="${x + 20}" y="${y}">${grade}</text>`;

/** Page 14, "No new Taylorism so far": ten-year changes in say over work, teamwork and job quality, and the null link with AI exposure. */
function noNewTaylorism(): string {
  const slug = '14-no-new-taylorism';
  type Row = [claim: string, label: string, survey: 'PIAAC' | 'EWCS'];
  const kinds: { name: string; summary: [claim: string, text: string]; rows: Row[]; x0: number; y0: number }[] = [
    {
      name: 'Say over work and pace',
      summary: ['wo-autonomy-trend', 'More choice over hours, order and speed; fewer help improve how work is run'],
      rows: [
        ['wo-choose-hours', 'Choose working hours', 'PIAAC'],
        ['wo-choose-sequence', 'Choose order of tasks', 'PIAAC'],
        ['wo-choose-speed', 'Choose speed of work', 'PIAAC'],
        ['wo-improving-organisation', 'Help improve work processes', 'EWCS'],
        ['wo-pace-targets', 'Pace set by targets', 'EWCS'],
        ['wo-pace-machine', 'Pace set by a machine', 'EWCS'],
      ],
      x0: 0,
      y0: 0,
    },
    {
      name: 'Teamwork',
      summary: ['wo-teamwork-trend', 'More team work and more speaking to others'],
      rows: [
        ['wo-speeches', 'Give speeches or talks', 'PIAAC'],
        ['wo-work-in-teams', 'Work in a group or team', 'EWCS'],
      ],
      x0: 0,
      y0: 268,
    },
    {
      name: 'Job quality',
      summary: ['wo-job-quality-mixed', 'Fewer long weeks and less fear of job loss; more speed and tiredness'],
      rows: [
        ['wo-tired-after-work', 'Tired after work', 'EWCS'],
        ['wo-high-speed', 'Work at high speed', 'EWCS'],
        ['wo-long-hours', 'Work long weeks', 'EWCS'],
        ['wo-job-loss-worry', 'Fear losing the job soon', 'EWCS'],
      ],
      x0: 740,
      y0: 0,
    },
  ];

  const W = 1440;
  const H = 480;
  const LABEL_RIGHT = 300; // row names end here, right-aligned; the survey tag starts at the panel's edge
  const ZERO = 500; // the zero line, from the panel's left edge
  const UNIT = 4.5; // px per percentage point, one scale for all panels. Data positions are exempt from the 4px grid (type-bar.md)
  const [FLOOR, CEIL] = [-40, 40]; // the axis brackets every value, zero inside (type-bar.md, honesty rules)
  const PITCH = 28;
  const BAR_H = 16;
  const FIRST = 76; // the first row's centre, below the panel's name and summary

  const panels = kinds.map((kind) => {
    const { x0, y0 } = kind;
    const zero = x0 + ZERO;
    const bars = kind.rows
      .map(([id, label, survey]) => {
        const claim = claimIn(ledger, id);
        const value = claim.value;
        if (value === undefined || value < FLOOR || value > CEIL) throw new Error(`The ledger row ${id} has no value, or one outside the axis ${FLOOR} to ${CEIL}.`);
        return { id, label, survey: surveyOf(claim, survey), value };
      })
      .sort((a, b) => b.value - a.value);
    const lastY = y0 + FIRST + (bars.length - 1) * PITCH;
    const grid = [FLOOR, -20, 0, 20, CEIL]
      .map((v) => `<line class="${v === 0 ? 'zero' : 'grid'}" x1="${zero + v * UNIT}" y1="${y0 + 56}" x2="${zero + v * UNIT}" y2="${lastY + BAR_H / 2 + 4}"/>`)
      .join('');
    const drawn = bars
      .map(({ id, label, survey, value }, r) => {
        const cy = y0 + FIRST + r * PITCH;
        const width = Math.abs(value) * UNIT;
        const x = value >= 0 ? zero : zero - width;
        // A rise is labelled past its bar's end; a fall on the other side of the zero line, clear of the row name.
        const labelX = value >= 0 ? zero + width + 8 : zero + 8;
        return `<g class="row" data-claim="${id}">
  <text class="survey" x="${x0}" y="${cy + 4}">${survey}</text>
  <text class="name" x="${x0 + LABEL_RIGHT}" y="${cy + 4}" text-anchor="end">${escape(label)}</text>
  <rect class="bar" data-grow data-zero="${zero}" x="${x}" y="${cy - BAR_H / 2}" width="${width}" height="${BAR_H}"/>
  <text class="value" data-value="${value}" x="${labelX}" y="${cy + 4}">${signedPercent(value)}</text>
</g>`;
      })
      .join('\n');
    const [summaryClaim, summary] = kind.summary;
    claimIn(ledger, summaryClaim);
    return `<g class="kind">
<text class="kind-name" x="${x0}" y="${y0 + 24}">${escape(kind.name)}</text>
<text class="kind-sub" x="${x0}" y="${y0 + 46}" data-claim="${summaryClaim}">${escape(summary)}</text>
${grid}
${drawn}
</g>`;
  });

  // The focal panel: AI exposure against say over work. The study's coefficients, on their own small axis.
  const nul = claimIn(ledger, 'wo-ai-autonomy-null');
  const verdict = claimIn(ledger, 'wo-no-new-taylorism');
  const exposure = claimIn(ledger, 'wo-exposure-not-adoption');
  if (nul.value === undefined) throw new Error('The ledger row wo-ai-autonomy-null has no value.');
  inWording(nul, 'significant at 5%');
  const box = { x: 740, y: 196, w: 700, h: 196 };
  const axis = { left: 800, right: 1380, y: 316, span: 0.001 };
  const at = (v: number) => (axis.left + axis.right) / 2 + (v / axis.span) * ((axis.right - axis.left) / 2);
  const ticks = [-axis.span, 0, axis.span]
    .map((v) => `<line class="${v === 0 ? 'zero' : 'grid'}" x1="${at(v)}" y1="${axis.y - 16}" x2="${at(v)}" y2="${axis.y + 8}"/><text class="survey" x="${at(v)}" y="${axis.y + 28}" text-anchor="middle">${v === 0 ? '0' : coefficient(v).replace(/0+$/, '')}</text>`)
    .join('');
  const ai = `<g class="ai-link">
<rect class="focal-box" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/>
<text class="kind-name" x="${box.x + 24}" y="${box.y + 36}">And AI exposure?</text>
<text class="kind-sub" x="${box.x + 24}" y="${box.y + 60}" data-claim="${verdict.id}">No significant link with say over work, up or down</text>
<g data-claim="${nul.id}">
  <line class="grid" x1="${axis.left}" y1="${axis.y}" x2="${axis.right}" y2="${axis.y}"/>
  ${ticks}
  <circle class="accent" cx="${at(nul.value)}" cy="${axis.y - 4}" r="7"/>
  <text class="name" x="${at(nul.value) + 8}" y="${axis.y - 22}" text-anchor="end">Plan own activities <tspan class="value accent" data-value="${nul.value}">${coefficient(nul.value)}</tspan></text>
  <text class="note" x="${box.x + 24}" y="${box.y + box.h - 20}">The only significant item, at the 5% level; the other items are not significant.</text>
</g>
<text class="survey" x="${box.x + box.w - 24}" y="${box.y + 36}" text-anchor="end" data-claim="${exposure.id}">EXPOSURE, NOT ADOPTION</text>
</g>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">Ten-year changes in say over work, teamwork and job quality</title>
<desc id="${slug}-desc">Relative change in the share of workers reporting twelve practices, from the OECD and Eurofound study's survey figures (PIAAC and EWCS, figures 5 to 8): more choice over hours, order and speed, pace set less often by machines or targets, more teamwork, and mixed job quality; AI exposure has no significant link with say over work except planning one's own activities.</desc>
<style>${SHARED_STYLE}
</style>
${panels.join('\n')}
${ai}
<text class="note" x="0" y="${H - 36}">A fall in pace set by machines or targets means more say over work.</text>
<text class="note" x="0" y="${H - 12}">Bar: relative change in the share of workers. PIAAC: OECD adult-skills survey; EWCS: EU working-conditions survey.</text>
</svg>`;
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Inside work · measured', 'Ten-year changes in say over work, teamwork and job quality', svg));
  return slug;
}

/** Page 15, "Changes in work track education more than AI exposure": the two links compared outcome by outcome, then the redesign step. */
function educationOverExposure(): string {
  const slug = '15-education-over-exposure';
  type Cell = { shown: string; significant: boolean; level: string; value?: number };
  const rows: { claim: string; outcome: string; survey: string; education: Cell; ai: Cell; stronger: 'Education' | 'AI exposure' }[] = [];

  const physical = claimIn(ledger, 'wo-edu-physical');
  inWording(physical, '-0.0022', 'significant at 1%', '-0.0002 and not significant');
  rows.push({ claim: physical.id, outcome: 'Physical work', survey: 'PIAAC', education: { shown: coefficient(physical.value as number), value: physical.value, significant: true, level: '1% level' }, ai: { shown: coefficient(-0.0002), significant: false, level: 'not significant' }, stronger: 'Education' });

  const complex = claimIn(ledger, 'wo-edu-complex-problems');
  inWording(complex, '+0.0011, significant at 1%', '+0.0001, not significant');
  rows.push({ claim: complex.id, outcome: 'Complex problems', survey: 'PIAAC', education: { shown: coefficient(complex.value as number), value: complex.value, significant: true, level: '1% level' }, ai: { shown: coefficient(0.0001), significant: false, level: 'not significant' }, stronger: 'Education' });

  const discretion = claimIn(ledger, 'wo-edu-discretion');
  inWording(discretion, '+0.0010', '+0.0025', 'all significant', '-0.0005 and +0.0008, none significant');
  rows.push({ claim: discretion.id, outcome: 'Say over work', survey: 'PIAAC · EWCS', education: { shown: `${coefficient(0.001)} to ${coefficient(discretion.value as number)}`, significant: true, level: 'all significant' }, ai: { shown: `${coefficient(-0.0005)} to ${coefficient(0.0008)}`, significant: false, level: 'none significant' }, stronger: 'Education' });

  const satisfaction = claimIn(ledger, 'wo-ai-job-satisfaction');
  inWording(satisfaction, '+0.0012, significant at 1%', 'no significant association (+0.0004)');
  rows.push({ claim: satisfaction.id, outcome: 'Job satisfaction', survey: 'PIAAC', education: { shown: coefficient(0.0004), significant: false, level: 'not significant' }, ai: { shown: coefficient(satisfaction.value as number), value: satisfaction.value, significant: true, level: '1% level' }, stronger: 'AI exposure' });

  const rose = claimIn(ledger, 'wo-education-rose');
  inWording(rose, '8.0 percentage points', '10.1 points');
  const versus = claimIn(ledger, 'wo-education-vs-ai');
  const policy = claimIn(ledger, 'wo-policy-education');
  const exposure = claimIn(ledger, 'wo-exposure-not-adoption');
  const educationWins = rows.filter((row) => row.stronger === 'Education').length;
  // The tally must agree with the row the study states: only for job satisfaction is AI exposure the stronger.
  if (educationWins !== 3 || !versus.wording.includes('only for job satisfaction and quality is AI exposure the stronger one')) throw new Error('The comparison no longer matches wo-education-vs-ai.');

  /** The one focal cell (type-heatmap.md): education against physical work, the largest coefficient in the grid. */
  const focal = { claim: physical.id, column: 'education' };

  const W = 1440;
  const H = 480;
  const COL = { education: 256, ai: 472 };
  const CELL_W = 200;
  const CELL_H = 68;
  const TOP = 92;
  const PITCH = 76;
  const cell = (row: (typeof rows)[number], column: 'education' | 'ai', y: number): string => {
    const { shown, significant, level, value } = row[column];
    const x = COL[column];
    const isFocal = row.claim === focal.claim && column === focal.column;
    const treatment = isFocal ? 'cell focal-cell' : significant ? 'cell significant' : 'cell not-significant';
    // Fill encodes significance, not size: the two factors share no unit, so the grid does not set them on one ramp.
    return `<rect class="${treatment}" data-row="${escape(row.outcome)}" data-col="${column}" data-significant="${significant}"${isFocal ? ' data-focal="true"' : ''} x="${x}" y="${y}" width="${CELL_W}" height="${CELL_H}"/>
  <text class="coefficient${isFocal ? ' accent' : ''}${shown.includes(' to ') ? ' range' : ''}" x="${x + CELL_W / 2}" y="${y + 30}" text-anchor="middle"${value === undefined ? '' : ` data-value="${value}"`}>${shown}</text>
  <text class="level" x="${x + CELL_W / 2}" y="${y + 52}" text-anchor="middle">${level}</text>`;
  };
  const grid = rows
    .map((row, r) => {
      const y = TOP + r * PITCH;
      return `<g class="outcome" data-claim="${row.claim}">
  <text class="name" x="240" y="${y + 30}" text-anchor="end">${escape(row.outcome)}</text>
  <text class="survey" x="240" y="${y + 50}" text-anchor="end">${escape(row.survey)}</text>
  ${cell(row, 'education', y)}
  ${cell(row, 'ai', y)}
  <text class="stronger${row.stronger === 'Education' ? '' : ' muted'}" x="${COL.ai + CELL_W + 16}" y="${y + 40}">${row.stronger}</text>
</g>`;
    })
    .join('\n');
  const gridBottom = TOP + rows.length * PITCH - (PITCH - CELL_H);

  const header = `<g id="education" data-address="education">
  <text class="name" x="${COL.education + CELL_W / 2}" y="24" text-anchor="middle">Rise in tertiary education</text>
  <text class="survey" x="${COL.education + CELL_W / 2}" y="46" text-anchor="middle" data-claim="${rose.id}">SHARE UP 8.0 TO 10.1 POINTS</text>
</g>
<g>
  <text class="name" x="${COL.ai + CELL_W / 2}" y="24" text-anchor="middle">AI exposure</text>
  <text class="survey" x="${COL.ai + CELL_W / 2}" y="46" text-anchor="middle" data-claim="${exposure.id}">EXPOSURE, NOT ADOPTION</text>
</g>
<text class="survey" x="${COL.ai + CELL_W + 16}" y="46">STRONGER LINK</text>
<text class="survey" x="240" y="46" text-anchor="end">CHANGE IN</text>`;
  const tally = `<text class="tally" x="0" y="${gridBottom + 36}" data-claim="${versus.id}">Education is the stronger link for <tspan class="accent">${educationWins} of ${rows.length}</tspan> outcomes</text>
<text class="note" x="0" y="${gridBottom + 60}" data-claim="${policy.id}">Hence the study's stress on investing in education, training and skills.</text>`;

  // The steps inset (type-steps.md): one rail, order only, one focal step. Each step carries its own grade.
  const steps: { claim: string; title: string; lines: [string, string]; grade: 'measured' | 'conceptual'; focal?: boolean; address?: string; lineClaim?: string }[] = [
    { claim: 'wo-breadth-depth', title: 'AI added', lines: ['to existing work: wide', 'reach, shallow depth'], grade: 'conceptual' },
    { claim: 'wo-ai-minor-impact', title: 'Little change', lines: ['work organisation', 'barely moved to 2024'], grade: 'measured' },
    { claim: 'wo-productivity-workflow', title: 'Workflow redesign', lines: ['rework processes,', 'jointly with workers'], grade: 'conceptual', focal: true, address: 'workflow-redesign', lineClaim: 'wo-not-deterministic' },
    { claim: 'wo-productivity-workflow', title: 'Productivity gains', lines: ['not yet visible in', 'aggregate figures'], grade: 'conceptual' },
  ];
  for (const step of steps) {
    claimIn(ledger, step.claim);
    if (step.lineClaim) claimIn(ledger, step.lineClaim);
    if (claimIn(ledger, step.claim).grade !== step.grade) throw new Error(`The step "${step.title}" is drawn ${step.grade}, but its ledger row is ${claimIn(ledger, step.claim).grade}.`);
  }
  const STAGE_W = 152;
  const START = 832;
  const RAIL_Y = 116;
  const RAIL_H = 40;
  const inset = steps
    .map((step, i) => {
      const x = START + i * STAGE_W;
      const cx = x + STAGE_W / 2;
      const number = String(i + 1).padStart(2, '0');
      const lines = step.lineClaim
        ? `<tspan data-claim="${step.lineClaim}">${escape(step.lines[0])}</tspan><tspan x="${cx}" dy="20" data-claim="${step.lineClaim}">${escape(step.lines[1])}</tspan>`
        : `${escape(step.lines[0])}<tspan x="${cx}" dy="20">${escape(step.lines[1])}</tspan>`;
      return `<g class="step${step.focal ? ' focal' : ''}" data-claim="${step.claim}" data-step="${number}"${step.address ? ` id="${step.address}" data-address="${step.address}"` : ''}>
  <text class="step-number" x="${cx}" y="${RAIL_Y - 32}" text-anchor="middle">${number}</text>
  <line class="guide" x1="${cx}" y1="${RAIL_Y - 24}" x2="${cx}" y2="${RAIL_Y - 4}"/>
  <rect class="rail rail-${i % 2}" x="${x}" y="${RAIL_Y}" width="${STAGE_W}" height="${RAIL_H}"/>
  <text class="step-title" x="${cx}" y="${RAIL_Y + 76}" text-anchor="middle">${escape(step.title)}</text>
  <text class="step-line" x="${cx}" y="${RAIL_Y + 100}" text-anchor="middle">${lines}</text>
  ${gradeTag(step.grade, cx - 52, RAIL_Y + 156)}
</g>`;
    })
    .join('\n');
  const workflow = claimIn(ledger, 'wo-productivity-workflow');
  const stepsBlock = `<text class="kind-name" x="${START}" y="24">Where productivity gains wait</text>
<text class="kind-sub" x="${START}" y="46" data-claim="${workflow.id}">Adding AI to old practice is not enough</text>
${inset}
<g data-claim="${workflow.id}">
  <rect class="aside" x="${START}" y="${RAIL_Y + 196}" width="${STAGE_W * steps.length}" height="72"/>
  ${gradeTag('conceptual', START + 16, RAIL_Y + 226)}
  <text class="note" x="${START + 16}" y="${RAIL_Y + 252}">The authors' reading of weak links: the study measures neither productivity nor redesign.</text>
</g>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">Education against AI exposure, then the redesign step</title>
<desc id="${slug}-desc">How four changes in work relate to the rise in tertiary education and to AI exposure in the OECD and Eurofound study's regressions (tables 1 and 2): education is the stronger, significant link for physical work, complex problems and say over work, AI exposure only for job satisfaction; beside it, four steps show productivity gains waiting on workflow redesign, which the study proposes but does not measure.</desc>
<style>${SHARED_STYLE}
  .cell { stroke-width: var(--stroke-default); rx: var(--radius-sm); }
  .significant { fill: color-mix(in srgb, var(--muted) 15%, transparent); stroke: var(--muted); }
  .not-significant { fill: none; stroke: var(--soft); stroke-dasharray: 5 4; }
  .focal-cell { fill: var(--accent-tint); stroke: var(--accent); stroke-width: var(--stroke-strong); }
  .coefficient { font-family: var(--font-sublabel); font-size: 18px; font-weight: 500; fill: var(--ink); }
  .coefficient.range { font-size: 15px; }
  .level { font-family: var(--font-sublabel); font-size: 12px; fill: var(--muted); }
  .stronger { font-family: var(--font-node-name); font-weight: 600; font-size: 16px; fill: var(--ink); }
  .stronger.muted { fill: var(--muted); }
  .tally { font-family: var(--font-title); font-size: calc(24px * var(--title-scale)); fill: var(--ink); }
  .rail-0 { fill: color-mix(in srgb, var(--ink) 5%, transparent); }
  .rail-1 { fill: color-mix(in srgb, var(--ink) 9%, transparent); }
  .focal .rail { fill: var(--accent-tint); stroke: var(--accent); stroke-width: var(--stroke-default); }
  .guide { stroke: var(--rule-solid); stroke-width: var(--stroke-default); }
  .focal .guide { stroke: var(--accent); }
  .step-number { font-family: var(--font-sublabel); font-size: 14px; font-weight: 600; letter-spacing: 0.14em; fill: var(--muted); }
  .focal .step-number, .focal .step-title { fill: var(--accent); }
  .step-title { font-family: var(--font-node-name); font-weight: 600; font-size: 16px; fill: var(--ink); }
  .step-line { font-family: var(--font-node-name); font-size: 14px; fill: var(--muted); }
  .aside { fill: none; stroke: var(--muted); stroke-width: var(--stroke-default); stroke-dasharray: 3 2; rx: var(--radius-sm); }
</style>
${header}
${grid}
${tally}
${stepsBlock}
<text class="note" x="0" y="${H - 8}">Cell: change in share per year per standard deviation; solid if significant, dashed if not.</text>
</svg>`;
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Inside work · measured, with a conceptual step', 'Education against AI exposure, then the redesign step', svg));
  return slug;
}

for (const slug of [noNewTaylorism(), educationOverExposure()]) console.log(`wrote diagrams/${slug}.html`);

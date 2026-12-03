/**
 * Draws the standalone sources of the central drawings into ../diagrams/, from the claims ledger.
 *
 * Each drawing is made with the diagram-design skill (here its bar chart type, diverging, in small multiples:
 * references/type-bar.md) and passes the skill's scripts/self_check.py and scripts/verify_geometry.py.
 * Each is a self-contained HTML file that links diagrams/tokens.css. The built set takes the <svg>
 * out of it. Every number in a drawing is read from a ledger row and carried with that row's id, so the check
 * can match what is shown against the ledger.
 *
 * Usage, from infographics/: npm run drawings
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { claimIn, signedPercent } from '../src/ledger.ts';
import type { Ledger } from '../src/ledger.ts';
import { frameDrawings } from './draw-frame.ts';
import { fewInputsUnderEverything } from './drawings/03-few-inputs-under-everything.ts';
import { visibleIsAFifth } from './drawings/07-visible-is-a-fifth.ts';
import { whatKeepsItInBalance } from './drawings/19-what-keeps-it-in-balance.ts';
import { drawExposurePages } from './draw-exposure.ts';
import './draw-inside-work.ts';
import { drawMarkets } from './draw-markets.ts';
import { sustainableZone } from './draw-sustainable-zone.ts';
import { drawPlanAct } from './draw-plan.ts';
import { standalone } from './standalone.ts';

const featureDir = path.resolve(import.meta.dirname, '../..');
const ledger = JSON.parse(readFileSync(path.join(featureDir, 'ledger.json'), 'utf8')) as Ledger;

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Page 13, "Tasks have already moved": the change in the share of workers doing each task, in four task kinds. */
function tasksHaveMoved(): string {
  const slug = '13-tasks-have-moved';
  const kinds: { name: string; rows: [claim: string, label: string, survey: 'PIAAC' | 'EWCS'][] }[] = [
    { name: 'Manual and physical work', rows: [['wo-physical-work', 'Physical work, long periods', 'PIAAC'], ['wo-vibrations', 'Exposure to vibrations', 'EWCS'], ['wo-lifting-people', 'Lifting or moving people', 'EWCS'], ['wo-heavy-loads', 'Moving heavy loads', 'EWCS']] },
    { name: 'Monotonous and administrative tasks', rows: [['wo-filling-forms', 'Filling in forms', 'PIAAC'], ['wo-repetitive-movements', 'Repetitive movements', 'EWCS'], ['wo-monotonous-tasks', 'Monotonous tasks', 'EWCS'], ['wo-repetitive-1min', 'Repeats under 1 minute', 'EWCS'], ['wo-repetitive-10min', 'Repeats under 10 minutes', 'EWCS']] },
    { name: 'Problem solving', rows: [['wo-simple-problems', 'Simple problems', 'PIAAC'], ['wo-complex-problems', 'Complex problems', 'PIAAC'], ['wo-unforeseen-problems', 'Unforeseen problems', 'EWCS'], ['wo-complex-tasks', 'Complex tasks', 'EWCS']] },
    { name: 'Information processing', rows: [['wo-writing-mail', 'Writing letters, e-mails', 'PIAAC'], ['wo-reading-mail', 'Reading letters, e-mails', 'PIAAC'], ['wo-reading-directions', 'Reading directions', 'PIAAC'], ['wo-reading-manuals', 'Reading manuals', 'PIAAC'], ['wo-reading-bills', 'Reading bills, statements', 'PIAAC'], ['wo-reading-news', 'Reading newspapers', 'PIAAC']] },
  ];
  // The survey a bar is tagged with must be the one its ledger row records: the source keeps the two in separate panels.
  for (const [id, , survey] of kinds.flatMap((kind) => kind.rows)) {
    if (!claimIn(ledger, id).leavesOut.includes(`Survey: ${survey},`)) throw new Error(`The ledger row ${id} does not record the survey ${survey}.`);
  }
  /** The one focal bar: the largest rise. */
  const focal = 'wo-repetitive-1min';

  const W = 1440;
  const H = 480;
  const PANEL_W = 700;
  const LABEL_RIGHT = 328; // row names end here, right-aligned; the survey tag starts at the panel's edge
  const ZERO = 400; // the zero line, from the panel's left edge
  const UNIT = 6; // px per percentage point of change, one scale for all four panels. Data positions are exempt from the 4px grid (type-bar.md)
  const [FLOOR, CEIL] = [-10, 40]; // the axis brackets every value, zero inside (type-bar.md, honesty rules)
  const PITCH = 28;
  const BAR_H = 16;

  const values = kinds.flatMap((kind) => kind.rows.map(([id]) => claimIn(ledger, id).value ?? NaN));
  if (values.some((value) => !Number.isFinite(value) || value < FLOOR || value > CEIL)) throw new Error(`A value falls outside the axis ${FLOOR} to ${CEIL}, or has no value in the ledger.`);

  const panels = kinds.map((kind, i) => {
    const x0 = (i % 2) * (PANEL_W + 40);
    const y0 = Math.floor(i / 2) * 228;
    const zero = x0 + ZERO;
    // Rows by signed change, largest rise first.
    const bars = kind.rows.map(([id, label, survey]) => ({ id, label, survey, value: claimIn(ledger, id).value as number })).sort((a, b) => b.value - a.value);
    const lastY = y0 + 56 + (bars.length - 1) * PITCH;
    const grid = [FLOOR, 0, 10, 20, 30, CEIL]
      .map((v) => `<line class="${v === 0 ? 'zero' : 'grid'}" x1="${zero + v * UNIT}" y1="${y0 + 36}" x2="${zero + v * UNIT}" y2="${lastY + BAR_H / 2 + 4}"/>`)
      .join('');
    const drawn = bars
      .map(({ id, label, survey, value }, r) => {
        const cy = y0 + 56 + r * PITCH;
        const width = Math.abs(value) * UNIT;
        const x = value >= 0 ? zero : zero - width;
        // A rise is labelled past its bar's end; a fall on the other side of the zero line, clear of the row name.
        const labelX = value >= 0 ? zero + width + 8 : zero + 8;
        const focus = id === focal ? ' focal' : '';
        return `<g class="row${focus}" data-claim="${id}">
  <text class="survey" x="${x0}" y="${cy + 4}">${survey}</text>
  <text class="name" x="${x0 + LABEL_RIGHT}" y="${cy + 4}" text-anchor="end">${escape(label)}</text>
  <rect class="bar" data-grow data-zero="${zero}" x="${x}" y="${cy - BAR_H / 2}" width="${width}" height="${BAR_H}"/>
  <text class="value" data-value="${value}" x="${labelX}" y="${cy + 4}">${signedPercent(value)}</text>
</g>`;
      })
      .join('\n');
    return `<g class="kind">
<text class="kind-name" x="${x0}" y="${y0 + 24}">${escape(kind.name)}</text>
${grid}
${drawn}
</g>`;
  });

  const period = claimIn(ledger, 'wo-period');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">Ten-year changes in four task kinds</title>
<desc id="${slug}-desc">Relative change in the share of workers doing nineteen tasks, in four task kinds, from the OECD and Eurofound study's survey figures (PIAAC and EWCS, figures 1 to 4): physical work fell, while repetitive, information-processing and problem-solving tasks rose.</desc>
<style>
  .kind-name { font-family: var(--font-title); font-size: calc(24px * var(--title-scale)); fill: var(--ink); }
  .name { font-family: var(--font-node-name); font-weight: 600; font-size: 16px; fill: var(--ink); }
  .value { font-family: var(--font-sublabel); font-size: 14px; fill: var(--muted); }
  .grid { stroke: var(--rule); stroke-width: var(--stroke-thin); }
  .zero { stroke: var(--muted); stroke-width: var(--stroke-default); }
  .survey { font-family: var(--font-sublabel); font-size: 11px; letter-spacing: 0.06em; fill: var(--soft); }
  /* type-bar.md's bar: muted at 0.15 fill and a muted stroke; the focal bar takes accent-tint and accent. */
  .bar { fill: color-mix(in srgb, var(--muted) 15%, transparent); stroke: var(--muted); stroke-width: var(--stroke-default); rx: var(--radius-sm); }
  .focal .bar { fill: var(--accent-tint); stroke: var(--accent); }
  .focal .value { fill: var(--accent); }
  .note { font-family: var(--font-node-name); font-size: 12px; fill: var(--muted); }
</style>
${panels.join('\n')}
<text class="note" x="0" y="${H - 12}">Bar: relative change in the share of workers doing the task. <tspan data-claim="${period.id}">PIAAC 2011–12 to 2022–23; EWCS 2015 to 2024.</tspan> Tiring positions has no stated value and is not drawn.</text>
</svg>`;
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Inside work · measured', 'Ten-year changes in four task kinds', svg));
  return slug;
}

for (const slug of frameDrawings()) console.log(`wrote diagrams/${slug}.html`);
for (const slug of [tasksHaveMoved(), fewInputsUnderEverything({ ledger, featureDir, standalone, escape })]) console.log(`wrote diagrams/${slug}.html`);
for (const slug of drawExposurePages(ledger, featureDir, standalone)) console.log(`wrote diagrams/${slug}.html`);
console.log(`wrote diagrams/${visibleIsAFifth({ ledger, featureDir, standalone, escape })}.html`);
for (const slug of drawMarkets(ledger, featureDir)) console.log(`wrote diagrams/${slug}.html`);

// Page 20, "The sustainable zone moves with the economy": drawn in its own module.
{
  const drawing = sustainableZone(ledger);
  writeFileSync(path.join(featureDir, 'diagrams', `${drawing.slug}.html`), standalone(drawing.eyebrow, drawing.heading, drawing.svg));
  console.log(`wrote diagrams/${drawing.slug}.html`);
}
// Page 19, "What keeps AI disruption in balance": the still of the balance drawing, drawn in its own module.
console.log(`wrote diagrams/${whatKeepsItInBalance({ ledger, featureDir, standalone, escape })}.html`);
for (const slug of drawPlanAct(ledger, JSON.parse(readFileSync(path.join(featureDir, 'page-plan.json'), 'utf8')), featureDir)) console.log(`wrote diagrams/${slug}.html`);

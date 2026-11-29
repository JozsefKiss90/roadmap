/**
 * Draws the standalone sources of the Plan act's central drawings (pages 20 to 25) into ../diagrams/, from the
 * claims ledger and the page plan. Called by draw.ts (npm run drawings).
 *
 * Each drawing is made with the diagram-design skill: a quadrant (type-quadrant.md), a kanban board
 * (type-kanban.md), a Gantt chart with dependencies (type-gantt.md), a risk grid (type-quadrant.md, likelihood
 * by effect), a fishbone (type-fishbone.md) and a gap matrix (type-heatmap.md, categorical cells). Like
 * page 12's drawing, each is a self-contained HTML file that links diagrams/tokens.css; the built set takes
 * its <svg>.
 *
 * Every planning item (an opportunity, a task, a milestone, a risk, a pitfall, a gap) is a group marked
 * data-plan-item. It carries:
 * - data-claim, for each ledger row on this page that it rests on;
 * - data-cites, for the rows on earlier pages that it rests on but does not draw;
 * - data-refs, the earlier pages that justify it, worked out from the ledger: the pages of the rows it rests
 *   on and of their related rows. Where the ledger links reach no earlier page, a page is given by hand with
 *   the reason, in `extra`. The refs are drawn as links to the pages' addresses in the page plan.
 * An item whose rows, and the related rows behind its refs, are all commentary is drawn dotted, as the commentary grade's mark is.
 *
 * Nothing here is copied from the AI 2027 roadmap: its claims come in through their ledger rows, and every
 * label is written for this set.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { claimIn } from '../src/ledger.ts';
import type { Claim, Ledger } from '../src/ledger.ts';
import { standalone } from './standalone.ts';

type PlannedPage = { number: number; id: string; act: string };
type Plan = { pages: PlannedPage[] };

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The styles every Plan drawing shares, scoped to its own <svg> so that nothing leaks into the panel. */
function sharedStyle(slug: string): string {
  const s = `svg[data-drawing="${slug}"]`;
  return `
  ${s} .name { font-family: var(--font-node-name); font-weight: 600; font-size: 16px; fill: var(--ink); }
  ${s} .detail { font-family: var(--font-node-name); font-size: 13px; fill: var(--muted); }
  ${s} .do { font-family: var(--font-node-name); font-size: 14px; fill: var(--ink); }
  ${s} .refs { font-family: var(--font-sublabel); font-size: 12px; fill: var(--muted); }
  ${s} .refs a { fill: var(--link); text-decoration: underline; }
  ${s} .eyebrow { font-family: var(--font-sublabel); font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; fill: var(--muted); }
  ${s} .legend { font-family: var(--font-node-name); font-size: 12px; fill: var(--muted); }
  ${s} .rule { stroke: var(--rule); stroke-width: var(--stroke-thin); fill: none; }
  ${s} .axis { stroke: var(--ink); stroke-width: var(--stroke-default); fill: none; }
  ${s} .link-line { stroke: var(--muted); stroke-width: var(--stroke-default); fill: none; }
  ${s} .mark { fill: none; stroke: var(--ink); stroke-width: var(--stroke-strong); }
  ${s} .commentary .mark, ${s} .mark.commentary { stroke-dasharray: var(--dash-commentary); stroke-linecap: round; }
  ${s} .focal .mark { fill: var(--accent-tint); stroke: var(--accent); }
  ${s} .focal .name { fill: var(--accent); }
  ${s} .letter { font-family: var(--font-node-name); font-weight: 600; font-size: 16px; fill: var(--ink); }
  ${s} .focal .letter { fill: var(--accent); }`;
}

/** The arrowhead marker every drawing with a connector uses. */
const arrowDefs = (slug: string): string =>
  `<defs><marker id="${slug}-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill: var(--muted)"/></marker></defs>`;

/** What a planning item rests on. */
type ItemSpec = {
  /** Rows on this page that the item draws. */
  claims: string[];
  /** Rows on earlier pages that the item rests on, cited but not drawn. */
  cites?: string[];
  /** Earlier pages given by hand where the ledger's links reach none, and why. */
  extra?: { pages: number[]; because: string };
  /** A sentence that leads the item's tooltip (the gap's full question). */
  about?: string;
};

type Item = {
  refs: number[];
  commentaryOnly: boolean;
  /** Opens the item's group and the groups of the rows it draws. */
  open: (className?: string) => string;
  close: string;
  /** The item's links to the pages behind it. */
  refsText: (x: number, y: number, anchor?: 'start' | 'middle' | 'end', sep?: string) => string;
};

/** Everything a drawing needs from the ledger and the page plan. */
function planContext(ledger: Ledger, plan: Plan, page: number) {
  const address = (number: number): string => {
    const planned = plan.pages.find((each) => each.number === number);
    if (!planned) throw new Error(`The page plan has no page ${number}.`);
    return planned.id;
  };
  const row = (id: string): Claim => claimIn(ledger, id);

  /** A run of text carried by a row on this page; with `value`, the shown number is checked against the ledger. */
  const claimed = (id: string, text: string, value?: number): string => {
    const claim = row(id);
    if (!claim.pages.includes(page)) throw new Error(`The row ${id} does not name page ${page}.`);
    if (value !== undefined && claim.value !== value) throw new Error(`The row ${id} holds ${claim.value}, not ${value}.`);
    return `<tspan data-claim="${id}"${value !== undefined ? ` data-value="${value}"` : ''}>${escape(text)}</tspan>`;
  };

  /** Links to pages, as the set's addresses. */
  const links = (pages: number[], x: number, y: number, anchor: 'start' | 'middle' | 'end' = 'start', sep = ' · '): string =>
    `<text class="refs" data-chrome="refs" x="${x}" y="${y}" text-anchor="${anchor}">→ ${pages.map((number) => `<a href="#${address(number)}">${number}</a>`).join(sep)}</text>`;

  const item = (spec: ItemSpec): Item => {
    const own = spec.claims.map(row);
    for (const claim of own) if (!claim.pages.includes(page)) throw new Error(`The row ${claim.id} does not name page ${page}.`);
    const cited = (spec.cites ?? []).map(row);
    for (const claim of cited) if (!claim.pages.some((number) => number < page)) throw new Error(`The cited row ${claim.id} is on no page before ${page}.`);
    const earlier = (claim: Claim) => claim.pages.filter((number) => number < page);
    // The rows behind the item: its own, the cited ones, and their related rows that sit on an earlier page.
    const related = [...own, ...cited].flatMap((claim) => claim.related.map(row)).filter((claim) => earlier(claim).length > 0);
    const behind = [...new Map([...own, ...cited, ...related].map((claim) => [claim.id, claim])).values()];
    const refs = [...new Set([...behind.flatMap(earlier), ...(spec.extra?.pages ?? [])])].sort((a, b) => a - b);
    for (const number of refs) address(number);
    if (refs.length === 0) throw new Error(`An item resting on ${[...spec.claims, ...(spec.cites ?? [])].join(', ')} points to no earlier page.`);
    const commentaryOnly = behind.every((claim) => claim.grade === 'commentary');
    const tip = [
      spec.about ?? '',
      own.length > 0 ? `Rows drawn here: ${own.map((claim) => claim.id).join(', ')}.` : '',
      cited.length > 0 ? `Rows behind it on earlier pages: ${cited.map((claim) => `${claim.id} (page ${earlier(claim).join(', ')})`).join(', ')}.` : '',
      `Pages behind it: ${refs.join(', ')}.`,
      spec.extra ? `Page ${spec.extra.pages.join(', ')} given by hand: ${spec.extra.because}` : '',
      commentaryOnly ? 'Rests on commentary only.' : `Grades behind it: ${[...new Set(behind.map((claim) => claim.grade))].join(', ')}.`,
    ]
      .filter(Boolean)
      .join(' ');
    return {
      refs,
      commentaryOnly,
      open: (className = '') =>
        `<g class="item${commentaryOnly ? ' commentary' : ''}${className ? ` ${className}` : ''}" data-plan-item="" data-refs="${refs.join(' ')}"${cited.length > 0 ? ` data-cites="${cited.map((claim) => claim.id).join(' ')}"` : ''}><title>${escape(tip)}</title>` +
        own.map((claim) => `<g data-claim="${claim.id}">`).join(''),
      close: `${own.map(() => '</g>').join('')}</g>`,
      refsText: (x, y, anchor = 'start', sep) => links(refs, x, y, anchor, sep),
    };
  };
  return { row, claimed, links, item, address };
}

/** The svg element of a Plan drawing. */
const svgOpen = (slug: string, W: number, H: number, title: string, desc: string, style: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">${escape(title)}</title>
<desc id="${slug}-desc">${escape(desc)}</desc>
${arrowDefs(slug)}
<style>${sharedStyle(slug)}${style}
</style>`;

/** The legend strip for the solid and dotted treatments, at the bottom of a drawing. */
function gradeLegend(x: number, y: number, shape: 'dot' | 'box', more = ''): string {
  const sample = (cx: number, dotted: boolean) =>
    shape === 'dot'
      ? `<circle class="mark${dotted ? ' commentary' : ''}" cx="${cx}" cy="${y - 4}" r="6"/>`
      : `<rect class="mark${dotted ? ' commentary' : ''}" x="${cx - 8}" y="${y - 11}" width="16" height="14" rx="2"/>`;
  return `<g class="legend-strip">
<line class="rule" x1="0" y1="${y - 24}" x2="1440" y2="${y - 24}"/>
${sample(x + 6, false)}<text class="legend" x="${x + 20}" y="${y}">Solid: also rests on measured, modelled or conceptual rows</text>
${sample(x + 446, true)}<text class="legend" x="${x + 460}" y="${y}">Dotted: rests on commentary only</text>
<text class="legend" x="${x + 720}" y="${y}">→ the earlier pages behind an item; hover an item for its ledger rows.${more ? ` ${escape(more)}` : ''}</text>
</g>`;
}

/** Page 20, "Where to build": candidate areas by durability against platform absorption and by how late AI reaches them. */
function whereToBuild(ctx: ReturnType<typeof planContext>): string {
  const slug = '20-where-to-build';
  const W = 1440;
  const H = 520;
  const [L, R, T, B] = [120, 1320, 24, 448];
  const CX = (L + R) / 2;
  const CY = (T + B) / 2;
  // u: durability against platform absorption (0 absorbed, 1 durable); v: how late AI reaches the work (0 soon, 1 later).
  // Positions are an ordinal reading of the rows, not a measure: the legend says so. The two most durable areas
  // sit far enough from the right edge for their names to stay inside the frame.
  const areas: { name: string; at: [number, number]; side?: 'end'; focal?: boolean; spec: ItemSpec }[] = [
    { name: 'Niches tied to one new feature', at: [0.07, 0.34], spec: { claims: ['s1-opportunity-window', 'r27-short-windows'] } },
    { name: 'Drag-and-drop automation builds', at: [0.27, 0.24], spec: { claims: ['r27-no-code-decline'] } },
    { name: 'Coding and customer service', at: [0.04, 0.17], spec: { claims: ['r27-tlc-score'] } },
    { name: 'Thin products over a model', at: [0.3, 0.1], spec: { claims: ['s1-no-wrapper'] } },
    { name: 'Deciding what to build, and what good is', at: [0.57, 0.34], spec: { claims: ['r27-durable-judgment'] } },
    { name: 'Narrow niches model providers skip', at: [0.56, 0.58], spec: { claims: ['s1-durable-niches'] } },
    { name: 'Vendor and supplier relationships', at: [0.56, 0.84], spec: { claims: ['s1-durable-niches'] } },
    { name: 'Accountable, regulated work', at: [0.74, 0.7], spec: { claims: ['s1-durable-niches', 'r27-tlc-score'] } },
    { name: 'Hands-on work in the physical world', at: [0.74, 0.96], focal: true, spec: { claims: ['s1-durable-niches', 'r27-hands-on-time', 'r27-tlc-score'] } },
  ];
  const drawn = areas
    .map(({ name, at: [u, v], focal, spec }) => {
      const x = Math.round(L + u * (R - L));
      const y = Math.round(B - v * (B - T));
      const it = ctx.item(spec);
      return `${it.open(focal ? 'focal' : '')}
  <circle class="mark" cx="${x}" cy="${y}" r="${focal ? 9 : 7}"/>
  <text class="name" x="${x + 16}" y="${y + 5}">${escape(name)}</text>
  ${it.refsText(x + 16, y + 24)}
${it.close}`;
    })
    .join('\n');
  const style = `
  svg[data-drawing="${slug}"] .corner { font-family: var(--font-sublabel); font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; fill: var(--soft); }`;
  const svg = `${svgOpen(slug, W, H, 'Where to build, by durability and reach', 'Nine candidate areas from the commentary rows placed by how durable they are against platform absorption and how late AI reaches them: hands-on, accountable, relationship and judgment work sit apart from thin products, feature niches and drag-and-drop automation.', style)}
<rect class="rule" x="${L}" y="${T}" width="${R - L}" height="${B - T}"/>
<line class="axis" x1="${L}" y1="${CY}" x2="${R + 24}" y2="${CY}" marker-end="url(#${slug}-arrow)"/>
<line class="axis" x1="${CX}" y1="${B}" x2="${CX}" y2="${T - 16}" marker-end="url(#${slug}-arrow)"/>
<text class="eyebrow" x="${L - 12}" y="${CY + 4}" text-anchor="end">Absorbed</text>
<text class="eyebrow" x="${R + 36}" y="${CY + 4}">Durable</text>
<text class="eyebrow" x="${CX + 12}" y="${T - 8}">Later</text>
<text class="eyebrow" x="${CX + 12}" y="${B + 20}">Sooner</text>
<text class="corner" x="${R - 12}" y="${CY - 12}" text-anchor="end">Build here</text>
<text class="corner" x="${L + 12}" y="${CY + 24}">Absorbed first</text>
${drawn}
${gradeLegend(0, H - 8, 'dot', 'Places are a reading of the rows, not a measure.')}
</svg>`;
  return write(slug, 'Plan · commentary', 'Where to build, by durability and reach', svg);
}

/** Page 21, "Start now": the immediate tasks as one board. */
function startNow(ctx: ReturnType<typeof planContext>): string {
  const slug = '21-start-now';
  const W = 1440;
  const H = 520;
  const COL_W = 448;
  const GUTTER = 48;
  const CARD_H = 112;
  type Card = { title: string; detail: string | string[]; spec: ItemSpec };
  const columns: { name: string; cards: Card[] }[] = [
    {
      name: 'Now · this quarter',
      cards: [
        {
          title: 'Set a baseline of your own work',
          detail: [`Re-run ${ctx.claimed('r27-personal-eval', 'ten to fifteen real tasks on each new model;')}`, `${ctx.claimed('r27-personal-eval', 'one speaker went from under 10% to over')} ${ctx.claimed('r27-personal-eval', '50%', 50)}`],
          spec: { claims: ['r27-phase0-baseline', 'r27-personal-eval'], extra: { pages: [8, 12], because: 'the exposure and task measures describe occupations and surveys, not the owner’s own tasks, so a baseline of one’s own work is the first step (pages 8 and 12).' } },
        },
        {
          title: 'Keep working knowledge out of hosted models',
          detail: 'Procedures fed in sit in a transcript the provider holds',
          spec: { claims: ['s1-protect-procedures'] },
        },
        {
          title: 'Give agents small, checkable tasks first',
          detail: ['Learn to stop an agent before it runs;', `run each skill about ${ctx.claimed('r27-eval-ten-runs', '10', 10)} times and score it`],
          spec: { claims: ['r27-trust-ladder', 'r27-eval-ten-runs'], extra: { pages: [2], because: 'agents carry out linked tasks with limited human oversight (page 2), so the first tasks given to them are ones whose result can be checked.' } },
        },
      ],
    },
    {
      name: 'Next',
      cards: [
        {
          title: 'Use a harness that can swap models',
          detail: ['Open-weights models for sensitive work,', 'a hosted one for the rest'],
          spec: { claims: ['s1-hot-swap'] },
        },
      ],
    },
    {
      name: 'Later',
      cards: [
        {
          title: 'Say what good work is',
          detail: 'Specs, rubrics and evals in one vocabulary',
          spec: { claims: ['r27-spec-eval-skill'], extra: { pages: [14], because: 'gains wait on workflow redesign (page 14), and saying what a good result is comes first in a redesign.' } },
        },
      ],
    },
  ];
  const drawn = columns
    .map(({ name, cards }, c) => {
      const x0 = c * (COL_W + GUTTER);
      const header = `<rect class="column" x="${x0}" y="0" width="${COL_W}" height="${3 * CARD_H + 2 * 16 + 88}"/>
<text class="name" x="${x0 + 16}" y="32">${c === 0 ? ctx.claimed('r27-phase0-baseline', name) : escape(name)}</text>
<line class="rule" x1="${x0}" y1="48" x2="${x0 + COL_W}" y2="48"/>`;
      const body = cards
        .map(({ title, detail, spec }, r) => {
          const y = 64 + r * (CARD_H + 16);
          const it = ctx.item(spec);
          return `${it.open()}
  <rect class="mark" x="${x0 + 16}" y="${y}" width="${COL_W - 32}" height="${CARD_H}" rx="6"/>
  <text class="name" x="${x0 + 32}" y="${y + 30}">${escape(title)}</text>
  ${(Array.isArray(detail) ? detail : [detail]).map((line, l) => `<text class="detail" x="${x0 + 32}" y="${y + 54 + l * 18}">${line.includes('<tspan') ? line : escape(line)}</text>`).join('')}
  ${it.refsText(x0 + 32, y + 96)}
${it.close}`;
        })
        .join('\n');
      return `${header}\n${body}`;
    })
    .join('\n');
  const style = `
  svg[data-drawing="${slug}"] .column { fill: color-mix(in srgb, var(--ink) 3%, transparent); }
  svg[data-drawing="${slug}"] .detail { font-size: 13px; }`;
  const svg = `${svgOpen(slug, W, H, 'The immediate tasks', 'Five tasks from the ledger on one board: this quarter, set a baseline of one’s own work, keep working knowledge out of hosted models and give agents small checkable tasks; next, a harness that can swap models; later, saying what good work is.', style)}
${drawn}
<text class="refs" data-chrome="next-page" x="${2 * (COL_W + GUTTER) + 16}" y="216">Milestones after these: <a href="#${ctx.address(22)}">the phases, page 22</a></text>
${gradeLegend(0, H - 8, 'box')}
</svg>`;
  return write(slug, 'Plan · commentary', 'The immediate tasks', svg);
}

/** Page 22, "Phases after": milestones in phases with their dependencies, the demand window marked. */
function phasesAfter(ctx: ReturnType<typeof planContext>): string {
  const slug = '22-phases-after';
  const W = 1440;
  const H = 540;
  const X0 = 320;
  const PITCH = 72; // one month; the axis runs from October 2026 to December 2027
  const x = (month: number) => X0 + month * PITCH;
  const ROW = 72;
  const TOP = 96;
  const BAR_H = 28;
  type Row = { name: string; detail: string; span: [number, number]; focal?: boolean; spec?: ItemSpec; claim?: string; under?: string };
  const rows: Row[] = [
    { name: 'Tasks started now', detail: 'the board on the page before', span: [0, 3] },
    { name: 'Tool base', detail: 'few tools; agents on low-stakes, checkable work', span: [3, 6], claim: 'r27-phase1-foundations', spec: { claims: ['r27-phase1-foundations', 'r27-bench-saturation'] } },
    { name: 'Judgment', detail: 'say what a good result is, and test for it', span: [5, 8], focal: true, claim: 'r27-phase2-judgment', spec: { claims: ['r27-phase2-judgment'] } },
    {
      name: 'Paying work',
      detail: 'while demand rises, measured against the baseline',
      span: [6, 11],
      claim: 'r27-phase3-market',
      spec: { claims: ['r27-phase3-market', 'r27-demand-window'], extra: { pages: [21], because: 'results are measured against the baseline set this quarter (page 21).' } },
    },
    {
      name: 'Advice and assets',
      detail: 'teach and advise; turn know-how into assets',
      span: [9, 15],
      claim: 'r27-phase4-shift',
      spec: { claims: ['r27-phase4-shift', 'r27-shift-to-advisory'] },
      under: ctx.claimed('r27-shift-to-advisory', 'implementation falls from about 70% to 40–50% of the work'),
    },
  ];
  const months = ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const axis = `<g data-claim="r27-phase-order">
${months.map((m, i) => `<line class="rule" x1="${x(i)}" y1="88" x2="${x(i)}" y2="${TOP + rows.length * ROW}"/><text class="month" x="${x(i) + 8}" y="80">${m}${i === 0 ? ' 2026' : i === 3 ? ' 2027' : ''}</text>`).join('\n')}
<line class="rule" x1="${x(15)}" y1="88" x2="${x(15)}" y2="${TOP + rows.length * ROW}"/>
</g>`;
  const bracket = (claim: string, from: number, to: number, y: number, label: string) =>
    `<g data-claim="${claim}"><path class="link-line" d="M${x(from)},${y + 6} V${y} H${x(to)} V${y + 6}"/><text class="detail" x="${x(to) + 8}" y="${y + 5}">${escape(label)}</text></g>`;
  const drawn = rows
    .map(({ name, detail, span: [a, b], focal, spec, under }, i) => {
      const top = TOP + i * ROW;
      const bar = `<rect class="mark bar${spec ? '' : ' commentary'}" data-grow data-zero="${x(a)}" x="${x(a)}" y="${top + 22}" width="${x(b) - x(a)}" height="${BAR_H}" rx="4"/>`;
      if (!spec) {
        return `<g class="before">
  ${bar}
  <text class="name" x="0" y="${top + 30}">${escape(name)}</text>
  <text class="detail" x="0" y="${top + 48}">${escape(detail)}</text>
  ${ctx.links([21], 0, top + 64)}
</g>`;
      }
      const it = ctx.item(spec);
      return `${it.open(focal ? 'focal' : '')}
  ${bar}
  <text class="name" x="0" y="${top + 30}">${escape(name)}</text>
  <text class="detail" x="0" y="${top + 48}">${escape(detail)}</text>
  ${it.refsText(0, top + 64)}
  ${under ? `<text class="detail" x="${x(a)}" y="${top + 68}">${under}</text>` : ''}
${it.close}`;
    })
    .join('\n');
  // Dependencies: each milestone waits on the one before (r27-phase-order; the roadmap's author's reading).
  const deps = rows
    .slice(1)
    .map(({ span: [a] }, i) => {
      const [pa, pb] = rows[i]?.span ?? [0, 0];
      const fromBottom = TOP + i * ROW + 22 + BAR_H;
      const toTop = TOP + (i + 1) * ROW + 22;
      const ax = x(a) + 12;
      if (ax > x(pa) && ax < x(pb)) return `<path class="link-line" d="M${ax},${fromBottom} V${toTop - 2}" marker-end="url(#${slug}-arrow)"/>`;
      // The milestone starts after the one before ends: leave its right edge, turn down at the start.
      const midY = TOP + i * ROW + 22 + BAR_H / 2;
      return `<path class="link-line" d="M${x(pb)},${midY} H${ax - 8} Q${ax},${midY} ${ax},${midY + 8} V${toTop - 2}" marker-end="url(#${slug}-arrow)"/>`;
    })
    .join('\n');
  const end = TOP + rows.length * ROW;
  const style = `
  svg[data-drawing="${slug}"] .month { font-family: var(--font-sublabel); font-size: 12px; fill: var(--muted); }
  svg[data-drawing="${slug}"] .bar { fill: color-mix(in srgb, var(--muted) 15%, transparent); stroke: var(--muted); }
  svg[data-drawing="${slug}"] .focal .bar { fill: var(--accent-tint); stroke: var(--accent); }`;
  const svg = `${svgOpen(slug, W, H, 'Milestones in phases, with their dependencies', 'Four milestones after this quarter’s tasks, from the AI 2027 roadmap’s rows: a tool base, then judgment, then paying work in the demand window, then advice and assets, each waiting on the one before; the dates are the roadmap author’s inference.', style)}
${axis}
${bracket('r27-demand-window', 3, 9, 20, 'Demand window: about 15–20% of US businesses use AI')}
${bracket('r27-bench-saturation', 2, 6, 48, 'Automation benchmarks may saturate')}
${deps}
${drawn}
<text class="detail" x="${x(15)}" y="${end + 28}" text-anchor="end">${ctx.claimed('r27-peak-then-decline', '2027 may be the most profitable year for automation work, and the start of its decline; what follows is unknown')}</text>
${gradeLegend(0, H - 8, 'box', 'Dates and dependencies are inferred, not stated.')}
</svg>`;
  return write(slug, 'Plan · commentary', 'Milestones in phases, with their dependencies', svg);
}

/** Page 23, "Risks": risks placed by likelihood and effect, each with its mitigation. */
function risks(ctx: ReturnType<typeof planContext>): string {
  const slug = '23-risks';
  const W = 1440;
  const H = 520;
  const [GX, GY, CW, CH] = [104, 24, 176, 136];
  const LIKELIHOOD = ['Unlikely', 'Possible', 'Likely'];
  const EFFECT = ['High', 'Medium', 'Low'];
  type Risk = { key: string; name: string; detail?: string; mitigation: string; at: [col: number, row: number, dx: number]; focal?: boolean; spec: ItemSpec };
  const list: Risk[] = [
    { key: 'A', name: 'A delayed response', detail: 'contraction compounds before recovery takes effect', mitigation: 'Adjust early: start from a baseline now, not after losses show', at: [2, 0, -36], focal: true, spec: { claims: ['bal-delay'] } },
    { key: 'B', name: 'Lock-in and steering', detail: 'agents may favour sellers or their own group’s products', mitigation: 'A harness that swaps models; working knowledge kept in house', at: [2, 0, 36], spec: { claims: ['comp-steering'], cites: ['s1-hot-swap', 's1-protect-procedures'] } },
    {
      key: 'C',
      name: 'A thinning entry route',
      detail: 'entry-level work shrinks first',
      mitigation: 'Give beginners review and evaluation work (no source tests a fix)',
      at: [1, 0, 0],
      spec: { cites: ['s2-young-developers', 's2-entry-level', 'ice-entry-level-cited', 'r27-spec-eval-skill'], claims: [] },
    },
    {
      key: 'D',
      name: 'Attacks on agents and packages',
      detail: `${ctx.claimed('s2-supply-chain', 'over')} ${ctx.claimed('s2-supply-chain', '170', 170)} ${ctx.claimed('s2-supply-chain', 'npm packages poisoned in 2026; models escape sandboxes in tests')}`,
      mitigation: 'Sandbox agents; pin and check packages before they install',
      at: [1, 1, 0],
      spec: { claims: ['comp-controls-limits', 's2-vulnerabilities', 's2-supply-chain'] },
    },
    {
      key: 'E',
      name: 'Agents ahead of governance and review',
      detail: `${ctx.claimed('comp-adoption-governance', 'only')} ${ctx.claimed('comp-adoption-governance', '21%', 21)} ${ctx.claimed('comp-adoption-governance', 'report mature governance;')} ${ctx.claimed('r27-review-limit', 'review fails past about')} ${ctx.claimed('r27-review-limit', '450', 450)} ${ctx.claimed('r27-review-limit', 'lines an hour')}`,
      mitigation: 'Decide who approves what; hand-review only high-impact code',
      at: [2, 1, 0],
      spec: { claims: ['comp-adoption-governance', 'r27-review-limit'], extra: { pages: [2], because: 'agents act over linked tasks with limited human oversight (page 2).' } },
    },
  ];
  const grid = [0, 1, 2, 3]
    .map((i) => `<line class="rule" x1="${GX + i * CW}" y1="${GY}" x2="${GX + i * CW}" y2="${GY + 3 * CH}"/><line class="rule" x1="${GX}" y1="${GY + i * CH}" x2="${GX + 3 * CW}" y2="${GY + i * CH}"/>`)
    .join('\n');
  const axes = [
    ...LIKELIHOOD.map((label, i) => `<text class="detail" x="${GX + i * CW + CW / 2}" y="${GY + 3 * CH + 24}" text-anchor="middle">${label}</text>`),
    ...EFFECT.map((label, i) => `<text class="detail" x="${GX - 12}" y="${GY + i * CH + CH / 2 + 4}" text-anchor="end">${label}</text>`),
    `<text class="eyebrow" x="${GX + 1.5 * CW}" y="${GY + 3 * CH + 52}" text-anchor="middle">Likelihood</text>`,
    `<text class="eyebrow" x="${GX - 12}" y="${GY + 12}" text-anchor="end">Effect</text>`,
  ].join('\n');
  const LX = 680;
  const ROW_H = 88;
  const drawn = list
    .map(({ key, name, detail, mitigation, at: [col, row, dx], focal, spec }, i) => {
      const it = ctx.item(spec);
      const cx = GX + col * CW + CW / 2 + dx;
      const cy = GY + row * CH + CH / 2;
      const y = GY + i * ROW_H;
      return `${it.open(focal ? 'focal' : '')}
  <circle class="mark" cx="${cx}" cy="${cy}" r="20"/><text class="letter" x="${cx}" y="${cy + 6}" text-anchor="middle">${key}</text>
  <circle class="mark" cx="${LX + 14}" cy="${y + 13}" r="14"/><text class="letter" x="${LX + 14}" y="${y + 19}" text-anchor="middle">${key}</text>
  <text class="name" x="${LX + 40}" y="${y + 18}">${escape(name)}</text>
  ${detail ? `<text class="detail" x="${LX + 40}" y="${y + 38}">${detail.includes('<tspan') ? detail : escape(detail)}</text>` : ''}
  <text class="do" x="${LX + 40}" y="${y + 58}">Mitigation: ${escape(mitigation)}</text>
  <text class="refs" x="${LX + 40}" y="${y + 76}">${(LIKELIHOOD[col] ?? '').toUpperCase()} · ${(EFFECT[row] ?? '').toUpperCase()} EFFECT</text>
  ${it.refsText(LX + 300, y + 76)}
${it.close}`;
    })
    .join('\n');
  const svg = `${svgOpen(slug, W, H, 'Risks by likelihood and effect', 'Five risks from the ledger placed on a three-by-three grid of likelihood and effect, each with a mitigation: a delayed response, lock-in and steering, and a thinning entry route have the largest effect.', '')}
${grid}
${axes}
${drawn}
${gradeLegend(0, H - 8, 'dot', 'Places are a reading of the rows, not a measure.')}
</svg>`;
  return write(slug, 'Plan · commentary', 'Risks by likelihood and effect', svg);
}

/** Page 24, "Pitfalls": the things to avoid, as a fishbone of causes of one effect. */
function pitfalls(ctx: ReturnType<typeof planContext>): string {
  const slug = '24-pitfalls';
  const W = 1440;
  const H = 520;
  const CY = 240;
  const HEAD = 1160;
  type Bone = { name: string; ticks: string[]; focal?: boolean; spec: ItemSpec };
  const bones: Bone[] = [
    {
      name: 'Shipping unreviewed output',
      focal: true,
      ticks: [
        `${ctx.claimed('s2-slopsquatting', 'Nearly')} ${ctx.claimed('s2-slopsquatting', '20%', 20)} ${ctx.claimed('s2-slopsquatting', 'of AI-suggested packages do not exist')}`,
        `${ctx.claimed('s2-linux-slop', 'Kernel maintainers: ')}${ctx.claimed('s2-linux-slop', '25%', 25)}${ctx.claimed('s2-linux-slop', ' of pull requests are AI slop')}`,
        ctx.claimed('r27-blast-radius', 'All code reviewed alike, not the high-blast-radius part'),
      ],
      spec: { claims: ['s2-slopsquatting', 's2-linux-slop', 'r27-blast-radius'] },
    },
    {
      name: 'Counting output, not shipped work',
      ticks: [
        `${ctx.claimed('r27-code-vs-ship', '+741%', 741)}${ctx.claimed('r27-code-vs-ship', ' code, only 30% faster shipping')}`,
        `${ctx.claimed('r27-merge-gap', 'Tests pass 87%; would merge ')}${ctx.claimed('r27-merge-gap', '54%', 54)}`,
      ],
      spec: { claims: ['r27-code-vs-ship', 'r27-merge-gap'] },
    },
    {
      name: 'Building what a provider will absorb',
      ticks: ['A thin product over a model', 'A niche tied to one feature'],
      spec: { claims: [], cites: ['s1-no-wrapper', 's1-opportunity-window'] },
    },
    {
      name: 'Automating broken work',
      ticks: [ctx.claimed('r27-dont-automate-broken', 'A process broken or unmeasured'), ctx.claimed('r27-dont-automate-broken', 'No baseline set at the start')],
      spec: { claims: ['r27-dont-automate-broken'] },
    },
    {
      name: 'Trusting a thick residual',
      ticks: [ctx.claimed('bal-thick-not-enough', 'Tasks kept'), ctx.claimed('bal-thick-not-enough', 'Jobs not promised')],
      spec: { claims: ['bal-thick-not-enough'] },
    },
  ];
  const drawn = bones
    .map(({ name, ticks, focal, spec }, i) => {
      const k = i + 1;
      const above = k % 2 === 1;
      const sign = above ? -1 : 1;
      const ax = 1100 - i * 210;
      const fx = ax - 96;
      const fy = CY + sign * 168;
      const it = ctx.item(spec);
      const ms = ticks.length === 3 ? [2, 4, 5] : [2, 4];
      const tickMarks = ticks
        .map((label, j) => {
          const m = ms[j] ?? 2;
          const tx = ax - 16 * m;
          const ty = CY + sign * 28 * m;
          return `<line class="tick" x1="${tx}" y1="${ty}" x2="${tx - 32}" y2="${ty}"/><text class="detail" x="${tx - 36}" y="${ty + 4}" text-anchor="end">${label.includes('<tspan') ? label : escape(label)}</text>`;
        })
        .join('\n  ');
      const TAG_W = 300;
      const tagY = above ? fy - 52 : fy;
      return `${it.open(focal ? 'focal' : '')}
  <line class="bone" x1="${ax}" y1="${CY}" x2="${fx}" y2="${fy}"/>
  ${tickMarks}
  <rect class="mark" x="${fx - TAG_W / 2}" y="${tagY}" width="${TAG_W}" height="52" rx="4"/>
  <text class="name" x="${fx}" y="${tagY + 22}" text-anchor="middle">${escape(name)}</text>
  ${it.refsText(fx, tagY + 42, 'middle')}
${it.close}`;
    })
    .join('\n');
  const style = `
  svg[data-drawing="${slug}"] .spine { stroke: var(--ink); stroke-width: var(--stroke-strong); fill: none; }
  svg[data-drawing="${slug}"] .bone { stroke: var(--muted); stroke-width: var(--stroke-default); }
  svg[data-drawing="${slug}"] .focal .bone { stroke: var(--accent); stroke-width: var(--stroke-strong); }
  svg[data-drawing="${slug}"] .tick { stroke: var(--soft); stroke-width: var(--stroke-default); }
  svg[data-drawing="${slug}"] .effect { fill: var(--accent-tint); stroke: var(--accent); stroke-width: var(--stroke-strong); }
  svg[data-drawing="${slug}"] .effect-text { font-family: var(--font-node-name); font-weight: 600; font-size: 18px; fill: var(--accent); }`;
  const svg = `${svgOpen(slug, W, H, 'Pitfalls, by cause', 'Five pitfalls from the ledger as causes of one effect, effort that looks like progress and does not pay: shipping unreviewed output, counting output instead of shipped work, building what a provider will absorb, automating broken work and trusting a thick human residual to keep jobs.', style)}
<line class="spine" x1="200" y1="${CY}" x2="${HEAD - 4}" y2="${CY}" marker-end="url(#${slug}-arrow)"/>
${drawn}
<rect class="effect" x="${HEAD + 16}" y="${CY - 52}" width="248" height="104" rx="6"/>
<text class="effect-text" x="${HEAD + 140}" y="${CY - 8}" text-anchor="middle">Effort that looks</text>
<text class="effect-text" x="${HEAD + 140}" y="${CY + 16}" text-anchor="middle">like progress, and</text>
<text class="effect-text" x="${HEAD + 140}" y="${CY + 40}" text-anchor="middle">does not pay</text>
${gradeLegend(0, H - 8, 'box')}
</svg>`;
  return write(slug, 'Plan · commentary', 'Pitfalls, by cause', svg);
}

/** Page 25, "Gaps": the questions no source answers and the points where sources disagree, by source. */
function gaps(ctx: ReturnType<typeof planContext>, ledger: Ledger): string {
  const slug = '25-gaps';
  const W = 1440;
  const H = 580;
  const columns: { label: [string, string]; sources: string[] }[] = [
    { label: ['Iceberg', ''], sources: ['iceberg'] },
    { label: ['Digital', 'Planet'], sources: ['digital-planet'] },
    { label: ['OECD', 'work'], sources: ['oecd-work-organisation'] },
    { label: ['OECD', 'competition'], sources: ['oecd-competition'] },
    { label: ['Balance', 'image'], sources: ['balance-image'] },
    { label: ['Zone', 'fragment'], sources: ['sustainable-zone'] },
    { label: ['Owner’s', 'brief'], sources: ['owner-brief'] },
    { label: ['Niches', 'video'], sources: ['source-1'] },
    { label: ['Trends', 'video'], sources: ['source-2'] },
    { label: ['Roadmap', 'sources'], sources: ['ai2027-roadmap', 'ai2027-transcripts'] },
  ];
  /** Short names for the ledger's gaps, written for this page; the full question is the item's tooltip. */
  const names: Record<string, string> = {
    'gap-own-setting': 'The owner’s own setting',
    'gap-job-creation': 'Job creation and re-employment',
    'gap-timing': 'When exposure turns into loss',
    'gap-zone-thresholds': 'How fast adjustment must move',
    'gap-tipping-list': 'Which occupations tip',
    'gap-pay': 'Pay, occupation by occupation',
    'gap-junior-pipeline': 'How beginners enter a field',
    'gap-competition-unmeasured': 'How large the competition harms are',
    'gap-robotics': 'Physical work once robots mature',
    'gap-workflow-untested': 'Whether gains wait on redesign',
    'gap-after-2027': 'What follows the planning horizon',
    'dis-entry-level': 'How far entry-level work fell',
    'dis-geography': 'Where the risk sits',
    'dis-augmentation': 'Whether augmentation protects a job',
    'dis-absorption': 'Whether platforms absorb the market',
    'dis-interchangeable': 'Whether models are interchangeable',
    'dis-taylorism': 'Whether work shrinks to approving AI',
    'dis-fear': 'Fear of job loss against projections',
    'lim-iceberg-bounds': 'Iceberg: upper bound or conservative',
    'lim-commentary-figures': 'Commentary figures with no named study',
  };
  const KINDS = [
    { kind: 'unanswered', label: 'Unanswered' },
    { kind: 'disagreement', label: 'Disagree' },
    { kind: 'limit', label: 'Limits' },
  ] as const;
  const CELL_X = 448;
  const COL = 72;
  const REFS_X = CELL_X + columns.length * COL + 16;
  const PITCH = 21;
  const header = columns
    .map(({ label: [a, b] }, i) => {
      const cx = CELL_X + i * COL + COL / 2;
      return `<text class="col" x="${cx}" y="20" text-anchor="middle">${escape(a)}</text>${b ? `<text class="col" x="${cx}" y="36" text-anchor="middle">${escape(b)}</text>` : ''}`;
    })
    .join('\n');
  let y = 52;
  const body: string[] = [];
  for (const { kind, label } of KINDS) {
    const group = ledger.gaps.filter((gap) => gap.kind === kind);
    body.push(`<text class="eyebrow" x="0" y="${y + 15}">${label}</text>`);
    for (const gap of group) {
      const name = names[gap.id];
      if (!name) throw new Error(`The gap ${gap.id} has no short name on page 25.`);
      // The rows on this page that the gap rests on are drawn; the rest are cited.
      const here = gap.claims.filter((id) => ctx.row(id).pages.includes(25));
      const cites = gap.claims.filter((id) => !here.includes(id) && ctx.row(id).pages.some((number) => number < 25));
      const it = ctx.item({ claims: here, cites, about: gap.question });
      const focal = gap.id === 'gap-own-setting';
      const cells = columns
        .map(({ sources }, i) => {
          if (!gap.sources.some((source) => sources.includes(source))) return '';
          const cx = CELL_X + i * COL + COL / 2;
          return `<rect class="cell ${kind === 'disagreement' ? 'disagrees' : 'silent'}" x="${cx - 24}" y="${y + 4}" width="48" height="14" rx="2"/>`;
        })
        .join('');
      body.push(`${it.open(focal ? 'focal' : '')}
  <line class="rule" x1="128" y1="${y + PITCH}" x2="${W}" y2="${y + PITCH}"/>
  <text class="row-name" x="128" y="${y + 15}">${escape(name)}</text>
  ${cells}
  ${it.refsText(REFS_X, y + 15, 'start', ' ')}
${it.close}`);
      y += PITCH;
    }
    y += 14;
  }
  const style = `
  svg[data-drawing="${slug}"] .col { font-family: var(--font-sublabel); font-size: 12px; fill: var(--muted); }
  svg[data-drawing="${slug}"] .row-name { font-family: var(--font-node-name); font-weight: 600; font-size: 14px; fill: var(--ink); }
  svg[data-drawing="${slug}"] .focal .row-name { fill: var(--accent); }
  svg[data-drawing="${slug}"] .cell.silent { fill: none; stroke: var(--muted); stroke-width: var(--stroke-strong); }
  svg[data-drawing="${slug}"] .cell.disagrees { fill: var(--ink); }
  svg[data-drawing="${slug}"] .focal .cell.silent { fill: var(--accent-tint); stroke: var(--accent); }`;
  const svg = `${svgOpen(slug, W, H, 'Gaps in the evidence, by source', 'The ledger’s twenty gaps by source: eleven questions no source answers, seven points where sources disagree and two limits; first among them, no source measures the owner’s own setting, since the reports describe the United States and OECD and EU countries.', style)}
${header}
${body.join('\n')}
<line class="rule" x1="0" y1="${y + 2}" x2="${W}" y2="${y + 2}"/>
<text class="detail" x="0" y="${y + 24}">${ctx.claimed('ice-measurement-gap', 'Workforce statistics count people and places after disruption, not where AI meets skills before adoption.')}</text>
<g class="legend-strip">
<rect class="cell silent" x="0" y="${H - 19}" width="32" height="14" rx="2"/><text class="legend" x="40" y="${H - 8}">The source leaves the question open or names the limit</text>
<rect class="cell disagrees" x="420" y="${H - 19}" width="32" height="14" rx="2"/><text class="legend" x="460" y="${H - 8}">The source takes one side of a disagreement</text>
<text class="legend" x="800" y="${H - 8}">→ the earlier pages behind a row; hover a row for its question and ledger rows.</text>
</g>
</svg>`;
  return write(slug, 'Plan · conceptual', 'Gaps in the evidence, by source', svg);
}

let featureDir = '';
function write(slug: string, eyebrow: string, heading: string, svg: string): string {
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone(eyebrow, heading, svg));
  return slug;
}

/** Draws pages 20 to 25 and returns their slugs. */
export function drawPlanAct(ledger: Ledger, plan: Plan, dir: string): string[] {
  featureDir = dir;
  const at = (page: number) => planContext(ledger, plan, page);
  return [whereToBuild(at(20)), startNow(at(21)), phasesAfter(at(22)), risks(at(23)), pitfalls(at(24)), gaps(at(25), ledger)];
}

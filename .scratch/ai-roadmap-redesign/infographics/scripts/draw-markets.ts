/**
 * The central drawings of the Markets act (pages 15 to 17, ticket 09), written as standalone sources into
 * ../diagrams/ from the claims ledger. Called by draw.ts.
 *
 * Each is made with the diagram-design skill: page 15 a quadrant (four named cells around a hub,
 * references/type-quadrant.md, consultant variant), page 16 a data flow across the line between a company and
 * its model provider (type-data-flow.md), page 17 a bar and dumbbell chart (type-bar.md) with a flowchart inset
 * (type-flowchart.md). One focal element each. Every number and finding is carried by the id of its ledger row.
 *
 * The grades are drawn as lines: a conceptual claim (the OECD paper) has a dashed outline, a commentary claim
 * (the transcript) a dotted one. The classes are prefixed mk- because an inline <svg>'s styles reach the
 * whole document.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { claimIn } from '../src/ledger.ts';
import type { Ledger } from '../src/ledger.ts';
import { standalone } from './standalone.ts';

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Words broken into lines of at most `most` characters. */
function wrap(text: string, most: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && (last + ' ' + word).length <= most) lines[lines.length - 1] = last + ' ' + word;
    else lines.push(word);
  }
  return lines;
}

/** A <text> of wrapped lines, the first baseline at y. */
function lines(x: number, y: number, step: number, rows: string[], cls: string, anchor = 'start'): string {
  const spans = rows.map((row, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : step}">${escape(row)}</tspan>`).join('');
  return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${spans}</text>`;
}

/** Throws unless every claim a page names is drawn on it, and every drawn claim names the page. */
function sameClaims(ledger: Ledger, page: number, svg: string): void {
  const drawn = new Set([...svg.matchAll(/data-claim="([^"]+)"/g)].map((match) => match[1] ?? ''));
  for (const id of drawn) if (!claimIn(ledger, id).pages.includes(page)) throw new Error(`The claim ${id} is drawn on page ${page} but does not name it.`);
  for (const claim of ledger.claims.filter((each) => each.pages.includes(page))) if (!drawn.has(claim.id)) throw new Error(`The claim ${claim.id} names page ${page} but is not drawn.`);
}

/** The shared look of the three drawings: tokens only. */
const STYLE = `
  .mk-eyebrow { font-family: var(--font-sublabel); font-size: 13px; letter-spacing: 0.14em; text-transform: uppercase; fill: var(--muted); }
  .mk-place { font-family: var(--font-sublabel); font-size: 13px; fill: var(--link); }
  .mk-cell-name { font-family: var(--font-title); font-size: calc(30px * var(--title-scale)); fill: var(--ink); }
  .mk-name { font-family: var(--font-node-name); font-weight: 600; font-size: 19px; fill: var(--ink); }
  .mk-body { font-family: var(--font-node-name); font-size: 16px; fill: var(--ink); }
  .mk-sub { font-family: var(--font-node-name); font-size: 15px; fill: var(--muted); }
  .mk-small { font-family: var(--font-sublabel); font-size: 12px; fill: var(--muted); }
  .mk-box { fill: color-mix(in srgb, var(--ink) 3%, transparent); stroke: var(--muted); stroke-width: var(--stroke-default); rx: var(--radius-md); }
  .mk-conceptual .mk-box, .mk-box.mk-conceptual { stroke-dasharray: var(--dash-conceptual); }
  .mk-commentary .mk-box, .mk-box.mk-commentary { stroke-dasharray: var(--dash-commentary); stroke-linecap: round; stroke-width: var(--stroke-strong); }
  .mk-focal .mk-box { fill: var(--accent-tint); stroke: var(--accent); stroke-width: var(--stroke-strong); }
  .mk-wire { fill: none; stroke: var(--muted); stroke-width: var(--stroke-default); }
  .mk-pill { fill: none; stroke: var(--ink); stroke-width: var(--stroke-default); rx: 2px; }
  .mk-pill-text { font-family: var(--font-sublabel); font-size: 12px; letter-spacing: 0.1em; fill: var(--ink); }
  .mk-dot { fill: var(--muted); }
  .mk-xref { font-family: var(--font-sublabel); font-size: 13px; fill: var(--link); text-decoration: underline; }
`;

/** Page 15, "four ways competition can weaken": the four mechanisms around the agent market. */
function fourWays(ledger: Ledger, featureDir: string): string {
  const slug = '15-four-ways-competition-weakens';
  const page = 15;
  const W = 1440;
  const H = 560;
  const CELL_W = 480;
  const CELL_H = 248;
  type Cell = { claim: string; tag: string; place: string; name: string; harms: string[]; x: number; y: number; points: { claim?: string; xref?: { href: string; text: string }; text: string }[] };
  const cells: Cell[] = [
    {
      claim: 'comp-input-foreclosure', tag: '1 · Inputs', place: 'pp. 23–25 · §3.2.1', name: 'Access to inputs', harms: ['rivals'], x: 0, y: 0,
      points: [
        { claim: 'comp-input-foreclosure', text: 'Integrated firms can shut rivals out of key inputs, or let them in on terms that do not work' },
        { claim: 'comp-interoperability', text: 'Shut out of one layer, such as live price data, an agent can lose the whole task' },
        { claim: 'comp-distribution', text: 'Browsers, messaging apps and operating systems decide who reaches users' },
      ],
    },
    {
      claim: 'comp-lockin-data', tag: '2 · Lock-in', place: 'p. 26 · §3.2.2', name: 'Lock-in', harms: ['users', 'rivals'], x: W - CELL_W, y: 0,
      points: [
        { claim: 'comp-lockin-data', text: 'Histories, workflows and approvals that cannot be exported raise the cost of switching' },
        { claim: 'comp-lockin-data', text: 'Portable memories and settings would lower it' },
        { xref: { href: '#working-knowledge-flows', text: 'How a company’s working knowledge feeds it: page 16' }, text: '' },
      ],
    },
    {
      claim: 'comp-steering', tag: '3 · Steering', place: 'pp. 29–31 · §4.1.2', name: 'Steering', harms: ['users', 'rivals'], x: 0, y: H - CELL_H,
      points: [
        { claim: 'comp-steering', text: 'Sellers, platforms or the agent’s own group can bend its choices, out of sight' },
        { claim: 'comp-own-biases', text: 'In tests, agents favoured the first offer and steered to pricier products' },
        { claim: 'comp-gatekeepers', text: 'If a few agents carry most purchases, firms compete for the agent, and it sets the terms' },
      ],
    },
    {
      claim: 'comp-collusion-mechanisms', tag: '4 · Co-ordination', place: 'pp. 31–34 · §4.3', name: 'Co-ordination', harms: ['users'], x: W - CELL_W, y: H - CELL_H,
      points: [
        { claim: 'comp-collusion-mechanisms', text: 'Agents can carry out a human deal, align rivals through a common provider, or co-ordinate alone' },
        { claim: 'comp-collusion-mechanisms', text: 'No enforcement case involving agents yet' },
        { claim: 'comp-llm-pricing', text: 'In experiments, pricing agents kept prices high without being told to collude' },
      ],
    },
  ];

  const drawCell = (cell: Cell): string => {
    const { x, y } = cell;
    const pills = cell.harms
      .map((who, i) => {
        const w = who.length * 9 + 20;
        const right = x + CELL_W - 24 - i * 92;
        return `<rect class="mk-pill" x="${right - w}" y="${y + 48}" width="${w}" height="24"/><text class="mk-pill-text" x="${right - w / 2}" y="${y + 64}" text-anchor="middle">${who.toUpperCase()}</text>`;
      })
      .join('');
    const pillsLeft = x + CELL_W - 24 - (cell.harms.length - 1) * 92 - (cell.harms.at(-1)!.length * 9 + 20);
    let py = y + 112;
    const points = cell.points
      .map((point) => {
        if (point.xref) {
          const out = `<a href="${point.xref.href}" data-chrome="xref"><text class="mk-xref" x="${x + 24}" y="${py}">${escape(point.xref.text)} →</text></a>`;
          py += 30;
          return out;
        }
        const rows = wrap(point.text, 48);
        const out = `<g data-claim="${point.claim}"><rect class="mk-dot" x="${x + 24}" y="${py - 9}" width="6" height="6"/>${lines(x + 40, py, 21, rows, 'mk-body')}</g>`;
        py += rows.length * 21 + 9;
        return out;
      })
      .join('\n');
    if (py - 21 > y + CELL_H) throw new Error(`The cell ${cell.name} overflows its box.`);
    return `<g class="mk-cell mk-conceptual">
<rect class="mk-box" x="${x}" y="${y}" width="${CELL_W}" height="${CELL_H}"/>
<g data-claim="${cell.claim}"><text class="mk-eyebrow" x="${x + 24}" y="${y + 32}">${escape(cell.tag)}</text><text class="mk-place" x="${x + CELL_W - 24}" y="${y + 32}" text-anchor="end">${escape(cell.place)}</text></g>
<text class="mk-cell-name" x="${x + 24}" y="${y + 74}">${escape(cell.name)}</text>
<text class="mk-small" x="${pillsLeft - 12}" y="${y + 64}" text-anchor="end">harms</text>${pills}
${points}
</g>`;
  };

  // The hub: the agent market and its concentration figure, the one focal element.
  const HUB = { x: 560, y: 156, w: 320, h: 248 };
  const cx = HUB.x + HUB.w / 2;
  const concentration = claimIn(ledger, 'comp-concentration-84');
  const wires = [
    `M600 ${HUB.y} V132 Q600 124 592 124 H${CELL_W}`,
    `M840 ${HUB.y} V132 Q840 124 848 124 H${W - CELL_W}`,
    `M600 ${HUB.y + HUB.h} V428 Q600 436 592 436 H${CELL_W}`,
    `M840 ${HUB.y + HUB.h} V428 Q840 436 848 436 H${W - CELL_W}`,
  ].map((d) => `<path class="mk-wire" d="${d}"/>`).join('');
  const hub = `<g class="mk-focal mk-conceptual">
<rect class="mk-box" x="${HUB.x}" y="${HUB.y}" width="${HUB.w}" height="${HUB.h}"/>
<text class="mk-eyebrow" x="${cx}" y="${HUB.y + 36}" text-anchor="middle">The agent market</text>
<g data-claim="${concentration.id}">
<text class="mk-sub" x="${cx}" y="${HUB.y + 70}" text-anchor="middle">more than</text>
<text class="mk-hub-value" data-value="${concentration.value}" x="${cx}" y="${HUB.y + 132}" text-anchor="middle">${concentration.value}%</text>
<text class="mk-sub" x="${cx}" y="${HUB.y + 160}" text-anchor="middle">of measured use of AI agents went to</text>
<text class="mk-sub" x="${cx}" y="${HUB.y + 180}" text-anchor="middle">OpenAI, Google and Anthropic, May 2026</text>
</g>
<g data-claim="comp-entry-vs-expansion"><text class="mk-name mk-hub-note" x="${cx}" y="${HUB.y + 220}" text-anchor="middle">Easy to enter, hard to expand</text></g>
</g>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">Four ways competition in agentic AI can weaken</title>
<desc id="${slug}-desc">The OECD paper's four mechanisms around a concentrated agent market: access to inputs, lock-in, steering and co-ordination, each with whom it can harm and where the paper treats it.</desc>
<style>${STYLE}
  .mk-hub-value { font-family: var(--font-title); font-size: calc(72px * var(--title-scale)); fill: var(--accent); }
  .mk-hub-note { font-size: 17px; }
</style>
${wires}
${cells.map(drawCell).join('\n')}
${hub}
</svg>`;
  sameClaims(ledger, page, svg);
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Markets · conceptual', 'Four ways competition in agentic AI can weaken', svg));
  return slug;
}

/** Page 16, "working knowledge flows to the provider": what leaves a company, and where it can be stopped. */
function knowledgeFlows(ledger: Ledger, featureDir: string): string {
  const slug = '16-working-knowledge-flows';
  const page = 16;
  const W = 1440;
  const H = 600;
  const LINE = 672; // the line between the company and the provider
  type Node = { claim: string; grade: 'commentary' | 'conceptual'; x: number; y: number; w: number; h: number; name: string; sub: string; extra?: { claim: string; text: string }; focal?: boolean };
  const nodes: Node[] = [
    { claim: 's1-working-knowledge', grade: 'commentary', x: 0, y: 188, w: 232, h: 144, name: 'Working knowledge', sub: 'procedures, prompts, customer data, edge cases', focal: true },
    { claim: 's1-working-knowledge', grade: 'commentary', x: 400, y: 204, w: 216, h: 112, name: 'A hosted model', sub: 'fed it in chats, API calls and agents' },
    { claim: 's1-training-opt-out', grade: 'commentary', x: 760, y: 40, w: 288, h: 104, name: 'Chats train models', sub: 'on most consumer plans, unless you opt out' },
    { claim: 's1-economic-index', grade: 'commentary', x: 760, y: 204, w: 288, h: 112, name: 'Use is read by task', sub: 'over 1 million business API transcripts', extra: { claim: 's1-training-opt-out', text: 'opting out does not stop it' } },
    { claim: 'comp-lockin-data', grade: 'conceptual', x: 760, y: 376, w: 288, h: 104, name: 'Memory piles up', sub: 'histories and workflows that cannot be exported' },
    { claim: 'comp-feedback-loops', grade: 'conceptual', x: 1136, y: 196, w: 304, h: 128, name: 'The provider learns', sub: 'unique usage data improves its service, so incumbents keep growing' },
    { claim: 's1-distribution', grade: 'commentary', x: 1136, y: 396, w: 304, h: 104, name: 'Its own products', sub: 'one-click plug-ins for hundreds of millions of users' },
  ];
  const drawNode = (node: Node): string => {
    const subRows = wrap(node.sub, Math.floor((node.w - 32) / 8.2));
    const extra = node.extra ? `<g data-claim="${node.extra.claim}">${lines(node.x + 16, node.y + 56 + subRows.length * 19 + 2, 19, [node.extra.text], 'mk-small')}</g>` : '';
    return `<g class="mk-${node.grade}${node.focal ? ' mk-focal' : ''}" data-claim="${node.claim}">
<rect class="mk-box" x="${node.x}" y="${node.y}" width="${node.w}" height="${node.h}"/>
<text class="mk-name" x="${node.x + 16}" y="${node.y + 32}">${escape(node.name)}</text>
${lines(node.x + 16, node.y + 56, 19, subRows, 'mk-sub')}
</g>${extra}`;
  };

  // The routes, drawn before the nodes: orthogonal, r=8 elbows, a separate attach point for each.
  const routes = [
    'M232 260 H392',
    'M616 232 H680 Q688 232 688 224 V100 Q688 92 696 92 H752',
    'M616 260 H752',
    'M616 288 H696 Q704 288 704 296 V420 Q704 428 712 428 H752',
    'M1048 92 H1080 Q1088 92 1088 100 V220 Q1088 228 1096 228 H1128',
    'M1048 260 H1128',
    'M1048 428 H1096 Q1104 428 1104 420 V300 Q1104 292 1112 292 H1128',
    'M1288 324 V388',
  ];
  const wires = routes.map((d, i) => `<path class="mk-wire${i === 0 ? ' mk-main' : ''}" d="${d}" marker-end="url(#${slug}-arrow${i === 0 ? '-accent' : ''})"/>`).join('\n');
  const pulses = routes.map((d) => `<path class="mk-pulse" d="${d}"/>`).join('\n');

  // The stop points: where each route can be cut, and how.
  const stops = [
    { letter: 'A', x: 312, y: 260, claim: 's1-protect-procedures', text: 'Keep your best procedures out of hosted models: once fed in, the provider could rebuild them' },
    { letter: 'B', x: 688, y: 160, claim: 's1-training-opt-out', text: 'Opt out of training: the chats stop training models, the reading of use goes on' },
    { letter: 'C', x: 704, y: 360, claim: 'comp-lockin-data', text: 'Portable memories, settings and histories would lower the cost of leaving' },
  ];
  const octagon = (x: number, y: number, r: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
  const stopMark = (stop: (typeof stops)[number], x: number, y: number) =>
    `<polygon class="mk-stop" points="${octagon(x, y, 14)}"/><text class="mk-stop-letter" x="${x}" y="${y + 5}" text-anchor="middle">${stop.letter}</text>`;
  const stopMarks = stops.map((stop) => `<g data-claim="${stop.claim}">${stopMark(stop, stop.x, stop.y)}</g>`).join('\n');
  const STRIP = 532;
  const stopKey = stops
    .map((stop, i) => {
      const x = i * 400;
      return `<g data-claim="${stop.claim}">${stopMark(stop, x + 14, STRIP + 18)}${lines(x + 40, STRIP + 16, 20, wrap(stop.text, 40), 'mk-sub mk-key')}</g>`;
    })
    .join('\n');
  const gradeKey = `<g class="mk-grade-key">
<line class="mk-key-line mk-dotted" x1="1220" y1="${STRIP + 12}" x2="1260" y2="${STRIP + 12}"/><text class="mk-small" x="1268" y="${STRIP + 16}">commentary</text>
<line class="mk-key-line mk-dashed" x1="1220" y1="${STRIP + 40}" x2="1260" y2="${STRIP + 40}"/><text class="mk-small" x="1268" y="${STRIP + 44}">conceptual</text>
</g>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">Working knowledge flows to the model provider</title>
<desc id="${slug}-desc">A company's working knowledge goes into a hosted model and reaches the provider as training data, usage read by task and stored memory; the provider learns and sells its own products. Three stop points: keep procedures out, opt out of training, and portable memory.</desc>
<defs>
<marker id="${slug}-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,1 L9,5 L0,9 z" class="mk-head"/></marker>
<mask id="${slug}-gaps" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect class="mk-mask-keep" width="${W}" height="${H}"/>${stops.map((stop) => `<circle class="mk-mask-cut" cx="${stop.x}" cy="${stop.y}" r="19"/>`).join('')}</mask>
<marker id="${slug}-arrow-accent" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,1 L9,5 L0,9 z" class="mk-head-accent"/></marker>
</defs>
<style>${STYLE}
  .mk-line { stroke: var(--muted); stroke-width: var(--stroke-default); stroke-dasharray: 2 6; }
  .mk-side { font-family: var(--font-sublabel); font-size: 13px; letter-spacing: 0.14em; text-transform: uppercase; fill: var(--ink); }
  .mk-main { stroke: var(--accent); stroke-width: 2; }
  .mk-head { fill: var(--muted); }
  .mk-head-accent { fill: var(--accent); }
  /* The routes break around a stop point: the mask keeps what is under its keep value and cuts what is under its cut value. */
  .mk-mask-keep { fill: var(--mask-keep); }
  .mk-mask-cut { fill: var(--mask-cut); }
  .mk-stop { fill: none; stroke: var(--ink); stroke-width: 1.6; }
  .mk-stop-letter { font-family: var(--font-sublabel); font-weight: 600; font-size: 14px; fill: var(--ink); }
  .mk-key { font-size: 14px; }
  .mk-strip { stroke: var(--rule); stroke-width: var(--stroke-thin); }
  .mk-key-line { stroke: var(--muted); stroke-width: var(--stroke-strong); }
  .mk-dotted { stroke-dasharray: var(--dash-commentary); stroke-linecap: round; }
  .mk-dashed { stroke-dasharray: var(--dash-conceptual); }
  /* The flow: pulses run along every route. Under reduced motion they are not drawn, and the still is the routes alone. */
  .mk-pulse { fill: none; stroke: var(--accent); stroke-width: 3; stroke-linecap: round; stroke-dasharray: 2 22; opacity: 0; }
  @media (prefers-reduced-motion: no-preference) {
    .mk-pulse { opacity: 1; animation: mk-flow 1.4s linear infinite; }
  }
  @keyframes mk-flow { to { stroke-dashoffset: -24; } }
</style>
<line class="mk-line" x1="${LINE}" y1="28" x2="${LINE}" y2="500"/>
<text class="mk-side" x="${LINE - 16}" y="16" text-anchor="end">Your company</text>
<text class="mk-side" x="${LINE + 16}" y="16">The model provider</text>
<g mask="url(#${slug}-gaps)">
${wires}
${pulses}
</g>
${nodes.map(drawNode).join('\n')}
${stopMarks}
<a href="#open-weights-exit" data-chrome="xref"><text class="mk-xref" x="0" y="372">The exit, open-weights models: page 17 →</text></a>
<line class="mk-strip" x1="0" y1="${STRIP - 20}" x2="${W}" y2="${STRIP - 20}"/>
${stopKey}
${gradeKey}
</svg>`;
  sameClaims(ledger, page, svg);
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Markets · commentary', 'Working knowledge flows to the model provider', svg));
  return slug;
}

/** Page 17, "the open-weights exit": the stated shares, and the hot-swap set-up. */
function openWeightsExit(ledger: Ledger, featureDir: string): string {
  const slug = '17-open-weights-exit';
  const page = 17;
  const W = 1440;
  const H = 560;
  // The shares, on one 0 to 100% scale. Data positions are exempt from the 4px grid (type-bar.md).
  const X0 = 240;
  const X1 = 800;
  const at = (v: number) => Math.round(X0 + (v / 100) * (X1 - X0));
  const value = (id: string): number => {
    const v = claimIn(ledger, id).value;
    if (v === undefined || v < 0 || v > 100) throw new Error(`The ledger row ${id} has no share between 0 and 100.`);
    return v;
  };
  const att = value('s1-att-share');
  const want = value('s1-survey-want');
  const moved = value('s1-survey-moved');
  // The goal is a range the ledger keeps in words ("70 to 80%"), so it is read from them.
  const goal = /(\d+) to (\d+)%/.exec(claimIn(ledger, 's1-att-goal').wording);
  if (!goal) throw new Error('The ledger row s1-att-goal states no range.');
  const [g0, g1] = [Number(goal[1]), Number(goal[2])];

  const rowLabel = (y: number, text: string) => lines(224, y - (wrap(text, 26).length - 1) * 10 + 5, 20, wrap(text, 26), 'mk-row', 'end');
  const R1 = 100;
  const R2 = 236;
  const R3 = 308;
  const BAR_H = 28;
  const bar = (id: string, y: number, v: number, prefix: string, focal: boolean) => `<g class="mk-commentary${focal ? ' mk-focal-bar' : ''}" data-claim="${id}">
<rect class="mk-bar" data-grow data-zero="${X0}" x="${X0}" y="${y - BAR_H / 2}" width="${at(v) - X0}" height="${BAR_H}"/>
<text class="mk-value" data-value="${v}" x="${at(v) + 12}" y="${y + 6}">${prefix ? `<tspan class="mk-prefix">${prefix} </tspan>` : ''}${v}%</text>
</g>`;

  const chart = `<g class="mk-chart">
<text class="mk-eyebrow" x="0" y="28">One company, as stated</text>
<g data-claim="s1-att-share">${rowLabel(R1, 'AT&T: share of its AI use on open-weights models')}
<line class="mk-connector" x1="${at(att)}" y1="${R1}" x2="${at(g0)}" y2="${R1}"/>
<circle class="mk-now" cx="${at(att)}" cy="${R1}" r="7"/>
<text class="mk-value" data-value="${att}" x="${at(att) - 14}" y="${R1 + 6}" text-anchor="end">${att}%</text>
<text class="mk-small" x="${at(att)}" y="${R1 + 32}" text-anchor="middle">now</text></g>
<g data-claim="s1-att-goal"><rect class="mk-goal" x="${at(g0)}" y="${R1 - 10}" width="${at(g1) - at(g0)}" height="20"/>
<text class="mk-value" x="${at(g1) + 12}" y="${R1 + 6}">${g0}–${g1}%</text>
<text class="mk-small" x="${(at(g0) + at(g1)) / 2}" y="${R1 + 32}" text-anchor="middle">stated goal</text></g>
<text class="mk-eyebrow" x="0" y="172">One unnamed survey, share of companies</text>
<g data-claim="s1-survey-want">${rowLabel(R2, 'Want open-weights models in production')}</g>
${bar('s1-survey-want', R2, want, 'at least', false)}
<g data-claim="s1-survey-moved">${rowLabel(R3, 'Moved some work to them, to avoid leaking data')}</g>
${bar('s1-survey-moved', R3, moved, '', true)}
<g data-chrome="scale">
<line class="mk-axis" x1="${X0}" y1="56" x2="${X0}" y2="140"/>
<line class="mk-axis" x1="${X0}" y1="196" x2="${X0}" y2="340"/>
<line class="mk-grid" x1="${X1}" y1="56" x2="${X1}" y2="140"/>
<line class="mk-grid" x1="${X1}" y1="196" x2="${X1}" y2="340"/>
<text class="mk-small" x="${X0}" y="360" text-anchor="middle">0%</text>
<text class="mk-small" x="${X1}" y="360" text-anchor="middle">100%</text>
</g>
<text class="mk-note" x="0" y="420">Shares as one commentator gives them: different groups, unchecked, not added up.</text>
<a href="#working-knowledge-flows" data-chrome="xref"><text class="mk-xref" x="0" y="452">What leaks without the exit: page 16 →</text></a>
</g>`;

  // The inset: the hot-swap set-up, as a flowchart.
  const IX = 896;
  const node = (claim: string, grade: string, x: number, y: number, w: number, h: number, name: string, rows: { claim?: string; text: string }[]) => {
    let ty = y + 56;
    const body = rows
      .map((row) => {
        const wrapped = wrap(row.text, Math.floor((w - 32) / 8.2));
        const out = `<g${row.claim ? ` data-claim="${row.claim}"` : ''}>${lines(x + 16, ty, 19, wrapped, 'mk-sub')}</g>`;
        ty += wrapped.length * 19 + 6;
        return out;
      })
      .join('');
    if (ty - 19 > y + h) throw new Error(`The node ${name} overflows its box.`);
    return `<g class="mk-${grade}" data-claim="${claim}"><rect class="mk-box" x="${x}" y="${y}" width="${w}" height="${h}"/><text class="mk-name" x="${x + 16}" y="${y + 32}">${escape(name)}</text>${body}</g>`;
  };
  const inset = `<g class="mk-inset">
<text class="mk-eyebrow" x="${IX}" y="28">The hot-swap set-up</text>
<path class="mk-wire" d="M1120 120 V148 Q1120 156 1112 156 H1024 Q1016 156 1016 164 V200" marker-end="url(#${slug}-arrow)"/>
<path class="mk-wire" d="M1200 120 V148 Q1200 156 1208 156 H1296 Q1304 156 1304 164 V200" marker-end="url(#${slug}-arrow)"/>
${node('s1-hot-swap', 'commentary', 1020, 48, 280, 72, 'A harness', [{ text: 'that swaps the model by task' }])}
${node('s1-hot-swap', 'commentary', IX, 208, 240, 176, 'Sensitive work', [
    { text: 'an open-weights model on your own servers' },
    { claim: 's1-open-weights-defined', text: 'no request or data goes to the provider' },
    { claim: 's1-self-host-cost', text: 'owned compute batches requests and saves' },
  ])}
${node('s1-hot-swap', 'commentary', 1184, 208, 240, 96, 'The rest', [{ text: 'a hosted frontier model' }])}
<g class="mk-conceptual"><rect class="mk-box" x="${IX}" y="408" width="528" height="144"/>
<text class="mk-eyebrow" x="${IX + 16}" y="436">The OECD paper</text>
<g data-claim="comp-open-weights">${lines(IX + 16, 462, 19, wrap('Firms can call models by API, run open weights on infrastructure they run or rent, or combine both.', 60), 'mk-sub')}</g>
<g data-claim="comp-openness-layers">${lines(IX + 16, 510, 19, wrap('Open weights alone do not open the system: closed data or payment services can still bind it.', 60), 'mk-sub')}</g>
</g>
</g>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">The move to open-weights models</title>
<desc id="${slug}-desc">Stated shares of the move to open-weights models (one company's current share and goal; two shares from one unnamed survey), beside the hot-swap set-up that sends sensitive work to an open-weights model and the rest to a hosted one.</desc>
<defs>
<marker id="${slug}-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,1 L9,5 L0,9 z" class="mk-head"/></marker>
</defs>
<style>${STYLE}
  .mk-row { font-family: var(--font-node-name); font-weight: 600; font-size: 16px; fill: var(--ink); }
  .mk-value { font-family: var(--font-sublabel); font-size: 16px; fill: var(--muted); }
  .mk-prefix { font-family: var(--font-node-name); font-size: 14px; }
  .mk-note { font-family: var(--font-node-name); font-size: 15px; fill: var(--muted); }
  .mk-head { fill: var(--muted); }
  /* Commentary bars: a dotted outline over a pale fill. The focal bar takes accent-tint and accent. */
  .mk-bar { fill: color-mix(in srgb, var(--muted) 15%, transparent); stroke: var(--muted); stroke-width: var(--stroke-strong); stroke-dasharray: var(--dash-commentary); stroke-linecap: round; }
  .mk-focal-bar .mk-bar { fill: var(--accent-tint); stroke: var(--accent); }
  .mk-focal-bar .mk-value { fill: var(--accent); }
  .mk-now { fill: none; stroke: var(--muted); stroke-width: 1.5; }
  .mk-goal { fill: color-mix(in srgb, var(--ink) 12%, transparent); stroke: var(--ink); stroke-width: var(--stroke-default); stroke-dasharray: var(--dash-commentary); stroke-linecap: round; }
  .mk-connector { stroke: color-mix(in srgb, var(--ink) 55%, transparent); stroke-width: var(--stroke-default); stroke-dasharray: var(--dash-commentary); stroke-linecap: round; }
  .mk-axis { stroke: var(--muted); stroke-width: var(--stroke-default); }
  .mk-grid { stroke: var(--rule); stroke-width: var(--stroke-thin); }
</style>
${chart}
${inset}
</svg>`;
  sameClaims(ledger, page, svg);
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Markets · commentary', 'The move to open-weights models', svg));
  return slug;
}

/** Writes the Markets act's drawings and returns their slugs. */
export function drawMarkets(ledger: Ledger, featureDir: string): string[] {
  return [fourWays(ledger, featureDir), knowledgeFlows(ledger, featureDir), openWeightsExit(ledger, featureDir)];
}

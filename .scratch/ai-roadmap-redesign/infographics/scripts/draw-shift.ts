/**
 * Draws the standalone sources of the Shift act's SVG drawings (pages 2, 4 and 5) into ../diagrams/, from the
 * claims ledger. Kept apart from draw.ts so that each act's drawings live in a file of their own.
 *
 * Each drawing is made with the diagram-design skill, with one focal element:
 * - page 2, a flowchart (side-by-side comparison, type-flowchart.md) with an architecture inset, the loop focal;
 * - page 4, a timeline (type-timeline.md) with the share price move hung below each launch, the largest focal;
 * - page 5, nested containment (type-nested.md): ten trends in five groups, the labour group focal.
 *
 * Pages 4 and 5 rest on video transcripts, so they are drawn in the commentary treatment: dotted outlines,
 * figures said to be "as stated". Page 2 is conceptual: outlines with no fill.
 *
 * Motion hooks (played by src/motion-paths.ts, never needed by the still): data-draw on a path draws it in,
 * data-count on a value counts up to the value the still shows.
 *
 * Usage, from infographics/: npm run drawings
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { claimIn, signedPercent } from '../src/ledger.ts';
import type { Ledger } from '../src/ledger.ts';
import { standalone } from './standalone.ts';

const featureDir = path.resolve(import.meta.dirname, '../..');
const ledger = JSON.parse(readFileSync(path.join(featureDir, 'ledger.json'), 'utf8')) as Ledger;

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The type roles shared by the three drawings, scoped to one drawing so that the built set, which inlines the
 * <svg>, never lets one page's rules reach another's.
 */
function roles(slug: string, extra: string): string {
  const s = `[data-drawing="${slug}"]`;
  return `<style>
  ${s} .e { font-family: var(--font-sublabel); font-size: 11px; letter-spacing: 0.14em; fill: var(--muted); }
  ${s} .n { font-family: var(--font-node-name); font-weight: 600; font-size: 16px; fill: var(--ink); }
  ${s} .s { font-family: var(--font-sublabel); font-size: 12px; fill: var(--soft); }
  ${s} .c { font-family: var(--font-title); font-style: italic; font-size: calc(20px * var(--title-scale)); fill: var(--muted); }
  ${s} .t { font-family: var(--font-title); font-size: calc(26px * var(--title-scale)); fill: var(--ink); }
  ${s} .note { font-family: var(--font-node-name); font-size: 12px; fill: var(--muted); }
  ${s} .line { fill: none; stroke: var(--muted); stroke-width: var(--stroke-default); }
  ${s} .hair { fill: none; stroke: var(--rule); stroke-width: var(--stroke-thin); }
  ${s} .head { fill: var(--muted); }
  ${s} .head-accent { fill: var(--accent); }
${extra}
</style>`;
}

/** Arrowhead markers, prefixed with the drawing's slug (primitives-core.md). */
const markers = (slug: string): string => `<defs>
<marker id="${slug}-arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon class="head" points="0 0, 8 3, 0 6"/></marker>
<marker id="${slug}-arrow-accent" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon class="head-accent" points="0 0, 8 3, 0 6"/></marker>
</defs>`;

/** An orthogonal connector from (x1, y1) down to (x2, y2), turning at midY with r=8 corners (rule 1). */
function elbowDown(x1: number, y1: number, x2: number, y2: number, midY: number): string {
  if (x1 === x2) return `M${x1} ${y1} V${y2}`;
  const r = 8;
  const dir = x2 > x1 ? 1 : -1;
  return `M${x1} ${y1} V${midY - r} Q${x1} ${midY} ${x1 + dir * r} ${midY} H${x2 - dir * r} Q${x2} ${midY} ${x2} ${midY + r} V${y2}`;
}

/** A node box: outline only (no fill), a name and a sublabel. */
function box(x: number, y: number, w: number, h: number, name: string, sub: string, cls = 'box'): string {
  const cx = x + w / 2;
  const cy = y + h / 2;
  return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>
<text class="n" x="${cx}" y="${sub ? cy - 4 : cy + 5}" text-anchor="middle">${escape(name)}</text>${sub ? `\n<text class="s" x="${cx}" y="${cy + 16}" text-anchor="middle">${escape(sub)}</text>` : ''}`;
}

/** A point on a circle, at an angle in degrees (0 is to the right, clockwise, as SVG's y runs down). */
const at = (cx: number, cy: number, r: number, deg: number): [number, number] => {
  const rad = (deg * Math.PI) / 180;
  return [Math.round((cx + r * Math.cos(rad)) * 100) / 100, Math.round((cy + r * Math.sin(rad)) * 100) / 100];
};

function svgOpen(slug: string, w: number, h: number, title: string, desc: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">${escape(title)}</title>
<desc id="${slug}-desc">${escape(desc)}</desc>`;
}

/** Fails the build when a claim the drawing carries is not in the ledger, or does not name the page. */
function claims(page: number, ids: string[]): void {
  for (const id of ids) if (!claimIn(ledger, id).pages.includes(page)) throw new Error(`The ledger row ${id} does not name page ${page}.`);
}

/**
 * Page 2, "Agents take linked tasks towards an objective, not single answers". OECD figure 1 redrawn as two
 * rows (an earlier assistant; an agentic AI system with its plan-act-observe-adjust loop, the focal element),
 * and figure 2's parts of an agentic AI system as an inset.
 */
function agentsTakeLinkedTasks(): string {
  const slug = '02-agents-take-linked-tasks';
  claims(2, ['comp-shift-to-objectives', 'comp-fig1-earlier', 'comp-fig1-agentic', 'comp-fig2-components', 'comp-def-agentic-system', 'comp-harness', 'comp-not-binary']);
  const W = 1440;
  const H = 510;
  const arrow = `marker-end="url(#${slug}-arrow)"`;

  // Figure 1, top row: an earlier assistant.
  const earlier = `<g data-claim="comp-fig1-earlier">
<text class="e" x="0" y="44">EARLIER AI ASSISTANT · OECD FIGURE 1, TOP ROW</text>
<path class="line" data-draw d="M200 92 H256" ${arrow}/>
<path class="line" data-draw d="M460 92 H516" ${arrow}/>
${box(0, 56, 200, 72, 'Prompt', 'asks for help')}
${box(260, 56, 200, 72, 'Answer', 'itineraries, options')}
${box(520, 56, 220, 72, 'User acts', 'searches, compares, books')}
<text class="c" x="740" y="156" text-anchor="end">the user carries out the task</text>
</g>`;

  // Between the rows: a scale, not a switch.
  const dots = [0, 1, 2, 3, 4].map((i) => `<circle class="degree" cx="${120 + i * 125}" cy="196" r="6" style="fill: color-mix(in srgb, var(--muted) ${i * 12}%, transparent)"/>`).join('');
  const degree = `<g data-claim="comp-not-binary">
<text class="e" x="0" y="200">ASSISTANT</text>
<line class="line" x1="114" y1="196" x2="626" y2="196"/>
${dots}
<text class="e" x="740" y="200" text-anchor="end">AGENTIC</text>
<text class="s" x="370" y="224" text-anchor="middle">by degree, not a switch: many agentic systems still stop for a person at key steps</text>
</g>`;

  // Figure 1, bottom row: an agentic AI system. The loop is the focal element.
  const [cx, cy, r] = [380, 356, 76];
  const arcs = [-90, 0, 90, 180]
    .map((start) => {
      const [x1, y1] = at(cx, cy, r, start + 14);
      const [x2, y2] = at(cx, cy, r, start + 90 - 14);
      return `<path class="loop" data-draw d="M${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2}" marker-end="url(#${slug}-arrow-accent)"/>`;
    })
    .join('\n');
  const agentic = `<g data-claim="comp-fig1-agentic">
<text class="e" x="0" y="264">AGENTIC AI SYSTEM · OECD FIGURE 1, BOTTOM ROW</text>
<path class="line" data-draw d="M200 ${cy} H${cx - r - 4}" ${arrow}/>
<path class="line" data-draw d="M${cx + r} ${cy} H536" ${arrow}/>
${box(0, cy - 36, 200, 72, 'Objective', 'a trip, within budget')}
<g class="focal">
${arcs}
<text class="n loop-step" x="${cx}" y="${cy - 38}" text-anchor="middle">Plan</text>
<text class="n loop-step" x="${cx + 44}" y="${cy + 5}" text-anchor="middle">Act</text>
<text class="n loop-step" x="${cx}" y="${cy + 48}" text-anchor="middle">Observe</text>
<text class="n loop-step" x="${cx - 42}" y="${cy + 5}" text-anchor="middle">Adjust</text>
</g>
<text class="s" x="${cx}" y="${cy + r + 24}" text-anchor="middle">repeats as needed, within limits the user sets</text>
${box(540, cy - 36, 200, 72, 'Outcome', 'trip booked in budget')}
<text class="c" x="740" y="${cy + 62}" text-anchor="end">the system carries out the task</text>
</g>`;

  // Figure 2: the parts of an agentic AI system, inside its harness.
  const X = 840;
  const parts: [name: string, sub: string][] = [
    ['Instructions', 'guide decisions'],
    ['Memory', 'stores, recalls'],
    ['Tools', 'apps, search'],
    ['Protocols', 'e.g. MCP'],
  ];
  const model = { x: 1040, y: 120, w: 200, h: 60 };
  const partW = 132;
  const partX = (i: number) => X + 20 + i * (partW + 12);
  const partY = 236;
  const mids = [200, 212, 212, 200]; // each connector turns at its own height: no shared or crossing segment (rule 3)
  const wires = parts
    .map((_, i) => {
      const attach = model.x + (model.w * (i + 1)) / (parts.length + 1); // fanned attach points (rule 4)
      return `<path class="line" data-draw d="${elbowDown(attach, model.y + model.h, partX(i) + partW / 2, partY - 4, mids[i] ?? 200)}" ${arrow}/>`;
    })
    .join('\n');
  const components = `<g data-claim="comp-fig2-components">
<text class="e" x="${X}" y="20">PARTS OF AN AGENTIC AI SYSTEM · OECD FIGURE 2</text>
<rect class="harness" x="${X}" y="32" width="600" height="296" rx="8"/>
<text class="t" x="${X + 20}" y="66">Harness</text>
<text class="s" x="${X + 130}" y="64">runtime: orchestrates model calls, tools, delegated tasks</text>
${wires}
${box(model.x, model.y, model.w, model.h, 'Model(s)', 'planning, reasoning')}
${parts.map(([name, sub], i) => box(partX(i), partY, partW, 72, name, sub)).join('\n')}
<rect class="band" x="${X}" y="344" width="600" height="44" rx="6"/>
<text class="n" x="${X + 20}" y="371">Controls</text>
<text class="s" x="${X + 150}" y="370">access controls, guardrails, human approvals</text>
<rect class="band" x="${X}" y="400" width="600" height="44" rx="6"/>
<text class="n" x="${X + 20}" y="427">Logging</text>
<text class="s" x="${X + 150}" y="426">logging and monitoring of what it did</text>
</g>
<g data-claim="comp-harness">
<text class="s" x="${X + 130}" y="84">turns model outputs into actions; can cap spending,</text>
<text class="s" x="${X + 130}" y="100">require approval and confine actions to a sandbox</text>
</g>`;

  const notes = `<text class="note" x="0" y="482" data-claim="comp-def-agentic-system">Agentic AI system, the OECD's working definition: co-ordinated AI agents that break down tasks and pursue complex objectives over time, with limited human oversight.</text>
<text class="note" x="0" y="502" data-claim="comp-shift-to-objectives">Redrawn from OECD (2026), Competition and agentic AI, figures 1 and 2 (figure 2 after IMDA, 2026). An adaptation of an original work by the OECD; the views in it are not the OECD's.</text>`;

  const svg = `${svgOpen(slug, W, H, 'An earlier assistant beside an agentic AI system', 'An earlier AI assistant answers a prompt and leaves the user to act, while an agentic AI system takes an objective and loops through plan, act, observe and adjust to an outcome; beside them, the parts of an agentic AI system around its harness, redrawn from OECD figures 1 and 2.')}
${roles(
  slug,
  `  [data-drawing="${slug}"] .box { fill: none; stroke: var(--muted); stroke-width: var(--stroke-default); }
  [data-drawing="${slug}"] .harness { fill: none; stroke: var(--ink); stroke-width: var(--stroke-default); }
  [data-drawing="${slug}"] .band { fill: none; stroke: var(--muted); stroke-width: var(--stroke-default); }
  [data-drawing="${slug}"] .degree { stroke: var(--muted); stroke-width: var(--stroke-default); }
  [data-drawing="${slug}"] .loop { fill: none; stroke: var(--accent); stroke-width: 2; }
  [data-drawing="${slug}"] .loop-step { fill: var(--accent); }`,
)}
${markers(slug)}
${earlier}
${degree}
${agentic}
${components}
${notes}
</svg>`;
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Shift · conceptual', 'An earlier assistant beside an agentic AI system', svg));
  return slug;
}

/**
 * Page 4, "Model makers are moving into the niches built on them". A timeline of one model maker's vertical
 * launches, with the share price move the commentator ties to three of them hung below the line; the largest
 * is focal. Beside it: the same move by another maker, the filing that says so, and the mechanism.
 */
function labsMoveIntoNiches(): string {
  const slug = '04-labs-move-into-niches';
  claims(4, ['s1-vertical-launches', 's1-thomson-reuters', 's1-crowdstrike', 's1-figma', 's1-openai-sales', 's1-filing-compete', 's1-learn-then-sell']);
  const W = 1440;
  const H = 520;
  const BASE = 176;
  const UNIT = 12; // px per percentage point of share price fall, one scale for the three
  type Launch = { x: number; name: string; sub: string; high: boolean; reaction?: { claim: string; company: string } };
  const launches: Launch[] = [
    { x: 100, name: 'Financial services', sub: '', high: false },
    { x: 220, name: 'Excel', sub: '', high: true },
    { x: 330, name: 'Life sciences', sub: '', high: false },
    { x: 500, name: 'Legal plug-ins', sub: 'for Claude Cowork', high: false, reaction: { claim: 's1-thomson-reuters', company: 'Thomson Reuters' } },
    { x: 660, name: 'Code Security', sub: 'Claude Code', high: true, reaction: { claim: 's1-crowdstrike', company: 'CrowdStrike' } },
    { x: 820, name: 'Design', sub: 'a design product', high: false, reaction: { claim: 's1-figma', company: 'Figma' } },
    { x: 960, name: 'And more', sub: 'business, science, sheets…', high: true },
  ];
  const values = launches.flatMap((launch) => (launch.reaction ? [claimIn(ledger, launch.reaction.claim).value ?? NaN] : []));
  const focalValue = Math.min(...values);
  if (values.some((value) => !Number.isFinite(value) || value >= 0 || value < -20)) throw new Error('A share price move is missing from the ledger or falls outside the drawn scale (0 to −20%).');

  const events = launches
    .map(({ x, name, sub, high }) => {
      const nameY = high ? 84 : 132;
      return `<line class="hair-ink" x1="${x}" y1="${nameY + (sub ? 24 : 8)}" x2="${x}" y2="${BASE - 6}"/>
<circle class="event" cx="${x}" cy="${BASE}" r="5"/>
<text class="n" x="${x}" y="${nameY}" text-anchor="middle">${escape(name)}</text>${sub ? `\n<text class="s" x="${x}" y="${nameY + 16}" text-anchor="middle">${escape(sub)}</text>` : ''}`;
    })
    .join('\n');
  const timeline = `<g data-claim="s1-vertical-launches">
<text class="e" x="0" y="24">ONE MODEL MAKER'S VERTICAL LAUNCHES, AS LISTED</text>
<line class="line" x1="0" y1="${BASE}" x2="400" y2="${BASE}"/>
<line class="line" x1="420" y1="${BASE}" x2="1040" y2="${BASE}"/>
<text class="year" x="0" y="${BASE + 24}">2025</text>
<text class="year" x="420" y="${BASE + 24}">2026</text>
${events}
</g>`;

  const reactions = launches
    .filter((launch) => launch.reaction)
    .map(({ x, reaction }) => {
      const { claim, company } = reaction as NonNullable<Launch['reaction']>;
      const value = claimIn(ledger, claim).value as number;
      const depth = Math.abs(value) * UNIT;
      const focal = value === focalValue ? ' focal' : '';
      return `<g class="reaction${focal}" data-claim="${claim}">
<rect class="drop" data-grow-down x="${x - 24}" y="${BASE + 8}" width="48" height="${depth}" rx="4"/>
<text class="v" data-value="${value}" data-count x="${x}" y="${BASE + 8 + depth + 32}" text-anchor="middle">${signedPercent(value)}</text>
<text class="s" x="${x}" y="${BASE + 8 + depth + 52}" text-anchor="middle">${escape(company)}</text>
</g>`;
    })
    .join('\n');

  const mechanism = `<g data-claim="s1-learn-then-sell">
<text class="e" x="0" y="316">THE MECHANISM, AS THE COMMENTATOR TELLS IT</text>
<text class="n" x="28" y="348">Others build products on a model</text>
<path class="line" data-draw d="M12 356 V376" marker-end="url(#${slug}-arrow)"/>
<text class="n" x="28" y="396">its maker learns what users ask for</text>
<path class="line" data-draw d="M12 404 V424" marker-end="url(#${slug}-arrow)"/>
<text class="n" x="28" y="444">and sells that product itself</text>
</g>
<text class="e" x="0" y="250">BELOW THE LINE: THE SHARE PRICE FALL</text>
<text class="e" x="0" y="266">THE COMMENTATOR TIES TO THE LAUNCH</text>`;

  const X = 1100;
  const side = `<g data-claim="s1-filing-compete">
<rect class="card" x="${X}" y="40" width="340" height="140" rx="6"/>
<text class="e" x="${X + 20}" y="68">ITS IPO FILING, AS RELAYED</text>
<text class="c" x="${X + 20}" y="104">“may from time to time compete”</text>
<text class="c" x="${X + 20}" y="132">with enterprise software and</text>
<text class="c" x="${X + 20}" y="160">application companies</text>
</g>
<g data-claim="s1-openai-sales">
<rect class="card" x="${X}" y="208" width="340" height="124" rx="6"/>
<text class="e" x="${X + 20}" y="236">ANOTHER MAKER, THE SAME MOVE</text>
<text class="n" x="${X + 20}" y="270">OpenAI: ChatGPT for sales</text>
<text class="s" x="${X + 20}" y="294">in its plug-in library, beside</text>
<text class="s" x="${X + 20}" y="312">Apollo, Clay and Gong</text>
</g>`;

  const note = `<text class="note" x="0" y="${H - 8}" data-claim="s1-vertical-launches">Commentary: one video transcript. Launches by year as listed, in the order given (no dates); share price moves as stated and unchecked, with no other cause ruled out.</text>`;

  const svg = `${svgOpen(slug, W, H, 'Vertical launches and the share price falls tied to them', 'A timeline of one model maker’s vertical launches in 2025 and 2026, with the share price falls a commentator ties to three of them (Thomson Reuters, CrowdStrike, Figma), beside the same move by OpenAI, the filing that says the maker may compete, and the mechanism the commentator describes.')}
${roles(
  slug,
  `  [data-drawing="${slug}"] .event { fill: var(--muted); }
  [data-drawing="${slug}"] .hair-ink { stroke: var(--muted); stroke-width: var(--stroke-thin); }
  [data-drawing="${slug}"] .year { font-family: var(--font-sublabel); font-size: 14px; fill: var(--ink); }
  /* Commentary: a dotted outline over a faint tint, as the grade's mark is dotted; never the solid fill of a measured bar. */
  [data-drawing="${slug}"] .drop { fill: color-mix(in srgb, var(--muted) 10%, transparent); stroke: var(--muted); stroke-width: var(--stroke-strong); stroke-dasharray: var(--dash-commentary); stroke-linecap: round; }
  [data-drawing="${slug}"] .focal .drop { fill: var(--accent-tint); stroke: var(--accent); }
  [data-drawing="${slug}"] .v { font-family: var(--font-title); font-size: calc(32px * var(--title-scale)); fill: var(--ink); }
  [data-drawing="${slug}"] .focal .v { fill: var(--accent); }
  [data-drawing="${slug}"] .card { fill: none; stroke: var(--muted); stroke-width: var(--stroke-default); stroke-dasharray: var(--dash-commentary); stroke-linecap: round; }`,
)}
${markers(slug)}
${timeline}
${reactions}
${mechanism}
${side}
${note}
</svg>`;
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Shift · commentary', 'Vertical launches and the share price falls tied to them', svg));
  return slug;
}

/**
 * Page 5, "Ten trends for 2027 are five forces". The ten trends of one video, nested in the five groups this set
 * puts them in, each group with one figure as the video states it. The labour group is focal.
 */
function tenTrendsFiveForces(): string {
  const slug = '05-ten-trends-five-forces';
  type Trend = { name: string; sub?: string; claim: string };
  type Force = { name: string; w: number; trends: Trend[]; figure: { claim: string; shown: string; counted: boolean; lines: string[] } };
  const forces: Force[] = [
    {
      name: 'Labour',
      w: 232,
      trends: [{ name: 'Developer job market', claim: 's2-job-cuts' }],
      figure: { claim: 's2-job-cuts', shown: '150,000', counted: true, lines: ['over this many tech job cuts', 'announced, Jan to Sep 2026'] },
    },
    {
      name: 'Software supply',
      w: 384,
      trends: [
        { name: 'Open-source slop', sub: 'AI pull requests swamp maintainers', claim: 's2-oss-slop' },
        { name: 'Disposable software', sub: 'build a quick tool, skip the app', claim: 's2-disposable-software' },
        { name: 'Zero-dependency minimalism', claim: 's2-ten-trends' },
        { name: 'Agents give way to harnesses', sub: '“the year of the harness”', claim: 's2-harness' },
      ],
      figure: { claim: 's2-agent-use', shown: '90%', counted: true, lines: ['of 15,000+ developers surveyed use', 'AI coding agents at work weekly'] },
    },
    {
      name: 'Infrastructure',
      w: 320,
      trends: [
        { name: 'Memory shortage', sub: 'AI chips take the RAM wafers', claim: 's2-memory-shortage' },
        { name: 'Self-hosting', claim: 's2-ten-trends' },
        { name: 'Data centres in space', claim: 's2-ten-trends' },
      ],
      figure: { claim: 's2-memory-shortage', shown: '$100 → $400+', counted: false, lines: ['a 32 GB DDR5 kit: under $100', 'in 2025, over $400 now;', 'short supply through 2027'] },
    },
    {
      name: 'Security',
      w: 216,
      trends: [{ name: 'Vulnerability race', sub: 'AI finds exploits', claim: 's2-vulnerabilities' }],
      figure: { claim: 's2-vulnerabilities', shown: 'tens of\nthousands', counted: false, lines: ['flaws flagged by', 'two makers’ security models'] },
    },
    {
      name: 'Robots',
      w: 184,
      trends: [{ name: 'Humanoid robots', sub: 'about 4× last year', claim: 's2-robots' }],
      figure: { claim: 's2-robots', shown: '50,000', counted: true, lines: ['humanoid robots', 'expected to ship', 'in 2026'] },
    },
  ];
  const count = forces.reduce((sum, force) => sum + force.trends.length, 0);
  if (count !== 10) throw new Error(`The five forces hold ${count} trends, not the ten the video lists.`);
  claims(5, ['s2-ten-trends', ...forces.flatMap((force) => [...force.trends.map((trend) => trend.claim), force.figure.claim])]);
  for (const { figure } of forces) {
    const value = claimIn(ledger, figure.claim).value;
    if (figure.counted && value !== Number(figure.shown.replace(/[^\d.]/g, ''))) throw new Error(`The figure ${figure.shown} is not the ledger's value ${value} for ${figure.claim}.`);
  }
  const focal = 'Labour';

  const W = 1440;
  const H = 510;
  const TOP = 52;
  const BOTTOM = 460;
  let x = 20;
  const groups = forces.map(({ name, w, trends, figure }) => {
    const x0 = x;
    x += w + 16;
    const chips = trends
      .map((trend, i) => {
        const y = 112 + i * 54;
        return `<g data-claim="${trend.claim}">
<rect class="chip" x="${x0 + 16}" y="${y}" width="${w - 32}" height="44" rx="6"/>
<text class="n" x="${x0 + 28}" y="${trend.sub ? y + 19 : y + 27}">${escape(trend.name)}</text>${trend.sub ? `\n<text class="s" x="${x0 + 28}" y="${y + 36}">${escape(trend.sub)}</text>` : ''}
</g>`;
      })
      .join('\n');
    // A figure in words takes the smaller size, one line per part, ending on the same baseline.
    const parts = figure.shown.split('\n');
    const big = figure.counted ? 'v' : 'v v-small';
    const shown = figure.counted
      ? `<text class="${big}" x="${x0 + 16}" y="392" data-value="${claimIn(ledger, figure.claim).value}" data-count>${escape(figure.shown)}</text>`
      : parts.map((part, i) => `<text class="${big}" x="${x0 + 16}" y="${392 - (parts.length - 1 - i) * 32}">${escape(part)}</text>`).join('\n');
    return `<g class="force${name === focal ? ' focal' : ''}">
<rect class="ring" x="${x0}" y="${TOP}" width="${w}" height="${BOTTOM - TOP}" rx="8"/>
<text class="t" x="${x0 + 16}" y="92">${escape(name)}</text>
${chips}
<g data-claim="${figure.claim}">
${shown}
${figure.lines.map((line, i) => `<text class="s" x="${x0 + 16}" y="${414 + i * 16}">${escape(line)}</text>`).join('\n')}
</g>
</g>`;
  });
  if (x - 16 !== W - 20) throw new Error(`The five groups end at ${x - 16}, not at ${W - 20}.`);

  const svg = `${svgOpen(slug, W, H, 'Ten trends for 2027 as five forces', 'The ten trends one video lists for 2027, grouped by what they act on: labour (the developer job market), software supply (four trends), infrastructure (three), security (the vulnerability race) and robots, each with one figure as the video states it.')}
${roles(
  slug,
  `  [data-drawing="${slug}"] .outer { fill: none; stroke: var(--rule); stroke-width: var(--stroke-default); }
  /* Commentary: dotted outlines throughout, as the grade's mark is dotted. */
  [data-drawing="${slug}"] .ring { fill: none; stroke: var(--muted); stroke-width: var(--stroke-default); stroke-dasharray: var(--dash-commentary); stroke-linecap: round; }
  [data-drawing="${slug}"] .focal .ring { fill: var(--accent-tint); stroke: var(--accent); stroke-width: var(--stroke-strong); }
  [data-drawing="${slug}"] .chip { fill: none; stroke: var(--soft); stroke-width: var(--stroke-thin); stroke-dasharray: var(--dash-commentary-small); stroke-linecap: round; }
  [data-drawing="${slug}"] .n { font-size: 15px; }
  [data-drawing="${slug}"] .s { font-size: 11px; }
  [data-drawing="${slug}"] .v { font-family: var(--font-title); font-size: calc(48px * var(--title-scale)); fill: var(--ink); }
  [data-drawing="${slug}"] .v-small { font-size: calc(30px * var(--title-scale)); }
  [data-drawing="${slug}"] .focal .v, [data-drawing="${slug}"] .focal .t { fill: var(--accent); }`,
)}
<g data-claim="s2-ten-trends">
<text class="e" x="0" y="20">TEN TRENDS FOR 2027, AS ONE VIDEO LISTS THEM · GROUPED HERE BY WHAT THEY ACT ON</text>
<rect class="outer" x="0" y="32" width="${W}" height="448" rx="8"/>
</g>
${groups.join('\n')}
<text class="note" x="0" y="${H - 6}" data-claim="s2-ten-trends">Commentary: one video transcript of 27 November 2026; figures quoted second-hand and unchecked. The grouping into five forces is this set’s, not the video’s.</text>
</svg>`;
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Shift · commentary', 'Ten trends for 2027 as five forces', svg));
  return slug;
}

for (const slug of [agentsTakeLinkedTasks(), labsMoveIntoNiches(), tenTrendsFiveForces()]) console.log(`wrote diagrams/${slug}.html`);

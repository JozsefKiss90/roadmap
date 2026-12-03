/**
 * Page 20, "The sustainable zone moves with the economy": the drawing of the sustainable zone fragment's idea,
 * not its markup (spec.md, "The sustainable zone"). draw.ts wraps it in its standalone page and writes it to
 * ../diagrams/20-sustainable-zone-moves.html.
 *
 * Made with the diagram-design skill's line chart type (references/type-line.md), as a band with three
 * trajectories. The drawing is conceptual: it has no scale, no ticks and no values, and says so. Time runs to the
 * right and adjustment capacity runs up. The zone's lower edge is the capacity that keeps pace with
 * displacement pressure. It rises as the economy changes, so the zone moves. Below the edge is contraction risk.
 * Every shape is computed from the curves below, so the paths, the edge and the dots on them cannot drift apart.
 *
 * Motion is declared with attributes the page reads (src/Page.tsx): data-reveal on the clip that uncovers the
 * band and the paths from left to right over its duration in ms, and data-appear on what fades in after a delay
 * in ms. The still is the drawing as written, with the same claims.
 */
import { claimIn } from '../src/ledger.ts';
import type { Ledger } from '../src/ledger.ts';

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export type Drawing = { slug: string; eyebrow: string; heading: string; svg: string };

const W = 1728;
const H = 560;
/** The plot: time from X0 to X1, adjustment capacity from AXIS_Y up to TOP. */
const X0 = 96;
const X1 = 1416;
const TOP = 24;
const AXIS_Y = 500;
/** The reveal's length in ms; what appears after it is timed against it. */
const REVEAL = 4000;
/** The ms at which the reveal reaches time t. The reveal is linear in x. */
const at = (t: number): number => Math.round(t * REVEAL);

const smooth = (u: number): number => u * u * (3 - 2 * u);
const clamp = (u: number): number => Math.min(1, Math.max(0, u));
const x = (t: number): number => X0 + t * (X1 - X0);

/** The zone's lower edge: the adjustment capacity that keeps pace with displacement pressure. It rises with time. */
const edge = (t: number): number => 420 - 230 * (0.7 * smooth(t) + 0.3 * t);
/** Timely adjustment: capacity keeps rising with the edge, inside the zone. */
const timely = (t: number): number => edge(t) - 72 - 24 * t;
/** Delayed response: capacity barely moves, the edge passes it, and then it falls as contraction compounds. */
const delayed = (t: number): number => 348 - 30 * t + (t > 0.5 ? 140 * ((t - 0.5) / 0.5) ** 1.5 : 0);
/** Recovery: from the breach, stronger reabsorption and income support lift capacity back over the edge. */
const BRANCH = 0.62;
const recovery = (t: number): number => {
  const u = smooth(clamp((t - BRANCH) / 0.26));
  return (1 - u) * delayed(t) + u * (edge(t) - 40);
};

const round = (v: number): number => Math.round(v * 10) / 10;
/** A curve as a path of short straight runs between t0 and t1. */
function trace(curve: (t: number) => number, t0: number, t1: number, offset = 0): string {
  const steps = Math.max(2, Math.round((t1 - t0) * 96));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = t0 + ((t1 - t0) * i) / steps;
    return `${i === 0 ? 'M' : 'L'}${round(x(t))} ${round(curve(t) - offset)}`;
  }).join(' ');
}
/** The band between the edge raised by `low` and by `high`. */
function strip(low: number, high: number): string {
  const top = trace(edge, 0, 1, high);
  const bottom = trace(edge, 1, 0, low).replace(/^M/, 'L');
  return `${top} ${bottom} Z`;
}
/** The first t in [t0, t1] where curve a goes below curve b on the page (a's y passes b's y). */
function crossing(a: (t: number) => number, b: (t: number) => number, t0: number, t1: number, rising: boolean): number {
  for (let t = t0; t <= t1; t += 0.001) if (rising ? a(t) < b(t) : a(t) > b(t)) return t;
  throw new Error('The curves do not cross where the drawing needs them to.');
}

export function sustainableZone(ledger: Ledger): Drawing {
  const slug = '20-sustainable-zone-moves';
  // Every claim the drawing carries must be a ledger row that names page 20.
  const claims = ['zone-moves', 'zone-map', 'zone-timely', 'zone-delayed', 'zone-recovery', 'zone-no-scale', 'brief-zone-condition'];
  for (const id of claims) if (!claimIn(ledger, id).pages.includes(20)) throw new Error(`The ledger row ${id} does not name page 20.`);

  // Where the delayed response leaves the zone, and where recovery comes back into it.
  const breach = crossing(edge, delayed, 0, 1, true);
  const reentry = crossing(recovery, edge, BRANCH, 1, true);
  if (!(breach < BRANCH && BRANCH < reentry && reentry < 1)) throw new Error('The breach, the branch and the re-entry are out of order.');
  if (timely(0) !== delayed(0)) throw new Error('Timely adjustment and the delayed response must start at one point.');
  // Each path's end, for its label in the right-hand gutter.
  const ends = { timely: timely(1), recovery: recovery(1), delayed: delayed(1) };
  if (ends.recovery - ends.timely < 48) throw new Error('The ends of timely adjustment and recovery are too close for their labels.');
  if (Math.max(ends.delayed, delayed(0.999)) > AXIS_Y - 24) throw new Error('The delayed response falls through the time axis.');

  const dot = (cls: string, t: number, curve: (t: number) => number, r = 6): string => `<circle class="${cls}" cx="${round(x(t))}" cy="${round(curve(t))}" r="${r}"/>`;
  const endLabel = (cls: string, y: number, name: string, sub: string): string =>
    `<text class="end-name ${cls}" x="${X1 + 28}" y="${round(y - 2)}">${escape(name)}</text><text class="end-sub" x="${X1 + 28}" y="${round(y + 20)}">${escape(sub)}</text>`;
  const bx = round(x(breach));
  const by = round(delayed(breach));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">The sustainable zone moves with the economy</title>
<desc id="${slug}-desc">A conceptual map with no scale: the sustainable zone is a band whose lower edge, the adjustment capacity that keeps pace with displacement pressure, rises over time. Timely adjustment stays inside it, a delayed response falls out of it into contraction risk, and recovery climbs back in after the breach.</desc>
<defs>
  <clipPath id="${slug}-reveal"><rect data-reveal="${REVEAL}" x="0" y="0" width="${X1}" height="${H}"/></clipPath>
</defs>
<style>
  .axis { fill: none; stroke: var(--muted); stroke-width: var(--stroke-strong); }
  .axis-head { fill: var(--muted); }
  .eyebrow { font-family: var(--font-sublabel); font-size: 14px; letter-spacing: 0.14em; text-transform: uppercase; fill: var(--muted); }
  .zone-name { font-family: var(--font-title); font-size: calc(32px * var(--title-scale)); fill: var(--ink); }
  .zone-sub { font-family: var(--font-node-name); font-size: 16px; fill: var(--muted); }
  /* The band: one tint in three steps, strongest at the edge and fading upward, because the zone has an edge to fall over and no ceiling. */
  .band-1 { fill: color-mix(in srgb, var(--muted) 22%, transparent); }
  .band-2 { fill: color-mix(in srgb, var(--muted) 13%, transparent); }
  .band-3 { fill: color-mix(in srgb, var(--muted) 6%, transparent); }
  /* Dashed, as the fragment draws its diagonal: an edge with no calibrated threshold. */
  .edge { fill: none; stroke: var(--muted); stroke-width: 2; stroke-dasharray: 8 6; }
  .path { fill: none; stroke-width: 3; stroke-linejoin: round; stroke-linecap: round; }
  .timely .path { stroke: var(--ink); }
  .recovery .path { stroke: var(--muted); }
  /* The one focal element: the delayed response, which is why delay matters. */
  .delayed .path { stroke: var(--accent); stroke-width: 4; }
  .timely .end, .timely .start { fill: var(--ink); }
  .recovery .end { fill: var(--muted); }
  .delayed .end { fill: var(--accent); }
  /* Where the delayed response leaves the zone and where recovery re-enters it. */
  .delayed .mark { fill: var(--accent); }
  .recovery .mark { fill: var(--muted); }
  .end-name { font-family: var(--font-node-name); font-weight: 600; font-size: 20px; fill: var(--ink); }
  .end-sub { font-family: var(--font-node-name); font-size: 16px; fill: var(--muted); }
  .region { font-family: var(--font-title); font-size: calc(28px * var(--title-scale)); font-style: italic; fill: var(--muted); }
  .condition { font-family: var(--font-node-name); font-size: 16px; fill: var(--ink); }
  .condition-key { font-family: var(--font-sublabel); font-size: 13px; letter-spacing: 0.12em; text-transform: uppercase; fill: var(--muted); }
  .callout { font-family: var(--font-title); font-style: italic; font-size: calc(24px * var(--title-scale)); fill: var(--ink); }
  .leader { fill: none; stroke: var(--muted); stroke-width: var(--stroke-default); }
  .note { font-family: var(--font-sublabel); font-size: 13px; letter-spacing: 0.1em; text-transform: uppercase; fill: var(--muted); }
</style>
<g data-claim="zone-map">
  <path class="axis" d="M${X0} ${TOP + 8} L${X0} ${AXIS_Y} L${X1 + 8} ${AXIS_Y}"/>
  <path class="axis-head" d="M${X0} ${TOP} L${X0 - 6} ${TOP + 12} L${X0 + 6} ${TOP + 12} Z"/>
  <path class="axis-head" d="M${X1 + 16} ${AXIS_Y} L${X1 + 4} ${AXIS_Y - 6} L${X1 + 4} ${AXIS_Y + 6} Z"/>
  <text class="eyebrow" x="${X0 + 16}" y="${TOP + 12}">Adjustment capacity</text>
  <text class="eyebrow" x="${X1}" y="${AXIS_Y + 28}" text-anchor="end">Time</text>
  <text class="region" x="${round(x(0.5))}" y="${AXIS_Y - 20}">Contraction risk</text>
</g>
<g data-claim="zone-moves">
  <text class="zone-name" x="${X0 + 16}" y="${TOP + 172}">Sustainable zone</text>
  <text class="zone-sub" x="${X0 + 16}" y="${TOP + 198}">moves with the economy</text>
</g>
<g clip-path="url(#${slug}-reveal)">
  <g data-claim="zone-moves">
    <path class="band-3" d="${strip(96, 144)}"/>
    <path class="band-2" d="${strip(48, 96)}"/>
    <path class="band-1" d="${strip(0, 48)}"/>
  </g>
  <path class="edge" data-claim="brief-zone-condition" d="${trace(edge, 0, 1)}"/>
  <g class="timely" data-claim="zone-timely"><path class="path" d="${trace(timely, 0, 1)}"/></g>
  <g class="recovery" data-claim="zone-recovery"><path class="path" d="${trace(recovery, BRANCH, 1)}"/></g>
  <g class="delayed" data-claim="zone-delayed"><path class="path" d="${trace(delayed, 0, 1)}"/></g>
</g>
<g data-claim="brief-zone-condition" data-appear="${at(0.3)}">
  <path class="leader" d="M${round(x(0.12))} ${round(edge(0.12) + 4)} L${round(x(0.12))} ${round(edge(0.12) + 18)}"/>
  <text class="condition-key" x="${round(x(0.12)) - 8}" y="${round(edge(0.12) + 36)}">The edge holds while</text>
  <text class="condition" x="${round(x(0.12)) - 8}" y="${round(edge(0.12) + 56)}">re-employment, demand creation and income</text>
  <text class="condition" x="${round(x(0.12)) - 8}" y="${round(edge(0.12) + 76)}">support keep pace with displacement</text>
</g>
<g class="timely" data-claim="zone-timely">
  ${dot('start', 0, timely, 6)}
  <g data-appear="${at(1)}">${dot('end', 1, timely)}${endLabel('', ends.timely, 'Timely adjustment', 'stays in the zone')}</g>
</g>
<g class="delayed" data-claim="zone-delayed">
  <g data-appear="${at(breach)}">
    ${dot('mark', breach, delayed, 7)}
    <path class="leader" d="M${bx + 8} ${by + 8} L${bx + 40} ${by + 52}"/>
    <text class="callout" x="${bx + 48}" y="${by + 76}">Displacement outruns reabsorption</text>
  </g>
  <g data-appear="${at(1)}">${dot('end', 1, delayed)}${endLabel('', ends.delayed, 'Delayed response', 'leaves the zone')}</g>
</g>
<g class="recovery" data-claim="zone-recovery">
  <g data-appear="${at(reentry)}">${dot('mark', reentry, recovery, 7)}</g>
  <g data-appear="${at(1)}">${dot('end', 1, recovery)}${endLabel('', ends.recovery, 'Recovery', 're-enters after the breach')}</g>
</g>
<text class="note" data-claim="zone-no-scale" x="0" y="${H - 6}">Conceptual map · no measured scales or calibrated thresholds · positions are illustrative</text>
</svg>`;
  return { slug, eyebrow: 'Balance · conceptual', heading: 'The sustainable zone moves with the economy', svg };
}

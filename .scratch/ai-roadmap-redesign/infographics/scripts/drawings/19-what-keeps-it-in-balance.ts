/**
 * Page 19, "What keeps AI disruption in balance": the still of the balance drawing, written to
 * diagrams/19-what-keeps-it-in-balance.html. It redraws every part and relation of the owner's image
 * (image.png) in the set's identity; the part-by-part comparison is in issues/10-balance-drawing.md.
 *
 * Made with the diagram-design skill's loop type (references/type-loop.md), twice: each feedback loop is a ring
 * of stations clockwise from the top, joined by same-radius circular arcs that end on the stations' edges. The
 * image gives each loop three stations and no hub, so the type's five-station floor and its hub with write-back
 * spokes are not used: an import never invents a component. The centre of a ring names the loop and its kind
 * (R reinforces, B balances). Everything between the rings is a flow of boxes joined by straight or
 * rounded right-angle connectors. It passes the skill's self_check.py and verify_geometry.py.
 *
 * The still is the scale at rest, level. The scale's solids carry data-solid: the 3D drawing lays this <svg>
 * over its canvas with them hidden and draws the scale itself (src/three/Drawing3D.tsx). The parts, words and
 * claim ids come from src/pages/what-keeps-it-in-balance/balance.ts, which the 3D drawing reads too. The 3D
 * drawing finds its parts by data-pathway (a residual the owner can choose), data-pan (what moves with a pan)
 * and data-loop (a ring its tokens run round).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Ledger } from '../../src/ledger.ts';
import { claimIn } from '../../src/ledger.ts';
import { BOTTLENECK, BUNDLE, CONDITIONAL, ELEVATION, EQUILIBRIUM, LOOPS, MARK, NOTES, panCentre, PATHWAYS, PIVOT, project, RESIDUALS, RING, SCALE, SIDE, stationCentre, VIEW } from '../../src/pages/what-keeps-it-in-balance/balance.ts';
import type { Loop } from '../../src/pages/what-keeps-it-in-balance/balance.ts';

type Tools = { ledger: Ledger; featureDir: string; standalone: (eyebrow: string, heading: string, svg: string) => string; escape: (text: string) => string };
type Plan = { pages: { number: number; id: string }[] };

const f = (value: number): string => String(Math.round(value * 100) / 100);
/** Snaps to the 4px grid. */
const grid = (value: number): number => Math.round(value / 4) * 4;

/** An estimate of a run's width, for laying out rows of icons and words: sans at 0.5 em, mono at 0.6 em. */
const width = (text: string, size: number, mono = false): number => text.length * size * (mono ? 0.6 : 0.5);

/** Line icons on a 16 × 16 box, drawn with the current stroke. */
const ICONS: Record<string, string> = {
  automation: '<circle cx="8" cy="8" r="4.5"/><circle cx="8" cy="8" r="1.5"/><path d="M8 1v2.5M8 12.5V15M1 8h2.5M12.5 8H15M3.05 3.05l1.77 1.77M11.18 11.18l1.77 1.77M3.05 12.95l1.77-1.77M11.18 4.82l1.77-1.77"/>',
  augmentation: '<circle cx="6" cy="5" r="2.5"/><path d="M1.5 14c0-3 2-5 4.5-5s4.5 2 4.5 5M13 2v4M11 4h4"/>',
  redesign: '<rect x="1" y="2" width="5" height="4"/><rect x="10" y="2" width="5" height="4"/><rect x="5.5" y="10" width="5" height="4"/><path d="M6 4h4M12.5 6v6h-2"/>',
  vacancies: '<rect x="2" y="5" width="12" height="8" rx="1"/><path d="M6 5V3h4v2"/>',
  skills: '<path d="M1 6l7-3 7 3-7 3zM4 7.5V11c2 1.5 6 1.5 8 0V7.5"/>',
  location: '<path d="M8 15s-4.5-4.5-4.5-8a4.5 4.5 0 0 1 9 0c0 3.5-4.5 8-4.5 8z"/><circle cx="8" cy="7" r="1.5"/>',
  wages: '<circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="2.5"/>',
  time: '<circle cx="8" cy="8" r="6"/><path d="M8 4.5V8l2.5 1.5"/>',
};
const icon = (name: string, x: number, y: number): string => `<g class="icon" transform="translate(${f(x)} ${f(y)})">${ICONS[name] ?? ''}</g>`;

/** A row of icons with their words, centred on cx, its text baseline at y. `after` is appended to an item's words. */
function iconRow(items: readonly { icon: string; text: string; after?: { text: string; markup: (x: number) => string } }[], cx: number, y: number, escape: Tools['escape']): string {
  const GAP = 20;
  const widths = items.map((item) => 16 + 6 + width(item.text, 14) + (item.after ? 8 + width(item.after.text, 13, true) : 0));
  let x = cx - (widths.reduce((sum, each) => sum + each, 0) + GAP * (items.length - 1)) / 2;
  return items
    .map((item, i) => {
      const start = x;
      x += (widths[i] ?? 0) + GAP;
      const words = `<text class="way" x="${f(start + 22)}" y="${y}">${escape(item.text)}</text>`;
      return `${icon(item.icon, start, y - 12)}${words}${item.after ? item.after.markup(start + 22 + width(item.text, 14) + 8) : ''}`;
    })
    .join('\n');
}

/** A standing figure, its feet at (cx, base). */
const person = (cx: number, base: number, h: number): string => {
  const w = h * 0.24;
  const r = h * 0.17;
  return `<circle cx="${f(cx)}" cy="${f(base - h + r)}" r="${f(r)}"/><path d="M${f(cx - w)} ${f(base)} V${f(base - h * 0.42)} a${f(w)} ${f(w)} 0 0 1 ${f(2 * w)} 0 V${f(base)} Z"/>`;
};

/** The angles at which a ring leaves a station's box (after its centre, clockwise) and enters it (before). */
function ringGate(loop: Loop, k: number): { exit: number; entry: number } {
  const [sx, sy] = stationCentre(loop, k);
  const [x0, y0] = [grid(sx - RING.stationWidth / 2), grid(sy - RING.stationHeight / 2)];
  const inside = (angle: number): boolean => {
    const [x, y] = [loop.centre.x + RING.radius * Math.cos(angle), loop.centre.y + RING.radius * Math.sin(angle)];
    return x >= x0 && x <= x0 + RING.stationWidth && y >= y0 && y <= y0 + RING.stationHeight;
  };
  const theta = -Math.PI / 2 + (k * 2 * Math.PI) / loop.stations.length;
  const walk = (step: number): number => {
    let angle = theta;
    while (inside(angle + step)) angle += step;
    return angle + step / 2;
  };
  return { exit: walk(0.0005), entry: walk(-0.0005) };
}

export function whatKeepsItInBalance({ ledger, featureDir, standalone, escape }: Tools): string {
  const slug = '19-what-keeps-it-in-balance';
  const plan = JSON.parse(readFileSync(path.join(featureDir, 'page-plan.json'), 'utf8')) as Plan;
  /** A page's address in the page plan. */
  const address = (number: number): string => {
    const id = plan.pages.find((page) => page.number === number)?.id;
    if (!id) throw new Error(`The page plan has no page ${number}.`);
    return id;
  };
  // Every claim the drawing carries must be a ledger row that names page 19.
  const claims = [BUNDLE.claim, CONDITIONAL.claim, ...PATHWAYS.flatMap((key) => [RESIDUALS[key].claim, RESIDUALS[key].pan.claim, ...(RESIDUALS[key].pan.note ? [RESIDUALS[key].pan.note.claim] : [])]), EQUILIBRIUM.claim, BOTTLENECK.claim, ...LOOPS.flatMap((loop) => [loop.claim, loop.exit.claim]), ...NOTES.map((note) => note.claim), MARK.claim];
  for (const id of claims) if (!claimIn(ledger, id).pages.includes(19)) throw new Error(`The ledger row ${id} does not name page 19.`);

  /** A source mark inside the drawing: it opens the page that holds the evidence, by its address in the page plan. */
  const evidenceText = (pages: readonly number[]): string => pages.map((number) => `↗ page ${number}`).join('  ');
  const evidence = (pages: readonly number[], x: number, y: number, anchor: 'start' | 'middle' | 'end' = 'start'): string =>
    `<text class="evidence" data-chrome="refs" x="${f(x)}" y="${f(y)}" text-anchor="${anchor}">${pages.map((number) => `<a href="#${address(number)}">↗ page ${number}</a>`).join('<tspan dx="12"> </tspan>')}</text>`;

  // --- The flow down the middle -------------------------------------------------------------------------
  const CX = PIVOT.x;
  const bundle = { x: 604, y: 0, w: 520, h: 68 };
  const residual = { thin: { x: 340, y: 88, w: 360, h: 76 }, thick: { x: 1028, y: 88, w: 360, h: 76 } };
  const bottleneck = { x: 604, y: 524, w: 520, h: 76 };
  /** The x where a residual's connector comes down from the bundle, and where its arrow leaves for its pan. */
  const elbowX = { thin: 540, thick: 1188 };
  /** The marker's tip passes the path's end by this much, so the tip lands on the edge. */
  const TIP = 1.5;

  const pan = { thin: project(...panCentre(SIDE.thin, 0)), thick: project(...panCentre(SIDE.thick, 0)) };
  /** Below the lowest a pan swings. */
  const drainTop = 412;
  const drainX = { thin: 644, thick: 1084 };
  /** Above the highest a beam end swings. */
  const beamClear = 204;

  const connectors = `<g class="flow">
  <g data-claim="${BUNDLE.claim}">
    <path class="link" marker-end="url(#${slug}-arrow)" d="M${bundle.x} 34 H${elbowX.thin + 8} A8 8 0 0 0 ${elbowX.thin} 42 V${residual.thin.y - TIP}"/>
    <path class="link" marker-end="url(#${slug}-arrow)" d="M${bundle.x + bundle.w} 34 H${elbowX.thick - 8} A8 8 0 0 1 ${elbowX.thick} 42 V${residual.thick.y - TIP}"/>
  </g>
${PATHWAYS.map((key) => `  <line data-claim="${RESIDUALS[key].claim}" data-arrow="${key}" class="link" marker-end="url(#${slug}-arrow)" x1="${f(pan[key][0])}" y1="${residual[key].y + residual[key].h}" x2="${f(pan[key][0])}" y2="${beamClear - TIP}"/>`).join('\n')}
  <g data-claim="${BOTTLENECK.claim}">
${PATHWAYS.map((key) => `    <line class="link" marker-end="url(#${slug}-arrow)" x1="${drainX[key]}" y1="${drainTop}" x2="${drainX[key]}" y2="${bottleneck.y - TIP}"/>`).join('\n')}
  </g>
</g>`;

  // --- The two loops ------------------------------------------------------------------------------------
  const exitY = bottleneck.y + bottleneck.h / 2;
  const loops = LOOPS.map((loop) => {
    const { x: cx, y: cy } = loop.centre;
    const n = loop.stations.length;
    const boxes = loop.stations.map((_, k) => {
      const [sx, sy] = stationCentre(loop, k);
      return { x: grid(sx - RING.stationWidth / 2), y: grid(sy - RING.stationHeight / 2) };
    });
    const at = (angle: number): string => `${(cx + RING.radius * Math.cos(angle)).toFixed(3)} ${(cy + RING.radius * Math.sin(angle)).toFixed(3)}`;
    const focal = loop.letter === 'R';
    const marker = `${slug}-arrow${focal ? '-accent' : '-ink'}`;
    const arcs = loop.stations
      .map((_, k) => {
        const from = ringGate(loop, k).exit;
        const to = ringGate(loop, (k + 1) % n).entry - TIP / RING.radius;
        return `<path class="ring" marker-end="url(#${marker})" d="M${at(from)} A${RING.radius} ${RING.radius} 0 0 1 ${at(to)}"/>`;
      })
      .join('\n    ');
    // The bottleneck's exit on this loop's side, into the station marked as its entry.
    const entry = loop.stations.findIndex((station) => station.entry);
    const entryBox = boxes[entry];
    if (!entryBox) throw new Error(`The loop ${loop.key} has no entry station.`);
    const ex = entryBox.x + RING.stationWidth / 2;
    const left = cx < CX;
    const from = left ? bottleneck.x : bottleneck.x + bottleneck.w;
    const exit = `M${from} ${exitY} H${left ? ex + 8 : ex - 8} A8 8 0 0 ${left ? 1 : 0} ${ex} ${exitY - 8} V${entryBox.y + RING.stationHeight + TIP}`;
    const stations = loop.stations
      .map((station, k) => {
        const box = boxes[k];
        if (!box) return '';
        const mid = box.x + RING.stationWidth / 2;
        const first = box.y + RING.stationHeight / 2 - (station.lines.length - 1) * 8 + 4.5;
        return `<g class="station">
      <rect class="box" x="${box.x}" y="${box.y}" width="${RING.stationWidth}" height="${RING.stationHeight}"/>
      ${station.lines.map((line, i) => `<text class="step" x="${mid}" y="${f(first + i * 16)}" text-anchor="middle">${escape(line)}</text>`).join('')}
      ${station.evidence ? evidence(station.evidence, box.x + RING.stationWidth, box.y + RING.stationHeight + 20, 'end') : ''}
    </g>`;
      })
      .join('\n    ');
    // The loop's kind: its letter inside a turning arrow, as systems drawings mark a loop.
    const gy = cy - 62;
    const glyph = `<path class="turn" d="M${f(cx + 17 * Math.cos(-0.5))} ${f(gy + 17 * Math.sin(-0.5))} A17 17 0 1 1 ${f(cx + 17 * Math.cos(-1.3))} ${f(gy + 17 * Math.sin(-1.3))}"/><path class="turn-head" d="M${f(cx + 9)} ${f(gy - 20.5)} L${f(cx + 15.5)} ${f(gy - 13)} L${f(cx + 6)} ${f(gy - 11.5)} Z"/><text class="letter" x="${cx}" y="${gy + 9}" text-anchor="middle">${loop.letter}</text>`;
    const closingAngle = -Math.PI / 2 - Math.PI / n;
    const closing = loop.closing ? `<text class="callout" x="${f(cx + RING.radius * Math.cos(closingAngle) - 16)}" y="${f(cy + RING.radius * Math.sin(closingAngle) - 4)}" text-anchor="end">${escape(loop.closing)}</text>` : '';
    return `<g class="loop ${loop.key}${focal ? ' focal' : ''}">
  <g data-claim="${loop.exit.claim}">
    <path class="link" marker-end="url(#${slug}-arrow)" d="${exit}"/>
    <text class="callout" x="${f((from + ex) / 2)}" y="${exitY - 14}" text-anchor="middle">${escape(loop.exit.text)}</text>
  </g>
  <g data-claim="${loop.claim}" data-loop="${loop.key}" data-kind="${loop.letter}" data-cx="${cx}" data-cy="${cy}" data-r="${RING.radius}">
    ${arcs}
    <g data-loop-tokens="" aria-hidden="true"></g>
    ${stations}
    ${glyph}
    ${loop.name.map((line, i) => `<text class="loop-name" x="${cx}" y="${cy - 20 + i * 19}" text-anchor="middle">${escape(line)}</text>`).join('')}
    ${closing}
  </g>
</g>`;
  }).join('\n');

  // --- The boxes of the flow ----------------------------------------------------------------------------
  const bundleBox = `<g class="node" data-claim="${BUNDLE.claim}">
  <rect class="box" x="${bundle.x}" y="${bundle.y}" width="${bundle.w}" height="${bundle.h}"/>
  <text class="name" x="${CX}" y="${bundle.y + 28}" text-anchor="middle">${escape(BUNDLE.name)}</text>
  ${iconRow(BUNDLE.ways.map((way) => ({ icon: way.icon, text: way.text, ...('evidence' in way ? { after: { text: evidenceText(way.evidence), markup: (x: number) => evidence(way.evidence, x, bundle.y + 52) } } : {}) })), CX, bundle.y + 52, escape)}
</g>
<g data-claim="${CONDITIONAL.claim}">
  ${CONDITIONAL.lines.map((line, i) => `<text class="callout" x="${elbowX.thin - 16}" y="${30 + i * 20}" text-anchor="end">${escape(line)}</text>`).join('')}
  ${CONDITIONAL.lines.map((line, i) => `<text class="callout" x="${elbowX.thick + 16}" y="${30 + i * 20}">${escape(line)}</text>`).join('')}
</g>`;

  const residualBoxes = PATHWAYS.map((key) => {
    const box = residual[key];
    const part = RESIDUALS[key];
    const mid = box.x + box.w / 2;
    const marked = part.evidence.length > 0;
    return `<g class="node pathway" data-pathway="${key}" data-claim="${part.claim}">
  <rect class="box" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/>
  <text class="name" x="${mid}" y="${box.y + (marked ? 26 : 32)}" text-anchor="middle">${escape(part.name)}</text>
  <text class="sub" x="${mid}" y="${box.y + (marked ? 46 : 54)}" text-anchor="middle">${escape(part.sub)}</text>
  ${marked ? evidence(part.evidence, mid, box.y + 65, 'middle') : ''}
</g>`;
  }).join('\n');

  const bottleneckBox = `<g class="node meet" data-claim="${BOTTLENECK.claim}">
  <rect class="box" x="${bottleneck.x}" y="${bottleneck.y}" width="${bottleneck.w}" height="${bottleneck.h}"/>
  <text class="name" x="${CX}" y="${bottleneck.y + 30}" text-anchor="middle">${escape(BOTTLENECK.name)}</text>
  ${iconRow(BOTTLENECK.sets, CX, bottleneck.y + 56, escape)}
</g>`;

  // --- The scale ----------------------------------------------------------------------------------------
  const ry = (radius: number): number => radius * Math.sin(ELEVATION);
  /** An upright cylinder as its side and its upper face, the upper face's centre at (x, y), drawn `tall` high. */
  const cylinder = (cls: string, x: number, y: number, radius: number, tall: number): string =>
    `<path class="${cls} side" d="M${f(x - radius)} ${f(y)} V${f(y + tall)} A${radius} ${f(ry(radius))} 0 0 0 ${f(x + radius)} ${f(y + tall)} V${f(y)} Z"/><ellipse class="${cls} top" cx="${f(x)}" cy="${f(y)}" rx="${radius}" ry="${f(ry(radius))}"/>`;
  const [, baseTop] = project(0, -SCALE.column, 0);
  const [, baseBottom] = project(0, -SCALE.column - SCALE.baseThickness, 0);
  const [, panBottom] = project(0, -SCALE.hang - SCALE.panThickness, 0);
  const panTall = panBottom - (PIVOT.y + 112);
  const half = SCALE.beamThickness / 2;
  const solids = `<g data-solid="" data-claim="bal-scale" class="scale">
  ${cylinder('base', CX, baseTop, SCALE.baseRadius, baseBottom - baseTop)}
  <rect class="column" x="${CX - SCALE.columnRadius}" y="${PIVOT.y}" width="${SCALE.columnRadius * 2}" height="${f(baseTop - PIVOT.y)}"/>
${PATHWAYS.map((key) => {
  const [px, py] = pan[key];
  const end = project(SIDE[key] * SCALE.arm, 0, 0);
  return `  <path class="chain" d="M${f(end[0])} ${f(end[1])} L${f(px - SCALE.panRadius)} ${f(py)} M${f(end[0])} ${f(end[1])} L${f(px + SCALE.panRadius)} ${f(py)}"/>
  ${cylinder('pan', px, py, SCALE.panRadius, panTall)}`;
}).join('\n')}
  <rect class="beam" x="${CX - SCALE.arm}" y="${PIVOT.y - half}" width="${SCALE.arm * 2}" height="${SCALE.beamThickness}"/>
  <circle class="finial" cx="${CX}" cy="${PIVOT.y}" r="${SCALE.finialRadius}"/>
</g>`;

  // What stands on a pan and what names it: these move with the pan in the 3D drawing.
  const pans = PATHWAYS.map((key) => {
    const [px, py] = pan[key];
    const part = RESIDUALS[key].pan;
    const side = SIDE[key];
    const labelX = px + side * (SCALE.panRadius + 16);
    const anchor = side === -1 ? 'end' : 'start';
    const top = part.note ? py - 12 : py - 4;
    const people = `<g class="people">${person(px - 34, py + 2, 30)}${person(px - 14, py + 4, 38)}${person(px + 6, py + 2, 30)}</g>`;
    // Displacement pressure: income falling. Employment anchors: an anchor.
    const sign =
      key === 'thin'
        ? `<g class="sign"><ellipse cx="${f(px + 40)}" cy="${f(py)}" rx="10" ry="3.5"/><ellipse cx="${f(px + 40)}" cy="${f(py - 6)}" rx="10" ry="3.5"/><path d="M${f(px + 40)} ${f(py - 38)} V${f(py - 18)} M${f(px + 34)} ${f(py - 24)} L${f(px + 40)} ${f(py - 17)} L${f(px + 46)} ${f(py - 24)}"/></g>`
        : `<g class="sign"><circle cx="${f(px + 40)}" cy="${f(py - 30)}" r="3.5"/><path d="M${f(px + 40)} ${f(py - 26.5)} V${f(py + 2)} M${f(px + 33)} ${f(py - 20)} H${f(px + 47)} M${f(px + 27)} ${f(py - 8)} C${f(px + 27)} ${f(py - 1)} ${f(px + 33)} ${f(py + 2)} ${f(px + 40)} ${f(py + 2)} C${f(px + 47)} ${f(py + 2)} ${f(px + 53)} ${f(py - 1)} ${f(px + 53)} ${f(py - 8)}"/></g>`;
    return `<g data-pan="${key}">
  ${people}
  ${sign}
  <g data-claim="${part.claim}">${part.name.map((line, i) => `<text class="pan-name" x="${f(labelX)}" y="${f(top + i * 20)}" text-anchor="${anchor}">${escape(line)}</text>`).join('')}</g>
  ${part.note ? `<g data-claim="${part.note.claim}">${part.note.lines.map((line, i) => `<text class="sub" x="${f(labelX)}" y="${f(top + 40 + i * 16)}" text-anchor="${anchor}">${escape(line)}</text>`).join('')}</g>` : ''}
</g>`;
  }).join('\n');

  const equilibrium = `<g data-claim="${EQUILIBRIUM.claim}">
  <text class="rest" x="${CX}" y="468" text-anchor="middle">${escape(EQUILIBRIUM.name)}</text>
  <text class="sub" x="${CX}" y="492" text-anchor="middle">${escape(EQUILIBRIUM.holds)}</text>
</g>`;

  // --- The image's two notes and its mark ---------------------------------------------------------------
  const noteY = VIEW.height - 12;
  const [first, second] = NOTES;
  if (!first || !second) throw new Error('The balance drawing has two notes.');
  const notes = `<line class="rule" x1="0" y1="${noteY - 28}" x2="${VIEW.width}" y2="${noteY - 28}"/>
<circle class="bullet" cx="4" cy="${noteY - 4}" r="2"/><text class="note" x="14" y="${noteY}" data-claim="${first.claim}">${escape(first.text)}</text>
<circle class="bullet" cx="544" cy="${noteY - 4}" r="2"/><text class="note" x="554" y="${noteY}" data-claim="${second.claim}">${escape(second.text)}</text>
<text class="mark" x="${VIEW.width}" y="${noteY}" text-anchor="end" data-claim="${MARK.claim}">${escape(MARK.text)}</text>`;

  const mix = (share: number): string => `color-mix(in srgb, var(--ink) ${share}%, var(--paper))`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW.width} ${VIEW.height}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">What keeps AI disruption in balance</title>
<desc id="${slug}-desc">A conceptual framework: AI changes the task bundle, leaving a thin or a thick human residual; these add displacement pressure or employment anchors to the two pans of a scale that rests on sustainable dynamic equilibrium; both pans drain into the reabsorption bottleneck, whose insufficient exit feeds the reinforcing contraction loop and whose sufficient exit feeds the balancing response loop.</desc>
<defs>
  <marker id="${slug}-arrow" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="9" refX="10.5" refY="4.5" orient="auto"><polygon class="head" points="0 0, 12 4.5, 0 9"/></marker>
  <marker id="${slug}-arrow-ink" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="9" refX="10.5" refY="4.5" orient="auto"><polygon class="head ink" points="0 0, 12 4.5, 0 9"/></marker>
  <marker id="${slug}-arrow-accent" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="9" refX="10.5" refY="4.5" orient="auto"><polygon class="head accent" points="0 0, 12 4.5, 0 9"/></marker>
</defs>
<style>
  .head { fill: var(--muted); }
  .head.ink { fill: var(--ink); }
  .head.accent { fill: var(--accent); }
  .link { fill: none; stroke: var(--muted); stroke-width: 1.6; }
  .box { fill: var(--paper); stroke: var(--ink); stroke-width: var(--stroke-strong); rx: var(--radius-md); }
  /* Where both pathways meet: the one box with a ground and a heavier line. */
  .meet .box { fill: var(--paper-2); stroke-width: 2; }
  .name { font-family: var(--font-node-name); font-weight: 600; font-size: 18px; fill: var(--ink); }
  .sub, .way { font-family: var(--font-node-name); font-size: 14px; fill: var(--muted); }
  .way { fill: var(--ink); }
  .icon { fill: none; stroke: var(--ink); stroke-width: 1.2; stroke-linecap: round; stroke-linejoin: round; }
  .callout { font-family: var(--font-title); font-style: italic; font-size: calc(18px * var(--title-scale)); fill: var(--ink); }
  /* A source mark inside the drawing: the link token, as the page's own source marks. */
  .evidence { font-family: var(--font-sublabel); font-size: 13px; fill: var(--link); }
  .evidence a { fill: var(--link); text-decoration: underline; }
  /* The loops. The balancing response is drawn in ink; the reinforcing contraction is the one focal element. */
  .ring { fill: none; stroke: var(--ink); stroke-width: 2; }
  .focal .ring { stroke: var(--accent); stroke-width: 3; }
  .token { fill: var(--ink); }
  .focal .token { fill: var(--accent); }
  .step { font-family: var(--font-node-name); font-weight: 600; font-size: 14px; fill: var(--ink); }
  .loop-name { font-family: var(--font-sublabel); font-size: 13px; letter-spacing: 0.1em; text-transform: uppercase; fill: var(--ink); }
  .letter { font-family: var(--font-title); font-size: calc(26px * var(--title-scale)); fill: var(--ink); }
  .turn { fill: none; stroke: var(--ink); stroke-width: 1.6; }
  .turn-head { fill: var(--ink); }
  .focal .letter, .focal .turn-head { fill: var(--accent); }
  .focal .turn { stroke: var(--accent); }
  /* The scale, lit from above: each solid's upper face lighter than its side. */
  .scale .side, .scale .top, .beam, .column, .finial { stroke: var(--ink); stroke-width: var(--stroke-strong); stroke-linejoin: round; }
  .base.top { fill: ${mix(22)}; }
  .base.side { fill: ${mix(55)}; }
  .pan.top { fill: ${mix(10)}; }
  .pan.side { fill: ${mix(45)}; }
  .beam, .column, .finial { fill: ${mix(70)}; }
  .chain { fill: none; stroke: var(--muted); stroke-width: 1.2; }
  .people { fill: var(--muted); }
  .sign { fill: none; stroke: var(--ink); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  .pan-name { font-family: var(--font-node-name); font-weight: 600; font-size: 17px; fill: var(--ink); }
  .rest { font-family: var(--font-title); font-size: calc(28px * var(--title-scale)); fill: var(--ink); }
  .rule { stroke: var(--rule-solid); stroke-width: var(--stroke-default); }
  .bullet { fill: var(--muted); }
  .note { font-family: var(--font-node-name); font-size: 14px; fill: var(--ink); }
  .mark { font-family: var(--font-sublabel); font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; fill: var(--muted); }
</style>
${connectors}
${loops}
${bundleBox}
${residualBoxes}
${bottleneckBox}
${solids}
${pans}
${equilibrium}
${notes}
</svg>`;
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Balance · conceptual', 'What keeps AI disruption in balance', svg));
  return slug;
}

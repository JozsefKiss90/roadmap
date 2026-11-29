/**
 * Page 3, "A few inputs sit under every agent": the still of the AI stack, written to
 * diagrams/03-few-inputs-under-everything.html.
 *
 * Made with the diagram-design skill's exploded axonometric type (references/type-exploded.md): 2:1 dimetric
 * projection through one function, parts listed bottom to top, tooling and data sharing a level, one equal gap,
 * one label column with horizontal leaders from each part's right extreme, one focal part, dashed trace lines,
 * and the type's metadata contract (data-exploded, data-part, data-rect, data-z, data-t, data-level), so the
 * skill's scripts/verify-exploded.py can reproject every silhouette. It also passes the skill's
 * self_check.py and verify_geometry.py.
 *
 * The still is the stack pulled apart: the frame the 3D drawing comes to rest on. Its solids carry data-solid:
 * the 3D drawing lays this <svg> over its canvas with them hidden, and keeps the words (src/three/Drawing3D.tsx). Its parts, words and claim ids
 * come from src/pages/few-inputs-under-everything/stack.ts, which the 3D drawing reads too.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Ledger } from '../../src/ledger.ts';
import { ACROSS, anchor, ATTRIBUTION, GAP, iso, labelY, levelZ, parts, THICKNESS, VIEW } from '../../src/pages/few-inputs-under-everything/stack.ts';
import type { Line, Part } from '../../src/pages/few-inputs-under-everything/stack.ts';

type Tools = { ledger: Ledger; featureDir: string; standalone: (eyebrow: string, heading: string, svg: string) => string; escape: (text: string) => string };

const f = (value: number): string => String(Math.round(value * 100) / 100);
const point = ([x, y]: [number, number]): string => `${f(x)} ${f(y)}`;

/**
 * A slab with a square-cornered footprint (r = 0), as the skill's axonometry.py draws it: the corners at outline
 * angles 135 (left), 45 (front), -45 (right) and 225 (back), each written once per side it joins.
 */
function prism([x0, y0, x1, y1]: Part['rect'], z0: number, z1: number) {
  const p = (x: number, y: number, z: number) => point(iso(x, y, z, VIEW.ox, VIEW.oy));
  const left = (z: number) => p(x0, y1, z);
  const front = (z: number) => p(x1, y1, z);
  const right = (z: number) => p(x1, y0, z);
  const back = (z: number) => p(x0, y0, z);
  return {
    top: `M ${front(z1)} L ${left(z1)} L ${back(z1)} L ${right(z1)} L ${front(z1)} Z`,
    left: `M ${left(z1)} L ${front(z1)} L ${front(z0)} L ${left(z0)} Z`,
    right: `M ${front(z1)} L ${right(z1)} L ${right(z0)} L ${front(z0)} Z`,
    // walk(135 → 315) at the top, then walk(-45 → 135) at the bottom; with r = 0 each corner repeats once.
    silhouette: `M ${left(z1)} L ${left(z1)} L ${back(z1)} L ${back(z1)} L ${right(z1)} L ${right(z1)} L ${right(z0)} L ${right(z0)} L ${front(z0)} L ${front(z0)} L ${left(z0)} L ${left(z0)} Z`,
    edge: `M ${left(z1)} L ${front(z1)} L ${right(z1)} M ${front(z1)} L ${front(z0)}`,
  };
}

/** A line of words as SVG text content, its value (if any) in a tspan the check can read. */
function words(line: Line, escape: Tools['escape']): string {
  if (line.value === undefined) return escape(line.text);
  const shown = `${line.value}%`;
  const [before, after] = line.text.split(shown);
  return `${escape(before ?? '')}<tspan data-value="${line.value}">${shown}</tspan>${escape(after ?? '')}`;
}

export function fewInputsUnderEverything({ ledger, featureDir, standalone, escape }: Tools): string {
  const slug = '03-few-inputs-under-everything';
  const stack = parts(ledger);
  const top = levelZ(Math.max(...stack.map((part) => part.level)), GAP);

  // Paint order: bottom level first; inside a level, the part farther back (smaller x + y) first.
  const painted = [...stack].sort((a, b) => a.level - b.level || a.rect[0] + a.rect[1] - (b.rect[0] + b.rect[1]));
  const drawn = painted.map((part) => {
    const z = levelZ(part.level, GAP);
    const faces = prism(part.rect, z, z + THICKNESS);
    const [ax, ay] = anchor(part, GAP);
    const y = labelY(part);
    const focal = part.focal ? ' focal' : '';
    return `<g class="part${focal}" data-part="${part.key}" data-name="${escape(part.name)}" data-rect="${part.rect.join(' ')} 0" data-z="${z}" data-t="${THICKNESS}" data-level="${part.level}"${part.focal ? ' data-focal' : ''}>
  <path data-role="silhouette" data-solid class="base" d="${faces.silhouette}"/>
  <path data-solid class="face top" d="${faces.top}"/>
  <path data-solid class="face left" d="${faces.left}"/>
  <path data-solid class="face right" d="${faces.right}"/>
  <path data-solid class="edge" d="${faces.edge}"/>
  <path data-solid class="outline" d="${faces.silhouette}"/>
  <g data-role="label">
    <circle class="dot" cx="${f(ax - 6)}" cy="${f(ay)}" r="2"/>
    <line data-role="leader" class="leader" x1="${f(ax)}" y1="${f(ay)}" x2="${VIEW.column - 12}" y2="${f(ay)}"/>
    <text data-role="name" class="name" x="${VIEW.column}" y="${f(y + 5)}">${escape(part.name)}</text>
    <text class="holds" x="${VIEW.column}" y="${f(y + 25)}" data-claim="${part.holds.claim}">${words(part.holds, escape)}</text>
    <text class="control" x="${VIEW.column}" y="${f(y + 43)}" data-claim="${part.control.claim}">${words(part.control, escape)}</text>
  </g>
</g>`;
  });

  // Trace lines through the bottom part's left and right extremes, up to the underside of the top part.
  const bottom = stack.find((part) => part.level === 0);
  if (!bottom) throw new Error('The stack has no bottom part.');
  const traces = [iso(bottom.rect[0], bottom.rect[3], 0, VIEW.ox, VIEW.oy), iso(bottom.rect[2], bottom.rect[1], 0, VIEW.ox, VIEW.oy)]
    .map(([x, y]) => `<line data-role="trace" data-solid class="trace" x1="${f(x)}" y1="${f(y)}" x2="${f(x)}" y2="${f(y - top)}"/>`)
    .join('\n');

  const across = ACROSS.map((line, i) => `<text class="across" x="${VIEW.across}" y="${232 + i * 28}" data-claim="${line.claim}">${words(line, escape)}</text>`).join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW.width} ${VIEW.height}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">The AI stack, pulled apart</title>
<desc id="${slug}-desc">The AI stack of the OECD competition paper's figure 3 as an exploded view: physical inputs, compute, tooling beside data, model, and application software where agentic AI systems sit, each labelled with what it holds and who holds it as far as the paper says, with governance, skills and research, and financing across every layer.</desc>
<style>
  /*
   * type-exploded.md's faces, lit from the top left: an opaque base in the paper's colour, so a part hides what
   * stands behind it, and ink (accent on the focal part) over it at the type's shares.
   */
  .base { fill: var(--paper); }
  .face { stroke: color-mix(in srgb, var(--ink) 55%, var(--paper)); stroke-width: var(--stroke-thin); stroke-linejoin: round; }
  .face.top { fill: none; }
  .face.left { fill: var(--ink); fill-opacity: 0.07; }
  .face.right { fill: var(--ink); fill-opacity: 0.15; }
  .focal .face.top { fill: var(--accent); fill-opacity: 0.1; }
  .focal .face.left { fill: var(--accent); fill-opacity: 0.2; }
  .focal .face.right { fill: var(--accent); fill-opacity: 0.32; }
  .edge { fill: none; stroke: color-mix(in srgb, var(--ink) 55%, var(--paper)); stroke-width: var(--stroke-thin); }
  .outline { fill: none; stroke: var(--ink); stroke-width: var(--stroke-strong); stroke-linejoin: round; }
  .focal .outline { stroke: var(--accent); }
  .trace { stroke: var(--ink); stroke-opacity: 0.3; stroke-width: var(--stroke-thin); stroke-dasharray: 4 3; }
  .dot { fill: var(--ink); }
  .leader { stroke: var(--ink); stroke-opacity: 0.4; stroke-width: var(--stroke-thin); }
  .focal .dot { fill: var(--accent); }
  .focal .leader { stroke: var(--accent); stroke-opacity: 1; }
  .name { font-family: var(--font-node-name); font-weight: 600; font-size: 18px; fill: var(--ink); }
  .holds { font-family: var(--font-sublabel); font-size: 15px; letter-spacing: 0.02em; fill: var(--muted); }
  .control { font-family: var(--font-node-name); font-size: 15px; fill: var(--ink); }
  .focal .control { fill: var(--accent); font-weight: 600; }
  .across-title { font-family: var(--font-title); font-size: calc(24px * var(--title-scale)); fill: var(--ink); }
  .across { font-family: var(--font-node-name); font-size: 15px; fill: var(--muted); }
  .note { font-family: var(--font-node-name); font-size: 15px; fill: var(--muted); }
</style>
${traces}
<g data-exploded data-origin="${VIEW.ox} ${VIEW.oy}" data-gap="${GAP}">
${drawn.join('\n')}
</g>
<text class="across-title" x="${VIEW.across}" y="196">Across every layer</text>
${across}
<text class="note" x="${VIEW.across}" y="${VIEW.height - 12}" data-claim="${ATTRIBUTION.claim}">${escape(ATTRIBUTION.text)}</text>
</svg>`;
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Shift · conceptual', 'The AI stack, pulled apart', svg));
  return slug;
}

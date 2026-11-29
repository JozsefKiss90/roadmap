/**
 * Page 7, "The visible exposure is a fifth of the whole": the still of the iceberg, written to
 * diagrams/07-visible-is-a-fifth.html.
 *
 * Made with the diagram-design skill. The iceberg follows its exploded axonometric type
 * (references/type-exploded.md) in projection (2:1 dimetric through one function), in its faces (an opaque
 * tint over paper, lit from the top left, never outline only), in its one label column with horizontal leaders
 * from each part's right extreme, and in its one focal part. It is a declared variant in two ways: the two parts
 * are faceted solids, not rounded prisms, because the object is an iceberg; and they are parted by the water
 * surface, not pulled apart. Beside it, the two shares are drawn once more as lengths in a stacked bar
 * (references/type-bar.md), because a length is read more surely than a volume. The file passes the skill's
 * self_check.py and verify_geometry.py.
 *
 * The still is the frame the 3D drawing comes to rest on. Its solids carry data-solid: the 3D drawing lays this
 * <svg> over its canvas with them hidden, and keeps the words (src/three/Drawing3D.tsx). Its parts, words and
 * claim ids come from src/pages/visible-is-a-fifth/iceberg.ts, which the 3D drawing reads too.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Ledger } from '../../src/ledger.ts';
import { BAR_UNIT, facesCamera, iceberg, iso, labelY, nearness, notes, SHEET, tone, TONES, VIEW } from '../../src/pages/visible-is-a-fifth/iceberg.ts';
import type { Line, Part, Vec } from '../../src/pages/visible-is-a-fifth/iceberg.ts';

type Tools = { ledger: Ledger; featureDir: string; standalone: (eyebrow: string, heading: string, svg: string) => string; escape: (text: string) => string };

const f = (value: number): string => String(Math.round(value * 100) / 100);
const at = (point: Vec): string => iso(point).map(f).join(' ');
const key = (point: Vec): string => point.map((value) => value.toFixed(3)).join(',');

/** A line of words as SVG text content, its value (if any) in a tspan the check can read. */
function words(line: Line, escape: Tools['escape']): string {
  if (!line.value) return escape(line.text);
  const [before, after] = line.text.split(line.value.shown);
  return `${escape(before ?? '')}<tspan data-value="${line.value.value}">${escape(line.value.shown)}</tspan>${escape(after ?? '')}`;
}

/** A part's faces the camera sees, farthest first, and the edges where the part turns away from the camera. */
function solids(part: Part): string {
  const seen = part.faces.filter((face) => face.drawn && facesCamera(face)).sort((a, b) => nearness(a) - nearness(b));
  const faces = seen.map((face) => `<path data-solid class="face t${tone(face)}" d="M ${face.points.map(at).join(' L ')} Z"/>`);
  // An edge is on the silhouette when one of its two faces is seen and the other is not. The ring at the surface
  // is drawn once, with the part above it.
  const edges = new Map<string, { ends: [Vec, Vec]; seen: number; all: number }>();
  for (const face of part.faces) {
    face.points.forEach((point, i) => {
      const next = face.points[(i + 1) % 3] as Vec;
      const id = [key(point), key(next)].sort().join(' ');
      const edge = edges.get(id) ?? { ends: [point, next], seen: 0, all: 0 };
      edge.all += 1;
      if (facesCamera(face)) edge.seen += 1;
      edges.set(id, edge);
    });
  }
  const rim = [...edges.values()].filter(({ ends, seen: count, all }) => all === 2 && count === 1 && !(part.key === 'hidden' && ends.every((end) => end[2] === 0)));
  const silhouette = `<path data-solid class="silhouette" d="${rim.map(({ ends }) => `M ${at(ends[0])} L ${at(ends[1])}`).join(' ')}"/>`;
  return `<g class="solid${part.focal ? ' focal' : ''}" data-solids="${part.key}">\n${faces.join('\n')}\n${silhouette}\n</g>`;
}

/** A part's label: a dot on its right extreme, a horizontal leader, and its name, share, money value and notes. */
function label(part: Part, escape: Tools['escape']): string {
  const [ax, ay] = iso(part.anchor);
  const y = labelY(part);
  const drops = { big: 44, unit: 22, body: 20 } as const;
  let baseline = y + 5;
  const lines = part.lines.map((line) => {
    baseline += drops[line.role];
    return `<text class="${line.role}" x="${VIEW.column}" y="${f(baseline)}" data-claim="${line.claim}">${words(line, escape)}</text>`;
  });
  return `<g class="part${part.focal ? ' focal' : ''}" data-part="${part.key}" data-name="${escape(part.name)}"${part.focal ? ' data-focal' : ''}>
  <g data-role="label">
    <circle class="dot" cx="${f(ax)}" cy="${f(ay)}" r="2"/>
    <line data-role="leader" class="leader" x1="${f(ax + 6)}" y1="${f(ay)}" x2="${VIEW.column - 12}" y2="${f(ay)}"/>
    <text data-role="name" class="name" x="${VIEW.column}" y="${f(y + 5)}">${escape(part.name)}</text>
    ${lines.join('\n    ')}
  </g>
</g>`;
}

export function visibleIsAFifth({ ledger, featureDir, standalone, escape }: Tools): string {
  const slug = '07-visible-is-a-fifth';
  const berg = iceberg(ledger);
  const scope = `[data-drawing="${slug}"]`;

  const sheet = ([[-SHEET, -SHEET, 0], [SHEET, -SHEET, 0], [SHEET, SHEET, 0], [-SHEET, SHEET, 0]] as Vec[]).map(at).join(' L ');

  // The two shares once more, as lengths on one scale: the visible share above the surface line, the hidden below.
  const barW = 28;
  const up = berg.visible.share * BAR_UNIT;
  const down = berg.hidden.share * BAR_UNIT;
  const bar = `<g class="bar">
  <text class="tag" x="${VIEW.bar}" y="${f(VIEW.oy - up - 16)}">SHARES TO SCALE</text>
  <rect class="segment" data-claim="ice-surface-share" x="${VIEW.bar}" y="${f(VIEW.oy - up)}" width="${barW}" height="${f(up)}"/>
  <rect class="segment focal" data-claim="ice-hidden-share" x="${VIEW.bar}" y="${VIEW.oy}" width="${barW}" height="${f(down)}"/>
  <text class="note" x="${VIEW.bar + barW + 12}" y="${f(VIEW.oy - up / 2 + 4)}">visible</text>
  <text class="note" x="${VIEW.bar + barW + 12}" y="${f(VIEW.oy + down / 2 + 4)}">hidden</text>
</g>`;

  const under = notes(ledger).map((line, i) => `<text class="note" x="40" y="${VIEW.height - 56 + i * 20}" data-claim="${line.claim}">${words(line, escape)}</text>`).join('\n');
  const tones = (['plain', 'focal'] as const)
    .flatMap((kind) => TONES[kind].map((share, i) => `  ${scope} ${kind === 'focal' ? '.focal ' : ''}.t${i} { fill: color-mix(in srgb, var(--${kind === 'focal' ? 'accent' : 'ink'}) ${f(share * 100)}%, var(--paper)); }`))
    .join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW.width} ${VIEW.height}" role="img" aria-labelledby="${slug}-title ${slug}-desc" data-drawing="${slug}">
<title id="${slug}-title">Visible and hidden exposure, as an iceberg</title>
<desc id="${slug}-desc">Project Iceberg's two exposure shares as one iceberg with volumes in proportion: the visible exposure of technology occupations, ${berg.visible.share}% of US wage value, above the surface, and the hidden exposure across administrative, financial and professional work, ${berg.hidden.share}%, below it. The index measures technical exposure, not displacement or adoption timing.</desc>
<style>
  /*
   * type-exploded.md's faces, lit from the top left: an opaque tint over paper (ink, accent on the focal part),
   * so a face hides what stands behind it. The water surface is a veil of paper over the part below it.
   */
${tones}
  ${scope} .face { stroke: color-mix(in srgb, var(--ink) 55%, var(--paper)); stroke-width: var(--stroke-thin); stroke-linejoin: round; }
  ${scope} .silhouette { fill: none; stroke: var(--ink); stroke-width: var(--stroke-strong); stroke-linecap: round; }
  ${scope} .focal .silhouette { stroke: var(--accent); }
  ${scope} .sheet { fill: var(--paper); fill-opacity: 0.55; stroke: color-mix(in srgb, var(--ink) 55%, var(--paper)); stroke-width: var(--stroke-thin); stroke-linejoin: round; }
  ${scope} .dot { fill: var(--ink); }
  ${scope} .leader { stroke: var(--ink); stroke-opacity: 0.4; stroke-width: var(--stroke-thin); }
  ${scope} .focal .dot { fill: var(--accent); }
  ${scope} .focal .leader { stroke: var(--accent); stroke-opacity: 1; }
  ${scope} .name { font-family: var(--font-node-name); font-weight: 600; font-size: 16px; fill: var(--ink); }
  ${scope} .big { font-family: var(--font-title); font-size: calc(44px * var(--title-scale)); fill: var(--ink); }
  ${scope} .focal .big { fill: var(--accent); }
  ${scope} .unit { font-family: var(--font-sublabel); font-size: 13px; letter-spacing: 0.02em; fill: var(--muted); }
  ${scope} .body { font-family: var(--font-node-name); font-size: 14px; fill: var(--ink); }
  ${scope} .note { font-family: var(--font-node-name); font-size: 13px; fill: var(--muted); }
  ${scope} .tag { font-family: var(--font-sublabel); font-size: 11px; letter-spacing: 0.08em; fill: var(--soft); }
  ${scope} .segment { fill: color-mix(in srgb, var(--muted) 15%, transparent); stroke: var(--muted); stroke-width: var(--stroke-default); }
  ${scope} .segment.focal { fill: var(--accent-tint); stroke: var(--accent); }
</style>
${solids(berg.hidden)}
<path data-solid class="sheet" d="M ${sheet} Z"/>
${solids(berg.visible)}
${label(berg.visible, escape)}
${label(berg.hidden, escape)}
${bar}
${under}
</svg>`;
  writeFileSync(path.join(featureDir, 'diagrams', `${slug}.html`), standalone('Exposure · modelled', 'Visible and hidden exposure, as an iceberg', svg));
  return slug;
}

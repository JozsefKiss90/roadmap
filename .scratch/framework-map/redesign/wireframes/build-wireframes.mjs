/**
 * Builds the redesign's wireframes as HTML pages and PNG images (ticket 22).
 *
 * Figma is the tool the design loop names for this stage. The Figma MCP stopped taking calls on the
 * Starter plan, so the wireframes are drawn here from the map itself:
 *
 * - The plates, the cells and the tier titles stand where the built map draws them. They are read
 *   from a copy of the built file in which `window.frameworkMap` also holds the stage, as the
 *   baseline script reads them.
 * - The panels stand where the built page puts them, read from the page's own boxes.
 * - Colours and type sizes are the tokens of DESIGN.md.
 *
 * Every element carries the layer name it would have in Figma (`docs/agents/figma-blueprint.md`)
 * in `data-layer`, and each stage carries `data-cam-preset` and `data-scene-spec`.
 *
 * Usage, from the repository root: node .scratch/framework-map/redesign/wireframes/build-wireframes.mjs [--measure]
 *
 * What is read from the map is kept in measured.json beside this file. Without --measure a screen that is
 * already measured is drawn from that record, so the heavy 3D page is opened only when it has to be.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(here, '../../../..');
const inRepository = (/** @type {string} */ name) => path.join(repositoryRoot, name);
const { launchBrowser } = await import(pathToFileURL(inRepository('framework-map/scripts/launch-browser.mjs')).href);

const SCENE_SPEC = 'framework-map/src/scene-spec.json';
/** The share of a mark's pitch that a plate is thick: the middle of the range DESIGN.md gives for the first trial. */
const THICKNESS_IN_PITCHES = 0.24;

const SCREENS = [
  { name: 'DesktopOverview', file: 'desktop-overview-1920x1080', fragment: '', width: 1920, height: 1080, touch: false, camPreset: 'stack', note: 'The stack at rest. Every plate, cell and tier title stands where the map draws it today.' },
  { name: 'FocusedTierT6', file: 'focused-tier-T6-1920x1080', fragment: 'tier=T6', width: 1920, height: 1080, touch: false, camPreset: 'tier', focus: 'T6', note: 'The T6 tier. The cluster names and their leaders stand where the map draws them today. The tier above is faded, as the map fades it.' },
  { name: 'ClusterWithCard', file: 'cluster-with-card-1920x1080', fragment: 'tier=T6&select=tool:serena', width: 1920, height: 1080, touch: false, camPreset: 'cluster', focus: 'T4', note: 'One tool chosen, so the map stands at its cluster and the detail card is open. The camera fit is the one the map uses today. The names the map draws at this distance are left out.' },
  { name: 'PhoneOverview', file: 'phone-overview-390x844', fragment: '', width: 390, height: 844, touch: true, camPreset: 'stack', note: 'The stack at rest on a phone held upright, with the wrapped tiers and the bar as built.' },
];

// The colour tokens of DESIGN.md's frontmatter.
const design = readFileSync(inRepository('DESIGN.md'), 'utf8');
const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(design)?.[1] ?? '';
/** @type {Record<string, string>} */
const colours = {};
let inColours = false;
for (const line of front.split(/\r?\n/)) {
  if (/^\S/.test(line)) inColours = line.startsWith('colors:');
  else if (inColours) {
    const found = /^\s+([\w-]+):\s*"(.+)"$/.exec(line);
    if (found) colours[found[1]] = found[2];
  }
}
for (const name of ['stage', 'plate-top', 'plate-side', 'cell-floor', 'rim', 'ink', 'ink-strong', 'muted', 'count', 'accent', 'rule', 'rule-solid']) {
  if (!colours[name]) throw new Error(`DESIGN.md has no colour token "${name}".`);
}

const graph = JSON.parse(readFileSync(inRepository('tool-discovery/tool-framework.graph.json'), 'utf8'));
const tiers = graph.nodes
  .filter((/** @type {any} */ node) => node.type === 'tier')
  .sort((/** @type {any} */ a, /** @type {any} */ b) => b.layout.z - a.layout.z)
  .map((/** @type {any} */ tier) => ({
    id: tier.id,
    label: tier.label,
    tools: graph.nodes.filter((/** @type {any} */ node) => node.type === 'cluster' && node.tier === tier.id).reduce((/** @type {number} */ sum, /** @type {any} */ cluster) => sum + cluster.tools, 0),
  }));
const clusterLabel = new Map(graph.nodes.filter((/** @type {any} */ node) => node.type === 'cluster').map((/** @type {any} */ node) => [node.id, node.label]));

// The copy of the built file, with the stage added to the object the scripts read. The fonts come from the same file.
const built = readFileSync(inRepository('framework-map.html'), 'utf8');
const HOOK = /window\.frameworkMap=\{labels:\(\)=>(\w+)\.rects\(\),selection:\(\)=>(\w+)\.selectionRect\(\),/g;
if ([...built.matchAll(HOOK)].length !== 1) throw new Error('Expected the built file to set window.frameworkMap from the stage once.');
const patched = built.replace(HOOK, (whole, _labels, stage) => `${whole}stage:${stage},`);
const fontFaces = [...built.matchAll(/@font-face\s*\{[^}]*\}/g)].map((found) => found[0]).join('\n');
const workDir = mkdtempSync(path.join(tmpdir(), 'framework-map-wireframes-'));
const patchedPath = path.join(workDir, 'framework-map.html');
writeFileSync(patchedPath, patched);

/**
 * Run in the page: where the scene and the panels are drawn, in pixels of the window.
 * @param {number} thicknessInPitches
 */
function measure(thicknessInPitches) {
  // @ts-expect-error The stage is on the object in the patched copy only.
  const stage = window.frameworkMap.stage;
  const point = stage.camera.position.clone();
  const at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    const drawn = stage.toPicture(point.set(x, y, z));
    return [drawn.x + stage.origin.x, drawn.y + stage.origin.y];
  };
  const { plates, cells, marks } = stage.stack;
  // A mark's pitch: the least distance between two marks of one cell.
  let pitch = Infinity;
  const first = marks.filter((/** @type {any} */ mark) => mark.cluster === marks[0].cluster);
  for (const a of first) for (const b of first) if (a !== b) pitch = Math.min(pitch, Math.hypot(a.x - b.x, a.z - b.z));
  const thickness = pitch * thicknessInPitches;
  const face = (/** @type {any} */ flat) => {
    const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    return {
      top: signs.map(([alongX, alongZ]) => at(flat.x + (alongX * flat.width) / 2, flat.y, flat.z + (alongZ * flat.depth) / 2)),
      under: signs.map(([alongX, alongZ]) => at(flat.x + (alongX * flat.width) / 2, flat.y - thickness, flat.z + (alongZ * flat.depth) / 2)),
    };
  };
  const box = (/** @type {Element | null} */ element) => {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  };
  const one = (/** @type {string} */ selector) => box(document.querySelector(selector));
  const text = (/** @type {string} */ selector) => document.querySelector(selector)?.textContent?.trim() ?? '';
  const all = (/** @type {string} */ selector) =>
    [...document.querySelectorAll(selector)].map((element) => ({ ...box(element), text: element.textContent?.trim() ?? '' })).filter((found) => found.width > 0 && found.height > 0);
  /** @type {Record<string, any>} */
  const lists = {};
  for (const [key, value] of Object.entries(stage.stack)) {
    if (!Array.isArray(value) || value.length === 0 || key === 'marks') continue;
    const sample = value[0];
    if (!sample || typeof sample !== 'object') continue;
    const flat = ['x', 'y', 'z', 'width', 'depth'].every((name) => typeof sample[name] === 'number');
    lists[key] = {
      count: value.length,
      keys: Object.keys(sample),
      faces: flat
        ? value.map((/** @type {any} */ item) => ({
            ...Object.fromEntries(Object.entries(item).filter(([, held]) => typeof held === 'string' || typeof held === 'number')),
            ...face(item),
          }))
        : null,
    };
  }
  return {
    layout: document.documentElement.dataset.layout ?? null,
    stackKeys: Object.keys(stage.stack),
    lists,
    plates: plates.map((/** @type {any} */ plate) => ({ tier: plate.tier, ...face(plate) })),
    cells: cells.map((/** @type {any} */ cell) => ({ cluster: cell.cluster, tier: cell.tier, ...face(cell) })),
    // @ts-expect-error The labels are on the object the map sets.
    labels: window.frameworkMap.labels().map((/** @type {any} */ label) => label.corners.map((/** @type {any} */ corner) => [corner.x, corner.y])),
    title: text('h1.title'),
    panels: {
      rail: one('.rail'),
      title: one('h1.title'),
      searchField: one('.search-field'),
      lensHead: one('.lens-head'),
      segments: one('.segments'),
      segmentButtons: all('.segments > *'),
      filtersHead: one('.filters-head'),
      filtersBody: one('.filters-list'),
      filtersActions: one('.filters-actions'),
      outlineHead: one('.outline-head'),
      outlineTree: one('.outline-tree'),
      railFoot: one('.rail-foot'),
      railIcons: all('.rail-icon'),
      breadcrumb: all('nav.breadcrumb li'),
      legend: one('#legend'),
      legendHeading: { ...one('#legend .rail-heading'), text: text('#legend .rail-heading') },
      legendSteps: all('#legend .legend-steps li'),
      card: one('.detail-card'),
      cardEyebrow: { ...one('.card-eyebrow'), text: text('.card-eyebrow') },
      cardName: { ...one('.card-name'), text: text('.card-name') },
      cardClose: one('.card-close'),
      cardText: { ...one('.card-text'), text: text('.card-text') },
      cardSections: [...document.querySelectorAll('.card-section')].map((section) => ({ ...box(section), text: section.querySelector('h3, h4, .rail-heading')?.textContent?.trim() ?? '' })),
      cardFoot: one('.card-foot'),
    },
  };
}

const escape = (/** @type {string} */ value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fixed = (/** @type {number} */ value) => (Math.round(value * 10) / 10).toString();
const points = (/** @type {number[][]} */ corners) => corners.map(([x, y]) => `${fixed(x)},${fixed(y)}`).join(' ');
const inside = (/** @type {number[]} */ p, /** @type {number[][]} */ polygon) => {
  let within = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) within = !within;
  }
  return within;
};

/** A plate as a solid: the side faces that show, then the top face. */
const plateSvg = (/** @type {any} */ plate) => {
  const sides = [];
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    const middle = [(plate.top[i][0] + plate.top[j][0] + plate.under[i][0] + plate.under[j][0]) / 4, (plate.top[i][1] + plate.top[j][1] + plate.under[i][1] + plate.under[j][1]) / 4];
    if (!inside(middle, plate.top)) sides.push(`<polygon class="plate-side" points="${points([plate.top[i], plate.top[j], plate.under[j], plate.under[i]])}"/>`);
  }
  return `<g data-layer="Plate/${plate.tier}">${sides.join('')}<polygon class="plate-top" points="${points(plate.top)}"/></g>`;
};

/** Text laid into the four corners the map gives for a label: bottom left, bottom right, top right, top left. */
const labelMatrix = (/** @type {number[][]} */ corners) => {
  const [bottomLeft, bottomRight, , topLeft] = corners;
  const length = Math.hypot(bottomRight[0] - bottomLeft[0], bottomRight[1] - bottomLeft[1]);
  const height = Math.hypot(bottomLeft[0] - topLeft[0], bottomLeft[1] - topLeft[1]);
  const u = [(bottomRight[0] - bottomLeft[0]) / length, (bottomRight[1] - bottomLeft[1]) / length];
  const v = [(bottomLeft[0] - topLeft[0]) / height, (bottomLeft[1] - topLeft[1]) / height];
  return { length, height, matrix: `matrix(${u[0].toFixed(4)},${u[1].toFixed(4)},${v[0].toFixed(4)},${v[1].toFixed(4)},${fixed(topLeft[0])},${fixed(topLeft[1])})` };
};

const stageSvg = (/** @type {any} */ screen, /** @type {any} */ measured) => {
  const parts = [];
  // Lower tiers first, so a tier lies over the one beneath it, as in the map.
  const rows = measured.lists?.rows?.faces ?? measured.plates;
  // The map fades the tiers above the one it stands at.
  const focusAt = tiers.findIndex((/** @type {any} */ tier) => tier.id === screen.focus);
  for (const tier of [...tiers].reverse()) {
    const faded = tiers.indexOf(tier) < focusAt;
    if (faded) parts.push('<g class="faded">');
    for (const row of rows.filter((/** @type {any} */ candidate) => candidate.tier === tier.id)) parts.push(plateSvg(row));
    for (const cell of measured.cells.filter((/** @type {any} */ candidate) => candidate.tier === tier.id)) {
      parts.push(`<polygon class="cell" data-layer="Cell/${cell.cluster}" points="${points(cell.top)}"/>`);
    }
    if (faded) parts.push('</g>');
  }
  const labels = [];
  if (screen.camPreset === 'stack' && measured.labels.length === tiers.length) {
    measured.labels.forEach((/** @type {number[][]} */ corners, /** @type {number} */ at) => {
      const tier = tiers[at];
      const { length, height, matrix } = labelMatrix(corners);
      if (measured.layout === 'upright') {
        // Under the bar a tier has one tag over its plate.
        labels.push(`<g data-layer="TierTitle/${tier.id}" transform="${matrix}"><text class="tier-tag" x="0" y="${fixed(height - 1)}" textLength="${fixed(length)}" lengthAdjust="spacingAndGlyphs">${escape(`${tier.id} ${tier.label}`.toUpperCase())}</text></g>`);
      } else {
        labels.push(
          `<g data-layer="TierTitle/${tier.id}" transform="${matrix}">` +
            `<text class="tier-code" x="${fixed(length)}" y="12" text-anchor="end">${tier.id} · <tspan class="tier-count">${tier.tools} TOOLS</tspan></text>` +
            `<text class="tier-title" x="0" y="${fixed(height - 9)}" textLength="${fixed(length)}" lengthAdjust="spacingAndGlyphs">${escape(tier.label)}</text></g>`,
        );
      }
    });
  } else if (screen.camPreset === 'tier') {
    // At the tier distance the map names the clusters of the tier, each with a leader down to its cell.
    const cells = measured.cells.filter((/** @type {any} */ cell) => cell.tier === 'T6');
    measured.labels.forEach((/** @type {number[][]} */ corners, /** @type {number} */ at) => {
      const cell = cells[at];
      if (!cell) return;
      const [bottomLeft, , , topLeft] = corners;
      labels.push(
        `<g data-layer="ClusterName/${cell.cluster}"><line class="leader" x1="${fixed(topLeft[0])}" y1="${fixed(topLeft[1])}" x2="${fixed(topLeft[0])}" y2="${fixed(cell.top[0][1])}"/>` +
          `<text class="cluster-name" x="${fixed(bottomLeft[0] + 6)}" y="${fixed(bottomLeft[1] - 5)}">${escape(clusterLabel.get(cell.cluster) ?? cell.cluster)}</text></g>`,
      );
    });
  }
  return `<svg data-layer="3D_STAGE/Viewport" data-cam-preset="${screen.camPreset}" data-scene-spec="${SCENE_SPEC}" width="${screen.width}" height="${screen.height}" viewBox="0 0 ${screen.width} ${screen.height}" aria-hidden="true">${parts.join('')}${labels.join('')}</svg>`;
};

const place = (/** @type {any} */ box) => (!box || box.left === undefined) ? 'display:none;' : `left:${fixed(box.left)}px;top:${fixed(box.top)}px;width:${fixed(box.width)}px;height:${fixed(box.height)}px;`;
const swatch = (/** @type {string} */ text) => ['committed', 'planned', 'optional', 'guarded'].find((name) => text.toLowerCase().startsWith(name)) ?? 'selected';

const hudHtml = (/** @type {any} */ measured) => {
  const p = measured.panels;
  const parts = [];
  if (measured.layout === 'upright') {
    parts.push(
      `<div class="bar" data-layer="HUD_SLOT/Bar" style="${place(p.rail)}"></div>` +
        p.railIcons.map((/** @type {any} */ icon, /** @type {number} */ at) => `<div class="bar-button" data-layer="HUD_CARD/BarButton${at + 1}" style="${place(icon)}"><i></i></div>`).join(''),
    );
  } else {
    const head = (/** @type {any} */ box, /** @type {string} */ name, /** @type {string} */ count) =>
      box ? `<div class="rail-head" style="${place(box)}"><span>${name}</span><span class="count">${count}</span></div>` : '';
    const boxed = (/** @type {any} */ box, /** @type {string} */ layer) => (box ? `<div class="placeholder" data-layer="${layer}" style="${place({ left: 20, top: box.top + 6, width: p.rail.width - 41, height: box.height - 12 })}"></div>` : '');
    const filters = p.filtersActions && p.filtersBody ? { top: p.filtersActions.top, height: p.filtersBody.top + p.filtersBody.height - p.filtersActions.top } : null;
    parts.push(
      `<div class="rail" data-layer="HUD_SLOT/Rail" style="${place(p.rail)}"></div>` +
        `<div class="display" data-layer="HUD_CARD/Title" style="left:20px;top:26px;width:${fixed(p.title.width - 40)}px;">${escape(measured.title)}</div>` +
        `<div class="search" data-layer="HUD_CARD/Search" style="${place(p.searchField)}"><span>Search</span><kbd>/</kbd></div>` +
        head(p.lensHead, 'Lens', `${graph.meta.counts.tools} tools`) +
        `<div class="segments" data-layer="HUD_CARD/LensSwitch" style="${place(p.segments)}">${p.segmentButtons.map((/** @type {any} */ button, /** @type {number} */ at) => `<span class="${at === 0 ? 'chosen' : ''}">${escape(button.text)}</span>`).join('')}</div>` +
        head(p.filtersHead, 'Filters', `${graph.meta.counts.tools} of ${graph.meta.counts.tools}`) +
        boxed(filters, 'HUD_CARD/Filters') +
        head(p.outlineHead, 'Outline', `${tiers.length} tiers`) +
        boxed(p.outlineTree, 'HUD_CARD/Outline') +
        `<div class="rail-foot" data-layer="HUD_CARD/RailFoot" style="${place(p.railFoot)}"><span>Keys</span><span class="label">Build stamp</span></div>`,
    );
  }
  if (p.breadcrumb.length > 0) {
    parts.push(
      p.breadcrumb
        .map((/** @type {any} */ step, /** @type {number} */ at) => `<div class="crumb${at === p.breadcrumb.length - 1 ? ' current' : ''}" data-layer="HUD_SLOT/Breadcrumb" style="${place(step)}">${escape(step.text)}</div>`)
        .join('') +
        p.breadcrumb
          .slice(1)
          .map((/** @type {any} */ step, /** @type {number} */ at) => {
            const before = p.breadcrumb[at];
            const middle = (before.left + before.width + step.left) / 2;
            return `<div class="crumb" style="${place({ left: middle - 10, top: step.top, width: 20, height: step.height })}">›</div>`;
          })
          .join(''),
    );
  }
  if (p.legend) {
    parts.push(
      `<div class="legend" data-layer="HUD_SLOT/Legend" style="${place(p.legend)}"></div>` +
        `<div class="legend-tag" style="${place(p.legendHeading)}">${escape(p.legendHeading.text)}</div>` +
        p.legendSteps.map((/** @type {any} */ step) => `<div class="legend-step" style="${place(step)}"><i class="sw sw-${swatch(step.text)}"></i>${escape(step.text)}</div>`).join(''),
    );
  }
  if (p.card) {
    const bottom = p.cardFoot ? p.cardFoot.top : p.card.top + p.card.height;
    parts.push(
      `<div class="card" data-layer="HUD_SLOT/DetailCard" style="${place(p.card)}"></div>` +
        `<div class="label" style="${place(p.cardEyebrow)}">${escape(p.cardEyebrow.text)}</div>` +
        `<div class="card-name" style="${place(p.cardName)}">${escape(p.cardName.text)}</div>` +
        `<div class="placeholder" style="${place(p.cardClose)}"></div>` +
        `<div class="card-text" style="${place(p.cardText)}">${escape(p.cardText.text)}</div>` +
        p.cardSections
          .filter((/** @type {any} */ section) => section.top < bottom - 40)
          .map((/** @type {any} */ section) => {
            const height = Math.min(section.height, bottom - 12 - section.top);
            return `<div class="label" style="left:${fixed(section.left)}px;top:${fixed(section.top)}px;">${escape(section.text)}</div><div class="placeholder" style="${place({ left: section.left, top: section.top + 24, width: section.width, height: height - 24 })}"></div>`;
          })
          .join('') +
        (p.cardFoot ? `<div class="card-foot" style="${place(p.cardFoot)}"></div>` : ''),
    );
  }
  return parts.join('');
};

const css = `
${fontFaces}
:root{${Object.entries(colours).map(([name, value]) => `--${name}:${value};`).join('')}}
*{box-sizing:border-box;margin:0;padding:0;}
html,body{background:var(--stage);}
.screen{position:relative;overflow:hidden;background:var(--stage);color:var(--ink);font:400 13px/20px Geist,system-ui,sans-serif;}
.screen svg{position:absolute;left:0;top:0;}
.screen>div{position:absolute;}
.plate-top{fill:var(--plate-top);stroke:var(--rim);stroke-width:1;stroke-linejoin:miter;}
.plate-side{fill:var(--plate-side);stroke:var(--rim);stroke-width:1;stroke-linejoin:miter;}
.cell{fill:var(--cell-floor);stroke:var(--rim);stroke-width:1;stroke-linejoin:miter;}
.faded{opacity:0.12;}
.tier-title{font:400 26px "Instrument Serif",serif;fill:var(--ink);}
.tier-code,.tier-tag{font:400 11px "Geist Mono",ui-monospace,monospace;letter-spacing:0.1em;fill:var(--count);}
.tier-tag{font-size:10px;fill:var(--ink);}
.cluster-name{font:600 13px Geist,system-ui,sans-serif;fill:var(--ink);}
.leader{stroke:var(--muted);stroke-width:1;}
.rail{background:var(--stage);border-right:1px solid var(--rule);}
.display{font:400 32px/1.05 "Instrument Serif",serif;}
.label,.rail-head,.legend-tag{font:400 11px/16px "Geist Mono",ui-monospace,monospace;letter-spacing:0.1em;text-transform:uppercase;color:var(--muted);}
.rail-head{display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:6px;}
.rail-head .count{color:var(--count);}
.search{display:flex;align-items:center;justify-content:space-between;padding:0 10px 0 12px;border:1px solid var(--rule-solid);color:var(--muted);}
.search kbd{font:400 11px/16px "Geist Mono",ui-monospace,monospace;padding:1px 6px;border:1px solid var(--rule-solid);}
.segments{display:flex;border:1px solid var(--rule-solid);}
.segments span{flex:1;display:grid;place-items:center;border-right:1px solid var(--rule-solid);}
.segments span:last-child{border-right:0;}
.segments .chosen{background:var(--ink);color:var(--ink-strong);font-weight:600;}
.placeholder{border:1px solid var(--rule-solid);}
.rail-foot{display:flex;justify-content:space-between;align-items:center;}
.crumb{display:grid;place-items:center;white-space:nowrap;color:var(--muted);}
.crumb.current{color:var(--ink);font-weight:600;}
.legend{background:var(--stage);border:1px solid var(--rule-solid);}
.legend-tag{display:grid;place-items:center;background:var(--ink);color:var(--ink-strong);}
.legend-step{display:flex;align-items:center;gap:10px;padding-left:16px;border-left:1px solid var(--rule);white-space:nowrap;}
.sw{width:12px;height:12px;flex:none;}
.sw-committed{background:var(--mark-committed);}
.sw-planned{border:2px solid var(--mark-planned);}
.sw-optional{border:1px solid var(--mark-optional);}
.sw-guarded{background:linear-gradient(var(--mark-guarded),var(--mark-guarded)) 0 0/4px 1px,linear-gradient(var(--mark-guarded),var(--mark-guarded)) 0 0/1px 4px,linear-gradient(var(--mark-guarded),var(--mark-guarded)) 100% 0/4px 1px,linear-gradient(var(--mark-guarded),var(--mark-guarded)) 100% 0/1px 4px,linear-gradient(var(--mark-guarded),var(--mark-guarded)) 0 100%/4px 1px,linear-gradient(var(--mark-guarded),var(--mark-guarded)) 0 100%/1px 4px,linear-gradient(var(--mark-guarded),var(--mark-guarded)) 100% 100%/4px 1px,linear-gradient(var(--mark-guarded),var(--mark-guarded)) 100% 100%/1px 4px;background-repeat:no-repeat;}
.sw-selected{background:var(--accent);}
.card{background:var(--stage);border-left:1px solid var(--rule);}
.card-name{font:600 20px/24px Geist,system-ui,sans-serif;}
.card-text{overflow:hidden;}
.card-foot{border-top:1px solid var(--rule);}
.bar{background:var(--stage);border-bottom:1px solid var(--rule);}
.bar-button{display:grid;place-items:center;}
.bar-button i{width:20px;height:20px;border:1.5px solid var(--ink);}
`;

const measuredPath = path.join(here, 'measured.json');
const remeasure = process.argv.includes('--measure');
/** @type {Record<string, any>} */
let allMeasured = {};
try {
  allMeasured = JSON.parse(readFileSync(measuredPath, 'utf8'));
} catch {
  // Nothing measured yet.
}

const browser = await launchBrowser();
const index = [];
try {
  for (const screen of SCREENS) {
    const context = await browser.newContext({ viewport: { width: screen.width, height: screen.height }, deviceScaleFactor: screen.touch ? 2 : 1, hasTouch: screen.touch, isMobile: screen.touch });
    const page = await context.newPage();
    if (remeasure || !allMeasured[screen.file]) {
      const url = new URL(pathToFileURL(patchedPath).href);
      url.hash = screen.fragment;
      // A headless browser now and then gives the page no WebGL, and the map then draws its static picture: load again.
      for (let attempt = 1; ; attempt += 1) {
        await page.goto('about:blank');
        await page.goto(url.href);
        await page.waitForSelector('html[data-ready="true"]', { state: 'attached', timeout: 90_000 });
        await page.waitForFunction(() => window.frameworkMap?.isMoving() === false, null, { timeout: 30_000 });
        // @ts-expect-error The stage is on the object in the patched copy only.
        if (await page.evaluate(() => Boolean(window.frameworkMap.stage))) break;
        if (attempt === 3) throw new Error(`${screen.file}: the map drew without WebGL three times.`);
      }
      allMeasured[screen.file] = await page.evaluate(measure, THICKNESS_IN_PITCHES);
      writeFileSync(measuredPath, `${JSON.stringify(allMeasured)}\n`);
      console.log(`measured ${screen.file}`);
    }
    const measured = allMeasured[screen.file];
    const html =
      `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=${screen.width}">` +
      `<title>Wireframe · ${screen.name}</title><style>${css}</style></head><body>` +
      `<main class="screen" data-layer="3D_STAGE/${screen.name}" data-cam-preset="${screen.camPreset}" data-scene-spec="${SCENE_SPEC}" data-page-layout="${measured.layout}" style="width:${screen.width}px;height:${screen.height}px;">` +
      stageSvg(screen, measured) +
      hudHtml(measured) +
      `</main></body></html>\n`;
    const htmlPath = path.join(here, `${screen.file}.html`);
    writeFileSync(htmlPath, html);
    await page.goto(pathToFileURL(htmlPath).href);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(here, `${screen.file}.png`) });
    index.push(`| \`3D_STAGE/${screen.name}\` | ${screen.width}×${screen.height} | \`${screen.camPreset}\` | \`${screen.fragment || '(none)'}\` | \`${screen.file}.html\`, \`.png\` | ${screen.note} |`);
    console.log(`saved ${screen.file} (${measured.plates.length} plates, ${measured.cells.length} cells, ${measured.labels.length} labels, layout ${measured.layout})`);
    await context.close();
  }
} finally {
  await browser.close();
  rmSync(workDir, { recursive: true, force: true });
}

writeFileSync(
  path.join(here, 'README.md'),
  `# Wireframes of the redesign

Made by \`build-wireframes.mjs\` in this folder, in place of the Figma file of ticket 22 while the Figma MCP takes no calls. Run it again after the built map changes.

| Screen | Size | Camera preset | Fragment | Files | What it shows |
|---|---|---|---|---|---|
${index.join('\n')}

- **Where things stand.** Plates, cells, tier titles, cluster names and panels are measured from the built map. Nothing is moved.
- **What is new.** The plates are solids in the colours of \`DESIGN.md\`: a top face, the side faces that show, and a rim line. A plate is ${THICKNESS_IN_PITCHES} of a mark's pitch thick, under its top face.
- **What is left out.** The marks, the light and the reflection. They belong to the scene (ticket 23).
- **Layer names.** Each element has the name it would have in Figma in \`data-layer\`. Each stage has \`data-cam-preset\` and \`data-scene-spec\` (\`${SCENE_SPEC}\`).
`,
);
console.log('README.md written');

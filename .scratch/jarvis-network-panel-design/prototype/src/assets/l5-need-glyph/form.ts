/**
 * The need glyph's rule and form (L5.2), with no scene objects, so Node tests them.
 *
 * - **Served:** a need is filled exactly when an implemented tool serves it: an edge of kind
 *   `serves` from a tool whose status is implemented to the need. `servedNeeds` derives it from the
 *   data; the meta prototype's scene state (context.ts sceneNodes) encodes the same rule as a need's
 *   status 1, and a Node test holds the two equal on the mock dataset.
 * - **Form:** an ankh. A hollow faceted loop (an oval torus of diamond section) over a crossbar and a
 *   tapering stem; inside the loop, a faceted lens core that grows from the loop's centre as the need
 *   fills. The core is smaller than the loop's hole, so a dark ring of space stays: hollow or filled,
 *   the silhouette keeps its hole, which no star or note has.
 */
import { box, prism, type Facet, type P3 } from './facets.ts';

/** World size of one ankh unit: the glyph is about 2.4 units tall and 1.5 wide. */
export const NEED_SIZE = 0.042;
/** Seconds a need takes to fill when it becomes served (it drains twice as fast). */
export const FILL_S = 0.9;
/** The loop: its centre height, half-width and half-height (to the tube's centre line), and the tube's half-thickness. */
export const LOOP = { cy: 0.42, rx: 0.5, ry: 0.66, tube: 0.14, segments: 12 } as const;
/** The core lens, inside the loop's hole (rx − tube = 0.36, ry − tube = 0.52), leaving a ring of space. */
export const CORE = { rx: 0.27, ry: 0.4, depth: 0.13, segments: 8 } as const;

/** The need ids an implemented tool serves. */
export function servedNeeds(
  data: { needs: readonly { id: string }[]; edges: readonly { s: string; t: string; k: string }[] },
  implemented: (toolId: string) => boolean,
): Set<string> {
  const needs = new Set(data.needs.map((n) => n.id));
  const out = new Set<string>();
  for (const e of data.edges) if (e.k === 'serves' && needs.has(e.t) && implemented(e.s)) out.add(e.t);
  return out;
}

/** The ankh's facets: part 0 the frame (loop, crossbar, stem), part 1 the core. */
export function ankhFacets(): Facet[] {
  const facets: Facet[] = [];
  const { cy, rx, ry, tube, segments } = LOOP;
  // the loop: diamond sections round an ellipse, each in the plane of its outward direction and z
  const section = (i: number): P3[] => {
    const t = (i / segments) * Math.PI * 2;
    const c: P3 = [rx * Math.sin(t), cy + ry * Math.cos(t), 0];
    // outward normal of the ellipse at t
    const nx = Math.sin(t) / rx, ny = Math.cos(t) / ry, l = Math.hypot(nx, ny);
    const u: P3 = [nx / l, ny / l, 0];
    return [
      [c[0] + u[0] * tube, c[1] + u[1] * tube, 0], [c[0], c[1], tube],
      [c[0] - u[0] * tube, c[1] - u[1] * tube, 0], [c[0], c[1], -tube],
    ];
  };
  for (let i = 0; i < segments; i++) {
    const a = section(i), b = section(i + 1);
    const t = ((i + 0.5) / segments) * Math.PI * 2;
    const mid: P3 = [rx * Math.sin(t), cy + ry * Math.cos(t), 0];
    for (let k = 0; k < 4; k++) facets.push({ pts: [a[k]!, a[(k + 1) % 4]!, b[(k + 1) % 4]!, b[k]!], inside: mid });
  }
  // the crossbar, just under the loop, and the stem, tapering wider towards its foot
  const barY = cy - ry - tube * 0.6;
  facets.push(...box(-0.74, 0.74, barY - 0.2, barY, -0.12, 0.12));
  const top = barY - 0.2, foot = -1.15;
  const sq = (y: number, hw: number, hd: number): P3[] => [[-hw, y, -hd], [hw, y, -hd], [hw, y, hd], [-hw, y, hd]];
  facets.push(...prism(sq(foot, 0.24, 0.13), sq(top, 0.12, 0.1)));
  // the core: a lens of two faceted cones round an ellipse at the loop's centre
  const ring: P3[] = Array.from({ length: CORE.segments }, (_, i) => {
    const t = (i / CORE.segments) * Math.PI * 2;
    return [CORE.rx * Math.sin(t), cy + CORE.ry * Math.cos(t), 0];
  });
  const centre: P3 = [0, cy, 0];
  for (const apex of [[0, cy, CORE.depth], [0, cy, -CORE.depth]] as P3[]) {
    ring.forEach((p, i) => facets.push({ pts: [p, ring[(i + 1) % ring.length]!, apex], part: 1, inside: centre }));
  }
  return facets;
}

/** Where the core grows from (the loop's centre), in ankh units. */
export const CORE_CENTRE: P3 = [0, LOOP.cy, 0];

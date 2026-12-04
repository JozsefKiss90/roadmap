/**
 * L4.1 v2's gem (changed by the owner, 2026-12-04, ticket 19): an oval cut gem in one unit, table
 * up, its culet on y = 0. Pure three.js, no React, no DOM.
 *
 * The cut, round a girdle of GEM.sides points: an octagonal table; a crown of bezel and star
 * triangles from the table down to the girdle; a thin girdle band; a pavilion of upper and lower
 * mains down to the culet. Flat facets with edge barycentrics (facets.ts), so the shader draws a
 * crisp line on every facet edge and lights each facet as one flat mirror.
 *
 * Unit: 1 across (x and z radius 0.5), GEM.height tall. The factory scales each instance to its
 * cartouche slot (gemScale), the oval's long axis along the arc.
 */
import * as THREE from 'three';
import type { Cartouche } from '../../layout/index.ts';
import { RADII, S } from '../../layout/index.ts';
import { facetedGeometry, type Facet, type P3 } from '../l5-need-glyph/facets.ts';

/** The unit cut's proportions (y of each ring, radius of the table and pavilion rings). */
export const GEM = {
  sides: 8,
  height: 0.68,
  table: { y: 0.68, r: 0.3 },
  girdleTop: 0.46,
  girdleBottom: 0.43,
  pavilion: { y: 0.2, r: 0.24 },
  /** How much of its slot the gem takes, along the arc and across it. */
  fill: { along: 0.78, across: 0.8 },
} as const;

/** The tallest a gem can stand above the plane (world units): its height is capped by the band's depth. */
export const GEM_TOP = (RADII.cellOuter - RADII.cellInner) * S * GEM.fill.across * GEM.height;

/** Facet parts, as the shader's `aPart` names them. */
export const PART = { table: 0, crown: 1, girdle: 2, pavilion: 3 } as const;

/** A cut facet: a flat polygon, plus how much of the stone's light it throws back (0 dark, 1 bright). */
export interface GemFacet extends Facet { shade: number }

/** The unit cut's facets: 1 table, 2·sides crown, sides girdle, 3·sides pavilion. */
export function gemFacets(): GemFacet[] {
  const n = GEM.sides;
  const inside: P3 = [0, 0.35, 0];
  const ring = (r: number, y: number, offset: number): P3[] =>
    Array.from({ length: n }, (_, i) => {
      const t = ((i + offset) / n) * Math.PI * 2;
      return [r * Math.cos(t), y, r * Math.sin(t)] as P3;
    });
  const table = ring(GEM.table.r, GEM.table.y, 0.5);
  const gt = ring(0.5, GEM.girdleTop, 0);
  const gb = ring(0.5, GEM.girdleBottom, 0);
  const pav = ring(GEM.pavilion.r, GEM.pavilion.y, 0.5);
  const culet: P3 = [0, 0, 0];
  const at = <T,>(a: readonly T[], i: number) => a[((i % n) + n) % n]!;
  // the shades alternate round the cut, as light and dark arrows do in a brilliant
  const out: GemFacet[] = [{ pts: table, part: PART.table, inside, shade: 0.7 }];
  for (let i = 0; i < n; i++) {
    const odd = i % 2 === 1;
    // crown: a star triangle under each table corner pair, a bezel triangle over each girdle span
    out.push({ pts: [at(table, i - 1), at(gt, i), at(table, i)], part: PART.crown, inside, shade: odd ? 1 : 0.3 });
    out.push({ pts: [at(gt, i), at(gt, i + 1), at(table, i)], part: PART.crown, inside, shade: odd ? 0.15 : 0.85 });
    out.push({ pts: [at(gb, i), at(gb, i + 1), at(gt, i + 1), at(gt, i)], part: PART.girdle, inside, shade: 0.45 });
    // pavilion: upper mains from the girdle, lower mains to the culet
    out.push({ pts: [at(gb, i), at(gb, i + 1), at(pav, i)], part: PART.pavilion, inside, shade: odd ? 0.1 : 0.75 });
    out.push({ pts: [at(pav, i - 1), at(gb, i), at(pav, i)], part: PART.pavilion, inside, shade: odd ? 0.8 : 0.2 });
    out.push({ pts: [at(pav, i), at(pav, i + 1), culet], part: PART.pavilion, inside, shade: odd ? 0.3 : 0.6 });
  }
  return out;
}

/** The unit cut as flat-faceted geometry (non-indexed; `bary`, `aPart` and `aShade` attributes). */
export function gemGeometry(): THREE.BufferGeometry {
  const facets = gemFacets();
  const g = facetedGeometry(facets);
  // facetedGeometry writes each facet's fan triangles in order: one shade per facet vertex
  g.setAttribute('aShade', new THREE.Float32BufferAttribute(facets.flatMap((f) => Array<number>(3 * (f.pts.length - 2)).fill(f.shade)), 1));
  g.computeBoundingBox();
  return g;
}

/** How one cluster's gem is scaled: across the arc, up, and across the band (world units per unit). */
export function gemScale(tile: Pick<Cartouche, 'a0' | 'a1' | 'r' | 'r0' | 'r1'>): [number, number, number] {
  const w = (tile.a1 - tile.a0) * tile.r * S, d = (tile.r1 - tile.r0) * S;
  const sx = Math.min(w * GEM.fill.along, d * 1.6);
  const sz = Math.min(d * GEM.fill.across, sx);
  return [sx, Math.min(sx, sz), sz];
}

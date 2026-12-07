/**
 * L4.2 constellation-arc v2 (ticket 35, spec revision 3 D4, D6): each cluster's band (bandSectors,
 * unchanged since v1) drawn as the direction frame's bracket arcs (src/direction-s0/drawings.ts at 34c04d6, removed by ticket 40,
 * `brackets`): the band's inner and outer arcs, faint, and a short radial tick at both ends of each,
 * brighter; all in bracket.violet (bracket.amber in v3, tile.hot before), as ONE vector line (look.lines: two draws, the cores and the halo).
 * Recolour 2 (the owner's second request, 2026-12-07): a fifth of the bands draw no brackets at rest
 * (bracketDrops: the look's keep share, spread round the disc by a seeded phase); their segments stay in
 * the line at alpha 0. [designed] A dropped band's brackets appear when its cluster is focused.
 * When a cluster, or one of its stars or needs, is focused, that cluster's brackets brighten
 * ([designed: 35], as v1's band did). No motion; never on the bloom layer. Every number is in
 * src/look/assets/l4-constellation-arc.ts; the colour is the D6 role.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import own from '../../look/assets/l4-constellation-arc.ts';
import { LINES } from '../../look/lines.ts';
import { Ink } from '../kit/ink.ts';
import { bracketDrops, type Band } from './bands.ts';

export interface ConstellationArcProps extends AssetProps {
  /** The bands, from bandSectors(layout.arcs, constellations(data, layout)). */
  bands: readonly Band[];
  /** Star or need id → its cluster, so focusing a star brightens its constellation. */
  clusterOf?: Readonly<Record<string, string>>;
}

const P = own.params;

export const createConstellationArc: AssetFactory<ConstellationArcProps> = (props, look) => {
  const ink = new Ink(new THREE.Color(), P.emission.value);
  const y = P.y.value, tick = P.tick.length.value;
  /** Each band's segments: where they start in the ink, and how many. */
  const ranges: [number, number][] = [];
  for (const b of props.bands) {
    const start = ink.count;
    ink.arc(b.r0, b.a0, b.a1, y, P.arc.widthPx.value, P.arc.alpha.value);
    ink.arc(b.r1, b.a0, b.a1, y, P.arc.widthPx.value, P.arc.alpha.value);
    for (const a of [b.a0, b.a1]) {
      ink.radial(a, b.r0, Math.min(b.r0 + tick, b.r1), y, P.tick.widthPx.value, P.tick.alpha.value);
      ink.radial(a, Math.max(b.r1 - tick, b.r0), b.r1, y, P.tick.widthPx.value, P.tick.alpha.value);
    }
    ranges.push([start, ink.count - start]);
  }
  // recolour 2: the dropped bands' segments rest at alpha 0 (the same line, the same draws)
  const dropped = new Set(bracketDrops(props.bands.length, P.drop.keep.value, P.drop.seed.value));
  for (const k of dropped) {
    const [from, count] = ranges[k]!;
    for (let i = from; i < from + count; i += 1) ink.styles[i]!.alpha = 0;
  }
  const line = LINES.create({
    name: 'constellation-arcs', coreName: 'core', haloName: 'halo',
    positions: ink.positions.length ? ink.positions : [0, 0, 0, 0, 0, 0],
    styles: ink.styles.length ? ink.styles : [{ widthPx: 1, alpha: 0, haloAlpha: 0, capped: false }],
    haloScale: P.haloScale.value, filterPx: P.filterPx.value, encodedAlphaPower: P.encodedAlphaPower.value, layer: look.layers.base,
  });
  const rest = ink.styles.map((s) => ({ ...s }));
  const group = new THREE.Group();
  group.name = 'l4-constellation-arc';
  group.add(line.halo, line.core);

  const setTheme = (_theme: Theme) => line.setColour(look.colour(look.sceneTheme, own.colours.bracket), P.emission.value);
  setTheme(props.theme);

  const indexOf = new Map(props.bands.map((b, k) => [b.id, k]));
  const clusterOf = props.clusterOf ?? {};
  let lit = -2;
  const brighten = (k: number) => {
    const attribute = line.geometry.getAttribute('instanceStyle') as THREE.InstancedBufferAttribute;
    for (const band of [lit, k]) {
      const range = ranges[band];
      if (!range) continue;
      for (let i = range[0]; i < range[0] + range[1]; i += 1) {
        const s = rest[i]!;
        attribute.setY(i, band === k ? (s.capped ? P.focused.tickAlpha.value : P.focused.arcAlpha.value) : s.alpha);
      }
    }
    attribute.needsUpdate = true;
    lit = k;
  };
  group.userData.focusedBand = () => props.bands[lit]?.id ?? null;
  group.userData.droppedBands = () => [...dropped].sort((a, b) => a - b).map((k) => props.bands[k]!.id);
  return {
    group,
    update(_dt: number, state: AssetState) {
      const f = state.focus ?? '';
      const k = indexOf.get(f) ?? indexOf.get(clusterOf[f] ?? '') ?? -1;
      if (k !== lit) brighten(k);
    },
    setTheme,
    dispose() {
      group.clear();
      line.dispose();
    },
  };
};

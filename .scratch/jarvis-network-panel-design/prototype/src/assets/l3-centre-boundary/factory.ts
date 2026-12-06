/**
 * L3.3 centre-boundary: the edge of the reserved centre. One thin vector line at exactly the
 * reserved radius (CENTRE_RADIUS), on the plane, in the structure's lavender with a faint halo
 * (redesign spec D9); nothing inside it. It is drawn below the innermost authority ring in weight
 * and alpha, so the centre is marked and is not a focal point. No motion, no states.
 *
 * Two draw calls of one geometry: the line and its halo, by the authority rings' line material
 * (../l3-authority-rings/vector-line.ts). The segments are the closed loop v1 drew, in its order.
 * Its numbers are in src/look/assets/l3-centre-boundary.ts; colours come only from the shared look.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, Theme } from '../../contract.ts';
import { CENTRE_RADIUS, polar } from '../../layout/index.ts';
import own from '../../look/assets/l3-centre-boundary.ts';
import { emissionOf } from '../../look/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import { createVectorLine } from '../l3-authority-rings/vector-line.ts';
import type { SegmentStyle } from '../l3-authority-rings/vector-line.ts';

/** How far above y = 0 the line is drawn, so it does not fight the plates' top face for depth. */
export const RING_LIFT = 0.002;
const SEGMENTS = 256;
const { params } = own;

export const createCentreBoundary: AssetFactory<AssetProps> = (props, look) => {
  const points: number[][] = [];
  for (let i = 0; i < SEGMENTS; i++) points.push(polar((i / SEGMENTS) * Math.PI * 2, CENTRE_RADIUS, RING_LIFT));
  // the closed loop as segments: each point to the next, and the last back to the first
  const positions = points.flatMap((point, i) => [...point, ...points[(i + 1) % SEGMENTS]!]);
  const style: SegmentStyle = { widthPx: params.widthPx.value, alpha: params.alpha.value, haloAlpha: params.haloAlpha.value, capped: false };
  const line = createVectorLine({
    name: 'centre-boundary',
    coreName: 'hairline',
    haloName: 'halo',
    positions,
    styles: points.map(() => style),
    haloScale: params.haloScale.value,
    filterPx: params.filterPx.value,
    encodedAlphaPower: params.encodedAlphaPower.value,
    layer: look.layers.base,
  });
  const group = new THREE.Group();
  group.name = 'l3-centre-boundary';
  // the host first, so it stays the first drawable of the group; the halo is its second draw
  group.add(line.core, line.halo);

  const emission = emissionOf(params.emission);
  let theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    line.setColour(look.colour(next, own.colours.core), emission);
  };
  setTheme(props.theme);

  // what the shader draws with, read back from the geometry's style attribute: one style for the loop
  const drawn = line.drawnStyles();
  const first = drawn[0]!;
  const uniform = drawn.every((each) => each.widthPx === first.widthPx && each.alpha === first.alpha && each.haloAlpha === first.haloAlpha);
  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme,
    colours: own.colours,
    peak: { role: 'line', colour: own.colours.core, emission, alpha: first.alpha },
    passes: {
      [line.core.name]: { lineWidthPx: line.peak.widthPx },
      [line.halo.name]: { lineWidthPx: line.peak.widthPx * params.haloScale.value },
    },
    facts: {
      coreWidthPx: first.widthPx,
      coreAlpha: first.alpha,
      haloScale: params.haloScale.value,
      haloAlpha: first.haloAlpha,
      rolesUniform: uniform,
      segments: SEGMENTS,
      lift: RING_LIFT,
      worldUnits: own.fixed.worldUnits,
      antialias: own.fixed.antialias,
      alphaToCoverage: false,
      encodedAlphaPower: params.encodedAlphaPower.value,
      // the power the shader raised every alpha to in the last render (1 before the first): 1 in the
      // composer's linear light, encodedAlphaPower on the canvas. The indices above are at linear-light alpha.
      alphaPowerActive: line.alphaPower(),
      indexAlpha: 'linear-light',
    },
  }));

  return {
    group,
    update() {},
    setTheme,
    dispose() {
      group.remove(line.core, line.halo);
      line.dispose();
    },
  };
};

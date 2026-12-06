/**
 * L3.3 centre-boundary, v3 (spec revision 3, D8 and D4; ticket 33): the edge of the centre in the
 * direction frame, ported from the S0 drawings `centre` and the centre part of `pixelOutlines`.
 *
 * - The ring: a 1 px vector line at exactly the reserved radius (CENTRE_RADIUS), in structure.dim,
 *   with four ticks across it at 45° + k·90°.
 * - The pixel circle: the stepped outline of a disc of radius 0.66 on a 0.06 grid (the kit's
 *   pixelCircle), just inside the ring, in pixel.line.
 *
 * Two kit inks, one per colour role, each one vector line through look.lines: two draws (their halo
 * passes, at alpha 0, are hidden). No motion
 * and no states [designed: 33]. Its numbers are in src/look/assets/l3-centre-boundary.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, Theme } from '../../contract.ts';
import { CENTRE_RADIUS } from '../../layout/index.ts';
import own from '../../look/assets/l3-centre-boundary.ts';
import type { LookAuthor } from '../../look/index.ts';
import { drawInks, Ink } from '../kit/ink.ts';
import { pixelCircle } from '../kit/pixel.ts';

const P = own.params;
const deg = THREE.MathUtils.degToRad;

/** How far above y = 0 the ring is drawn, so it does not fight the plane for depth. */
export const RING_LIFT = P.ring.y.value;

export const createCentreBoundary: AssetFactory<AssetProps> = (props, look) => {
  const ring = new Ink(look.colour(props.theme, own.colours.ring));
  ring.arc(CENTRE_RADIUS, 0, Math.PI * 2, P.ring.y.value, P.ring.widthPx.value, P.ring.alpha.value);
  for (let k = 0; k < 4; k += 1) ring.radial(deg(P.ticks.firstDeg.value + 90 * k), P.ticks.from.value, P.ticks.to.value, P.ring.y.value, P.ticks.widthPx.value, P.ticks.alpha.value);
  const pixel = new Ink(look.colour(props.theme, own.colours.pixel));
  pixelCircle(pixel, P.pixel.radius.value, P.pixel.cell.value, P.pixel.y.value, P.pixel.widthPx.value, P.pixel.alpha.value);

  const [ringLine, pixelLine] = drawInks('centre-boundary', [ring, pixel], {
    haloScale: P.haloScale.value, filterPx: P.filterPx.value, encodedAlphaPower: P.encodedAlphaPower.value, layer: look.layers.base,
  });
  const lines = [ringLine!, pixelLine!];
  // the frame draws both flat: a halo pass at alpha 0 everywhere is hidden, so it costs no draw
  lines.forEach((line) => (line.halo.visible = line.peak.haloAlpha > 0));
  const group = new THREE.Group();
  group.name = 'l3-centre-boundary';
  // each line's core first, then its halo, so a core stays the first drawable of its pair
  lines.forEach((line) => group.add(line.core, line.halo));

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    ringLine!.setColour(look.colour(next, own.colours.ring), 1);
    pixelLine!.setColour(look.colour(next, own.colours.pixel), 1);
  };
  setTheme(props.theme);

  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme,
    colours: own.colours,
    peak: { role: 'pixel circle', colour: own.colours.pixel, emission: 1, alpha: P.pixel.alpha.value },
    states: {
      ring: { role: 'ring', colour: own.colours.ring, emission: 1, alpha: P.ring.alpha.value },
      ticks: { role: 'ticks', colour: own.colours.ring, emission: 1, alpha: P.ticks.alpha.value },
      pixel: { role: 'pixel circle', colour: own.colours.pixel, emission: 1, alpha: P.pixel.alpha.value },
    },
    facts: {
      ringRadius: CENTRE_RADIUS,
      ringSegments: ring.count - 4,
      ticks: 4,
      pixelSegments: pixel.count,
      pixelRadius: P.pixel.radius.value,
      pixelCell: P.pixel.cell.value,
      coreWidthPx: P.ring.widthPx.value,
      lift: RING_LIFT,
      worldUnits: own.fixed.worldUnits,
      antialias: own.fixed.antialias,
      encodedAlphaPower: P.encodedAlphaPower.value,
      alphaPowerActive: ringLine!.alphaPower(),
      indexAlpha: 'linear-light',
    },
  }));

  return {
    group,
    update() {},
    setTheme,
    dispose() {
      group.clear();
      lines.forEach((line) => line.dispose());
    },
  };
};

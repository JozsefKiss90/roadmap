/**
 * L3.1 authority-rings: the existing three guide rings (authority falls off outward), as luminous
 * reference lines of an instrument (redesign spec D9). Each ring at RADII.guideRings (160, 280, 360
 * layout units) is a weighted vector line with a faint halo, a finer groove line just inside it,
 * and a degree scale of ticks pointing inward: short ticks, longer ones every 15 degrees and the
 * longest every 30. The ring lines get thinner and fainter from the inner ring outward, and the
 * scale finer. All of it lies on the plane (lifted RING_LIFT so it does not fight the plates' top
 * face), in the structure's lavender (cyberLavender; spec D5).
 *
 * Focus fades the rings: with a focus they ease down to a fraction of their rest alpha, and back
 * when it clears; under reduced motion the change is instant. No other motion.
 *
 * Two draw calls of one geometry (vector-line.ts): the cores of every line, and the halo of the
 * three ring lines. Each segment's width and alpha is its own, from src/look/assets/l3-authority-rings.ts;
 * the segments themselves are the ones v1 drew, in the same order.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, RADII } from '../../layout/index.ts';
import own from '../../look/assets/l3-authority-rings.ts';
import { emissionOf, luminanceIndex } from '../../look/index.ts';
import type { LookAuthor } from '../../look/index.ts';
import { createVectorLine } from './vector-line.ts';
import type { SegmentStyle } from './vector-line.ts';

/** How far above y = 0 the lines are drawn, so they do not fight the plates' top face for depth. */
export const RING_LIFT = 0.002;
const SEGMENTS = 256;
/** Per ring, inner to outer: tick step (degrees) and tick lengths (layout units). */
const ENGRAVING = [
  { step: 10, ticks: [4, 7, 11] },
  { step: 5, ticks: [4, 7, 11] },
  { step: 2.5, ticks: [3.5, 7, 12] },
] as const;
/** The groove line's distance inside its ring (layout units). */
const GROOVE = { inset: 3 };

const { params } = own;
/** The look's rows for the three ring lines, inner to outer (spec D9). */
const RINGS = [params.ring160, params.ring280, params.ring360] as const;
const FOCUS_SHARE = params.focusShare.value;
/** The fade's speed: the gap to the target closes by this much per second (exponential). */
const FADE_RATE = params.fadeRate.value;

export const createAuthorityRings: AssetFactory<AssetProps> = (props, look) => {
  const positions: number[] = [];
  const styles: SegmentStyle[] = [];
  const segment = (a0: number, r0: number, a1: number, r1: number, style: SegmentStyle) => {
    positions.push(...polar(a0, r0, RING_LIFT), ...polar(a1, r1, RING_LIFT));
    styles.push(style);
  };
  const groove: SegmentStyle = { widthPx: params.groove.widthPx.value, alpha: params.groove.alpha.value, haloAlpha: 0, capped: false };
  const tick: SegmentStyle = { widthPx: params.ticks.widthPx.value, alpha: params.ticks.alpha.value, haloAlpha: 0, capped: true };
  RADII.guideRings.forEach((r, k) => {
    const { step, ticks } = ENGRAVING[k]!;
    const row = RINGS[k]!;
    const ring: SegmentStyle = { widthPx: row.widthPx.value, alpha: row.alpha.value, haloAlpha: row.haloAlpha.value, capped: false };
    for (let i = 0; i < SEGMENTS; i++) {
      const a0 = (i / SEGMENTS) * Math.PI * 2, a1 = ((i + 1) / SEGMENTS) * Math.PI * 2;
      segment(a0, r, a1, r, ring);
      segment(a0, r - GROOVE.inset, a1, r - GROOVE.inset, groove);
    }
    const n = Math.round(360 / step);
    for (let i = 0; i < n; i++) {
      const degrees = i * step;
      const length = degrees % 30 === 0 ? ticks[2] : degrees % 15 === 0 ? ticks[1] : ticks[0];
      const a = (degrees / 180) * Math.PI;
      segment(a, r - GROOVE.inset, a, r - GROOVE.inset - length, tick);
    }
  });
  const line = createVectorLine({
    name: 'authority-rings',
    coreName: 'engraving',
    haloName: 'halo',
    positions,
    styles,
    haloScale: params.haloScale.value,
    filterPx: params.filterPx.value,
    layer: look.layers.base,
  });
  const group = new THREE.Group();
  group.name = 'l3-authority-rings';
  // the host first, so it stays the first drawable of the group; the halo is its second draw
  group.add(line.core, line.halo);

  const emission = emissionOf(params.emission);
  let theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    line.setColour(look.colour(next, own.colours.core), emission);
  };
  setTheme(props.theme);

  // The look report (spec D12, D9): the brightest mark is the r 160 ring's core, as it is drawn now.
  const mark = (role: string, alpha: number) => ({ role, colour: own.colours.core, emission, alpha });
  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme,
    colours: own.colours,
    peak: mark('ring160', params.ring160.alpha.value * line.fade()),
    states: {
      // by D12 row id, at rest; then the other lines, and the r 160 ring under focus
      authorityRing160: mark('ring160', params.ring160.alpha.value),
      ring280: mark('ring280', params.ring280.alpha.value),
      ring360: mark('ring360', params.ring360.alpha.value),
      ticks: mark('ticks', params.ticks.alpha.value),
      groove: mark('groove', params.groove.alpha.value),
      focused: mark('ring160', params.ring160.alpha.value * FOCUS_SHARE),
    },
    // a pass's widest line, CSS px: the material is the asset's own, so it states what a LineMaterial would say of itself
    passes: {
      [line.core.name]: { lineWidthPx: line.peak.widthPx },
      [line.halo.name]: { lineWidthPx: line.peak.widthPx * params.haloScale.value },
    },
    facts: {
      // the three ring lines' core widths, CSS px, inner to outer: strictly decreasing (spec, "Lines (D9)")
      coreWidthPx160: params.ring160.widthPx.value,
      coreWidthPx280: params.ring280.widthPx.value,
      coreWidthPx360: params.ring360.widthPx.value,
      tickWidthPx: params.ticks.widthPx.value,
      grooveWidthPx: params.groove.widthPx.value,
      haloScale: params.haloScale.value,
      haloAlpha160: params.ring160.haloAlpha.value,
      haloAlpha280: params.ring280.haloAlpha.value,
      haloAlpha360: params.ring360.haloAlpha.value,
      index160: luminanceIndex(mark('ring160', params.ring160.alpha.value)),
      index280: luminanceIndex(mark('ring280', params.ring280.alpha.value)),
      index360: luminanceIndex(mark('ring360', params.ring360.alpha.value)),
      focusShare: FOCUS_SHARE,
      fade: line.fade(),
      segments: styles.length,
      lift: RING_LIFT,
      worldUnits: own.fixed.worldUnits,
      antialias: own.fixed.antialias,
      alphaToCoverage: false,
    },
  }));

  return {
    group,
    update(dt: number, state: AssetState) {
      const target = state.focus ? FOCUS_SHARE : 1;
      const gap = target - line.fade();
      if (state.reduced || Math.abs(gap) < 1e-3) line.setFade(target);
      else line.setFade(line.fade() + gap * Math.min(1, dt * FADE_RATE));
    },
    setTheme,
    dispose() {
      group.remove(line.core, line.halo);
      line.dispose();
    },
  };
};

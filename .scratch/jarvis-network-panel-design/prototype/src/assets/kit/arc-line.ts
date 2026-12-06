/**
 * The kit's arc line: the L7 relations' drawing (spec revision 3, D3 and D11; ticket 38), shared by
 * L7.1 serve-arcs and L7.2 focus-beams. A set of arcs in one colour as
 * ONE vector line of `look.lines` (two draws: cores and halo; the halo pass is hidden when the line
 * has no halo alpha). Each arc is `segments` segments of `arcPath` (l7-serve-arcs/ribbon.ts), kept outside the
 * reserved centre. The line's buffers are written as arcs change (`set`) and as they grow and pulse
 * (`paint`); it grows its capacity when a set needs more segments, and is hidden when it has none,
 * so at rest it costs no draw call. Holds no colour of its own: the caller passes a palette value in.
 */
import * as THREE from 'three';
import type { InterleavedBufferAttribute } from 'three';
import type { SharedLook } from '../../contract.ts';
import type { Vec3 } from '../../layout/index.ts';
import type { VectorLine } from '../../look/index.ts';
import { arcSegmentStyles, type PulseShape } from '../l7-serve-arcs/arcs.ts';
import { arcPath, type Rise } from '../l7-serve-arcs/ribbon.ts';

/**
 * Each arc's pulse phase is k × (2 − φ) mod 1 (φ the golden ratio): a golden-ratio sequence, so the
 * arcs' pulses spread evenly and never march in step. A property of the sequence, not a tunable.
 */
const GOLDEN_STEP = 0.381966;

export interface ArcLineStyle {
  widthPx: number;
  alpha: number;
  haloAlpha: number;
  dashed: boolean;
  segments: number;
  rise: Rise;
  pulseGain: number;
  /** The travelling pulse's shape (the caller's look parameters); with none, the line has no pulse. */
  pulseShape?: PulseShape;
  haloScale: number;
  filterPx: number;
  encodedAlphaPower: number;
  layer: number;
  renderOrder: number;
}

export interface ArcLine {
  /** Replaces the arcs: each from `a` to `b`, world units. */
  set(arcs: readonly { a: Vec3; b: Vec3 }[]): void;
  /** Writes every segment's style: drawn out to `grow`, with pulses (`pulse` 1) at `time` seconds. */
  paint(grow: number, time: number, pulse: number): void;
  setColour(colour: THREE.Color): void;
  /** The arcs drawn now. */
  count(): number;
  /** Whether the line is drawn (it has arcs). */
  shown(): boolean;
  /** The line as it is now (it is replaced when it grows). */
  line(): VectorLine;
  /** Every segment's alpha as written, arc by arc. */
  alphas(): number[][];
  dispose(): void;
}

export function createArcLine(name: string, group: THREE.Group, look: SharedLook, style: ArcLineStyle): ArcLine {
  const per = style.segments;
  let capacity = 0, arcs = 0, line: VectorLine | null = null;
  let colour = new THREE.Color();
  let seeds: number[] = [];

  const build = (segments: number) => {
    if (line) { group.remove(line.core, line.halo); line.dispose(); }
    capacity = segments;
    const hidden = { widthPx: style.widthPx, alpha: 0, haloAlpha: 0, capped: false };
    line = look.lines.create({
      name, coreName: 'core', haloName: 'halo',
      positions: new Array(segments * 6).fill(0),
      // the first style is the full one, so the line reports its true peak (and its material's linewidth)
      styles: Array.from({ length: segments }, (_, i) => (i === 0 ? { ...hidden, alpha: style.alpha, haloAlpha: style.haloAlpha } : hidden)),
      haloScale: style.haloScale, filterPx: style.filterPx, encodedAlphaPower: style.encodedAlphaPower, layer: style.layer,
    });
    for (const o of [line.core, line.halo]) {
      o.frustumCulled = false;
      o.renderOrder = style.renderOrder;
      // hidden until `set` gives it arcs: at rest it costs no draw call
      o.visible = false;
    }
    line.setColour(colour, 1);
    group.add(line.core, line.halo);
  };
  build(Math.max(per, 64));

  const show = () => {
    line!.core.visible = arcs > 0;
    line!.halo.visible = arcs > 0 && style.haloAlpha > 0;
  };

  const buffers = () => {
    const start = line!.geometry.getAttribute('instanceStart') as InterleavedBufferAttribute;
    const st = line!.geometry.getAttribute('instanceStyle') as THREE.InstancedBufferAttribute;
    return { start, positions: start.data.array as Float32Array, st, styles: st.array as Float32Array };
  };

  return {
    set(list) {
      const need = list.length * per;
      if (need > capacity) {
        let next = capacity;
        while (next < need) next *= 2;
        build(next);
      }
      const { start, positions, styles, st } = buffers();
      positions.fill(0);
      styles.fill(0);
      arcs = list.length;
      seeds = list.map((_, k) => (k * GOLDEN_STEP) % 1);
      list.forEach(({ a, b }, k) => {
        const pts = arcPath(a, b, { steps: per, rise: style.rise });
        for (let i = 0; i < per; i += 1) {
          const p = pts[i]!, q = pts[i + 1]!;
          positions.set([p.x, p.y, p.z, q.x, q.y, q.z], (k * per + i) * 6);
        }
      });
      // the unused slots (alpha 0) are parked on the first arc's start, never at the origin inside the
      // reserved centre, and are not drawn at all
      if (list.length) {
        const park = positions.slice(0, 3);
        for (let i = need; i < capacity; i += 1) { positions.set(park, i * 6); positions.set(park, i * 6 + 3); }
      }
      (line!.geometry as THREE.InstancedBufferGeometry).instanceCount = need;
      start.data.needsUpdate = true;
      st.needsUpdate = true;
      show();
    },
    paint(grow, time, pulse) {
      const { styles, st } = buffers();
      for (let k = 0; k < arcs; k += 1) {
        const each = arcSegmentStyles({ segments: per, alpha: style.alpha, haloAlpha: style.haloAlpha, grow, dashed: style.dashed, pulse, time, seed: seeds[k]!, pulseGain: style.pulseGain, shape: style.pulseShape });
        each.forEach((s, i) => styles.set([style.widthPx, s.alpha, s.haloAlpha, 0], (k * per + i) * 4));
      }
      st.needsUpdate = true;
    },
    setColour(next) {
      colour = next.clone();
      line!.setColour(colour, 1);
    },
    count: () => arcs,
    shown: () => line!.core.visible,
    line: () => line!,
    alphas() {
      const { styles } = buffers();
      return Array.from({ length: arcs }, (_, k) => Array.from({ length: per }, (_, i) => styles[(k * per + i) * 4 + 1]!));
    },
    dispose() {
      if (line) { group.remove(line.core, line.halo); line.dispose(); }
      line = null;
    },
  };
}

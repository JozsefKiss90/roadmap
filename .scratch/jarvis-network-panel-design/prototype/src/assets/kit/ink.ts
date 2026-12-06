/**
 * The kit's ink (spec revision 3, D3; promoted from the S0 drawings by ticket 32): weighted segments
 * in one colour, collected and then drawn as ONE vector line through `look.lines` (two draws: cores
 * and halo). An ink holds no colour of its own: the caller passes a palette value in.
 *
 * `inkHandle` turns a set of inks (and any extra objects) into an asset handle, as the S0 `handleOf`.
 */
import * as THREE from 'three';
import type { AssetHandle } from '../../contract.ts';
import { polar } from '../../layout/index.ts';
import { LINES } from '../../look/lines.ts';
import type { SegmentStyle, VectorLine } from '../../look/lines.ts';

const HALF_DEGREE = Math.PI / 360;

/** A set of weighted segments in one colour, collected and then drawn as one vector line. */
export class Ink {
  positions: number[] = [];
  styles: SegmentStyle[] = [];
  /** The colour the line is drawn in: a palette value, passed in. */
  readonly colour: THREE.ColorRepresentation;
  readonly emission: number;
  constructor(colour: THREE.ColorRepresentation, emission = 1) {
    this.colour = colour;
    this.emission = emission;
  }
  /** One segment from a to b (world units), `widthPx` CSS px wide. */
  seg(a: readonly number[], b: readonly number[], widthPx: number, alpha: number, haloAlpha = 0, capped = false) {
    this.positions.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!);
    this.styles.push({ widthPx, alpha, haloAlpha, capped });
  }
  /** An arc at radius r (layout units) from a0 to a1 (radians), at height y (world units), in half-degree steps. */
  arc(r: number, a0: number, a1: number, y: number, widthPx: number, alpha: number, haloAlpha = 0) {
    const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / HALF_DEGREE));
    for (let i = 0; i < n; i += 1) this.seg(polar(a0 + ((a1 - a0) * i) / n, r, y), polar(a0 + ((a1 - a0) * (i + 1)) / n, r, y), widthPx, alpha, haloAlpha);
  }
  /** A radial stroke at angle a from r0 to r1 (layout units), capped by default (a tick). */
  radial(a: number, r0: number, r1: number, y: number, widthPx: number, alpha: number, capped = true) {
    this.seg(polar(a, r0, y), polar(a, r1, y), widthPx, alpha, 0, capped);
  }
  get count(): number {
    return this.styles.length;
  }
}

/** The vector-line settings an ink is drawn with (the S0 values). */
export interface InkOptions {
  haloScale?: number;
  filterPx?: number;
  encodedAlphaPower?: number;
  layer?: number;
}

/** Draws each non-empty ink as one vector line, named `<name>:<i>`. */
export function drawInks(name: string, inks: readonly Ink[], options: InkOptions = {}): VectorLine[] {
  return inks.filter((ink) => ink.styles.length).map((ink, i) => {
    const line = LINES.create({
      name: `${name}:${i}`, coreName: `${name}:${i}:core`, haloName: `${name}:${i}:halo`,
      positions: ink.positions, styles: ink.styles,
      haloScale: options.haloScale ?? 3, filterPx: options.filterPx ?? 1, encodedAlphaPower: options.encodedAlphaPower ?? 0.7, layer: options.layer ?? 0,
    });
    line.setColour(new THREE.Color(ink.colour), ink.emission);
    return line;
  });
}

/** A group of inks and extra objects as one asset handle; `disposeExtra` frees what the extras own. */
export function inkHandle(name: string, inks: readonly Ink[], extra: readonly THREE.Object3D[] = [], disposeExtra: () => void = () => {}, options: InkOptions = {}): AssetHandle {
  const group = new THREE.Group();
  group.name = name;
  const lines = drawInks(name, inks, options);
  lines.forEach((line) => group.add(line.core, line.halo));
  extra.forEach((o) => group.add(o));
  return { group, update() {}, dispose() { lines.forEach((l) => l.dispose()); disposeExtra(); } };
}

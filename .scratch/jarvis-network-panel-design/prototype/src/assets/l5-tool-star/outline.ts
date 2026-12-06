/**
 * A vector line (look.lines, two draws: cores and halo) whose segments are rewritten every frame:
 * the tool voxels' outlines and stems follow their tools' state (reveal, hover, Hide, dim under a
 * focus), so the line cannot be the kit's build-once ink. One colour group, one line object (D16).
 *
 * The line is made at its full capacity with every segment in its nominal style; each frame
 * `begin()`, then `seg`/`cube`, then `end()` writes the used segments in place and draws only those
 * (instanceCount). Segments past the count keep their nominal style and are not drawn.
 */
import * as THREE from 'three';
import { LINES, type VectorLine } from '../../look/lines.ts';
import { cubeEdgePoints, type Voxel } from '../kit/voxel.ts';

export interface LiveLine {
  line: VectorLine;
  begin(): void;
  /** One segment, alpha times the nominal alpha (and halo alpha), width times the nominal width. */
  seg(a: readonly number[], b: readonly number[], alpha: number, width?: number): void;
  /** The 12 edges of a voxel. */
  cube(v: Voxel, alpha: number, width?: number): void;
  end(): void;
  /** Segments drawn by the last frame. */
  count(): number;
  dispose(): void;
}

export interface LiveLineOptions {
  name: string;
  capacity: number;
  colour: THREE.Color;
  emission: number;
  widthPx: number;
  alpha: number;
  haloAlpha: number;
  /** The kit ink's vector-line settings, from the calling asset's look: halo width, coverage filter, encoded alpha lift. */
  haloScale: number;
  filterPx: number;
  encodedAlphaPower: number;
  /** Also on this layer (the bloom layer), or none. */
  bloomLayer?: number;
}

export function liveLine(options: LiveLineOptions): LiveLine {
  const capacity = Math.max(1, options.capacity);
  const style = { widthPx: options.widthPx, alpha: options.alpha, haloAlpha: options.haloAlpha, capped: false };
  const line = LINES.create({
    name: options.name, coreName: 'core', haloName: 'halo',
    positions: new Array(capacity * 6).fill(0), styles: new Array(capacity).fill(style),
    haloScale: options.haloScale, filterPx: options.filterPx, encodedAlphaPower: options.encodedAlphaPower, layer: 0,
  });
  line.setColour(options.colour, options.emission);
  for (const o of [line.core, line.halo]) {
    o.frustumCulled = false;
    if (options.bloomLayer !== undefined) o.layers.enable(options.bloomLayer);
  }
  // a line with no halo alpha draws no halo: no second call for it
  line.halo.visible = options.haloAlpha > 0;
  const geometry = line.geometry as THREE.InstancedBufferGeometry;
  const ends = (geometry.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute).data;
  const styles = geometry.getAttribute('instanceStyle') as THREE.InstancedBufferAttribute;
  const pos = ends.array as Float32Array, sty = styles.array as Float32Array;
  let k = 0;
  const seg = (a: readonly number[], b: readonly number[], alpha: number, width = 1) => {
    if (k >= capacity) return;
    pos.set([a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!], k * 6);
    sty.set([options.widthPx * width, options.alpha * alpha, options.haloAlpha * alpha, 0], k * 4);
    k += 1;
  };
  return {
    line,
    begin() { k = 0; },
    seg,
    cube(v, alpha, width = 1) { for (const [a, b] of cubeEdgePoints(v)) seg(a, b, alpha, width); },
    end() {
      geometry.instanceCount = k;
      ends.needsUpdate = true;
      styles.needsUpdate = true;
      line.core.visible = k > 0;
      line.halo.visible = k > 0 && options.haloAlpha > 0;
    },
    count: () => k,
    dispose() { line.dispose(); },
  };
}
